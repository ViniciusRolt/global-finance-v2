import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import api from '@/services/api';
import { resumoMes } from '@/services/transactions';
import { useAuth } from '@/context/auth-context';
import { bandeiraMoeda, Cores, corCategoria, Fontes } from '@/constants/cores';
import { formatarCentavos, formatarData } from '@/lib/formatar';

interface Dashboard {
  saldoTotalPorMoeda: Record<string, number>;
  saldoTotalGBP: number;
  contas: { id: string; banco: string; moeda: string; saldoCentavos: number }[];
  transacoesRecentes: { id: string; valorCentavos: number; categoria: string; descricao: string | null; data: string; tipo: string }[];
  transacoesPorCategoria: { categoria: string; totalCentavos: number }[];
}

// Cor do ícone redondo de cada conta, como na lista "Contas" do Figma.
const COR_CONTA: Record<string, string> = {
  monzo: '#E58033',
  barclays: '#004DB2',
  nubank: '#801ACC',
  wise: '#1AB280',
  inter: '#E55933',
};

function corConta(banco: string): string {
  const chave = banco.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
  return COR_CONTA[chave] ?? '#4D6699';
}

function saudacao(nome?: string | null): string {
  const hora = new Date().getHours();
  const periodo = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const primeiro = nome?.split(' ')[0] ?? '';
  return `${periodo}, ${primeiro} 👋`;
}

