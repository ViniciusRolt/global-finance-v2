// Overview / Dashboard — fiel ao frame "Desktop - Dashboard" do Figma
// (1280×860, 3 colunas: saldo + metas + insights / contas + gastos + recentes).
// Regra da casa: nunca somar BRL com GBP — o cartão principal mostra o
// saldo de UMA moeda por vez, escolhida nos chips (UK / Brazil / USD).
// Gráficos e insights são calculados das transações carregadas de verdade:
// evolução = saldo diário dos últimos 14 dias na moeda escolhida;
// variação = fluxo líquido do mês vs. saldo no início do mês;
// insights = receita/despesa do mês, últimos 7 vs. 7 anteriores, maior
// categoria de gasto e a primeira meta. Nada de percentual inventado.
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import api from '@/services/api';
import { listarMetas, type Meta } from '@/services/goals';
import { listarTransacoes, type Transacao } from '@/services/transactions';
import { listarSugestoes, type SugestoesIA } from '@/services/ai';
import PlusModal from '@/components/plus-modal';
import authService from '@/services/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/context/auth-context';
import { bandeiraMoeda, Cores, corCategoria, Fontes } from '@/constants/cores';
import { formatarCentavos, formatarData } from '@/lib/formatar';
import SeletorMes from '@/components/seletor-mes';
import {
  diasNoMes,
  ehMesAtual,
  ehMesFuturo,
  fimDoMesRef,
  inicioDoMesRef,
  mesAtual,
  mesesComDados,
  mesDeData,
  rotuloMes,
  rotuloMesCurto,
  type MesRef,
} from '@/lib/meses';

interface Dashboard {
  saldoTotalPorMoeda: Record<string, number>;
  saldoTotalGBP: number;
  contas: { id: string; banco: string; moeda: string; saldoCentavos: number }[];
  transacoesRecentes: { id: string; valorCentavos: number; categoria: string; descricao: string | null; data: string; tipo: string }[];
  transacoesPorCategoria: { categoria: string; totalCentavos: number }[];
}

// Cor do círculo de cada conta, como na lista "Contas" do Figma.
const COR_CONTA: Record<string, string> = {
  monzo: '#E58033',
  barclays: '#004DB2',
  nubank: '#801ACC',
  wise: '#1AB280',
  inter: '#E55933',
};

function corConta(banco: string): string {
  const chave = banco.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
  return COR_CONTA[chave] ?? '#4D6699';
}

const ROTULO_MOEDA: Record<string, string> = {
  GBP: 'UK Accounts',
  BRL: 'Brazil Accounts',
  USD: 'USD Holdings',
  EUR: 'Euro Accounts',
};

function rotuloMoeda(moeda: string): string {
  return ROTULO_MOEDA[moeda] ?? `${moeda} Accounts`;
}

function subtituloConta(banco: string, moeda: string): string {
  if (banco.toLowerCase().includes('wise')) return 'Multi-currency';
  if (moeda === 'BRL') return 'Conta';
  return 'Current account';
}

function emojiMeta(nome: string): string {
  const n = nome.toLowerCase();
  if (/apartamento|casa|aluguel|moradia/.test(n)) return '🏠';
  if (/viagem|brasil|f[eé]rias|passagem/.test(n)) return '✈️';
  if (/carro|moto/.test(n)) return '🚗';
  if (/emerg[eê]ncia|reserva/.test(n)) return '🛡️';
  return '🎯';
}

const CORES_MINIATURA = ['#2E3A4D', '#1E4636', '#3A2E4D', '#46361E'];

function saudacao(nome?: string | null): string {
  const hora = new Date().getHours();
  const periodo = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const primeiro = nome?.split(' ')[0] ?? '';
  return `${periodo}, ${primeiro} 👋`;
}

