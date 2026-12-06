import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { Cores } from '@/constants/cores';

void SplashScreen.preventAutoHideAsync();

function Rotas() {
  const { carregando } = useAuth();

  // espera ler a sessao salva antes de decidir qual tela mostrar
  if (carregando) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo }}>
        <ActivityIndicator size="large" color={Cores.destaque} />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Cores.fundo } }} />;
}

export default function RootLayout() {
  const [fontesCarregadas] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  useEffect(() => {
    if (fontesCarregadas) void SplashScreen.hideAsync();
  }, [fontesCarregadas]);

  // Sem a Inter, o app usa a fonte do sistema — nunca trava a abertura.
  if (!fontesCarregadas) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo }}>
        <ActivityIndicator size="large" color={Cores.destaque} />
      </View>
    );
  }

  return (
    <AuthProvider>
      <Rotas />
    </AuthProvider>
  );
}