export default function OverviewScreen() {
  const { usuario, sair } = useAuth();
  const router = useRouter();
  const [dados, setDados] = useState<Dashboard | null>(null);
  const [resumo, setResumo] = useState<{ receitaCentavos: number; despesaCentavos: number } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    try {
      const [{ data }, r] = await Promise.all([api.get<Dashboard>('/users/dashboard'), resumoMes()]);
      setDados(data);
      setResumo(r);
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

  if (carregando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={Cores.destaque} />
      </View>
    );
  }

  const totais = dados?.saldoTotalPorMoeda ?? {};
  const totalGasto = (dados?.transacoesPorCategoria ?? []).reduce((s, c) => s + c.totalCentavos, 0);

  return (
    <ScrollView
      style={estilos.container}
      contentContainerStyle={{ padding: 20 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={carregar} tintColor={Cores.destaque} />}>
      <View style={estilos.cabecalho}>
        <View style={{ flex: 1 }}>
          <Text style={estilos.saudacao}>{saudacao(usuario?.nome)}</Text>
          <Text style={estilos.legenda}>o que está acontecendo com suas finanças hoje</Text>
        </View>
        <TouchableOpacity style={estilos.botaoVincular} onPress={() => router.push('/contas')}>
          <Text style={estilos.botaoVincularTexto}>+ Vincular conta</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={sair}>
          <Text style={estilos.sair}>Sair</Text>
        </TouchableOpacity>
      </View>

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <View style={estilos.cardDestaque}>
        <Text style={estilos.cardTitulo}>Saldo por moeda</Text>
        {Object.keys(totais).length ? (
          Object.entries(totais).map(([moeda, centavos]) => (
            <Text key={moeda} style={estilos.saldo}>
              {formatarCentavos(centavos, moeda)}
            </Text>
          ))
        ) : (
          <Text style={estilos.saldo}>{formatarCentavos(0, 'BRL')}</Text>
        )}
        <View style={estilos.chips}>
          {Object.entries(totais).map(([moeda, centavos]) => (
            <View key={moeda} style={estilos.chip}>
              <Text style={estilos.chipBandeira}>{bandeiraMoeda(moeda)}</Text>
              <Text style={estilos.chipMoeda}>{moeda}</Text>
              <Text style={estilos.chipValor}>{formatarCentavos(centavos, moeda)}</Text>
            </View>
          ))}
        </View>
        {resumo ? (
          <Text style={estilos.resumoMes}>
            ↑ Este mês: +{formatarCentavos(resumo.receitaCentavos, 'BRL')} · −{formatarCentavos(resumo.despesaCentavos, 'BRL')}
          </Text>
        ) : null}
      </View>

      <View style={estilos.card}>
        <View style={estilos.cardCabecalho}>
          <Text style={estilos.cardTitulo}>Contas</Text>
          <Link href="/contas" style={estilos.verTudo}>
            See all
          </Link>
        </View>
        {dados?.contas?.length ? (
          dados.contas.map((c) => (
            <View key={c.id} style={estilos.linhaConta}>
              <View style={[estilos.iconeConta, { backgroundColor: corConta(c.banco) }]} />
              <View style={{ flex: 1 }}>
                <Text style={estilos.linhaTitulo}>{c.banco}</Text>
                <Text style={estilos.legenda}>{c.moeda}</Text>
              </View>
              <Text style={estilos.linhaValor}>{formatarCentavos(c.saldoCentavos, c.moeda)}</Text>
            </View>
          ))
        ) : (
          <Text style={estilos.vazio}>Nenhuma conta vinculada ainda</Text>
        )}
      </View>

      <View style={estilos.card}>
        <View style={estilos.cardCabecalho}>
          <Text style={estilos.cardTitulo}>Análise de gastos</Text>
          <Text style={estilos.legenda}>Este mês</Text>
        </View>
        {dados?.transacoesPorCategoria?.length ? (
          dados.transacoesPorCategoria.map((c) => (
            <View key={c.categoria} style={estilos.linhaCategoria}>
              <View style={[estilos.ponto, { backgroundColor: corCategoria(c.categoria) }]} />
              <Text style={[estilos.linhaTitulo, { flex: 1 }]}>{c.categoria}</Text>
              <Text style={estilos.linhaValor}>{formatarCentavos(c.totalCentavos)}</Text>
              <Text style={estilos.percentual}>
                {totalGasto ? `${Math.round((c.totalCentavos / totalGasto) * 1000) / 10}%` : '—'}
              </Text>
            </View>
          ))
        ) : (
          <Text style={estilos.vazio}>Sem dados neste mês</Text>
        )}
      </View>

      <View style={estilos.card}>
        <View style={estilos.cardCabecalho}>
          <Text style={estilos.cardTitulo}>Transações recentes</Text>
          <Link href="/transacoes" style={estilos.verTudo}>
            See all
          </Link>
        </View>
        {dados?.transacoesRecentes?.length ? (
          dados.transacoesRecentes.map((t) => (
            <View key={t.id} style={estilos.linha}>
              <View style={estilos.avatar}>
                <Text style={estilos.avatarLetra}>{(t.descricao ?? '?').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={estilos.linhaTitulo}>{t.descricao ?? 'Sem descrição'}</Text>
                <Text style={estilos.legenda}>
                  {t.categoria} · {formatarData(t.data)}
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
          <Text style={estilos.vazio}>Nenhuma transação ainda</Text>
        )}
        <Link href="/transacoes" style={estilos.verTodas}>
          Ver todas as transações
        </Link>
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo },
  cabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 20, gap: 12 },
  saudacao: { color: Cores.texto, fontSize: 24, fontFamily: Fontes.bold },
  legenda: { color: Cores.textoSuave, fontSize: 13, marginTop: 2, fontFamily: Fontes.regular },
  botaoVincular: { backgroundColor: Cores.cardAlt, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  botaoVincularTexto: { color: Cores.texto, fontSize: 13, fontFamily: Fontes.media },
  sair: { color: Cores.perigo, fontSize: 14, fontFamily: Fontes.regular },
  erro: { color: Cores.perigo, marginBottom: 12, fontFamily: Fontes.regular },
  cardDestaque: { backgroundColor: Cores.card, borderRadius: 14, padding: 20, marginBottom: 16 },
  card: { backgroundColor: Cores.card, borderRadius: 14, padding: 20, marginBottom: 16 },
  cardCabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  cardTitulo: { color: Cores.textoSuave, fontSize: 14, fontFamily: Fontes.media },
  verTudo: { color: Cores.destaque, fontSize: 12, fontFamily: Fontes.media },
  verTodas: { color: Cores.destaque, fontSize: 12, fontFamily: Fontes.media, textAlign: 'center', marginTop: 12 },
  saldo: { color: Cores.texto, fontSize: 42, fontFamily: Fontes.bold, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  chip: { backgroundColor: Cores.chip, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, minWidth: 84 },
  chipBandeira: { fontSize: 12 },
  chipMoeda: { color: Cores.textoSecundario, fontSize: 8, fontFamily: Fontes.regular, marginTop: 2 },
  chipValor: { color: Cores.texto, fontSize: 10, fontFamily: Fontes.semibold, marginTop: 2 },
  resumoMes: { color: Cores.destaque, fontSize: 12, fontFamily: Fontes.media, marginTop: 16 },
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
  vazio: { color: Cores.textoSecundario, textAlign: 'center', paddingVertical: 16, fontFamily: Fontes.regular },
});
