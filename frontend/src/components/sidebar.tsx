// Sidebar do Figma (desktop/web): logo, navegação com ponto e pill ativa.
// No celular o app continua com a barra inferior de abas — a sidebar só
// aparece em telas largas na web, em (tabs)/_layout.tsx.
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Cores, Fontes } from '@/constants/cores';

const ITENS = [
  { rota: '/', titulo: 'Overview' },
  { rota: '/contas', titulo: 'Contas' },
  { rota: '/transacoes', titulo: 'Transações' },
  { rota: '/conversor', titulo: 'Conversor' },
  { rota: '/metas', titulo: 'Metas' },
  { rota: '/ia', titulo: 'Conselheiro IA' },
  { rota: '/seguranca', titulo: 'Segurança' },
] as const;

export default function Sidebar() {
  const rotaAtual = usePathname();
  const router = useRouter();

  return (
    <View style={estilos.sidebar}>
      <View style={estilos.logo}>
        <Text style={estilos.logoTriangulo}>▲</Text>
        <Text style={estilos.logoTexto}>Global finance</Text>
      </View>

      {ITENS.map((item) => {
        const ativo = rotaAtual === item.rota;
        return (
          <TouchableOpacity
            key={item.rota}
            style={[estilos.item, ativo && estilos.itemAtivo]}
            onPress={() => router.push(item.rota as never)}>
            <View style={[estilos.ponto, ativo ? estilos.pontoAtivo : estilos.pontoInativo]} />
            <Text style={[estilos.itemTexto, ativo && estilos.itemTextoAtivo]}>{item.titulo}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  sidebar: { width: 180, backgroundColor: Cores.fundo, paddingTop: 20, paddingHorizontal: 8, gap: 4 },
  logo: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, marginBottom: 48 },
  logoTriangulo: { color: Cores.destaque, fontSize: 18, fontFamily: Fontes.bold, marginRight: 6 },
  logoTexto: { color: Cores.texto, fontSize: 16, fontFamily: Fontes.bold },
  item: { flexDirection: 'row', alignItems: 'center', height: 36, borderRadius: 8, paddingHorizontal: 12 },
  itemAtivo: { backgroundColor: Cores.cardAlt },
  ponto: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  pontoAtivo: { backgroundColor: Cores.destaque },
  pontoInativo: { backgroundColor: Cores.bordaClara },
  itemTexto: { color: Cores.textoSecundario, fontSize: 14, fontFamily: Fontes.regular },
  itemTextoAtivo: { color: Cores.texto, fontFamily: Fontes.semibold },
});
