// Importacoes
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';        // Modulo JWT
import { PassportModule } from '@nestjs/passport'; // Modulo Passport
import { ConfigService } from '@nestjs/config';    // Servico de configuracao
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MailerService } from './mailer.service';
import { JwtStrategy } from './jwt.strategy';
import { PrismaService } from '../prisma.service';

// @Module = decorador que define um modulo
@Module({
  // imports = modulos que este modulo precisa
  imports: [
    // PassportModule = biblioteca de autenticacao
    PassportModule,
    
    // JwtModule = modulo de JWT
    // registerAsync = configuracao assincrona (espera ConfigService)
    JwtModule.registerAsync({
      // inject = injeta o ConfigService
      inject: [ConfigService],
      
      // useFactory = usa uma funcao para criar a configuracao
      useFactory: (configService: ConfigService) => ({
        // JWT_SECRET vem do .env. Sem ele, o app usa um valor de
        // desenvolvimento — NUNCA suba isso para produção sem trocar.
        secret: configService.get<string>('JWT_SECRET') || 'dev-apenas-troque-este-segredo',
        signOptions: {
          // O tipo de expiresIn aceita valores como '7d'/'24h'; o cast
          // abaixo só diz ao TypeScript que a string do .env segue
          // esse formato (ex.: JWT_EXPIRATION=7d).
          expiresIn: (configService.get<string>('JWT_EXPIRATION') || '7d') as `${number}${'ms' | 's' | 'm' | 'h' | 'd' | 'w' | 'y'}`,
        },
      }),
    }),
  ],
  
  // controllers = as rotas HTTP deste modulo
  controllers: [AuthController],
  
  // providers = os servicos disponiveis
  providers: [
    AuthService,   // Logica de autenticacao
    MailerService, // Codigo de confirmacao por e-mail (SMTP)
    JwtStrategy,   // Validacao do JWT
    PrismaService, // Banco de dados
  ],
  
  // exports = o que este modulo oferece para outros modulos
  // Exemplo: UsersModule pode usar JwtStrategy
  exports: [JwtStrategy, PassportModule],
})
export class AuthModule {}