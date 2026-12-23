// Rotas de autenticação e segurança: /auth/*
import { Body, Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateUserDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import {
  ConfirmarEmailDto,
  ConfirmarTotpDto,
  DesativarTotpDto,
  ReenviarCodigoDto,
} from './dto/seguranca.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  // Cadastro: cria a conta e envia o código de confirmação por e-mail.
  @Post('register')
  async register(@Body() data: CreateUserDto) {
    return this.authService.register(data);
  }

  // Confirmar o e-mail com o código de 6 dígitos (emite a sessão).
  @Post('confirmar-email')
  async confirmarEmail(@Body() data: ConfirmarEmailDto) {
    return this.authService.confirmarEmail(data);
  }

  // Reenviar o código (no mínimo 60s entre envios).
  @Post('reenviar-codigo')
  async reenviarCodigo(@Body() data: ReenviarCodigoDto) {
    return this.authService.reenviarCodigo(data);
  }

  // Login: e-mail + senha e, se ativado, código do autenticador.
  @Post('login')
  async login(@Body() data: LoginDto) {
    return this.authService.login(data);
  }

  // ===== Verificação em duas etapas (autenticado) =====
  @UseGuards(JwtAuthGuard)
  @Get('2fa/status')
  async statusSeguranca(@Request() req: any) {
    return this.authService.statusSeguranca(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('2fa/iniciar')
  async iniciarTotp(@Request() req: any) {
    return this.authService.iniciarTotp(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('2fa/confirmar')
  async confirmarTotp(@Request() req: any, @Body() data: ConfirmarTotpDto) {
    return this.authService.confirmarTotp(req.user.id, data);
  }

  @UseGuards(JwtAuthGuard)
  @Post('2fa/desativar')
  async desativarTotp(@Request() req: any, @Body() data: DesativarTotpDto) {
    return this.authService.desativarTotp(req.user.id, data);
  }
}
