// Tela de login — E-mail + Senha, no visual do Figma (fundo #0F1217,
// cartões #1A1C21, destaque menta #21D499, Inter).
//
// O login vai sempre pela API real (/auth/login, JWT). O botão
// "Preencher conta demo" só preenche e-mail e senha da conta de
// demonstração — a pessoa toca em "Entrar" depois. Se o e-mail ainda
// não foi confirmado, a tela leva à confirmação; se a verificação em
// duas etapas estiver ativada, pede o código do autenticador.
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useAuth } from '@/context/auth-context';
import { Cores, Fontes } from '@/constants/cores';
import { DEMO_EMAIL, DEMO_SENHA } from '@/constants/demo';
import { AuthError } from '@/services/auth';

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const { entrar } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [codigoTotp, setCodigoTotp] = useState('');
  const [pedirTotp, setPedirTotp] = useState(false);
  const [erro, setErro] = useState('');

  function validar(): string | null {
    if (!email.trim() || !senha) return 'Preencha e-mail e senha';
    if (!EMAIL_VALIDO.test(email.trim())) return 'Digite um e-mail válido, ex.: voce@email.com';
    if (senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres';
    return null;
  }

  const handleLogin = async () => {
    const problema = validar();
    if (problema) {
      setErro(problema);
      return;
    }
    if (pedirTotp && !/^\d{6}$/.test(codigoTotp)) {
      setErro('Digite o código de 6 dígitos do aplicativo autenticador');
      return;
    }
    setErro('');
    setCarregando(true);
    try {
      await entrar({
        email: email.trim().toLowerCase(),
        senha,
        codigoTotp: pedirTotp ? codigoTotp : undefined,
      });
      // a proteção de rota leva para o dashboard sozinha
    } catch (error: any) {
      if (error instanceof AuthError && error.code === 'EMAIL_NAO_VERIFICADO') {
        router.push({
          pathname: '/confirmar-email',
          params: { email: email.trim().toLowerCase() },
        } as never);
        return;
      }
      if (error instanceof AuthError && error.code === 'TOTP_NECESSARIO') {
        setPedirTotp(true);
        setErro('Digite o código do aplicativo autenticador para concluir o login.');
        return;
      }
      setErro(error.message ?? 'Não foi possível entrar');
    } finally {
      setCarregando(false);
    }
  };

  // Demonstração: só preenche os campos, sem entrar sozinho.
  const preencherDemo = () => {
    setEmail(DEMO_EMAIL);
    setSenha(DEMO_SENHA);
    setErro('');
  };

  const ocupado = carregando;

  return (
    <KeyboardAvoidingView style={estilos.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={estilos.cartao}>
        <Text style={estilos.titulo}>
          <Text style={{ color: Cores.destaque }}>▲ </Text>Global Finance
        </Text>
        <Text style={estilos.subtitulo}>Suas finanças, consolidadas</Text>

        <Text style={estilos.rotulo}>E-mail</Text>
        <TextInput
          style={estilos.input}
          placeholder="voce@email.com"
          placeholderTextColor={Cores.textoSecundario}
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            setErro('');
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          editable={!ocupado}
          accessibilityLabel="E-mail"
        />

        <Text style={estilos.rotulo}>Senha</Text>
        <View style={estilos.senhaWrap}>
          <TextInput
            style={[estilos.input, estilos.senhaInput]}
            placeholder="Sua senha"
            placeholderTextColor={Cores.textoSecundario}
            value={senha}
            onChangeText={(t) => {
              setSenha(t);
              setErro('');
            }}
            secureTextEntry={!mostrarSenha}
            autoComplete="password"
            textContentType="password"
            editable={!ocupado}
            onSubmitEditing={handleLogin}
            accessibilityLabel="Senha"
          />
          <TouchableOpacity
            style={estilos.olho}
            onPress={() => setMostrarSenha((v) => !v)}
            accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
            accessibilityRole="button">
            <Text style={estilos.olhoTexto}>{mostrarSenha ? '🙈' : '👁️'}</Text>
          </TouchableOpacity>
        </View>

        {pedirTotp ? (
          <>
            <Text style={estilos.rotulo}>Código do autenticador</Text>
            <TextInput
              style={estilos.input}
              placeholder="000000"
              placeholderTextColor={Cores.textoSecundario}
              value={codigoTotp}
              onChangeText={(t) => {
                setCodigoTotp(t.replace(/\D/g, '').slice(0, 6));
                setErro('');
              }}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              editable={!ocupado}
              onSubmitEditing={handleLogin}
              accessibilityLabel="Código do autenticador"
            />
          </>
        ) : null}

        {erro ? (
          <View style={estilos.caixaErro}>
            <Text style={estilos.erro}>{erro}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={[estilos.botao, ocupado && estilos.botaoDesativado]}
          onPress={handleLogin}
          disabled={ocupado}>
          <Text style={estilos.botaoTexto}>{carregando ? 'Entrando...' : 'Entrar'}</Text>
        </TouchableOpacity>

        <View style={estilos.divisor}>
          <View style={estilos.divisorLinha} />
          <Text style={estilos.divisorTexto}>ou</Text>
          <View style={estilos.divisorLinha} />
        </View>

        <TouchableOpacity
          style={[estilos.botaoDemo, ocupado && estilos.botaoDesativado]}
          onPress={preencherDemo}
          disabled={ocupado}>
          <Text style={estilos.botaoDemoTexto}>
            Preencher conta demo
          </Text>
        </TouchableOpacity>
        <Text style={estilos.demoLegenda}>
          Conta de teste com dados fictícios: {DEMO_EMAIL} · senha {DEMO_SENHA}
        </Text>

        <Link href="/register" style={estilos.link}>
          Não tem conta? Cadastre-se
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo },
  cartao: { width: '100%', maxWidth: 440, backgroundColor: Cores.card, borderRadius: 14, padding: 24 },
  titulo: { fontSize: 28, fontFamily: Fontes.bold, color: Cores.texto, textAlign: 'center', marginBottom: 6 },
  subtitulo: { fontSize: 14, color: Cores.textoSecundario, fontFamily: Fontes.regular, textAlign: 'center', marginBottom: 28 },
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
  senhaWrap: { position: 'relative', justifyContent: 'center' },
  senhaInput: { paddingRight: 48 },
  olho: { position: 'absolute', right: 6, top: 0, height: 50, width: 40, alignItems: 'center', justifyContent: 'center' },
  olhoTexto: { fontSize: 16 },
  caixaErro: { backgroundColor: `${Cores.perigo}22`, borderWidth: 1, borderColor: Cores.perigo, borderRadius: 8, padding: 10, marginBottom: 12 },
  erro: { color: Cores.perigo, textAlign: 'center', fontFamily: Fontes.regular, fontSize: 13, lineHeight: 18 },
  botao: { backgroundColor: Cores.destaque, padding: 15, borderRadius: 10, marginTop: 4, alignItems: 'center' },
  botaoDesativado: { opacity: 0.6 },
  botaoTexto: { color: '#0A0A0F', fontFamily: Fontes.bold, fontSize: 16 },
  divisor: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 18 },
  divisorLinha: { flex: 1, height: 1, backgroundColor: Cores.borda },
  divisorTexto: { color: Cores.textoSecundario, fontSize: 12, fontFamily: Fontes.regular },
  botaoDemo: { backgroundColor: Cores.cardAlt, borderWidth: 1, borderColor: Cores.borda, padding: 14, borderRadius: 10, alignItems: 'center' },
  botaoDemoTexto: { color: Cores.texto, fontFamily: Fontes.semibold, fontSize: 14, textAlign: 'center' },
  demoLegenda: { color: Cores.textoSecundario, fontSize: 11, fontFamily: Fontes.regular, textAlign: 'center', marginTop: 8, lineHeight: 15 },
  link: { color: Cores.destaque, textAlign: 'center', marginTop: 22, fontSize: 14, fontFamily: Fontes.regular },
});
