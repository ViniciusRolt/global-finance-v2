import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Cores } from '@/constants/cores';
import { formatarCentavos, reaisParaCentavos } from '@/lib/formatar';
import { criarConta, listarContas, type Conta } from '@/services/accounts';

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
      setErro(e?.message ?? 'Não foi possível criar a conta');
    } finally {
      setSalvando(false);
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
      <Text style={estilos.titulo}>Suas contas</Text>
      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      {ok ? <Text style={estilos.ok}>{ok}</Text> : null}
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
                  <Text style={[estilos.chipTexto, moeda === m && { color: '#000' }]}>{m}</Text>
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
        renderItem={({ item }) => (
          <View style={estilos.card}>
            <Text style={estilos.banco}>{item.banco}</Text>
            <Text style={estilos.saldo}>{formatarCentavos(item.saldoCentavos, item.moeda)}</Text>
            <Text style={estilos.moeda}>{item.moeda}</Text>
          </View>
        )}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo, padding: 20 },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo },
  titulo: { color: Cores.texto, fontSize: 22, fontWeight: 'bold', marginTop: 24, marginBottom: 16 },
  erro: { color: Cores.perigo, marginBottom: 12 },
  ok: { color: Cores.destaque, marginBottom: 12 },
  vazio: { color: Cores.textoSecundario, textAlign: 'center', paddingVertical: 24 },
  card: { backgroundColor: Cores.card, borderRadius: 14, padding: 18, marginBottom: 12, borderWidth: 1, borderColor: Cores.borda },
  banco: { color: Cores.textoSecundario, fontSize: 14 },
  saldo: { color: Cores.texto, fontSize: 26, fontWeight: 'bold', marginTop: 6 },
  moeda: { color: Cores.destaque, fontSize: 12, marginTop: 4 },
  form: { marginTop: 16, backgroundColor: Cores.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: Cores.borda },
  secao: { color: Cores.texto, fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: Cores.borda, backgroundColor: Cores.fundo, color: Cores.texto, padding: 12, marginBottom: 12, borderRadius: 10, fontSize: 15 },
  chips: { flexDirection: 'row', marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: Cores.fundo, borderWidth: 1, borderColor: Cores.borda, marginRight: 8 },
  chipAtivo: { backgroundColor: Cores.destaque, borderColor: Cores.destaque },
  chipTexto: { color: Cores.texto, fontSize: 13 },
  botao: { backgroundColor: Cores.destaque, padding: 14, borderRadius: 10, alignItems: 'center' },
  botaoTexto: { color: '#000', fontWeight: 'bold', fontSize: 15 },
});
