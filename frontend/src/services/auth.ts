import AsyncStorage from '@react-native-async-storage/async-storage';
import api from './api';

export interface LoginCredentials {
  email: string;
  senha: string;
  codigoTotp?: string;
}

export interface RegisterCredentials {
  nome: string;
  email: string;
  senha: string;
}

export interface Usuario {
  id: string;
  email: string;
  nome: string;
}

export interface AuthResponse {
  access_token: string;
  usuario: Usuario;
}

export interface CadastroResponse {
  precisaVerificarEmail: true;
  email: string;
  mensagem: string;
}

export interface StatusSeguranca {
  emailVerificado: boolean;
  totpAtivado: boolean;
  totpAtivadoEm: string | null;
}

export interface InicioTotp {
  otpauthUrl: string;
  chaveManual: string;
  emissor: string;
  conta: string;
}

// Erro da API com o código identificável do backend (ex.:
// EMAIL_NAO_VERIFICADO, TOTP_NECESSARIO) para a tela reagir.
export class AuthError extends Error {
  code?: string;
  segundosRestantes?: number;
  constructor(mensagem: string, code?: string, segundosRestantes?: number) {
    super(mensagem);
    this.code = code;
    this.segundosRestantes = segundosRestantes;
  }
}

function converterErro(error: any, padrao: string): AuthError {
  const dados = error?.response?.data;
  const msg = dados?.message;
  const mensagem = Array.isArray(msg)
    ? msg.join('\n')
    : typeof msg === 'string'
      ? msg
      : error?.code === 'ERR_NETWORK'
        ? 'Não foi possível conectar ao servidor'
        : padrao;
  return new AuthError(mensagem, dados?.code, dados?.segundosRestantes);
}

async function salvarSessao(dados: AuthResponse) {
  await AsyncStorage.setItem('token', dados.access_token);
  await AsyncStorage.setItem('usuario', JSON.stringify(dados.usuario));
}

class AuthService {
  // Cadastro não emite sessão: devolve o pedido de confirmação de
  // e-mail. A sessão nasce em confirmarEmail.
  async register(credentials: RegisterCredentials): Promise<CadastroResponse> {
    try {
      const { data } = await api.post<CadastroResponse>('/auth/register', credentials);
      return data;
    } catch (error: any) {
      throw converterErro(error, 'Erro ao registrar');
    }
  }

  async confirmarEmail(email: string, codigo: string): Promise<AuthResponse> {
    try {
      const { data } = await api.post<AuthResponse>('/auth/confirmar-email', { email, codigo });
      await salvarSessao(data);
      return data;
    } catch (error: any) {
      throw converterErro(error, 'Não foi possível confirmar o código');
    }
  }

  async reenviarCodigo(email: string): Promise<void> {
    try {
      await api.post('/auth/reenviar-codigo', { email });
    } catch (error: any) {
      throw converterErro(error, 'Não foi possível reenviar o código');
    }
  }

  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      const { data } = await api.post<AuthResponse>('/auth/login', credentials);
      await salvarSessao(data);
      return data;
    } catch (error: any) {
      throw converterErro(error, 'Erro ao fazer login');
    }
  }

  // ===== Verificação em duas etapas (autenticador) =====
  async statusSeguranca(): Promise<StatusSeguranca> {
    const { data } = await api.get<StatusSeguranca>('/auth/2fa/status');
    return data;
  }

  async iniciarTotp(): Promise<InicioTotp> {
    try {
      const { data } = await api.post<InicioTotp>('/auth/2fa/iniciar');
      return data;
    } catch (error: any) {
      throw converterErro(error, 'Não foi possível iniciar a ativação');
    }
  }

  async confirmarTotp(codigo: string): Promise<void> {
    try {
      await api.post('/auth/2fa/confirmar', { codigo });
    } catch (error: any) {
      throw converterErro(error, 'Não foi possível confirmar o código');
    }
  }

  async desativarTotp(dados: { senha?: string; codigo?: string }): Promise<void> {
    try {
      await api.post('/auth/2fa/desativar', dados);
    } catch (error: any) {
      throw converterErro(error, 'Não foi possível desativar');
    }
  }

  async logout(): Promise<void> {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('usuario');
  }

  async getUser(): Promise<Usuario | null> {
    try {
      const usuario = await AsyncStorage.getItem('usuario');
      const token = await AsyncStorage.getItem('token');
      return usuario && token ? JSON.parse(usuario) : null;
    } catch {
      return null;
    }
  }
}

export default new AuthService();
