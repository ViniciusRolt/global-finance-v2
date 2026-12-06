import { Body, Controller, Delete, Get, Param, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GoalsService } from './goals.service';
import { CreateGoalDto } from './dto/create-goal.dto';

@Controller('goals')
@UseGuards(JwtAuthGuard)
export class GoalsController {
  constructor(private goalsService: GoalsService) {}

  @Get()
  listar(@Request() req: any) {
    return this.goalsService.listar(req.user.id);
  }

  @Post()
  criar(@Request() req: any, @Body() data: CreateGoalDto) {
    return this.goalsService.criar(req.user.id, data);
  }

  // POST /goals/:id/aporte { valorCentavos: 5000 } — soma R$ 50,00 à meta.
  @Post(':id/aporte')
  aporte(@Request() req: any, @Param('id') id: string, @Body() data: { valorCentavos: number }) {
    return this.goalsService.aporte(req.user.id, id, data.valorCentavos);
  }

  @Delete(':id')
  remover(@Request() req: any, @Param('id') id: string) {
    return this.goalsService.remover(req.user.id, id);
  }
}
