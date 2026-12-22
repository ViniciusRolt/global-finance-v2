import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateGoalDto } from './dto/create-goal.dto';
import { PlansService } from '../plans/plans.service';

@Injectable()
export class GoalsService {
  constructor(
    private prisma: PrismaService,
    private plans: PlansService,
  ) {}

  private async buscarDoUsuario(userId: string, id: string) {
    const meta = await this.prisma.goal.findUnique({ where: { id } });
    if (!meta || meta.userId !== userId) {
      throw new NotFoundException('Meta não encontrada');
    }
    return meta;
  }

  // Meta vinculada via Open Finance: a progressão é o saldo da conta
  // vinculada (o app só lê; quem aplica é a pessoa, no banco). Meta sem
  // vínculo usa o atualCentavos guardado.
  private comProgresso(meta: any) {
    const atualCentavos = meta.conta ? meta.conta.saldoCentavos : meta.atualCentavos;
    const { conta, ...resto } = meta;
    return {
      ...resto,
      atualCentavos,
      contaVinculada: conta
        ? { id: conta.id, banco: conta.banco, moeda: conta.moeda, saldoCentavos: conta.saldoCentavos }
        : null,
      progresso: meta.alvoCentavos > 0 ? Math.min(100, Math.round((atualCentavos / meta.alvoCentavos) * 100)) : 0,
      faltamCentavos: Math.max(0, meta.alvoCentavos - atualCentavos),
    };
  }

  async listar(userId: string) {
    const metas = await this.prisma.goal.findMany({
      where: { userId },
      orderBy: { criadoEm: 'desc' },
      include: { conta: { select: { id: true, banco: true, moeda: true, saldoCentavos: true } } },
    });
    return metas.map((m) => this.comProgresso(m));
  }

  async criar(userId: string, data: CreateGoalDto) {
    // Limite proposto do Basic: 1 meta (Plus: ilimitado).
    await this.plans.assertPodeCriarMeta(userId);
    const moeda = (data.moeda ?? 'BRL').toUpperCase();
    if (data.contaId) {
      const conta = await this.prisma.account.findUnique({ where: { id: data.contaId } });
      if (!conta || conta.userId !== userId) {
        throw new NotFoundException('Conta vinculada não encontrada');
      }
      if (conta.moeda !== moeda) {
        throw new BadRequestException(
          `A moeda da meta (${moeda}) precisa ser a mesma da conta vinculada (${conta.moeda})`,
        );
      }
    }
    const meta = await this.prisma.goal.create({
      data: {
        userId,
        nome: data.nome,
        moeda,
        alvoCentavos: data.alvoCentavos,
        contaId: data.contaId ?? null,
        prazo: data.prazo ? new Date(data.prazo) : null,
      },
      include: { conta: { select: { id: true, banco: true, moeda: true, saldoCentavos: true } } },
    });
    return this.comProgresso(meta);
  }

  // Aporte manual só existe para meta SEM vínculo. Em meta vinculada o
  // valor vem do saldo da conta via Open Finance — aportar pelo app não
  // moveria dinheiro nenhum no banco, então recusamos com erro claro.
  async aporte(userId: string, id: string, valorCentavos: number) {
    const meta = await this.buscarDoUsuario(userId, id);
    if (meta.contaId) {
      throw new BadRequestException(
        'Esta meta é vinculada via Open Finance: aplique no banco e o saldo atualiza na sincronização',
      );
    }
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
