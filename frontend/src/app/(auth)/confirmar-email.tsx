// Confirmação de e-mail: código de 6 dígitos enviado no cadastro.
// Confirmar emite a sessão e a proteção de rota leva ao dashboard.
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/context/auth-context';
import authService, { AuthError } from '@/services/auth';
import { Cores, Fontes } from '@/constants/cores';

export default function ConfirmarEmailScreen() {
  const { confirmarEmail } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();
  const email = (params.email ?? '').toLowerCase();
  const [codigo, setCodigo] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [espera, setEspera] = useState(0);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const confirmar = async () => {
    if (!/^\d{6}$/.test(codigo)) {
      setErro('Digite o código de 6 dígitos que enviamos para o seu e-mail');
      return;
    }
    setErro('');
    setAviso('');
    setCarregando(true);
    try {
      await confirmarEmail(email, codigo);
    } catch (error: any) {
      setErro(error.message ?? 'Não foi possível confirmar o código');
    } finally {
      setCarregando(false);
    }
  };

  const reenviar = async () => {
    setErro('');
    setAviso('');
    setReenviando(true);
    try {
      await authService.reenviarCodigo(email);
      setAviso('Enviamos um novo código para o seu e-mail.');
      setEspera(60);
    } catch (error: any) {
      if (error instanceof AuthError && error.code === 'AGUARDE_REENVIO') {
        setEspera(error.segundosRestantes ?? 60);
      }
      setErro(error.message ?? 'Não foi possível reenviar o código');
    } finally {
      setReenviando(false);
    }
  };

  const ocupado = carregando || reenviando;

  return (
    <KeyboardAvoidingView
      style={estilos.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={estilos.cartao}>
        <Text style={estilos.titulo}>Confirme seu e-mail</Text>
        <Text style={estilos.subtitulo}>
          Enviamos um código de 6 dígitos para {email || 'o seu e-mail'}. Ele vale por 15
          minutos.
        </Text>

        <Text style={estilos.rotulo}>Código</Text>
        <TextInput
          style={[estilos.input, estilos.codigo]}
          placeholder="000000"
          placeholderTextColor={Cores.textoSecundario}
          value={codigo}
          onChangeText={(t) => {
            setCodigo(t.replace(/\D/g, '').slice(0, 6));
            setErro('');
          }}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          editable={!ocupado}
          onSubmitEditing={confirmar}
          accessibilityLabel="Código de confirmação"
        />

        {erro ? (
          <View style={estilos.caixaErro}>
            <Text style={estilos.erro}>{erro}</Text>
          </View>
        ) : null}
        {aviso ? <Text style={estilos.aviso}>{aviso}</Text> : null}

        <TouchableOpacity
          style={[estilos.botao, ocupado && estilos.botaoDesativado]}
          onPress={confirmar}
          disabled={ocupado}>
          <Text style={estilos.botaoTexto}>{carregando ? 'Confirmando...' : 'Confirmar'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[estilos.botaoSecundario, (ocupado || espera > 0) && estilos.botaoDesativado]}
          onPress={reenviar}
          disabled={ocupado || espera > 0}>
          <Text style={estilos.botaoSecundarioTexto}>
            {espera > 0
              ? `Reenviar código em ${espera}s`
              : reenviando
                ? 'Reenviando...'
                : 'Reenviar código'}
          </Text>
        </TouchableOpacity>

        <Link href="/login" style={estilos.link}>
          Voltar para o login
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo },
  cartao: { width: '100%', maxWidth: 440, backgroundColor: Cores.card, borderRadius: 14, padding: 24 },
  titulo: { fontSize: 28, fontFamily: Fontes.bold, color: Cores.texto, textAlign: 'center', marginBottom: 6 },
  subtitulo: { fontSize: 14, color: Cores.textoSecundario, fontFamily: Fontes.regular, textAlign: 'center', marginBottom: 28, lineHeight: 20 },
  rotulo: { color: Cores.textoSuave, fontSize: 13, fontFamily: Fontes.semibold, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: Cores.borda,
    backgroundColor: Cores.fundo,
    color: Cores.texto,
    padding: 14,
    marginBottom: 14,
    borderRadius: 10,
    fontSize: 16,
    fontFamily: Fontes.regular,
  },
  codigo: { textAlign: 'center', fontSize: 24, letterSpacing: 8, fontFamily: Fontes.bold },
  caixaErro: { backgroundColor: `${Cores.perigo}22`, borderWidth: 1, borderColor: Cores.perigo, borderRadius: 8, padding: 10, marginBottom: 12 },
  erro: { color: Cores.perigo, textAlign: 'center', fontFamily: Fontes.regular, fontSize: 13, lineHeight: 18 },
  aviso: { color: Cores.destaque, textAlign: 'center', fontFamily: Fontes.regular, fontSize: 13, marginBottom: 12 },
  botao: { backgroundColor: Cores.destaque, padding: 15, borderRadius: 10, marginTop: 4, alignItems: 'center' },
  botaoDesativado: { opacity: 0.6 },
  botaoTexto: { color: '#0A0A0F', fontFamily: Fontes.bold, fontSize: 16 },
  botaoSecundario: { backgroundColor: Cores.cardAlt, borderWidth: 1, borderColor: Cores.borda, padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 12 },
  botaoSecundarioTexto: { color: Cores.texto, fontFamily: Fontes.semibold, fontSize: 14 },
  link: { color: Cores.destaque, textAlign: 'center', marginTop: 22, fontSize: 14, fontFamily: Fontes.regular },
});
