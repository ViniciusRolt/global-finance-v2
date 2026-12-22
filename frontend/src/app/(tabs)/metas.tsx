import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Cores, Fontes } from '@/constants/cores';
import { formatarCentavos, reaisParaCentavos } from '@/lib/formatar';
import { listarContas, type Conta } from '@/services/accounts';
import { criarMeta, listarMetas, removerMeta, type Meta } from '@/services/goals';
import PlusModal from '@/components/plus-modal';
import { ehLimitePlus, mensagemErro } from '@/services/plans';

const MOEDAS = ['BRL', 'GBP', 'USD'];

// Metas vinculadas via Open Finance: card limpo, só o necessário.
// A progressão acompanha o saldo da conta vinculada — não há botão de
// adicionar valor, porque o app não move dinheiro; a pessoa aplica no
// banco e a sincronização atualiza.
export default function MetasScreen() {
  const [metas, setMetas] = useState<Meta[]>([]);
  const [contas, setContas] = useState<Conta[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [formAberto, setFormAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [alvo, setAlvo] = useState('');
  const [moeda, setMoeda] = useState('BRL');
  const [contaId, setContaId] = useState<string | null>(null);
  const [prazo, setPrazo] = useState('');
  const [plusAberto, setPlusAberto] = useState(false);
  const [motivoPlus, setMotivoPlus] = useState('');

  const carregar = useCallback(async () => {
    try {
      const [listaMetas, listaContas] = await Promise.all([listarMetas(), listarContas()]);
      setMetas(listaMetas);
      setContas(listaContas);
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

  const contasDaMoeda = contas.filter((c) => c.moeda === moeda);

  async function criar() {
    if (!nome.trim() || !alvo.trim()) return setErro('Informe o nome e o valor alvo');
    setErro('');
    try {
      await criarMeta({
        nome: nome.trim(),
        alvoCentavos: reaisParaCentavos(alvo),
        moeda,
        contaId: contaId ?? undefined,
        prazo: prazo.trim() || undefined,
      });
      setNome('');
      setAlvo('');
      setPrazo('');
      setContaId(null);
      setFormAberto(false);
      await carregar();
    } catch (e: any) {
      if (ehLimitePlus(e)) {
        setMotivoPlus(mensagemErro(e, 'Limite do plano Basic atingido.'));
        setPlusAberto(true);
      } else {
        setErro(mensagemErro(e, 'Não foi possível criar a meta'));
      }
    }
  }

  if (carregando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={Cores.destaque} />
      </View>
    );
  }

  return (
    <View style={estilos.container}>
      <Text style={estilos.titulo}>Metas</Text>
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <FlatList
        data={metas}
        keyExtractor={(m) => m.id}
        ListEmptyComponent={<Text style={estilos.vazio}>Nenhuma meta ainda</Text>}
        ListFooterComponent={
          formAberto ? (
            <View style={estilos.form}>
              <TextInput style={estilos.input} placeholder="Nome (ex.: Reserva de emergência)" placeholderTextColor={Cores.textoSecundario} value={nome} onChangeText={setNome} />
              <TextInput style={estilos.input} placeholder="Valor alvo (ex.: 5000,00)" placeholderTextColor={Cores.textoSecundario} value={alvo} onChangeText={setAlvo} keyboardType="decimal-pad" />
              <View style={estilos.chips}>
                {MOEDAS.map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => {
                      setMoeda(m);
                      setContaId(null);
                    }}
                    style={[estilos.chip, moeda === m && estilos.chipAtivo]}>
                    <Text style={[estilos.chipTexto, moeda === m && { color: '#0A0A0F' }]}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {contasDaMoeda.length > 0 ? (
                <View style={estilos.chips}>
                  {contasDaMoeda.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => setContaId(contaId === c.id ? null : c.id)}
                      style={[estilos.chip, contaId === c.id && estilos.chipAtivo]}>
                      <Text style={[estilos.chipTexto, contaId === c.id && { color: '#0A0A0F' }]}>{c.banco}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <Text style={estilos.legenda}>Sem conta em {moeda} para vincular</Text>
              )}
              <TextInput style={estilos.input} placeholder="Prazo (opcional, ex.: 2027-06-30)" placeholderTextColor={Cores.textoSecundario} value={prazo} onChangeText={setPrazo} />
              <TouchableOpacity style={estilos.botao} onPress={criar}>
                <Text style={estilos.botaoTexto}>Criar meta</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setFormAberto(false)}>
                <Text style={estilos.cancelar}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={estilos.botao} onPress={() => setFormAberto(true)}>
              <Text style={estilos.botaoTexto}>+ Nova meta</Text>
            </TouchableOpacity>
          )
        }
        renderItem={({ item }) => (
          <View style={estilos.meta}>
            <View style={estilos.metaTopo}>
              <Text style={estilos.nome}>{item.nome}</Text>
              <Text style={estilos.percentual}>{item.progresso ?? 0}%</Text>
            </View>
            <View style={estilos.barraFundo}>
              <View style={[estilos.barra, { width: `${item.progresso ?? 0}%` }]} />
            </View>
            <Text style={estilos.valores}>
              {formatarCentavos(item.atualCentavos, item.moeda)} de {formatarCentavos(item.alvoCentavos, item.moeda)}
            </Text>
            <View style={estilos.metaRodape}>
              <Text style={estilos.legenda}>
                {item.contaVinculada
                  ? `${item.contaVinculada.banco} · Atualizado via Open Finance`
                  : 'Sem conta vinculada'}
              </Text>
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
      <PlusModal visivel={plusAberto} motivo={motivoPlus} onFechar={() => setPlusAberto(false)} />
    </View>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo, padding: 20 },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo },
  titulo: { color: Cores.texto, fontSize: 24, fontFamily: Fontes.bold, marginTop: 24, marginBottom: 16 },
  erro: { color: Cores.perigo, marginBottom: 12, fontFamily: Fontes.regular },
  vazio: { color: Cores.textoSecundario, textAlign: 'center', paddingVertical: 24, fontFamily: Fontes.regular },
  meta: { backgroundColor: Cores.card, borderRadius: 14, padding: 18, marginBottom: 12 },
  metaTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nome: { color: Cores.texto, fontSize: 16, fontFamily: Fontes.semibold, flex: 1 },
  percentual: { color: Cores.destaque, fontSize: 20, fontFamily: Fontes.bold },
  barraFundo: { height: 6, backgroundColor: Cores.bordaClara, borderRadius: 3, marginTop: 12, overflow: 'hidden' },
  barra: { height: 6, backgroundColor: Cores.destaque, borderRadius: 3 },
  valores: { color: Cores.texto, fontSize: 14, fontFamily: Fontes.regular, marginTop: 10 },
  metaRodape: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  legenda: { color: Cores.textoSecundario, fontSize: 12, fontFamily: Fontes.regular },
  remover: { color: Cores.perigo, fontSize: 12, fontFamily: Fontes.regular },
  form: { marginTop: 4, backgroundColor: Cores.card, borderRadius: 14, padding: 16 },
  input: { borderWidth: 1, borderColor: Cores.borda, backgroundColor: Cores.fundo, color: Cores.texto, padding: 12, marginBottom: 12, borderRadius: 10, fontSize: 15, fontFamily: Fontes.regular },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: Cores.chip, borderWidth: 1, borderColor: Cores.borda, marginRight: 8, marginBottom: 8 },
  chipAtivo: { backgroundColor: Cores.destaque, borderColor: Cores.destaque },
  chipTexto: { color: Cores.texto, fontSize: 13, fontFamily: Fontes.regular },
  botao: { backgroundColor: Cores.destaque, padding: 14, borderRadius: 8, alignItems: 'center' },
  botaoTexto: { color: '#0A0A0F', fontFamily: Fontes.bold, fontSize: 15 },
  cancelar: { color: Cores.textoSecundario, textAlign: 'center', marginTop: 12, fontFamily: Fontes.regular },
});
