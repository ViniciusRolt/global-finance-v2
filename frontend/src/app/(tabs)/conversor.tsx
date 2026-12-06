import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Cores, Fontes } from '@/constants/cores';
import { formatarCentavos, reaisParaCentavos } from '@/lib/formatar';
import { buscarTaxa, converter } from '@/services/exchange';

const MOEDAS = ['BRL', 'GBP', 'USD', 'EUR'];

export default function ConversorScreen() {
  const [valor, setValor] = useState('');
  const [de, setDe] = useState('BRL');
  const [para, setPara] = useState('GBP');
  const [taxa, setTaxa] = useState<number | null>(null);
  const [cacheado, setCacheado] = useState(false);
  const [resultado, setResultado] = useState<{ valorCentavos: number; moeda: string } | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  async function converterAgora() {
    if (!valor.trim()) return setErro('Informe um valor');
    if (de === para) return setErro('Escolha duas moedas diferentes');
    setCarregando(true);
    setErro('');
    try {
      const centavos = reaisParaCentavos(valor);
      const [r, t] = await Promise.all([converter(centavos, de, para), buscarTaxa(de, para)]);
      setResultado(r.convertido);
      setTaxa(t.taxa);
      setCacheado(Boolean(t.cacheado));
    } catch {
      setErro('Não foi possível converter agora — verifique a conexão com o backend');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <ScrollView style={estilos.container} contentContainerStyle={{ padding: 20 }}>
      <Text style={estilos.titulo}>Conversor de moedas</Text>
      <Text style={estilos.legenda}>Taxa do dia via Frankfurter, com cache no backend quando você está sem internet.</Text>

      <TextInput
        style={estilos.input}
        placeholder="Valor (ex.: 1000,00)"
        placeholderTextColor={Cores.textoSecundario}
        value={valor}
        onChangeText={setValor}
        keyboardType="decimal-pad"
      />

      <Text style={estilos.secao}>De</Text>
      <View style={estilos.chips}>
        {MOEDAS.map((m) => (
          <TouchableOpacity key={m} onPress={() => setDe(m)} style={[estilos.chip, de === m && estilos.chipAtivo]}>
            <Text style={[estilos.chipTexto, de === m && { color: '#0A0A0F' }]}>{m}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={estilos.secao}>Para</Text>
      <View style={estilos.chips}>
        {MOEDAS.map((m) => (
          <TouchableOpacity key={m} onPress={() => setPara(m)} style={[estilos.chip, para === m && estilos.chipAtivo]}>
            <Text style={[estilos.chipTexto, para === m && { color: '#0A0A0F' }]}>{m}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <TouchableOpacity style={estilos.botao} onPress={converterAgora} disabled={carregando}>
        <Text style={estilos.botaoTexto}>{carregando ? 'Convertendo...' : 'Converter'}</Text>
      </TouchableOpacity>

      {carregando ? <ActivityIndicator style={{ marginTop: 24 }} size="large" color={Cores.destaque} /> : null}

      {resultado ? (
        <View style={estilos.card}>
          <Text style={estilos.legenda}>Resultado</Text>
          <Text style={estilos.resultado}>{formatarCentavos(resultado.valorCentavos, resultado.moeda)}</Text>
          {taxa !== null ? (
            <Text style={estilos.legenda}>
              Taxa: 1 {de} = {taxa} {para}
              {cacheado ? ' (última taxa salva — sem internet)' : ''}
            </Text>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo },
  titulo: { color: Cores.texto, fontSize: 24, fontFamily: Fontes.bold, marginTop: 24, marginBottom: 8 },
  legenda: { color: Cores.textoSuave, fontSize: 13, marginTop: 2, marginBottom: 12, fontFamily: Fontes.regular },
  secao: { color: Cores.texto, fontSize: 15, fontFamily: Fontes.bold, marginBottom: 8, marginTop: 8 },
  input: { borderWidth: 1, borderColor: Cores.borda, backgroundColor: Cores.card, color: Cores.texto, padding: 14, marginBottom: 8, borderRadius: 10, fontSize: 16, fontFamily: Fontes.regular },
  chips: { flexDirection: 'row', marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: Cores.chip, borderWidth: 1, borderColor: Cores.borda, marginRight: 8 },
  chipAtivo: { backgroundColor: Cores.destaque, borderColor: Cores.destaque },
  chipTexto: { color: Cores.texto, fontSize: 13, fontFamily: Fontes.regular },
  erro: { color: Cores.perigo, marginVertical: 8, fontFamily: Fontes.regular },
  botao: { backgroundColor: Cores.destaque, padding: 15, borderRadius: 8, alignItems: 'center', marginTop: 12 },
  botaoTexto: { color: '#0A0A0F', fontFamily: Fontes.bold, fontSize: 16 },
  card: { backgroundColor: Cores.card, borderRadius: 14, padding: 20, marginTop: 24 },
  resultado: { color: Cores.texto, fontSize: 32, fontFamily: Fontes.bold, marginTop: 6 },
});
