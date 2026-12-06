import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Cores, Fontes } from '@/constants/cores';
import { formatarCentavos, reaisParaCentavos } from '@/lib/formatar';
import { aportar, criarMeta, listarMetas, removerMeta, type Meta } from '@/services/goals';

export default function MetasScreen() {
  const [metas, setMetas] = useState<Meta[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [nome, setNome] = useState('');
  const [alvo, setAlvo] = useState('');
  const [prazo, setPrazo] = useState('');
  const [aporteValor, setAporteValor] = useState('');
  const [aporteId, setAporteId] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      setMetas(await listarMetas());
      setErro('');
    } catch {
      setErro('Não foi possível carregar as metas');
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  async function criar() {
    if (!nome.trim() || !alvo.trim()) return setErro('Informe o nome e o valor alvo');
    setErro('');
    setOk('');
    try {
      await criarMeta({ nome: nome.trim(), alvoCentavos: reaisParaCentavos(alvo), prazo: prazo.trim() || undefined });
      setNome('');
      setAlvo('');
      setPrazo('');
      setOk('Meta criada');
      await carregar();
    } catch {
      setErro('Não foi possível criar a meta');
    }
  }

  async function fazerAporte(id: string) {
    if (!aporteValor.trim()) return setErro('Informe o valor do aporte');
    try {
      await aportar(id, reaisParaCentavos(aporteValor));
      setAporteValor('');
      setAporteId(null);
      setOk('Aporte registrado');
      await carregar();
    } catch {
      setErro('Não foi possível registrar o aporte');
    }
  }

  if (carregando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={Cores.destaque} />
      </View>
    );
  }

  const ativas = metas.filter((m) => (m.progresso ?? 0) < 100);
  const concluidas = metas.filter((m) => (m.progresso ?? 0) >= 100);
  const totalReservado = metas.reduce((s, m) => s + m.atualCentavos, 0);

  return (
    <View style={estilos.container}>
      <Text style={estilos.titulo}>Suas metas</Text>
      <Text style={estilos.subtitulo}>acompanhe seu progresso financeiro</Text>

      <View style={estilos.estatisticas}>
        <View style={estilos.estatistica}>
          <Text style={estilos.estatisticaValor}>{ativas.length}</Text>
          <Text style={estilos.estatisticaRotulo}>Metas ativas</Text>
        </View>
        <View style={estilos.estatistica}>
          <Text style={[estilos.estatisticaValor, { color: Cores.destaque }]}>{concluidas.length}</Text>
          <Text style={estilos.estatisticaRotulo}>Metas concluídas</Text>
        </View>
        <View style={estilos.estatistica}>
          <Text style={estilos.estatisticaValor}>{formatarCentavos(totalReservado)}</Text>
          <Text style={estilos.estatisticaRotulo}>Total reservado</Text>
        </View>
      </View>

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      {ok ? <Text style={estilos.ok}>{ok}</Text> : null}
      <FlatList
        data={metas}
        keyExtractor={(m) => m.id}
        ListEmptyComponent={<Text style={estilos.vazio}>Nenhuma meta ainda — crie a primeira abaixo</Text>}
        ListFooterComponent={
          <View style={estilos.form}>
            <Text style={estilos.secao}>Nova meta</Text>
            <TextInput style={estilos.input} placeholder="Nome (ex.: Reserva de emergência)" placeholderTextColor={Cores.textoSecundario} value={nome} onChangeText={setNome} />
            <TextInput style={estilos.input} placeholder="Valor alvo (ex.: 5000,00)" placeholderTextColor={Cores.textoSecundario} value={alvo} onChangeText={setAlvo} keyboardType="decimal-pad" />
            <TextInput style={estilos.input} placeholder="Prazo (opcional, ex.: 2027-06-30)" placeholderTextColor={Cores.textoSecundario} value={prazo} onChangeText={setPrazo} />
            <TouchableOpacity style={estilos.botao} onPress={criar}>
              <Text style={estilos.botaoTexto}>Criar meta</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={estilos.meta}>
            <View style={estilos.metaTopo}>
              <View style={[estilos.metaIcone, { backgroundColor: ['#334059', '#264D40', '#581313', '#6F5317'][index % 4] }]} />
              <View style={{ flex: 1 }}>
                <Text style={estilos.nome}>{item.nome}</Text>
                <Text style={estilos.legenda}>
                  {item.prazo ? `até ${new Date(item.prazo).toLocaleDateString('pt-BR')}` : 'sem prazo'}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={estilos.metaAtual}>{formatarCentavos(item.atualCentavos)}</Text>
                <Text style={estilos.legenda}>de {formatarCentavos(item.alvoCentavos)}</Text>
              </View>
            </View>
            <View style={estilos.barraFundo}>
              <View style={[estilos.barra, { width: `${item.progresso ?? 0}%` }]} />
            </View>
            <Text style={estilos.percentual}>{item.progresso ?? 0}%</Text>
            <Text style={estilos.legenda}>
              faltam {formatarCentavos(item.faltamCentavos ?? 0)}
            </Text>
            <View style={estilos.metaAcoes}>
              {aporteId === item.id ? (
                <View style={{ flex: 1 }}>
                  <TextInput
                    style={estilos.input}
                    placeholder="Valor do aporte (ex.: 100,00)"
                    placeholderTextColor={Cores.textoSecundario}
                    value={aporteValor}
                    onChangeText={setAporteValor}
                    keyboardType="decimal-pad"
                  />
                  <TouchableOpacity style={estilos.botao} onPress={() => fazerAporte(item.id)}>
                    <Text style={estilos.botaoTexto}>Confirmar aporte</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={[estilos.botao, { flex: 1 }]} onPress={() => setAporteId(item.id)}>
                  <Text style={estilos.botaoTexto}>Aportar</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={async () => {
                  await removerMeta(item.id);
                  await carregar();
                }}>
                <Text style={estilos.remover}>Excluir</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo, padding: 20 },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo },
  titulo: { color: Cores.texto, fontSize: 24, fontFamily: Fontes.bold, marginTop: 24, marginBottom: 4 },
  subtitulo: { color: Cores.textoSuave, fontSize: 13, fontFamily: Fontes.regular, marginBottom: 16 },
  estatisticas: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  estatistica: { flex: 1, backgroundColor: Cores.cardAlt, borderRadius: 8, padding: 14, alignItems: 'center' },
  estatisticaValor: { color: Cores.texto, fontSize: 18, fontFamily: Fontes.semibold },
  estatisticaRotulo: { color: Cores.textoSecundario, fontSize: 12, fontFamily: Fontes.regular, marginTop: 4, textAlign: 'center' },
  erro: { color: Cores.perigo, marginBottom: 12, fontFamily: Fontes.regular },
  ok: { color: Cores.destaque, marginBottom: 12, fontFamily: Fontes.regular },
  vazio: { color: Cores.textoSecundario, textAlign: 'center', paddingVertical: 24, fontFamily: Fontes.regular },
  meta: { backgroundColor: Cores.card, borderRadius: 14, padding: 18, marginBottom: 12 },
  metaTopo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  metaIcone: { width: 52, height: 52, borderRadius: 8 },
  metaAtual: { color: Cores.texto, fontSize: 15, fontFamily: Fontes.semibold },
  nome: { color: Cores.texto, fontSize: 15, fontFamily: Fontes.semibold },
  remover: { color: Cores.perigo, fontSize: 13, fontFamily: Fontes.regular, alignSelf: 'center' },
  barraFundo: { height: 4, backgroundColor: Cores.bordaClara, borderRadius: 2, marginTop: 14, overflow: 'hidden' },
  barra: { height: 4, backgroundColor: Cores.destaque, borderRadius: 2 },
  percentual: { color: Cores.destaque, fontSize: 12, fontFamily: Fontes.semibold, marginTop: 6 },
  legenda: { color: Cores.textoSecundario, fontSize: 12, marginTop: 4, fontFamily: Fontes.regular },
  metaAcoes: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  form: { marginTop: 16, backgroundColor: Cores.card, borderRadius: 14, padding: 16 },
  secao: { color: Cores.texto, fontSize: 16, fontFamily: Fontes.bold, marginBottom: 12 },
  input: { borderWidth: 1, borderColor: Cores.borda, backgroundColor: Cores.fundo, color: Cores.texto, padding: 12, marginBottom: 12, borderRadius: 10, fontSize: 15, fontFamily: Fontes.regular },
  botao: { backgroundColor: Cores.destaque, padding: 14, borderRadius: 8, alignItems: 'center' },
  botaoTexto: { color: '#0A0A0F', fontFamily: Fontes.bold, fontSize: 15 },
});
