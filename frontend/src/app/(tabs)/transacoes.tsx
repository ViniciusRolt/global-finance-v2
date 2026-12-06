import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Cores } from '@/constants/cores';
import { formatarCentavos, formatarData, reaisParaCentavos } from '@/lib/formatar';
import { CATEGORIAS } from '@/services/categories';
import { listarContas, type Conta } from '@/services/accounts';
import {
  corrigirCategoria,
  criarTransacao,
  importarCsv,
  listarTransacoes,
  type Transacao,
} from '@/services/transactions';

const FILTROS = ['Todas', ...CATEGORIAS];

export default function TransacoesScreen() {
  const [categoria, setCategoria] = useState('Todas');
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [contas, setContas] = useState<Conta[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');

  // formulário de nova transação
  const [contaId, setContaId] = useState('');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [tipo, setTipo] = useState<'income' | 'expense'>('expense');
  const [categoriaNova, setCategoriaNova] = useState('Alimentacao');
  const [salvando, setSalvando] = useState(false);

  // correção de categoria (tocar numa transação abre o seletor)
  const [editandoId, setEditandoId] = useState<string | null>(null);

  // importação CSV
  const [csv, setCsv] = useState('');

  const carregar = useCallback(async () => {
    try {
      const [tx, cs] = await Promise.all([listarTransacoes(categoria), listarContas()]);
      setTransacoes(tx);
      setContas(cs);
      if (!contaId && cs.length) setContaId(cs[0].id);
      setErro('');
    } catch {
      setErro('Não foi possível carregar as transações');
    } finally {
      setCarregando(false);
    }
  }, [categoria, contaId]);

  useFocusEffect(
    useCallback(() => {
      setCarregando(true);
      carregar();
    }, [carregar]),
  );

  async function adicionar() {
    if (!contaId) return setErro('Crie uma conta primeiro, na aba Contas');
    if (!descricao.trim() || !valor.trim()) return setErro('Informe descrição e valor');
    setSalvando(true);
    setErro('');
    setOk('');
    try {
      await criarTransacao({
        contaId,
        valorCentavos: reaisParaCentavos(valor),
        categoria: categoriaNova,
        descricao: descricao.trim(),
        tipo,
      });
      setDescricao('');
      setValor('');
      setOk('Transação criada');
      await carregar();
    } catch (e: any) {
      setErro(e?.message ?? 'Não foi possível criar a transação');
    } finally {
      setSalvando(false);
    }
  }

  async function corrigir(id: string, nova: string) {
    try {
      await corrigirCategoria(id, nova);
      setEditandoId(null);
      setOk('Categoria corrigida — o app aprendeu com isso');
      await carregar();
    } catch {
      setErro('Não foi possível corrigir a categoria');
    }
  }

  async function importar() {
    if (!contaId) return setErro('Crie uma conta primeiro, na aba Contas');
    if (!csv.trim()) return setErro('Cole o extrato em CSV primeiro');
    setErro('');
    setOk('');
    try {
      const r = await importarCsv(contaId, csv);
      setCsv('');
      setOk(`Importadas: ${r.importadas} · duplicadas: ${r.duplicadas} · ignoradas: ${r.ignoradas}`);
      await carregar();
    } catch (e: any) {
      setErro(e?.message ?? 'Não foi possível importar');
    }
  }

  return (
    <View style={estilos.container}>
      <Text style={estilos.titulo}>Transações</Text>

      <View style={{ height: 44 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {FILTROS.map((c) => (
            <TouchableOpacity key={c} onPress={() => setCategoria(c)} style={[estilos.chip, categoria === c && estilos.chipAtivo]}>
              <Text style={[estilos.chipTexto, categoria === c && { color: '#000' }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      {ok ? <Text style={estilos.ok}>{ok}</Text> : null}

      {carregando ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color={Cores.destaque} />
      ) : (
        <FlatList
          data={transacoes}
          keyExtractor={(t) => t.id}
          ListEmptyComponent={<Text style={estilos.vazio}>Nenhuma transação encontrada</Text>}
          ListFooterComponent={
            <View>
              <View style={estilos.form}>
                <Text style={estilos.secao}>Nova transação</Text>
                <View style={estilos.chips}>
                  {contas.map((c) => (
                    <TouchableOpacity key={c.id} onPress={() => setContaId(c.id)} style={[estilos.chip, contaId === c.id && estilos.chipAtivo]}>
                      <Text style={[estilos.chipTexto, contaId === c.id && { color: '#000' }]}>
                        {c.banco} · {c.moeda}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput style={estilos.input} placeholder="Descrição (ex.: IFOOD)" placeholderTextColor={Cores.textoSecundario} value={descricao} onChangeText={setDescricao} />
                <TextInput style={estilos.input} placeholder="Valor (ex.: 45,90)" placeholderTextColor={Cores.textoSecundario} value={valor} onChangeText={setValor} keyboardType="decimal-pad" />
                <View style={estilos.chips}>
                  <TouchableOpacity onPress={() => setTipo('expense')} style={[estilos.chip, tipo === 'expense' && estilos.chipAtivo]}>
                    <Text style={[estilos.chipTexto, tipo === 'expense' && { color: '#000' }]}>Despesa</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setTipo('income')} style={[estilos.chip, tipo === 'income' && estilos.chipAtivo]}>
                    <Text style={[estilos.chipTexto, tipo === 'income' && { color: '#000' }]}>Receita</Text>
                  </TouchableOpacity>
                </View>
                <View style={estilos.chips}>
                  {CATEGORIAS.map((c) => (
                    <TouchableOpacity key={c} onPress={() => setCategoriaNova(c)} style={[estilos.chip, categoriaNova === c && estilos.chipAtivo]}>
                      <Text style={[estilos.chipTexto, categoriaNova === c && { color: '#000' }]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity style={estilos.botao} onPress={adicionar} disabled={salvando}>
                  <Text style={estilos.botaoTexto}>{salvando ? 'Salvando...' : 'Adicionar transação'}</Text>
                </TouchableOpacity>
              </View>

              <View style={estilos.form}>
                <Text style={estilos.secao}>Importar extrato (CSV)</Text>
                <Text style={estilos.legenda}>Formato: data;descricao;valor — ex.: 2026-12-01;IFOOD;-45,90</Text>
                <TextInput
                  style={[estilos.input, { height: 90, textAlignVertical: 'top' }]}
                  placeholder="Cole o CSV aqui"
                  placeholderTextColor={Cores.textoSecundario}
                  value={csv}
                  onChangeText={setCsv}
                  multiline
                />
                <TouchableOpacity style={estilos.botao} onPress={importar}>
                  <Text style={estilos.botaoTexto}>Importar para a conta selecionada</Text>
                </TouchableOpacity>
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <View>
              <TouchableOpacity
                style={estilos.linha}
                onPress={() => setEditandoId(editandoId === item.id ? null : item.id)}>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.descricao}>{item.descricao ?? 'Sem descrição'}</Text>
                  <Text style={estilos.legenda}>
                    {formatarData(item.data)} · {item.account?.banco ?? ''} · {item.categoria}
                  </Text>
                </View>
                <Text style={{ color: item.tipo === 'income' ? Cores.destaque : Cores.perigo, fontWeight: '600' }}>
                  {item.tipo === 'income' ? '+' : '-'}
                  {formatarCentavos(item.valorCentavos, item.account?.moeda)}
                </Text>
              </TouchableOpacity>
              {editandoId === item.id ? (
                <View style={estilos.corrigir}>
                  <Text style={estilos.legenda}>A categoria está errada? Toque para corrigir:</Text>
                  <View style={estilos.chips}>
                    {CATEGORIAS.map((c) => (
                      <TouchableOpacity key={c} onPress={() => corrigir(item.id, c)} style={estilos.chip}>
                        <Text style={estilos.chipTexto}>{c}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo, padding: 20 },
  titulo: { color: Cores.texto, fontSize: 22, fontWeight: 'bold', marginTop: 24, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Cores.card, borderWidth: 1, borderColor: Cores.borda, marginRight: 8, marginBottom: 8, height: 36 },
  chipAtivo: { backgroundColor: Cores.destaque, borderColor: Cores.destaque },
  chipTexto: { color: Cores.texto, fontSize: 13 },
  erro: { color: Cores.perigo, marginVertical: 8 },
  ok: { color: Cores.destaque, marginVertical: 8 },
  vazio: { color: Cores.textoSecundario, textAlign: 'center', paddingVertical: 24 },
  linha: { flexDirection: 'row', alignItems: 'center', backgroundColor: Cores.card, borderRadius: 10, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Cores.borda },
  descricao: { color: Cores.texto, fontSize: 15 },
  legenda: { color: Cores.textoSecundario, fontSize: 12, marginTop: 2 },
  form: { marginTop: 16, backgroundColor: Cores.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: Cores.borda },
  secao: { color: Cores.texto, fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: Cores.borda, backgroundColor: Cores.fundo, color: Cores.texto, padding: 12, marginBottom: 12, borderRadius: 10, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 },
  botao: { backgroundColor: Cores.destaque, padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 4 },
  botaoTexto: { color: '#000', fontWeight: 'bold', fontSize: 15 },
  corrigir: { backgroundColor: Cores.card, borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: Cores.borda },
});
