import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { PlansService } from '../plans/plans.service';
import { paisDaMoeda } from '../plans/planos';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private plans: PlansService,
  ) {}

  async getProfile(userId: string) {
    const usuario = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, nome: true, plano: true, criadoEm: true },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    return usuario;
  }

  // Só o nome pode ser alterado por aqui. Email/senha têm fluxo próprio —
  // antes, qualquer campo enviado no body (inclusive senha) era aceito.
  async updateProfile(userId: string, data: { nome?: string }) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { nome: data.nome },
      select: { id: true, email: true, nome: true },
    });
  }

  async getDashboard(userId: string) {
    const contas = await this.prisma.account.findMany({
      where: { userId },
      select: { id: true, banco: true, moeda: true, pais: true, saldoCentavos: true },
    });

    // Total em centavos, por moeda — nada de somar BRL com GBP.
    const saldoTotalPorMoeda: Record<string, number> = {};
    for (const conta of contas) {
      saldoTotalPorMoeda[conta.moeda] = (saldoTotalPorMoeda[conta.moeda] ?? 0) + conta.saldoCentavos;
    }

    const transacoesRecentes = await this.prisma.transaction.findMany({
      where: { userId },
      take: 5,
      orderBy: { data: 'desc' },
      select: {
        id: true,
        valorCentavos: true,
        categoria: true,
        descricao: true,
        data: true,
        tipo: true,
      },
    });

    const mesAtual = new Date();
    mesAtual.setDate(1);

    const transacoesPorCategoria = await this.prisma.transaction.groupBy({
      by: ['categoria'],
      where: { userId, data: { gte: mesAtual } },
      _sum: { valorCentavos: true },
    });

    return {
      usuario: { id: userId },
      contas,
      saldoTotalPorMoeda,
      // Legado: total das contas em GBP, em centavos. O app novo usa
      // saldoTotalPorMoeda; este campo existe só para não quebrar nada.
      saldoTotalGBP: saldoTotalPorMoeda['GBP'] ?? 0,
      transacoesRecentes,
      transacoesPorCategoria: transacoesPorCategoria.map((tc) => ({
        categoria: tc.categoria,
        total: tc._sum.valorCentavos ?? 0,
        totalCentavos: tc._sum.valorCentavos ?? 0,
      })),
    };
  }

  async linkAccount(
    userId: string,
    data: { banco: string; moeda: string; pais?: string; saldoCentavos?: number },
  ) {
    const moeda = data.moeda.toUpperCase();
    const pais = (data.pais ?? paisDaMoeda(moeda)).toUpperCase();
    // Limite proposto do Basic: 1 conta por país (Plus: ilimitado).
    await this.plans.assertPodeVincularConta(userId, pais);
    return this.prisma.account.create({
      data: {
        userId,
        banco: data.banco,
        moeda,
        pais,
        saldoCentavos: data.saldoCentavos ?? 0,
      },
    });
  }

  // Desvincular conta: remove o vínculo no app (e as transações dela,
  // pelo cascade do schema). Metas vinculadas a ela NÃO são apagadas —
  // contaId vira null (SetNull) e elas mostram "Sem conta vinculada".
  // Nada é apagado no banco da pessoa; é só o vínculo aqui.
  async unlinkAccount(userId: string, id: string) {
    const conta = await this.prisma.account.findUnique({ where: { id } });
    if (!conta || conta.userId !== userId) {
      throw new NotFoundException('Conta não encontrada');
    }
    await this.prisma.account.delete({ where: { id } });
    return { desvinculada: true };
  }

  async getAccounts(userId: string) {
    return this.prisma.account.findMany({
      where: { userId },
      select: { id: true, banco: true, moeda: true, pais: true, saldoCentavos: true, criadoEm: true },
      orderBy: { criadoEm: 'desc' },
    });
  }
}
