// Modal do plano Plus — modelo proposto, preço em definição.
// Botão demonstrativo: não cobra nada e não coleta dados. Aparece ao
// bater num limite do Basic (2ª conta no mesmo país, 2ª meta,
// perguntas do Conselheiro esgotadas) e onde a pessoa pede para ver.
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Cores, Fontes } from '@/constants/cores';

const LINHAS: { item: string; basic: string; plus: string }[] = [
  { item: 'Contas vinculadas', basic: '1 por país', plus: 'Ilimitadas por país' },
  { item: 'Metas', basic: '1 meta', plus: 'Ilimitadas, com simulação de prazo' },
  { item: 'Conselheiro de IA', basic: '10 perguntas/mês', plus: 'Conversa liberada' },
  { item: 'Sugestões da IA', basic: '1 sugestão', plus: 'Personalizadas, todas' },
  { item: 'Alertas e previsão de fechamento', basic: '—', plus: 'Sim' },
  { item: 'Relatório mensal', basic: '—', plus: 'Sim' },
  { item: 'Histórico e exportação', basic: 'Básico', plus: 'Completo' },
];

export default function PlusModal({
  visivel,
  motivo,
  onFechar,
}: {
  visivel: boolean;
  motivo?: string;
  onFechar: () => void;
}) {
  const [clicou, setClicou] = useState(false);

  return (
    <Modal visible={visivel} transparent animationType="slide" onRequestClose={onFechar}>
      <View style={estilos.fundo}>
        <View style={estilos.caixa}>
          <ScrollView>
            <Text style={estilos.titulo}>Global Finance Plus</Text>
            {motivo ? <Text style={estilos.motivo}>{motivo}</Text> : null}
            <Text style={estilos.legenda}>
              Modelo proposto, preço em definição. Nada é cobrado nesta demonstração.
            </Text>

            <View style={estilos.cabecalho}>
              <Text style={[estilos.celula, estilos.celulaItem]} />
              <Text style={[estilos.celula, estilos.celulaPlano]}>Basic</Text>
              <Text style={[estilos.celula, estilos.celulaPlano, { color: Cores.destaque }]}>Plus</Text>
            </View>
            {LINHAS.map((linha) => (
              <View key={linha.item} style={estilos.linha}>
                <Text style={[estilos.celula, estilos.celulaItem]}>{linha.item}</Text>
                <Text style={estilos.celula}>{linha.basic}</Text>
                <Text style={[estilos.celula, { color: Cores.texto }]}>{linha.plus}</Text>
              </View>
            ))}

            {clicou ? (
              <Text style={estilos.ok}>
                Obrigado pelo interesse! O Plus ainda está em definição — quando abrir, você fica sabendo.
              </Text>
            ) : (
              <TouchableOpacity style={estilos.botao} onPress={() => setClicou(true)}>
                <Text style={estilos.botaoTexto}>Quero o Plus</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => {
                setClicou(false);
                onFechar();
              }}>
              <Text style={estilos.voltar}>Voltar</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  caixa: {
    backgroundColor: Cores.card,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 20,
    maxHeight: '88%',
  },
  titulo: { color: Cores.texto, fontSize: 22, fontFamily: Fontes.bold },
  motivo: { color: Cores.amarelo, fontSize: 14, fontFamily: Fontes.regular, marginTop: 8, lineHeight: 20 },
  legenda: { color: Cores.textoSecundario, fontSize: 12, fontFamily: Fontes.regular, marginTop: 6, marginBottom: 16 },
  cabecalho: { flexDirection: 'row', paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: Cores.borda },
  linha: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Cores.borda },
  celula: { flex: 1, color: Cores.textoSuave, fontSize: 13, fontFamily: Fontes.regular, lineHeight: 18 },
  celulaItem: { flex: 1.4, color: Cores.texto, fontFamily: Fontes.semibold },
  celulaPlano: { fontFamily: Fontes.bold, color: Cores.texto },
  botao: { backgroundColor: Cores.destaque, padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 20 },
  botaoTexto: { color: '#0A0A0F', fontFamily: Fontes.bold, fontSize: 15 },
  ok: { color: Cores.destaque, fontSize: 14, fontFamily: Fontes.regular, marginTop: 20, lineHeight: 20 },
  voltar: { color: Cores.textoSecundario, textAlign: 'center', marginTop: 14, marginBottom: 8, fontFamily: Fontes.regular },
});
