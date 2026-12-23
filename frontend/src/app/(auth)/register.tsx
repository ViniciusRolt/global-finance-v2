// Tela de cadastro — mesmo visual da tela de login (Figma).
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
import { AuthError } from '@/services/auth';

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen() {
  const { cadastrar } = useAuth();
  const router = useRouter();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  const handleCadastro = async () => {
    if (!nome.trim() || !email.trim() || !senha) {
      setErro('Preencha todos os campos');
      return;
    }
    if (!EMAIL_VALIDO.test(email.trim())) {
      setErro('Digite um e-mail válido, ex.: voce@email.com');
      return;
    }
    // mesma regra do backend (MinLength 8)
    if (senha.length < 8) {
      setErro('A senha precisa ter pelo menos 8 caracteres');
      return;
    }
    setErro('');
    setCarregando(true);
    try {
      const emailLimpo = email.trim().toLowerCase();
      await cadastrar({ nome: nome.trim(), email: emailLimpo, senha });
      // Cadastro pede confirmação: código de 6 dígitos no e-mail.
      router.push({ pathname: '/confirmar-email', params: { email: emailLimpo } } as never);
    } catch (error: any) {
      if (error instanceof AuthError && error.code === 'EMAIL_NAO_VERIFICADO') {
        router.push({
          pathname: '/confirmar-email',
          params: { email: email.trim().toLowerCase() },
        } as never);
        return;
      }
      setErro(error.message ?? 'Não foi possível criar a conta');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={estilos.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={estilos.cartao}>
        <Text style={estilos.titulo}>Criar conta</Text>
        <Text style={estilos.subtitulo}>Enviamos um código de confirmação para o seu e-mail</Text>

        <Text style={estilos.rotulo}>Nome</Text>
        <TextInput
          style={estilos.input}
          placeholder="Seu nome"
          placeholderTextColor={Cores.textoSecundario}
          value={nome}
          onChangeText={(t) => {
            setNome(t);
            setErro('');
          }}
          editable={!carregando}
          accessibilityLabel="Nome"
        />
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
          editable={!carregando}
          accessibilityLabel="E-mail"
        />
        <Text style={estilos.rotulo}>Senha</Text>
        <View style={estilos.senhaWrap}>
          <TextInput
            style={[estilos.input, estilos.senhaInput]}
            placeholder="Mínimo de 8 caracteres"
            placeholderTextColor={Cores.textoSecundario}
            value={senha}
            onChangeText={(t) => {
              setSenha(t);
              setErro('');
            }}
            secureTextEntry={!mostrarSenha}
            autoComplete="password"
            textContentType="newPassword"
            editable={!carregando}
            onSubmitEditing={handleCadastro}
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

        {erro ? (
          <View style={estilos.caixaErro}>
            <Text style={estilos.erro}>{erro}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={[estilos.botao, carregando && estilos.botaoDesativado]}
          onPress={handleCadastro}
          disabled={carregando}>
          <Text style={estilos.botaoTexto}>{carregando ? 'Criando...' : 'Criar conta'}</Text>
        </TouchableOpacity>

        <Link href="/login" style={estilos.link}>
          Já tem conta? Entrar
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
  link: { color: Cores.destaque, textAlign: 'center', marginTop: 22, fontSize: 14, fontFamily: Fontes.regular },
});