function formatarDataHora(data: string): string {
  const d = new Date(data);
  return `${formatarData(data)}, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

function formatarMesAno(data: string | null): string {
  if (!data) return 'Sem prazo';
  return new Date(data).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
}

export default function OverviewScreen() {
  const { usuario, sair } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const largo = width >= 900;

  const [dados, setDados] = useState<Dashboard | null>(null);
  const [metas, setMetas] = useState<Meta[]>([]);
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [moeda, setMoeda] = useState('GBP');
  // Mês selecionado no seletor do cabeçalho — antes era só um texto
  // "Este mês" que não abria nada. Tudo abaixo deriva deste estado.
  const [mes, setMes] = useState<MesRef>(() => mesAtual());
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [larguraGrafico, setLarguraGrafico] = useState(440);
  const [sugestoesIA, setSugestoesIA] = useState<SugestoesIA | null>(null);
  const [plusAberto, setPlusAberto] = useState(false);
  // Sugestão discreta de ativar o autenticador (some se já ativado
  // ou se a pessoa dispensar).
  const [mostrarSeguranca, setMostrarSeguranca] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [{ data }, ms, ts, sug] = await Promise.all([
        api.get<Dashboard>('/users/dashboard'),
        listarMetas(),
        listarTransacoes(),
        // Sugestões da IA: calculadas no backend dos dados reais.
        // Se falhar, o card mostra estado vazio — sem número inventado.
        listarSugestoes().catch(() => null),
      ]);
      setDados(data);
      setMetas(ms);
      // Card de segurança: só se o autenticador não estiver ativado
      // e a sugestão não tiver sido dispensada neste aparelho.
      try {
        const [statusSeg, dispensado] = await Promise.all([
          authService.statusSeguranca(),
          AsyncStorage.getItem('seguranca-sugestao-dispensada'),
        ]);
        setMostrarSeguranca(!statusSeg.totpAtivado && !dispensado);
      } catch {
        setMostrarSeguranca(false);
      }
      setTransacoes(ts);
      setSugestoesIA(sug);
      const moedas = Object.keys(data.saldoTotalPorMoeda ?? {});
      setMoeda((atual) => (moedas.includes(atual) ? atual : moedas.includes('GBP') ? 'GBP' : moedas[0] ?? 'BRL'));
      setErro('');
    } catch {
      setErro('Não foi possível carregar o dashboard');
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  // ---- Tudo abaixo é derivado das transações carregadas, na moeda
  // escolhida E no mês selecionado. O saldo do mês é reconstruído do
  // saldo atual: saldo no fim do mês = saldo atual − fluxos depois do
  // fim do mês; saldo no início = saldo no fim − fluxo do mês.
  const derivado = useMemo(() => {
    const totais = dados?.saldoTotalPorMoeda ?? {};
    const saldoAtual = totais[moeda] ?? 0;
    const inicioMes = inicioDoMesRef(mes);
    const fimMes = fimDoMesRef(mes);
    const futuro = ehMesFuturo(mes);

    const naMoeda = transacoes.filter((t) => (t.account?.moeda ?? moeda) === moeda);
    const doMes = futuro
      ? []
      : naMoeda.filter((t) => {
          const d = new Date(t.data);
          return d >= inicioMes && d <= fimMes;
        });
    const receitaMes = doMes.filter((t) => t.tipo === 'income').reduce((s, t) => s + t.valorCentavos, 0);
    const despesaMes = doMes.filter((t) => t.tipo === 'expense').reduce((s, t) => s + t.valorCentavos, 0);
    const fluxoMes = receitaMes - despesaMes;

    // Fluxos depois do fim do mês selecionado (na moeda escolhida).
    const fluxoAposMes = futuro
      ? 0
      : naMoeda
          .filter((t) => new Date(t.data) > fimMes)
          .reduce((s, t) => s + (t.tipo === 'income' ? t.valorCentavos : -t.valorCentavos), 0);
    const saldoFimMes = saldoAtual - fluxoAposMes;
    const saldoInicioMes = saldoFimMes - fluxoMes;
    const variacaoPct = saldoInicioMes > 0 ? (fluxoMes / saldoInicioMes) * 100 : null;

    // Gráfico: saldo diário dentro do mês selecionado, do dia 1 até o
    // último dia com dados (hoje, no mês atual). Sem transação no mês,
    // não há pontos — o cartão mostra estado vazio, não uma linha reta.
    const ultimoDia = futuro ? 0 : ehMesAtual(mes) ? new Date().getDate() : diasNoMes(mes);
    const fluxoPorDia = new Map<number, number>();
    for (const t of doMes) {
      const dia = new Date(t.data).getDate();
      fluxoPorDia.set(dia, (fluxoPorDia.get(dia) ?? 0) + (t.tipo === 'income' ? t.valorCentavos : -t.valorCentavos));
    }
    const pontos: number[] = [];
    let acumulado = saldoInicioMes;
    for (let dia = 1; dia <= ultimoDia; dia++) {
      acumulado += fluxoPorDia.get(dia) ?? 0;
      pontos.push(acumulado);
    }

    // Gastos do mês por categoria, só despesas na moeda escolhida.
    const porCategoria = new Map<string, number>();
    for (const t of doMes) {
      if (t.tipo !== 'expense') continue;
      porCategoria.set(t.categoria, (porCategoria.get(t.categoria) ?? 0) + t.valorCentavos);
    }
    const categorias = [...porCategoria.entries()]
      .map(([categoria, totalCentavos]) => ({ categoria, totalCentavos }))
      .sort((a, b) => b.totalCentavos - a.totalCentavos);
    const totalGasto = categorias.reduce((s, c) => s + c.totalCentavos, 0);
    const top5 = categorias.slice(0, 5);
    const resto = categorias.slice(5).reduce((s, c) => s + c.totalCentavos, 0);
    if (resto > 0) top5.push({ categoria: 'Outros', totalCentavos: resto });

    // Insights: últimos 7 dias do mês selecionado vs. 7 anteriores.
    const ha7 = new Date(fimMes.getTime() - 7 * 86400000);
    const ha14 = new Date(fimMes.getTime() - 14 * 86400000);
    const gasto7 = naMoeda
      .filter((t) => t.tipo === 'expense' && new Date(t.data) > ha7 && new Date(t.data) <= fimMes)
      .reduce((s, t) => s + t.valorCentavos, 0);
    const gastoPrev7 = naMoeda
      .filter((t) => t.tipo === 'expense' && new Date(t.data) > ha14 && new Date(t.data) <= ha7)
      .reduce((s, t) => s + t.valorCentavos, 0);

    // Transações recentes DO MÊS selecionado (todas as moedas), as 5
    // mais recentes — antes vinham sempre as 5 mais recentes de todos
    // os meses, então trocar de mês não mudava nada aqui.
    const recentesDoMes = [...transacoes]
      .filter((t) => {
        if (futuro) return false;
        const d = mesDeData(t.data);
        return d.ano === mes.ano && d.mes === mes.mes;
      })
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())
      .slice(0, 5);

    return {
      saldo: saldoFimMes,
      saldoAtual,
      receitaMes,
      despesaMes,
      fluxoMes,
      variacaoPct,
      pontos,
      ultimoDia,
      categorias: top5,
      totalGasto,
      gasto7,
      gastoPrev7,
      recentesDoMes,
      futuro,
    };
  }, [dados, transacoes, moeda, mes]);

  // Sugestões da IA vêm da API (GET /ai/sugestoes), calculadas no
  // backend a partir dos dados reais — nada de insight local duplicado.

  // Meses que têm transação, para o seletor do cabeçalho.
  const mesesDisponiveis = useMemo(
    () => mesesComDados(transacoes.map((t) => t.data)),
    [transacoes],
  );

  if (carregando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={Cores.destaque} />
      </View>
    );
  }

  const totais = dados?.saldoTotalPorMoeda ?? {};
  const moedas = Object.keys(totais);
  const contas = dados?.contas ?? [];
  // Recentes do mês selecionado (derivadas da lista completa), não as
  // 5 mais recentes de todos os meses que o backend devolve.
  const recentes = derivado.recentesDoMes.length ? derivado.recentesDoMes : dados?.transacoesRecentes ?? [];
  const metasTopo = metas.slice(0, 2);

  // ---- Gráfico de evolução do mês (saldo diário) e donut de gastos.
  // O gráfico fica centralizado no cartão: a área do gráfico tem largura
  // máxima e margens iguais dos dois lados, com os rótulos de início e
  // fim do mês centralizados embaixo.
  const alturaGrafico = 130;
  const minP = derivado.pontos.length ? Math.min(...derivado.pontos) : 0;
  const maxP = derivado.pontos.length ? Math.max(...derivado.pontos) : 1;
  const faixa = maxP - minP || 1;
  const xy = derivado.pontos.map((v, i) => ({
    x: 12 + (i / Math.max(derivado.pontos.length - 1, 1)) * (larguraGrafico - 24),
    y: alturaGrafico - 16 - ((v - minP) / faixa) * (alturaGrafico - 36),
  }));
  const caminho = xy.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const caminhoArea =
    xy.length > 1
      ? `${caminho} L${xy[xy.length - 1].x.toFixed(1)},${alturaGrafico - 8} L${xy[0].x.toFixed(1)},${alturaGrafico - 8} Z`
      : '';
  const nomeMesCurto = new Date(mes.ano, mes.mes, 1)
    .toLocaleDateString('pt-BR', { month: 'short' })
    .replace('.', '');
  const rotuloInicioGrafico = derivado.pontos.length ? `1 ${nomeMesCurto}` : '';
  const rotuloFimGrafico = derivado.pontos.length ? `${derivado.ultimoDia} ${nomeMesCurto}` : '';

  const RAIO_DONUT = 54;
  const CIRC = 2 * Math.PI * RAIO_DONUT;
  let acumuladoDonut = 0;
  const fatias = derivado.categorias.map((c) => {
    const fracao = derivado.totalGasto > 0 ? c.totalCentavos / derivado.totalGasto : 0;
    const fatia = { ...c, fracao, inicio: acumuladoDonut };
    acumuladoDonut += fracao;
    return fatia;
  });

  const variacao = derivado.variacaoPct;
  const variacaoTexto = derivado.futuro
    ? 'Mês futuro — sem dados ainda'
    : derivado.fluxoMes === 0
      ? `Sem movimentação em ${rotuloMes(mes)}`
      : `${derivado.fluxoMes >= 0 ? '↑' : '↓'} ${formatarCentavos(Math.abs(derivado.fluxoMes), moeda)}${variacao !== null ? ` (${variacao >= 0 ? '+' : ''}${variacao.toFixed(1).replace('.', ',')}%)` : ''} desde o início de ${rotuloMes(mes)}`;

  return (
    <ScrollView
      style={estilos.container}
      contentContainerStyle={{ padding: 20, maxWidth: 1120, alignSelf: 'center', width: '100%' }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={carregar} tintColor={Cores.destaque} />}>
      {/* Cabeçalho: saudação + botão escuro + avatar + seletor de mês.
          O seletor troca o mês do Dashboard inteiro (saldo, gráfico,
          gastos, recentes e insights). */}
      <View style={estilos.cabecalho}>
        <View style={{ flex: 1 }}>
          <Text style={estilos.saudacao}>{saudacao(usuario?.nome)}</Text>
          <Text style={estilos.legenda}>o que está acontecendo com suas finanças hoje</Text>
        </View>
        <View style={estilos.cabecalhoDireita}>
          <View style={estilos.cabecalhoBotoes}>
            <TouchableOpacity style={estilos.botaoVincular} onPress={() => router.push('/contas')}>
              <Text style={estilos.botaoVincularTexto}>+ Vincular conta</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={estilos.avatarTopo}
              onPress={() => router.push('/seguranca' as never)}
              accessibilityLabel="Configurações e segurança">
              <Text style={estilos.avatarTopoLetra}>⚙️</Text>
            </TouchableOpacity>
            <TouchableOpacity style={estilos.avatarTopo} onPress={sair} accessibilityLabel="Sair">
              <Text style={estilos.avatarTopoLetra}>{(usuario?.nome ?? 'U').charAt(0).toUpperCase()}</Text>
            </TouchableOpacity>
          </View>
          <View style={estilos.cabecalhoPill}>
            <SeletorMes mes={mes} onChange={setMes} mesesDisponiveis={mesesDisponiveis} />
            <TouchableOpacity onPress={sair}>
              <Text style={estilos.sair}>Sair</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      {mostrarSeguranca ? (
        <View style={estilos.cardSeguranca}>
          <View style={{ flex: 1 }}>
            <Text style={estilos.cardSegurancaTitulo}>Mais segurança para sua conta</Text>
            <Text style={estilos.cardSegurancaTexto}>
              Ative a verificação em duas etapas pelo Google Authenticator e proteja seu login.
            </Text>
          </View>
          <TouchableOpacity
            style={estilos.botaoSeguranca}
            onPress={() => router.push('/seguranca' as never)}>
            <Text style={estilos.botaoSegurancaTexto}>Ativar agora</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={async () => {
              setMostrarSeguranca(false);
              await AsyncStorage.setItem('seguranca-sugestao-dispensada', '1');
            }}>
            <Text style={estilos.agoraNao}>Agora não</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Linha 1: patrimônio / metas / insights */}
      <View style={[estilos.linhaCards, !largo && estilos.coluna]}>
        <View style={[estilos.card, { flex: largo ? 2.2 : 1 }]}>
          <View style={estilos.patrimonioTopo}>
            <View style={{ flex: 1 }}>
              <Text style={estilos.cardTitulo}>Patrimônio líquido total</Text>
              <Text style={estilos.saldo}>{formatarCentavos(derivado.saldo, moeda)}</Text>
              <Text style={estilos.patrimonioSubtitulo}>
                Saldo em {moeda} · {rotuloMes(mes)}
              </Text>
            </View>
            <View
              style={[
                estilos.variacaoChip,
                derivado.fluxoMes < 0
                  ? { backgroundColor: `${Cores.perigo}22` }
                  : { backgroundColor: `${Cores.destaque}22` },
              ]}>
              <Text style={[estilos.variacao, derivado.fluxoMes < 0 && { color: Cores.perigo }]}>
                {variacaoTexto}
              </Text>
            </View>
          </View>
          {/* Gráfico centralizado no cartão: área com largura máxima e
              margens iguais, rótulos de início/fim do mês embaixo. */}
          <View style={estilos.graficoArea}>
            <View
              style={estilos.grafico}
              onLayout={(e) => setLarguraGrafico(Math.max(Math.min(e.nativeEvent.layout.width, 560), 200))}>
              {derivado.pontos.length > 1 ? (
                <>
                  {[0.25, 0.5, 0.75].map((f) => (
                    <View key={f} style={[estilos.grade, { top: alturaGrafico * f }]} />
                  ))}
                  <Svg width={larguraGrafico} height={alturaGrafico}>
                    <Defs>
                      <LinearGradient id="areaPatrimonio" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={Cores.destaque} stopOpacity={0.25} />
                        <Stop offset="1" stopColor={Cores.destaque} stopOpacity={0} />
                      </LinearGradient>
                    </Defs>
                    <Path d={caminhoArea} fill="url(#areaPatrimonio)" />
                    <Path d={caminho} stroke={Cores.destaque} strokeWidth={2} fill="none" />
                    <Circle cx={xy[0].x} cy={xy[0].y} r={3.5} fill={Cores.destaque} />
                    <Circle
                      cx={xy[xy.length - 1].x}
                      cy={xy[xy.length - 1].y}
                      r={4}
                      fill={Cores.destaque}
                      stroke={Cores.card}
                      strokeWidth={2}
                    />
                  </Svg>
                  <View style={estilos.graficoEixo}>
                    <Text style={estilos.graficoEixoTexto}>{rotuloInicioGrafico}</Text>
                    <Text style={estilos.graficoLegenda}>Evolução em {rotuloMes(mes)} · {moeda}</Text>
                    <Text style={estilos.graficoEixoTexto}>{rotuloFimGrafico}</Text>
                  </View>
                </>
              ) : (
                <View style={estilos.graficoVazio}>
                  <Text style={estilos.vazio}>
                    Sem movimentação em {rotuloMes(mes)} em {moeda}
                  </Text>
                  <Text style={estilos.graficoLegenda}>Nada para desenhar neste mês — sem números inventados.</Text>
                </View>
              )}
            </View>
          </View>
          <View style={estilos.chips}>
            {moedas.map((m) => (
              <TouchableOpacity
                key={m}
                style={[estilos.chip, moeda === m && estilos.chipAtivo]}
                onPress={() => setMoeda(m)}>
                <Text style={estilos.chipBandeira}>{bandeiraMoeda(m)}</Text>
                <Text style={estilos.chipMoeda}>{rotuloMoeda(m)}</Text>
                <Text style={estilos.chipValor}>{formatarCentavos(totais[m], m)}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={[estilos.chip, estilos.chipMais]} onPress={() => router.push('/contas')}>
              <Text style={estilos.chipMaisTexto}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[estilos.card, { flex: largo ? 1.15 : 1 }]}>
          <View style={estilos.cardCabecalho}>
            <Text style={estilos.cardTituloForte}>Metas</Text>
            <Link href="/metas" style={estilos.verTudo}>
              See all
            </Link>
          </View>
          {metasTopo.length ? (
            metasTopo.map((meta, i) => {
              const progresso = meta.alvoCentavos > 0 ? Math.min(meta.atualCentavos / meta.alvoCentavos, 1) : 0;
              return (
                <View key={meta.id} style={estilos.metaLinha}>
                  <View style={[estilos.metaMiniatura, { backgroundColor: CORES_MINIATURA[i % CORES_MINIATURA.length] }]}>
                    <Text style={estilos.metaEmoji}>{emojiMeta(meta.nome)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={estilos.metaTopo}>
                      <Text style={estilos.metaNome}>{meta.nome}</Text>
                      <Text style={estilos.metaPrazo}>{formatarMesAno(meta.prazo)}</Text>
                    </View>
                    <Text style={estilos.metaValores}>
                      {formatarCentavos(meta.atualCentavos, meta.moeda)} / {formatarCentavos(meta.alvoCentavos, meta.moeda)}
                    </Text>
                    <View style={estilos.barraFundo}>
                      <View style={[estilos.barraPreenchida, { width: `${Math.round(progresso * 100)}%` }]} />
                    </View>
                    <Text style={estilos.metaPct}>{Math.round(progresso * 100)}%</Text>
                  </View>
                </View>
              );
            })
          ) : (
            <Text style={estilos.vazio}>Nenhuma meta ainda</Text>
          )}
        </View>

        <View style={[estilos.card, { flex: largo ? 1.05 : 1 }]}>
          <View style={estilos.cardCabecalho}>
            <Text style={estilos.cardTituloForte}>Sugestões da IA</Text>
            {sugestoesIA?.plano === 'plus' ? <Text style={estilos.seloPlus}>Plus</Text> : null}
          </View>
          {sugestoesIA?.sugestoes.length ? (
            sugestoesIA.sugestoes.map((sug) => (
              <View key={sug.id} style={estilos.insight}>
                <View style={[estilos.insightPonto, { backgroundColor: Cores.cardAlt }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[estilos.insightTitulo, { color: Cores.destaque }]}>{sug.titulo}</Text>
                  <Text style={estilos.insightTexto}>{sug.texto}</Text>
                  <Text style={estilos.insightBase}>{sug.base}</Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={estilos.vazio}>Sem dados suficientes para sugestões ainda</Text>
          )}
          {sugestoesIA && sugestoesIA.bloqueadas > 0 ? (
            <TouchableOpacity onPress={() => setPlusAberto(true)}>
              <Text style={estilos.linkMenta}>
                + {sugestoesIA.bloqueadas} sugestões personalizadas no Plus
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Linha 2: contas / análise de gastos / transações recentes */}
      <View style={[estilos.linhaCards, !largo && estilos.coluna]}>
        <View style={[estilos.card, { flex: largo ? 1 : 1 }]}>
          <View style={estilos.cardCabecalho}>
            <Text style={estilos.cardTituloForte}>Contas</Text>
            <Link href="/contas" style={estilos.verTudo}>
              See all
            </Link>
          </View>
          {contas.length ? (
            contas.map((c) => (
              <View key={c.id} style={estilos.linhaConta}>
                <View style={[estilos.iconeConta, { backgroundColor: corConta(c.banco) }]} />
                <View style={{ flex: 1 }}>
                  <Text style={estilos.linhaTitulo}>{c.banco}</Text>
                  <Text style={estilos.legenda}>{subtituloConta(c.banco, c.moeda)}</Text>
                </View>
                <Text style={estilos.linhaValor}>{formatarCentavos(c.saldoCentavos, c.moeda)}</Text>
              </View>
            ))
          ) : (
            <Text style={estilos.vazio}>Nenhuma conta vinculada ainda</Text>
          )}
          <TouchableOpacity onPress={() => router.push('/contas')}>
            <Text style={estilos.linkMenta}>+ Vincular outra conta</Text>
          </TouchableOpacity>
        </View>

        <View style={[estilos.card, { flex: largo ? 1.5 : 1 }]}>
          <View style={estilos.cardCabecalho}>
            <Text style={estilos.cardTituloForte}>Análise de gastos</Text>
            <SeletorMes mes={mes} onChange={setMes} mesesDisponiveis={mesesDisponiveis} />
          </View>
          {derivado.totalGasto > 0 ? (
            <View style={estilos.gastosCorpo}>
              <View style={estilos.donutWrap}>
                <Svg width={140} height={140} viewBox="0 0 140 140">
                  <G rotation={-90} origin="70, 70">
                    <Circle cx={70} cy={70} r={RAIO_DONUT} stroke={Cores.borda} strokeWidth={18} fill="none" />
                    {fatias.map((f) => (
                      <Circle
                        key={f.categoria}
                        cx={70}
                        cy={70}
                        r={RAIO_DONUT}
                        stroke={corCategoria(f.categoria)}
                        strokeWidth={18}
                        fill="none"
                        strokeDasharray={`${Math.max(f.fracao * CIRC - 2, 0)} ${CIRC}`}
                        strokeDashoffset={-f.inicio * CIRC}
                      />
                    ))}
                  </G>
                </Svg>
                <View style={estilos.donutCentro}>
                  <Text style={estilos.donutValor}>{formatarCentavos(derivado.totalGasto, moeda)}</Text>
                  <Text style={estilos.donutLegenda}>Total gasto</Text>
                </View>
              </View>
              <View style={estilos.legendaGastos}>
                {fatias.map((f) => (
                  <View key={f.categoria} style={estilos.linhaCategoria}>
                    <View style={[estilos.ponto, { backgroundColor: corCategoria(f.categoria) }]} />
                    <Text style={[estilos.linhaTitulo, { flex: 1 }]}>{f.categoria}</Text>
                    <Text style={estilos.linhaValor}>{formatarCentavos(f.totalCentavos, moeda)}</Text>
                    <Text style={estilos.percentual}>{`${Math.round(f.fracao * 1000) / 10}%`}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Text style={estilos.vazio}>Sem gastos em {rotuloMes(mes)} em {moeda}</Text>
          )}
          <Link href="/transacoes" style={estilos.linkMentaCentro}>
            Ver relatório completo
          </Link>
        </View>

        <View style={[estilos.card, { flex: largo ? 1.45 : 1 }]}>
          <View style={estilos.cardCabecalho}>
            <Text style={estilos.cardTituloForte}>Transações recentes</Text>
            <Link href="/transacoes" style={estilos.verTudo}>
              See all
            </Link>
          </View>
          {recentes.length ? (
            recentes.map((t) => (
              <View key={t.id} style={estilos.linha}>
                <View style={estilos.avatar}>
                  <Text style={estilos.avatarLetra}>{(t.descricao ?? '?').charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.linhaTitulo}>{t.descricao ?? 'Sem descrição'}</Text>
                  <Text style={estilos.legenda}>
                    {t.categoria} · {formatarDataHora(t.data)}
                  </Text>
                </View>
                <Text
                  style={{
                    color: t.tipo === 'income' ? Cores.destaque : Cores.perigo,
                    fontFamily: Fontes.semibold,
                    fontSize: 15,
                  }}>
                  {t.tipo === 'income' ? '+' : '-'}
                  {formatarCentavos(t.valorCentavos)}
                </Text>
              </View>
            ))
          ) : (
            <Text style={estilos.vazio}>Nenhuma transação em {rotuloMes(mes)}</Text>
          )}
          <Link href="/transacoes" style={estilos.linkMentaCentro}>
            Ver todas as transações
          </Link>
        </View>
      </View>
      <PlusModal visivel={plusAberto} onFechar={() => setPlusAberto(false)} />
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo },
  cabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 8, marginBottom: 20, gap: 12 },
  cabecalhoDireita: { alignItems: 'flex-end', gap: 10 },
  cabecalhoBotoes: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cabecalhoPill: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  saudacao: { color: Cores.texto, fontSize: 24, fontFamily: Fontes.bold },
  legenda: { color: Cores.textoSuave, fontSize: 13, marginTop: 2, fontFamily: Fontes.regular },
  botaoVincular: { backgroundColor: Cores.cardAlt, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  botaoVincularTexto: { color: Cores.texto, fontSize: 13, fontFamily: Fontes.media },
  avatarTopo: { width: 40, height: 40, borderRadius: 20, backgroundColor: Cores.avatar, alignItems: 'center', justifyContent: 'center' },
  avatarTopoLetra: { color: Cores.texto, fontSize: 16, fontFamily: Fontes.semibold },
  sair: { color: Cores.perigo, fontSize: 13, fontFamily: Fontes.regular },
  erro: { color: Cores.perigo, marginBottom: 12, fontFamily: Fontes.regular },
  cardSeguranca: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: Cores.card, borderWidth: 1, borderColor: Cores.borda, borderRadius: 14, padding: 16, marginBottom: 16 },
  cardSegurancaTitulo: { color: Cores.texto, fontSize: 14, fontFamily: Fontes.semibold },
  cardSegurancaTexto: { color: Cores.textoSuave, fontSize: 12, fontFamily: Fontes.regular, marginTop: 3, lineHeight: 17 },
  botaoSeguranca: { backgroundColor: Cores.destaque, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  botaoSegurancaTexto: { color: '#0A0A0F', fontSize: 13, fontFamily: Fontes.bold },
  agoraNao: { color: Cores.textoSecundario, fontSize: 13, fontFamily: Fontes.regular },
  linhaCards: { flexDirection: 'row', gap: 16, marginBottom: 16, alignItems: 'stretch' },
  coluna: { flexDirection: 'column' },
  card: { backgroundColor: Cores.card, borderRadius: 14, padding: 20 },
  cardCabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  cardTitulo: { color: Cores.textoSuave, fontSize: 14, fontFamily: Fontes.media },
  cardTituloForte: { color: Cores.texto, fontSize: 14, fontFamily: Fontes.semibold },
  verTudo: { color: Cores.destaque, fontSize: 12, fontFamily: Fontes.media },
  saldo: { color: Cores.texto, fontSize: 42, fontFamily: Fontes.bold, marginTop: 6 },
  patrimonioTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  patrimonioSubtitulo: { color: Cores.textoSecundario, fontSize: 12, fontFamily: Fontes.regular, marginTop: 4, textTransform: 'capitalize' },
  variacaoChip: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, maxWidth: 220 },
  variacao: { color: Cores.destaque, fontSize: 12, fontFamily: Fontes.media, textAlign: 'center', lineHeight: 16 },
  // O gráfico é centralizado: a área ocupa a largura do cartão e o
  // conteúdo tem largura máxima com margens iguais dos dois lados.
  graficoArea: { alignItems: 'center', marginTop: 16 },
  grafico: { position: 'relative', width: '100%', maxWidth: 560, alignItems: 'center' },
  grade: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: Cores.borda },
  graficoEixo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginTop: 8 },
  graficoEixoTexto: { color: Cores.textoSecundario, fontSize: 11, fontFamily: Fontes.regular },
  graficoLegenda: { color: Cores.textoSecundario, fontSize: 11, fontFamily: Fontes.regular, textAlign: 'center' },
  graficoVazio: { minHeight: 130, alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  chip: { backgroundColor: Cores.chip, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, minWidth: 84 },
  chipAtivo: { borderWidth: 1, borderColor: Cores.destaque },
  chipBandeira: { fontSize: 12 },
  chipMoeda: { color: Cores.textoSecundario, fontSize: 8, fontFamily: Fontes.regular, marginTop: 2 },
  chipValor: { color: Cores.texto, fontSize: 10, fontFamily: Fontes.semibold, marginTop: 2 },
  chipMais: { minWidth: 36, alignItems: 'center', justifyContent: 'center' },
  chipMaisTexto: { color: Cores.textoSuave, fontSize: 16, fontFamily: Fontes.regular },
  metaLinha: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  metaMiniatura: { width: 52, height: 52, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  metaEmoji: { fontSize: 22 },
  metaTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  metaNome: { color: Cores.texto, fontSize: 14, fontFamily: Fontes.semibold, flex: 1 },
  metaPrazo: { color: Cores.destaque, fontSize: 10, fontFamily: Fontes.semibold },
  metaValores: { color: Cores.textoSuave, fontSize: 12, fontFamily: Fontes.regular, marginTop: 2 },
  barraFundo: { height: 4, borderRadius: 2, backgroundColor: Cores.bordaClara, marginTop: 8, overflow: 'hidden' },
  barraPreenchida: { height: 4, backgroundColor: Cores.destaque },
  metaPct: { color: Cores.destaque, fontSize: 12, fontFamily: Fontes.semibold, marginTop: 4, textAlign: 'right' },
  insight: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  insightPonto: { width: 36, height: 36, borderRadius: 18 },
  insightTopo: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  insightTitulo: { fontSize: 13, fontFamily: Fontes.semibold },
  insightTempo: { color: Cores.textoSecundario, fontSize: 11, fontFamily: Fontes.regular },
  insightBase: { color: Cores.textoSecundario, fontSize: 11, fontFamily: Fontes.regular, marginTop: 4, lineHeight: 15 },
  seloPlus: { color: '#0A0A0F', backgroundColor: Cores.destaque, fontSize: 11, fontFamily: Fontes.bold, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  insightTexto: { color: Cores.textoSuave, fontSize: 12, fontFamily: Fontes.regular, marginTop: 2, lineHeight: 17 },
  linhaConta: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  iconeConta: { width: 36, height: 36, borderRadius: 18, marginRight: 12 },
  linha: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  avatar: { width: 40, height: 40, borderRadius: 8, backgroundColor: Cores.cardAlt, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarLetra: { color: Cores.texto, fontSize: 16, fontFamily: Fontes.semibold },
  linhaTitulo: { color: Cores.texto, fontSize: 15, fontFamily: Fontes.regular },
  linhaValor: { color: Cores.texto, fontSize: 15, fontFamily: Fontes.semibold },
  linhaCategoria: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  ponto: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  percentual: { color: Cores.textoSecundario, fontSize: 12, fontFamily: Fontes.regular, width: 44, textAlign: 'right' },
  gastosCorpo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  donutWrap: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  donutCentro: { position: 'absolute', alignItems: 'center' },
  donutValor: { color: Cores.texto, fontSize: 14, fontFamily: Fontes.semibold },
  donutLegenda: { color: Cores.textoSecundario, fontSize: 11, fontFamily: Fontes.regular },
  legendaGastos: { flex: 1 },
  linkMenta: { color: Cores.destaque, fontSize: 12, fontFamily: Fontes.media, marginTop: 8 },
  linkMentaCentro: { color: Cores.destaque, fontSize: 12, fontFamily: Fontes.media, textAlign: 'center', marginTop: 12 },
  vazio: { color: Cores.textoSecundario, textAlign: 'center', paddingVertical: 16, fontFamily: Fontes.regular },
});
