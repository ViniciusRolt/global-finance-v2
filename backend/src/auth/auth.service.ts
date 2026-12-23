// Autenticação e segurança da conta:
// - Cadastro com confirmação de e-mail por código de 6 dígitos
//   (só o hash do código fica no banco; expira em 15 minutos, com
//   limite de tentativas e de reenvio).
// - Login com bloqueio temporário após tentativas erradas seguidas.
// - Verificação em duas etapas opcional por aplicativo autenticador
//   (TOTP, ex.: Google Authenticator). Sem SMS.
// O JWT completo só é emitido depois de e-mail confirmado e, quando
// ativado, do código do autenticador.
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma.service';
import { MailerService } from './mailer.service';
import { CreateUserDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import {
  ConfirmarEmailDto,
  ConfirmarTotpDto,
  DesativarTotpDto,
  ReenviarCodigoDto,
} from './dto/seguranca.dto';
import { chaveManual, gerarSegredoTotp, urlOtpauth, verificarCodigoTotp } from './totp';

const CODIGO_VALIDADE_MS = 15 * 60 * 1000;
const CODIGO_TENTATIVAS_MAX = 5;
const REENVIO_INTERVALO_MS = 60 * 1000;
const LOGIN_TENTATIVAS_MAX = 5;
const LOGIN_BLOQUEIO_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
    private mailer: MailerService,
  ) {}

  private normalizarEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  // Hash do código de confirmação com o segredo do servidor (HMAC):
  // vazar o banco não revela códigos válidos.
  private hashCodigo(email: string, codigo: string): string {
    const segredo = this.config.get<string>('JWT_SECRET') ?? 'sua-chave-secreta';
    return createHmac('sha256', segredo).update(`${email}:${codigo}`).digest('hex');
  }

  private async gerarEEnviarCodigo(usuario: { id: string; email: string; nome: string }) {
    const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.user.update({
      where: { id: usuario.id },
      data: {
        codigoVerificacaoHash: this.hashCodigo(usuario.email, codigo),
        codigoVerificacaoExpiraEm: new Date(Date.now() + CODIGO_VALIDADE_MS),
        codigoVerificacaoTentativas: 0,
        codigoVerificacaoEnviadoEm: new Date(),
      },
    });
    await this.mailer.enviarCodigoVerificacao(usuario.email, usuario.nome, codigo);
  }

  private sessao(usuario: { id: string; email: string; nome: string }) {
    return {
      access_token: this.jwtService.sign({ sub: usuario.id, email: usuario.email }),
      usuario: { id: usuario.id, email: usuario.email, nome: usuario.nome },
    };
  }

  // ===== CADASTRO =====
  // Cria a conta NÃO verificada e envia o código. Não emite JWT:
  // a sessão só nasce depois da confirmação do e-mail.
  async register(data: CreateUserDto) {
    const email = this.normalizarEmail(data.email);
    const existente = await this.prisma.user.findUnique({ where: { email } });
    if (existente) {
      if (!existente.emailVerificadoEm) {
        throw new HttpException(
          {
            message: 'Este e-mail já tem uma conta aguardando confirmação. Digite o código que enviamos.',
            code: 'EMAIL_NAO_VERIFICADO',
            email,
          },
          HttpStatus.CONFLICT,
        );
      }
      throw new BadRequestException('E-mail já cadastrado');
    }

    const senhaHasheada = await bcrypt.hash(data.senha, 10);
    const usuario = await this.prisma.user.create({
      data: { email, senha: senhaHasheada, nome: data.nome },
    });
    await this.gerarEEnviarCodigo(usuario);
    return {
      precisaVerificarEmail: true,
      email,
      mensagem: 'Enviamos um código de 6 dígitos para o seu e-mail. Ele vale por 15 minutos.',
    };
  }

  // ===== CONFIRMAR E-MAIL =====
  async confirmarEmail(data: ConfirmarEmailDto) {
    const email = this.normalizarEmail(data.email);
    const usuario = await this.prisma.user.findUnique({ where: { email } });
    if (!usuario) throw new BadRequestException('Código inválido ou expirado');
    if (usuario.emailVerificadoEm) return this.sessao(usuario);

    if (
      !usuario.codigoVerificacaoHash ||
      !usuario.codigoVerificacaoExpiraEm ||
      usuario.codigoVerificacaoExpiraEm < new Date()
    ) {
      throw new HttpException(
        { message: 'Código expirado. Peça um novo código.', code: 'CODIGO_EXPIRADO' },
        HttpStatus.BAD_REQUEST,
      );
    }
    if (usuario.codigoVerificacaoTentativas >= CODIGO_TENTATIVAS_MAX) {
      throw new HttpException(
        { message: 'Muitas tentativas. Peça um novo código.', code: 'CODIGO_BLOQUEADO' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const esperado = Buffer.from(usuario.codigoVerificacaoHash);
    const recebido = Buffer.from(this.hashCodigo(email, data.codigo));
    const valido =
      esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
    if (!valido) {
      await this.prisma.user.update({
        where: { id: usuario.id },
        data: { codigoVerificacaoTentativas: { increment: 1 } },
      });
      throw new BadRequestException('Código inválido. Confira e tente de novo.');
    }

    const confirmado = await this.prisma.user.update({
      where: { id: usuario.id },
      data: {
        emailVerificadoEm: new Date(),
        codigoVerificacaoHash: null,
        codigoVerificacaoExpiraEm: null,
        codigoVerificacaoTentativas: 0,
      },
    });
    return this.sessao(confirmado);
  }

  // ===== REENVIAR CÓDIGO =====
  // Resposta genérica para não revelar se o e-mail existe; o limite
  // de 60s entre envios vale para contas aguardando confirmação.
  async reenviarCodigo(data: ReenviarCodigoDto) {
    const email = this.normalizarEmail(data.email);
    const usuario = await this.prisma.user.findUnique({ where: { email } });
    if (usuario && !usuario.emailVerificadoEm) {
      const ultimo = usuario.codigoVerificacaoEnviadoEm?.getTime() ?? 0;
      const esperaMs = REENVIO_INTERVALO_MS - (Date.now() - ultimo);
      if (esperaMs > 0) {
        throw new HttpException(
          {
            message: `Aguarde ${Math.ceil(esperaMs / 1000)}s para pedir outro código.`,
            code: 'AGUARDE_REENVIO',
            segundosRestantes: Math.ceil(esperaMs / 1000),
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      await this.gerarEEnviarCodigo(usuario);
    }
    return { enviado: true, mensagem: 'Se houver uma conta aguardando confirmação, enviamos um novo código.' };
  }

  // ===== LOGIN =====
  async login(data: LoginDto) {
    const email = this.normalizarEmail(data.email);
    const usuario = await this.prisma.user.findUnique({ where: { email } });
    // Erro genérico: não dizemos se o e-mail existe.
    if (!usuario) throw new UnauthorizedException('E-mail ou senha inválidos');

    if (usuario.loginBloqueadoAte && usuario.loginBloqueadoAte > new Date()) {
      const minutos = Math.ceil((usuario.loginBloqueadoAte.getTime() - Date.now()) / 60000);
      throw new HttpException(
        {
          message: `Muitas tentativas erradas. Tente de novo em ${minutos} min.`,
          code: 'LOGIN_BLOQUEADO',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const senhaValida = await bcrypt.compare(data.senha, usuario.senha);
    if (!senhaValida) {
      await this.registrarFalhaLogin(usuario.id, usuario.loginTentativas);
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    if (!usuario.emailVerificadoEm) {
      throw new HttpException(
        {
          message: 'Confirme seu e-mail com o código que enviamos para entrar.',
          code: 'EMAIL_NAO_VERIFICADO',
          email,
        },
        HttpStatus.FORBIDDEN,
      );
    }

    // Dois fatores: o JWT completo só sai depois do código válido.
    if (usuario.totpAtivadoEm && usuario.totpSecret) {
      if (!data.codigoTotp) {
        throw new HttpException(
          {
            message: 'Digite o código do aplicativo autenticador.',
            code: 'TOTP_NECESSARIO',
          },
          HttpStatus.UNAUTHORIZED,
        );
      }
      if (!verificarCodigoTotp(usuario.totpSecret, data.codigoTotp)) {
        await this.registrarFalhaLogin(usuario.id, usuario.loginTentativas);
        throw new HttpException(
          { message: 'Código do autenticador inválido.', code: 'TOTP_INVALIDO' },
          HttpStatus.UNAUTHORIZED,
        );
      }
    }

    await this.prisma.user.update({
      where: { id: usuario.id },
      data: { loginTentativas: 0, loginBloqueadoAte: null },
    });
    return this.sessao(usuario);
  }

  private async registrarFalhaLogin(userId: string, tentativasAtuais: number) {
    const tentativas = tentativasAtuais + 1;
    await this.prisma.user.update({
      where: { id: userId },
      data:
        tentativas >= LOGIN_TENTATIVAS_MAX
          ? { loginTentativas: 0, loginBloqueadoAte: new Date(Date.now() + LOGIN_BLOQUEIO_MS) }
          : { loginTentativas: tentativas },
    });
  }

  // ===== DOIS FATORES (TOTP) =====
  async statusSeguranca(userId: string) {
    const usuario = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!usuario) throw new UnauthorizedException('Usuário não encontrado');
    return {
      emailVerificado: !!usuario.emailVerificadoEm,
      totpAtivado: !!usuario.totpAtivadoEm,
      totpAtivadoEm: usuario.totpAtivadoEm,
    };
  }

  // Gera o segredo PENDENTE e devolve QR/chave manual uma única vez.
  // Só vira ativo depois de confirmar um código válido do aplicativo.
  async iniciarTotp(userId: string) {
    const usuario = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!usuario) throw new UnauthorizedException('Usuário não encontrado');
    if (usuario.totpAtivadoEm) {
      throw new BadRequestException('A verificação em duas etapas já está ativada.');
    }
    const segredo = gerarSegredoTotp();
    await this.prisma.user.update({
      where: { id: userId },
      data: { totpPendenteSecret: segredo },
    });
    return {
      otpauthUrl: urlOtpauth(segredo, usuario.email),
      chaveManual: chaveManual(segredo),
      emissor: 'Global Finance',
      conta: usuario.email,
    };
  }

  async confirmarTotp(userId: string, data: ConfirmarTotpDto) {
    const usuario = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!usuario?.totpPendenteSecret) {
      throw new BadRequestException('Comece a ativação antes de confirmar o código.');
    }
    if (!verificarCodigoTotp(usuario.totpPendenteSecret, data.codigo)) {
      throw new BadRequestException('Código inválido. Confira o aplicativo e tente de novo.');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        totpSecret: usuario.totpPendenteSecret,
        totpPendenteSecret: null,
        totpAtivadoEm: new Date(),
      },
    });
    return { totpAtivado: true };
  }

  // Desativar exige senha ou um código válido do autenticador.
  async desativarTotp(userId: string, data: DesativarTotpDto) {
    const usuario = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!usuario?.totpAtivadoEm || !usuario.totpSecret) {
      throw new BadRequestException('A verificação em duas etapas não está ativada.');
    }
    const senhaOk = data.senha ? await bcrypt.compare(data.senha, usuario.senha) : false;
    const codigoOk = data.codigo ? verificarCodigoTotp(usuario.totpSecret, data.codigo) : false;
    if (!senhaOk && !codigoOk) {
      throw new UnauthorizedException('Informe sua senha ou um código válido do autenticador.');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { totpSecret: null, totpPendenteSecret: null, totpAtivadoEm: null },
    });
    return { totpAtivado: false };
  }
}
