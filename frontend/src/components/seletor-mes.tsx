// Seletor de mês usado no Dashboard (e em Transações).
// Antes, a pill "Este mês" era um texto estático: tocar nela não fazia
// nada — era exatamente o "visualizar outros meses não está pegando".
// Agora ela abre um seletor, e as setas ‹ › andam um mês por vez.
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Cores, Fontes } from '@/constants/cores';
import { ehMesAtual, ehMesFuturo, rotuloMes, rotuloMesCurto, somarMeses, type MesRef } from '@/lib/meses';

interface Props {
  mes: MesRef;
  onChange: (mes: MesRef) => void;
  /** Meses que têm transação, para listar no seletor. */
  mesesDisponiveis: { mes: MesRef; total: number }[];
}

export default function SeletorMes({ mes, onChange, mesesDisponiveis }: Props) {
  const [aberto, setAberto] = useState(false);

  const rotulo = ehMesAtual(mes) ? 'Este mês' : rotuloMesCurto(mes);
  // Avançar só até o mês atual — mês futuro não tem dados.
  const podeAvancar = !ehMesFuturo(somarMeses(mes, 1));

  function avancar() {
    const proximo = somarMeses(mes, 1);
    if (!ehMesFuturo(proximo)) onChange(proximo);
  }

  return (
    <View style={estilos.wrap}>
      <View style={estilos.controle}>
        <TouchableOpacity
          style={estilos.seta}
          onPress={() => onChange(somarMeses(mes, -1))}
          accessibilityLabel="Mês anterior"
          accessibilityRole="button">
          <Text style={estilos.setaTexto}>‹</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={estilos.pill}
          onPress={() => setAberto(true)}
          accessibilityLabel={`Selecionar mês, atualmente ${rotuloMes(mes)}`}
          accessibilityRole="button">
          <Text style={estilos.pillTexto}>📅 {rotulo} ▾</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[estilos.seta, !podeAvancar && estilos.setaDesativada]}
          onPress={avancar}
          disabled={!podeAvancar}
          accessibilityLabel="Próximo mês"
          accessibilityRole="button">
          <Text style={estilos.setaTexto}>›</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <Pressable style={estilos.fundo} onPress={() => setAberto(false)}>
          {/* A caixa reivindica o toque para não fechar o modal ao tocar nela. */}
          <View style={estilos.caixa} onStartShouldSetResponder={() => true}>
            <View style={estilos.caixaCabecalho}>
              <Text style={estilos.caixaTitulo}>Escolher mês</Text>
              <TouchableOpacity onPress={() => setAberto(false)} accessibilityLabel="Fechar">
                <Text style={estilos.fechar}>✕</Text>
              </TouchableOpacity>
            </View>
            {mesesDisponiveis.map(({ mes: m, total }) => {
              const ativo = m.ano === mes.ano && m.mes === mes.mes;
              return (
                <TouchableOpacity
                  key={`${m.ano}-${m.mes}`}
                  style={[estilos.opcao, ativo && estilos.opcaoAtiva]}
                  onPress={() => {
                    onChange(m);
                    setAberto(false);
                  }}>
                  <Text style={[estilos.opcaoTexto, ativo && estilos.opcaoTextoAtiva]}>
                    {rotuloMes(m)}
                    {ehMesAtual(m) ? ' · este mês' : ''}
                  </Text>
                  <Text style={estilos.opcaoContagem}>
                    {total === 0 ? 'sem transações' : `${total} ${total === 1 ? 'transação' : 'transações'}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <Text style={estilos.dica}>Meses sem transações mostram o dashboard vazio — sem números inventados.</Text>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  wrap: { alignItems: 'flex-end' },
  controle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  seta: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Cores.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setaDesativada: { opacity: 0.35 },
  setaTexto: { color: Cores.textoSuave, fontSize: 16, fontFamily: Fontes.semibold, lineHeight: 18 },
  pill: { backgroundColor: Cores.cardAlt, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  pillTexto: { color: Cores.textoSuave, fontSize: 11, fontFamily: Fontes.regular },
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  caixa: { width: '100%', maxWidth: 360, backgroundColor: Cores.card, borderRadius: 14, borderWidth: 1, borderColor: Cores.borda, padding: 16 },
  caixaCabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  caixaTitulo: { color: Cores.texto, fontSize: 16, fontFamily: Fontes.bold },
  fechar: { color: Cores.textoSecundario, fontSize: 16, fontFamily: Fontes.regular },
  opcao: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, borderRadius: 8 },
  opcaoAtiva: { backgroundColor: Cores.cardAlt },
  opcaoTexto: { color: Cores.texto, fontSize: 14, fontFamily: Fontes.regular, textTransform: 'capitalize' },
  opcaoTextoAtiva: { color: Cores.destaque, fontFamily: Fontes.semibold },
  opcaoContagem: { color: Cores.textoSecundario, fontSize: 12, fontFamily: Fontes.regular },
  dica: { color: Cores.textoSecundario, fontSize: 11, fontFamily: Fontes.regular, marginTop: 8, lineHeight: 15 },
});
