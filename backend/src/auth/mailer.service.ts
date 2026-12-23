// Envio de e-mail por SMTP (nodemailer), configurado por variáveis de
// ambiente: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS e MAIL_FROM.
// Nenhum segredo real vive no código — sem SMTP configurado, nenhum
// e-mail sai de verdade:
// - em desenvolvimento (NODE_ENV != production), o código de
//   confirmação é registrado no log do servidor para teste local;
// - em produção sem SMTP, só registramos que o envio foi pulado,
//   NUNCA o código. Configure o SMTP antes de abrir para usuários.
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);

  constructor(private config: ConfigService) {}

  private transporte() {
    const host = this.config.get<string>('SMTP_HOST');
    if (!host) return null;
    const porta = Number(this.config.get<string>('SMTP_PORT') ?? 587);
    const usuario = this.config.get<string>('SMTP_USER');
    const senha = this.config.get<string>('SMTP_PASS');
    return nodemailer.createTransport({
      host,
      port: porta,
      secure: porta === 465,
      auth: usuario && senha ? { user: usuario, pass: senha } : undefined,
    });
  }

  async enviarCodigoVerificacao(email: string, nome: string, codigo: string): Promise<void> {
    const transporte = this.transporte();
    if (!transporte) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        this.logger.warn(
          `SMTP não configurado: código de confirmação para ${email} NÃO foi enviado. ` +
            'Configure SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/MAIL_FROM.',
        );
      } else {
        // Só em desenvolvimento: permite testar o fluxo localmente
        // sem servidor de e-mail. Nunca logar código em produção.
        this.logger.log(
          `[dev] Código de confirmação para ${email}: ${codigo} (válido por 15 minutos)`,
        );
      }
      return;
    }

    const remetente =
      this.config.get<string>('MAIL_FROM') ?? 'Global Finance <no-reply@globalfinance.app>';
    await transporte.sendMail({
      from: remetente,
      to: email,
      subject: 'Seu código de confirmação — Global Finance',
      text:
        `Olá, ${nome}!\n\n` +
        `Seu código de confirmação do Global Finance é: ${codigo}\n\n` +
        'Ele vale por 15 minutos. Se você não criou esta conta, ignore este e-mail.\n',
      html:
        `<p>Olá, ${nome}!</p>` +
        `<p>Seu código de confirmação do <strong>Global Finance</strong> é:</p>` +
        `<p style="font-size:28px;letter-spacing:6px"><strong>${codigo}</strong></p>` +
        '<p>Ele vale por 15 minutos. Se você não criou esta conta, ignore este e-mail.</p>',
    });
  }
}
