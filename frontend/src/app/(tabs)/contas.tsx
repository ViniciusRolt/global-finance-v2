import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { Cores, Fontes, gradienteBanco } from '@/constants/cores';
import { formatarCentavos, reaisParaCentavos } from '@/lib/formatar';
import { criarConta, desvincularConta, listarContas, type Conta } from '@/services/accounts';
import PlusModal from '@/components/plus-modal';
import { ehLimitePlus, mensagemErro } from '@/services/plans';

const MOEDAS = ['BRL', 'GBP', 'USD', 'EUR'];

export default function ContasScreen() {
  const [contas, setContas] = useState<Conta[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [banco, setBanco] = useState('');
  const [moeda, setMoeda] = useState('BRL');
  const [saldo, setSaldo] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [ok, setOk] = useState('');
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const [plusAberto, setPlusAberto] = useState(false);
  const [motivoPlus, setMotivoPlus] = useState('');

  const carregar = useCallback(async () => {
    try {
      setContas(await listarContas());
      setErro('');
    } catch {
      setErro('Não foi possível carregar as contas');
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  async function adicionar() {
    if (!banco.trim()) {
      setErro('Informe o nome do banco');
      return;
    }
    setSalvando(true);
    setErro('');
    setOk('');
    try {
      const saldoCentavos = saldo.trim() ? reaisParaCentavos(saldo) : 0;
      await criarConta({ banco: banco.trim(), moeda, saldoCentavos });
      setBanco('');
      setSaldo('');
      setOk('Conta criada');
      await carregar();
    } catch (e: any) {
      if (ehLimitePlus(e)) {
        setMotivoPlus(mensagemErro(e, 'Limite do plano Basic atingido.'));
        setPlusAberto(true);
      } else {
        setErro(mensagemErro(e, 'Não foi possível criar a conta'));
      }
    } finally {
      setSalvando(false);
    }
  }

  async function desvincular(id: string) {
    try {
      await desvincularConta(id);
      setConfirmandoId(null);
      setOk('Conta desvinculada');
      await carregar();
    } catch {
      setErro('Não foi possível desvincular a conta');
    }
  }

  // Totais por moeda — nunca somar BRL com GBP.
  const totaisPorMoeda: Record<string, number> = {};
  for (const c of contas) totaisPorMoeda[c.moeda] = (totaisPorMoeda[c.moeda] ?? 0) + c.saldoCentavos;

  if (carregando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={Cores.destaque} />
      </View>
    );
  }

  return (
    <View style={estilos.container}>
      <Text style={estilos.titulo}>Suas contas vinculadas</Text>
      <Text style={estilos.subtitulo}>Vincular mais conta</Text>
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      {ok ? <Text style={estilos.ok}>{ok}</Text> : null}
      {Object.entries(totaisPorMoeda).map(([moedaTotal, total]) => (
        <Text key={moedaTotal} style={estilos.totalMoeda}>
          Total {moedaTotal}: {formatarCentavos(total, moedaTotal)}
        </Text>
      ))}
      <FlatList
        data={contas}
        keyExtractor={(c) => c.id}
        ListEmptyComponent={<Text style={estilos.vazio}>Nenhuma conta vinculada ainda</Text>}
        ListFooterComponent={
          <View style={estilos.form}>
            <Text style={estilos.secao}>Adicionar conta</Text>
            <TextInput
              style={estilos.input}
              placeholder="Banco (ex.: Nubank, Barclays)"
              placeholderTextColor={Cores.textoSecundario}
              value={banco}
              onChangeText={setBanco}
            />
            <View style={estilos.chips}>
              {MOEDAS.map((m) => (
                <TouchableOpacity key={m} onPress={() => setMoeda(m)} style={[estilos.chip, moeda === m && estilos.chipAtivo]}>
                  <Text style={[estilos.chipTexto, moeda === m && { color: '#0A0A0F' }]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={estilos.input}
              placeholder="Saldo inicial (ex.: 1500,00)"
              placeholderTextColor={Cores.textoSecundario}
              value={saldo}
              onChangeText={setSaldo}
              keyboardType="decimal-pad"
            />
            <TouchableOpacity style={estilos.botao} onPress={adicionar} disabled={salvando}>
              <Text style={estilos.botaoTexto}>{salvando ? 'Salvando...' : 'Adicionar conta'}</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item, index }) => (
          <LinearGradient colors={gradienteBanco(item.banco, index)} style={estilos.card} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}>
            <Text style={estilos.banco}>{item.banco.toUpperCase()}</Text>
            <Text style={estilos.tipoConta}>Conta · {item.moeda}{item.pais ? ` · ${item.pais}` : ''}</Text>
            <Text style={estilos.saldoLabel}>Saldo:</Text>
            <Text style={estilos.saldo}>{formatarCentavos(item.saldoCentavos, item.moeda)}</Text>
            {confirmandoId === item.id ? (
              <View style={estilos.confirmacao}>
                <Text style={estilos.confirmacaoTexto}>
                  Desvincular esta conta? Ela sai do app e o saldo deixa de contar nos totais. Nada é apagado no seu banco.
                </Text>
                <View style={estilos.confirmacaoBotoes}>
                  <TouchableOpacity onPress={() => setConfirmandoId(null)}>
                    <Text style={estilos.cancelar}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => desvincular(item.id)}>
                    <Text style={estilos.desvincularConfirmar}>Desvincular</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity onPress={() => setConfirmandoId(item.id)}>
                <Text style={estilos.desvincular}>Desvincular conta</Text>
              </TouchableOpacity>
            )}
          </LinearGradient>
        )}
      />
      <PlusModal visivel={plusAberto} motivo={motivoPlus} onFechar={() => setPlusAberto(false)} />
    </View>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo, padding: 20 },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo },
  titulo: { color: Cores.texto, fontSize: 24, fontFamily: Fontes.bold, marginTop: 24, marginBottom: 4 },
  subtitulo: { color: Cores.destaque, fontSize: 13, fontFamily: Fontes.media, marginBottom: 16 },
  erro: { color: Cores.perigo, marginBottom: 12, fontFamily: Fontes.regular },
  ok: { color: Cores.destaque, marginBottom: 12, fontFamily: Fontes.regular },
  vazio: { color: Cores.textoSecundario, textAlign: 'center', paddingVertical: 24, fontFamily: Fontes.regular },
  card: { borderRadius: 14, padding: 18, marginBottom: 12, minHeight: 180 },
  banco: { color: Cores.texto, fontSize: 16, fontFamily: Fontes.extrabold },
  tipoConta: { color: Cores.texto, fontSize: 10, fontFamily: Fontes.semibold, marginTop: 4 },
  saldoLabel: { color: Cores.texto, fontSize: 20, fontFamily: Fontes.extrabold, marginTop: 18 },
  saldo: { color: Cores.texto, fontSize: 20, fontFamily: Fontes.extrabold, marginTop: 2 },
  totalMoeda: { color: Cores.textoSuave, fontSize: 13, fontFamily: Fontes.regular, marginBottom: 4 },
  desvincular: { color: Cores.textoSuave, fontSize: 12, fontFamily: Fontes.regular, marginTop: 24, textAlign: 'right' },
  confirmacao: { marginTop: 16, backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 10, padding: 12 },
  confirmacaoTexto: { color: Cores.texto, fontSize: 13, fontFamily: Fontes.regular },
  confirmacaoBotoes: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20, marginTop: 12 },
  cancelar: { color: Cores.textoSuave, fontSize: 14, fontFamily: Fontes.regular },
  desvincularConfirmar: { color: Cores.perigo, fontSize: 14, fontFamily: Fontes.bold },
  form: { marginTop: 16, backgroundColor: Cores.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: Cores.borda },
  secao: { color: Cores.texto, fontSize: 16, fontFamily: Fontes.bold, marginBottom: 12 },
  input: { borderWidth: 1, borderColor: Cores.borda, backgroundColor: Cores.fundo, color: Cores.texto, padding: 12, marginBottom: 12, borderRadius: 10, fontSize: 15, fontFamily: Fontes.regular },
  chips: { flexDirection: 'row', marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: Cores.chip, borderWidth: 1, borderColor: Cores.borda, marginRight: 8 },
  chipAtivo: { backgroundColor: Cores.destaque, borderColor: Cores.destaque },
  chipTexto: { color: Cores.texto, fontSize: 13, fontFamily: Fontes.regular },
  botao: { backgroundColor: Cores.destaque, padding: 14, borderRadius: 8, alignItems: 'center' },
  botaoTexto: { color: '#0A0A0F', fontFamily: Fontes.bold, fontSize: 15 },
});
