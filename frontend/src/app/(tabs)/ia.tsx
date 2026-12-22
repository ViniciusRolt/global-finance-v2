// Conselheiro de IA — item "IA" na barra inferior (e na sidebar web).
// Conversa determinística: as respostas vêm da API, calculadas dos
// dados reais do usuário. Sem recomendação de investimento, sem mover
// dinheiro. Basic: contador de perguntas do mês (modelo proposto).
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Cores, Fontes } from '@/constants/cores';
import PlusModal from '@/components/plus-modal';
import { perguntarConselheiro } from '@/services/ai';
import { ehLimitePlus, mensagemErro, meuPlano, type MeuPlano } from '@/services/plans';

const SUGESTOES = [
  'Quanto gastei com alimentação esse mês?',
  'Qual meu saldo por moeda?',
  'Como está minha meta?',
  'Quanto dá pra guardar esse mês?',
  'Onde posso economizar?',
];

interface Mensagem {
  id: number;
  de: 'usuario' | 'conselheiro';
  texto: string;
  base?: string;
}

export default function ConselheiroScreen() {
  const [mensagens, setMensagens] = useState<Mensagem[]>([
    {
      id: 0,
      de: 'conselheiro',
      texto:
        'Oi! Eu explico os seus números: gastos por categoria, saldo por moeda, metas e quanto dá pra guardar. Pergunta aí, ou toca numa sugestão.',
    },
  ]);
  const [pergunta, setPergunta] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [plano, setPlano] = useState<MeuPlano | null>(null);
  const [plusAberto, setPlusAberto] = useState(false);
  const [motivoPlus, setMotivoPlus] = useState('');
  const proximoId = useRef(1);
  const listaRef = useRef<FlatList<Mensagem>>(null);

  const carregarPlano = useCallback(async () => {
    try {
      setPlano(await meuPlano());
    } catch {
      // Contador é detalhe; a conversa continua sem ele.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregarPlano();
    }, [carregarPlano]),
  );

  async function enviar(texto: string) {
    const limpo = texto.trim();
    if (!limpo || enviando) return;
    setPergunta('');
    setEnviando(true);
    setMensagens((atual) => [...atual, { id: proximoId.current++, de: 'usuario', texto: limpo }]);
    try {
      const r = await perguntarConselheiro(limpo);
      setMensagens((atual) => [
        ...atual,
        { id: proximoId.current++, de: 'conselheiro', texto: r.resposta, base: r.base },
      ]);
      carregarPlano();
    } catch (e: any) {
      if (ehLimitePlus(e)) {
        setMotivoPlus(mensagemErro(e, 'Limite do plano Basic atingido.'));
        setPlusAberto(true);
      } else {
        setMensagens((atual) => [
          ...atual,
          {
            id: proximoId.current++,
            de: 'conselheiro',
            texto: mensagemErro(e, 'Não consegui responder agora. Tenta de novo em instantes.'),
          },
        ]);
      }
    } finally {
      setEnviando(false);
    }
  }

  const limite = plano?.limites.perguntasConselheiroMes ?? null;
  const usadas = plano?.uso.perguntasConselheiroMes ?? 0;

  return (
    <View style={estilos.container}>
      <Text style={estilos.titulo}>Conselheiro</Text>
      <Text style={estilos.legenda}>
        Explico os seus números — sem recomendação de investimento e sem mover dinheiro.
        {plano?.plano === 'basic' && limite !== null
          ? ` Basic: ${usadas} de ${limite} perguntas neste mês.`
          : plano?.plano === 'plus'
            ? ' Plus: conversa liberada.'
            : ''}
      </Text>

      <FlatList
        ref={listaRef}
        data={mensagens}
        keyExtractor={(m) => String(m.id)}
        onContentSizeChange={() => listaRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => (
          <View style={[estilos.balao, item.de === 'usuario' ? estilos.balaoUsuario : estilos.balaoIA]}>
            <Text style={[estilos.balaoTexto, item.de === 'usuario' && { color: '#0A0A0F' }]}>
              {item.texto}
            </Text>
            {item.base ? <Text style={estilos.base}>{item.base}</Text> : null}
          </View>
        )}
      />

      <View style={estilos.chips}>
        {SUGESTOES.map((s) => (
          <TouchableOpacity key={s} style={estilos.chip} onPress={() => enviar(s)} disabled={enviando}>
            <Text style={estilos.chipTexto}>{s}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={estilos.entrada}>
        <TextInput
          style={estilos.input}
          placeholder="Pergunte sobre suas finanças"
          placeholderTextColor={Cores.textoSecundario}
          value={pergunta}
          onChangeText={setPergunta}
          onSubmitEditing={() => enviar(pergunta)}
          returnKeyType="send"
        />
        <TouchableOpacity style={estilos.botao} onPress={() => enviar(pergunta)} disabled={enviando}>
          {enviando ? (
            <ActivityIndicator color="#0A0A0F" />
          ) : (
            <Text style={estilos.botaoTexto}>Enviar</Text>
          )}
        </TouchableOpacity>
      </View>

      <PlusModal visivel={plusAberto} motivo={motivoPlus} onFechar={() => setPlusAberto(false)} />
    </View>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo, padding: 20, paddingBottom: 12 },
  titulo: { color: Cores.texto, fontSize: 24, fontFamily: Fontes.bold, marginTop: 24 },
  legenda: { color: Cores.textoSecundario, fontSize: 12, fontFamily: Fontes.regular, marginTop: 4, marginBottom: 14, lineHeight: 17 },
  balao: { borderRadius: 14, padding: 14, marginBottom: 10, maxWidth: '88%' },
  balaoIA: { backgroundColor: Cores.card, alignSelf: 'flex-start' },
  balaoUsuario: { backgroundColor: Cores.destaque, alignSelf: 'flex-end' },
  balaoTexto: { color: Cores.texto, fontSize: 14, fontFamily: Fontes.regular, lineHeight: 20 },
  base: { color: Cores.textoSecundario, fontSize: 11, fontFamily: Fontes.regular, marginTop: 8, lineHeight: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: Cores.chip,
    borderWidth: 1,
    borderColor: Cores.borda,
    marginRight: 8,
    marginBottom: 8,
  },
  chipTexto: { color: Cores.textoSuave, fontSize: 12, fontFamily: Fontes.regular },
  entrada: { flexDirection: 'row', gap: 10, marginTop: 6 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: Cores.borda,
    backgroundColor: Cores.card,
    color: Cores.texto,
    padding: 12,
    borderRadius: 10,
    fontSize: 15,
    fontFamily: Fontes.regular,
  },
  botao: {
    backgroundColor: Cores.destaque,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoTexto: { color: '#0A0A0F', fontFamily: Fontes.bold, fontSize: 15 },
});
