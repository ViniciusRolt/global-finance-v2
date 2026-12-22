import { Body, Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PlansService } from './plans.service';

@Controller('plans')
@UseGuards(JwtAuthGuard)
export class PlansController {
  constructor(private plansService: PlansService) {}

  // GET /plans/me — plano atual, limites (modelo proposto) e uso.
  @Get('me')
  meuPlano(@Request() req: any) {
    return this.plansService.meuPlano(req.user.id);
  }

  // POST /plans/dev/alternar { plano: 'plus' | 'basic' }
  // Só funciona com ALLOW_DEV_PLAN_SWITCH=true (teste/demo local).
  @Post('dev/alternar')
  alternar(@Request() req: any, @Body() data: { plano: string }) {
    return this.plansService.alternarPlanoDev(req.user.id, data?.plano);
  }
}
