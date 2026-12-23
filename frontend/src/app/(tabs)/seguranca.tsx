// Configurações > Segurança: estado do e-mail e da verificação em
// duas etapas por aplicativo autenticador (Google Authenticator),
// com ativação em passos (QR code ou chave manual + código) e
// desativação exigindo senha ou código válido. Sem SMS.
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import authService, { InicioTotp, StatusSeguranca } from '@/services/auth';
import { useAuth } from '@/context/auth-context';
import { Cores, Fontes } from '@/constants/cores';

export default function SegurancaScreen() {
  const { usuario, sair } = useAuth();
  const router = useRouter();
  const [status, setStatus] = useState<StatusSeguranca | null>(null);
  const [inicio, setInicio] = useState<InicioTotp | null>(null);
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  const carregar = useCallback(async () => {
    try {
      setStatus(await authService.statusSeguranca());
    } catch {
      setErro('Não foi possível carregar o estado da segurança');
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const iniciar = async () => {
    setErro('');
    setAviso('');
    setOcupado(true);
    try {
      setInicio(await authService.iniciarTotp());
      setCodigo('');
    } catch (error: any) {
      setErro(error.message ?? 'Não foi possível iniciar a ativação');
    } finally {
      setOcupado(false);
    }
  };

  const confirmar = async () => {
    if (!/^\d{6}$/.test(codigo)) {
      setErro('Digite o código de 6 dígitos do aplicativo autenticador');
      return;
    }
    setErro('');
    setOcupado(true);
    try {
      await authService.confirmarTotp(codigo);
      setInicio(null);
      setCodigo('');
      setAviso('Verificação em duas etapas ativada.');
      await carregar();
    } catch (error: any) {
      setErro(error.message ?? 'Não foi possível confirmar o código');
    } finally {
      setOcupado(false);
    }
  };

  const desativar = async () => {
    if (!senha && !/^\d{6}$/.test(codigo)) {
      setErro('Informe sua senha ou um código válido do autenticador');
      return;
    }
    setErro('');
    setAviso('');
    setOcupado(true);
    try {
      await authService.desativarTotp({
        senha: senha || undefined,
        codigo: /^\d{6}$/.test(codigo) ? codigo : undefined,
      });
      setSenha('');
      setCodigo('');
      setAviso('Verificação em duas etapas desativada.');
      await carregar();
    } catch (error: any) {
      setErro(error.message ?? 'Não foi possível desativar');
    } finally {
      setOcupado(false);
    }
  };

  if (carregando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator color={Cores.destaque} />
      </View>
    );
  }

  const ativado = !!status?.totpAtivado;

  return (
    <ScrollView
      style={estilos.container}
      contentContainerStyle={{ padding: 20, maxWidth: 640, alignSelf: 'center', width: '100%' }}>
      <TouchableOpacity onPress={() => router.back()}>
        <Text style={estilos.voltar}>← Voltar</Text>
      </TouchableOpacity>
      <Text style={estilos.titulo}>Segurança</Text>
      <Text style={estilos.subtitulo}>{usuario?.email}</Text>

      {erro ? (
        <View style={estilos.caixaErro}>
          <Text style={estilos.erro}>{erro}</Text>
        </View>
      ) : null}
      {aviso ? <Text style={estilos.aviso}>{aviso}</Text> : null}

      <View style={estilos.card}>
        <Text style={estilos.cardTitulo}>E-mail</Text>
        <Text style={estilos.texto}>
          {status?.emailVerificado ? 'E-mail confirmado ✓' : 'E-mail ainda não confirmado'}
        </Text>
      </View>

      <View style={estilos.card}>
        <Text style={estilos.cardTitulo}>Verificação em duas etapas</Text>
        <Text style={estilos.texto}>
          {ativado
            ? 'Ativada pelo aplicativo autenticador. Ao entrar, pedimos o código de 6 dígitos.'
            : 'Não ativada. Com ela, além da senha, o login pede o código do Google Authenticator (ou outro aplicativo autenticador).'}
        </Text>

        {!ativado && !inicio ? (
          <TouchableOpacity
            style={[estilos.botao, ocupado && estilos.botaoDesativado]}
            onPress={iniciar}
            disabled={ocupado}>
            <Text style={estilos.botaoTexto}>Ativar com autenticador</Text>
          </TouchableOpacity>
        ) : null}

        {!ativado && inicio ? (
          <View style={estilos.passos}>
            <Text style={estilos.passo}>1. Abra o Google Authenticator e escaneie o QR code:</Text>
            <View style={estilos.qrWrap}>
              <QRCode value={inicio.otpauthUrl} size={180} backgroundColor="#FFFFFF" color="#0A0A0F" />
            </View>
            <Text style={estilos.passo}>Sem câmera? Digite a chave manual:</Text>
            <Text selectable style={estilos.chave}>
              {inicio.chaveManual}
            </Text>
            <Text style={estilos.passo}>2. Digite o código de 6 dígitos do aplicativo:</Text>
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
              accessibilityLabel="Código do autenticador"
            />
            <TouchableOpacity
              style={[estilos.botao, ocupado && estilos.botaoDesativado]}
              onPress={confirmar}
              disabled={ocupado}>
              <Text style={estilos.botaoTexto}>{ocupado ? 'Confirmando...' : 'Confirmar ativação'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setInicio(null)} disabled={ocupado}>
              <Text style={estilos.cancelar}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {ativado ? (
          <View style={estilos.passos}>
            <Text style={estilos.passo}>Para desativar, informe sua senha ou um código válido:</Text>
            <TextInput
              style={estilos.input}
              placeholder="Sua senha"
              placeholderTextColor={Cores.textoSecundario}
              value={senha}
              onChangeText={(t) => {
                setSenha(t);
                setErro('');
              }}
              secureTextEntry
              autoComplete="password"
              editable={!ocupado}
              accessibilityLabel="Senha"
            />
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
              editable={!ocupado}
              accessibilityLabel="Código do autenticador"
            />
            <TouchableOpacity
              style={[estilos.botaoPerigo, ocupado && estilos.botaoDesativado]}
              onPress={desativar}
              disabled={ocupado}>
              <Text style={estilos.botaoPerigoTexto}>Desativar verificação</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      <TouchableOpacity style={estilos.botaoSecundario} onPress={sair}>
        <Text style={estilos.botaoSecundarioTexto}>Sair da conta</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: Cores.fundo },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Cores.fundo },
  voltar: { color: Cores.destaque, fontSize: 14, fontFamily: Fontes.media, marginBottom: 16 },
  titulo: { color: Cores.texto, fontSize: 24, fontFamily: Fontes.bold },
  subtitulo: { color: Cores.textoSecundario, fontSize: 13, fontFamily: Fontes.regular, marginTop: 4, marginBottom: 20 },
  card: { backgroundColor: Cores.card, borderRadius: 14, padding: 20, marginBottom: 16 },
  cardTitulo: { color: Cores.texto, fontSize: 15, fontFamily: Fontes.semibold, marginBottom: 8 },
  texto: { color: Cores.textoSuave, fontSize: 13, fontFamily: Fontes.regular, lineHeight: 19 },
  passos: { marginTop: 16, gap: 12 },
  passo: { color: Cores.textoSuave, fontSize: 13, fontFamily: Fontes.regular, lineHeight: 19 },
  qrWrap: { alignSelf: 'center', backgroundColor: '#FFFFFF', padding: 12, borderRadius: 12 },
  chave: { color: Cores.texto, fontSize: 15, fontFamily: Fontes.semibold, textAlign: 'center', letterSpacing: 1 },
  input: {
    borderWidth: 1,
    borderColor: Cores.borda,
    backgroundColor: Cores.fundo,
    color: Cores.texto,
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
    fontFamily: Fontes.regular,
  },
  codigo: { textAlign: 'center', fontSize: 22, letterSpacing: 6, fontFamily: Fontes.bold },
  caixaErro: { backgroundColor: `${Cores.perigo}22`, borderWidth: 1, borderColor: Cores.perigo, borderRadius: 8, padding: 10, marginBottom: 12 },
  erro: { color: Cores.perigo, textAlign: 'center', fontFamily: Fontes.regular, fontSize: 13, lineHeight: 18 },
  aviso: { color: Cores.destaque, fontFamily: Fontes.regular, fontSize: 13, marginBottom: 12 },
  botao: { backgroundColor: Cores.destaque, padding: 15, borderRadius: 10, marginTop: 16, alignItems: 'center' },
  botaoDesativado: { opacity: 0.6 },
  botaoTexto: { color: '#0A0A0F', fontFamily: Fontes.bold, fontSize: 15 },
  botaoPerigo: { borderWidth: 1, borderColor: Cores.perigo, padding: 14, borderRadius: 10, alignItems: 'center' },
  botaoPerigoTexto: { color: Cores.perigo, fontFamily: Fontes.semibold, fontSize: 14 },
  botaoSecundario: { backgroundColor: Cores.cardAlt, borderWidth: 1, borderColor: Cores.borda, padding: 14, borderRadius: 10, alignItems: 'center' },
  botaoSecundarioTexto: { color: Cores.texto, fontFamily: Fontes.semibold, fontSize: 14 },
  cancelar: { color: Cores.textoSecundario, textAlign: 'center', fontFamily: Fontes.regular, fontSize: 13 },
});
