import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateGoalDto } from './dto/create-goal.dto';

@Injectable()
export class GoalsService {
  constructor(private prisma: PrismaService) {}

  private async buscarDoUsuario(userId: string, id: string) {
    const meta = await this.prisma.goal.findUnique({ where: { id } });
    if (!meta || meta.userId !== userId) {
      throw new NotFoundException('Meta não encontrada');
    }
    return meta;
  }

  async listar(userId: string) {
    const metas = await this.prisma.goal.findMany({
      where: { userId },
      orderBy: { criadoEm: 'desc' },
    });
    return metas.map((m) => ({
      ...m,
      progresso: m.alvoCentavos > 0 ? Math.min(100, Math.round((m.atualCentavos / m.alvoCentavos) * 100)) : 0,
      faltamCentavos: Math.max(0, m.alvoCentavos - m.atualCentavos),
    }));
  }

  async criar(userId: string, data: CreateGoalDto) {
    return this.prisma.goal.create({
      data: {
        userId,
        nome: data.nome,
        alvoCentavos: data.alvoCentavos,
        prazo: data.prazo ? new Date(data.prazo) : null,
      },
    });
  }

  async aporte(userId: string, id: string, valorCentavos: number) {
    const meta = await this.buscarDoUsuario(userId, id);
    return this.prisma.goal.update({
      where: { id },
      data: { atualCentavos: meta.atualCentavos + valorCentavos },
    });
  }

  async remover(userId: string, id: string) {
    await this.buscarDoUsuario(userId, id);
    await this.prisma.goal.delete({ where: { id } });
    return { removida: true };
  }
}
