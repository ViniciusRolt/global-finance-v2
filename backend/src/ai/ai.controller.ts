import { Body, Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private aiService: AiService) {}

  // GET /ai/sugestoes — cards da Visão geral, calculados dos dados reais.
  @Get('sugestoes')
  sugestoes(@Request() req: any) {
    return this.aiService.sugestoes(req.user.id);
  }

  // POST /ai/conselheiro { pergunta } — conversa determinística.
  // Basic: limite mensal de perguntas (modelo proposto); Plus: liberado.
  @Post('conselheiro')
  perguntar(@Request() req: any, @Body() data: { pergunta: string }) {
    return this.aiService.perguntar(req.user.id, data?.pergunta ?? '');
  }
}
