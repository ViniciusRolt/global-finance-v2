import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Validação global: rejeita campos que não estão no DTO (whitelist) e
  // converte os tipos (ex.: "123" -> 123) antes de chegar no service.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // CORS: em desenvolvimento libera tudo; em produção defina FRONTEND_URL
  // com a origem exata do app (nunca deixe "*" com dados financeiros).
  const frontendUrl = process.env.FRONTEND_URL;
  app.enableCors(frontendUrl ? { origin: frontendUrl } : undefined);

  const porta = process.env.PORT || 3000;
  await app.listen(porta);
  console.log(`Servidor rodando em http://localhost:${porta}`);
}

bootstrap();
