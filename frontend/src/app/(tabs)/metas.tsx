import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Cores } from '@/constants/cores';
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

  return (
    <View style={estilos.container}>
      <Text style={estilos.titulo}>Metas</Text>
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
        renderItem={({ item }) => (
          <View style={estilos.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={estilos.nome}>{item.nome}</Text>
              <TouchableOpacity
                onPress={async () => {
                  await removerMeta(item.id);
                  await carregar();
                }}>
                <Text style={estilos.remover}>Excluir</Text>
              </TouchableOpacity>
            </View>
            <Text style={estilos.saldo}>{formatarCentavos(item.atualCentavos)} de {formatarCentavos(item.alvoCentavos)}</Text>
            <View style={estilos.barraFundo}>
              <View style={[estilos.barra, { width: `${item.progresso ?? 0}%` }]} />
            </View>
            <Text style={estilos.legenda}>
              {item.progresso ?? 0}% · faltam {formatarCentavos(item.faltamCentavos ?? 0)}
              {item.prazo ? ` · até ${new Date(item.prazo).toLocaleDateString('pt-BR')}` : ''}
            </Text>
            {aporteId === item.id ? (
              <View style={{ marginTop: 12 }}>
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
              <TouchableOpacity style={[estilos.botao, { marginTop: 12 }]} onPress={() => setAporteId(item.id)}>
                <Text style={estilos.botaoTexto}>Aportar</Text>
              </TouchableOpacity>
            )}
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
  nome: { color: Cores.texto, fontSize: 16, fontWeight: 'bold' },
  remover: { color: Cores.perigo, fontSize: 13 },
  saldo: { color: Cores.texto, fontSize: 20, fontWeight: 'bold', marginTop: 8 },
  barraFundo: { height: 8, backgroundColor: Cores.fundo, borderRadius: 4, marginTop: 10, overflow: 'hidden' },
  barra: { height: 8, backgroundColor: Cores.destaque, borderRadius: 4 },
  legenda: { color: Cores.textoSecundario, fontSize: 12, marginTop: 8 },
  form: { marginTop: 16, backgroundColor: Cores.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: Cores.borda },
  secao: { color: Cores.texto, fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: Cores.borda, backgroundColor: Cores.fundo, color: Cores.texto, padding: 12, marginBottom: 12, borderRadius: 10, fontSize: 15 },
  botao: { backgroundColor: Cores.destaque, padding: 14, borderRadius: 10, alignItems: 'center' },
  botaoTexto: { color: '#000', fontWeight: 'bold', fontSize: 15 },
});
