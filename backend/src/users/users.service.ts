import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async getProfile(userId: string) {
    const usuario = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, nome: true, criadoEm: true },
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
      select: { id: true, banco: true, moeda: true, saldoCentavos: true },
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

  async linkAccount(userId: string, data: { banco: string; moeda: string; saldoCentavos?: number }) {
    return this.prisma.account.create({
      data: {
        userId,
        banco: data.banco,
        moeda: data.moeda,
        saldoCentavos: data.saldoCentavos ?? 0,
      },
    });
  }

  async getAccounts(userId: string) {
    return this.prisma.account.findMany({
      where: { userId },
      select: { id: true, banco: true, moeda: true, saldoCentavos: true, criadoEm: true },
      orderBy: { criadoEm: 'desc' },
    });
  }
}
