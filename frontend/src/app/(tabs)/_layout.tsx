import { Platform, Text, useWindowDimensions, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useAuth } from '@/context/auth-context';
import { Cores } from '@/constants/cores';
import Sidebar from '@/components/sidebar';

const icone = (emoji: string) =>
  function Icone({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  const { usuario } = useAuth();
  const { width } = useWindowDimensions();

  // sem sessao -> vai pro login
  if (!usuario) return <Redirect href="/login" />;

  // Na web, em tela larga, o Figma usa sidebar à esquerda no lugar
  // da barra inferior — a navegação é a mesma, só muda o formato.
  const mostrarSidebar = Platform.OS === 'web' && width >= 900;

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: Cores.fundo }}>
      {mostrarSidebar ? <Sidebar /> : null}
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: mostrarSidebar
              ? { display: 'none' }
              : { backgroundColor: Cores.card, borderTopColor: Cores.borda },
            tabBarActiveTintColor: Cores.destaque,
            tabBarInactiveTintColor: Cores.textoSecundario,
          }}>
          <Tabs.Screen name="index" options={{ title: 'Overview', tabBarIcon: icone('📊') }} />
          <Tabs.Screen name="contas" options={{ title: 'Contas', tabBarIcon: icone('🏦') }} />
          <Tabs.Screen name="transacoes" options={{ title: 'Transacoes', tabBarIcon: icone('💸') }} />
          <Tabs.Screen name="conversor" options={{ title: 'Conversor', tabBarIcon: icone('💱') }} />
          <Tabs.Screen name="metas" options={{ title: 'Metas', tabBarIcon: icone('🎯') }} />
          <Tabs.Screen name="ia" options={{ title: 'IA', tabBarIcon: icone('💬') }} />
          {/* Configurações/Segurança: fora da barra inferior, abre pela
              engrenagem da Visão geral e pela sidebar na web. */}
          <Tabs.Screen name="seguranca" options={{ title: 'Segurança', href: null }} />
        </Tabs>
      </View>
    </View>
  );
}
