import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { categorizar, normalizarDescricao } from '../common/categorias';
import { reaisParaCentavos } from '../common/money';

@Injectable()
export class TransactionsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: CreateTransactionDto) {
    const conta = await this.prisma.account.findUnique({ where: { id: data.contaId } });
    if (!conta || conta.userId !== userId) {
      throw new BadRequestException('Conta não encontrada');
    }

    // Criação da transação + atualização do saldo numa só transação de banco:
    // ou os dois acontecem, ou nenhum.
    return this.prisma.$transaction(async (tx) => {
      const transacao = await tx.transaction.create({
        data: {
          contaId: data.contaId,
          userId,
          valorCentavos: data.valorCentavos,
          categoria: data.categoria,
          descricao: data.descricao,
          tipo: data.tipo,
          data: data.data ? new Date(data.data) : undefined,
        },
        select: {
          id: true,
          valorCentavos: true,
          categoria: true,
          descricao: true,
          data: true,
          tipo: true,
        },
      });

      await tx.account.update({
        where: { id: data.contaId },
        data: {
          saldoCentavos:
            data.tipo === 'income'
              ? { increment: data.valorCentavos }
              : { decrement: data.valorCentavos },
        },
      });

      return transacao;
    });
  }

  async findAll(userId: string, filters?: any) {
    const where: any = { userId };
    if (filters?.categoria && filters.categoria !== 'Todas') where.categoria = filters.categoria;
    if (filters?.contaId) where.contaId = filters.contaId;

    return this.prisma.transaction.findMany({
      where,
      take: filters?.limit || 50,
      orderBy: { data: 'desc' },
      select: {
        id: true,
        valorCentavos: true,
        categoria: true,
        descricao: true,
        data: true,
        tipo: true,
        account: { select: { banco: true, moeda: true } },
      },
    });
  }

  async findOne(userId: string, id: string) {
    const transacao = await this.prisma.transaction.findUnique({ where: { id } });
    if (!transacao || transacao.userId !== userId) {
      throw new NotFoundException('Transação não encontrada');
    }
    return transacao;
  }

  /** Corrige a categoria de uma transação E aprende: cria/atualiza a regra
   *  da descrição, para as próximas transações parecidas já virem certas. */
  async corrigirCategoria(userId: string, id: string, categoria: string) {
    const transacao = await this.findOne(userId, id);
    const atualizada = await this.prisma.transaction.update({
      where: { id },
      data: { categoria },
    });
    if (transacao.descricao) {
      const palavraChave = normalizarDescricao(transacao.descricao).split(' ').slice(0, 2).join(' ');
      if (palavraChave) {
        await this.prisma.categoryRule.upsert({
          where: { userId_palavraChave: { userId, palavraChave } },
          update: { categoria },
          create: { userId, palavraChave, categoria },
        });
      }
    }
    return atualizada;
  }

  async getSummary(userId: string) {
    const mesAtual = new Date();
    mesAtual.setDate(1);

    const resumo = await this.prisma.transaction.groupBy({
      by: ['tipo'],
      where: { userId, data: { gte: mesAtual } },
      _sum: { valorCentavos: true },
    });

    const receitaCentavos = resumo.find((s) => s.tipo === 'income')?._sum.valorCentavos ?? 0;
    const despesaCentavos = resumo.find((s) => s.tipo === 'expense')?._sum.valorCentavos ?? 0;

    return {
      periodo: { inicio: mesAtual, fim: new Date() },
      receitaCentavos,
      despesaCentavos,
      saldoCentavos: receitaCentavos - despesaCentavos,
    };
  }

  async getCategoryBreakdown(userId: string, mes?: number, ano?: number) {
    const dataAtual = new Date();
    const mesSelecionado = mes || dataAtual.getMonth() + 1;
    const anoSelecionado = ano || dataAtual.getFullYear();
    const primeiroDia = new Date(anoSelecionado, mesSelecionado - 1, 1);
    const ultimoDia = new Date(anoSelecionado, mesSelecionado, 0);

    const analise = await this.prisma.transaction.groupBy({
      by: ['categoria'],
      where: { userId, data: { gte: primeiroDia, lte: ultimoDia } },
      _sum: { valorCentavos: true },
    });

    return analise.map((item) => ({
      categoria: item.categoria,
      totalCentavos: item._sum.valorCentavos ?? 0,
    }));
  }

  // ---- Importação de extrato (CSV) ----
  // Formato aceito (com ou sem cabeçalho):
  //   data;descricao;valor
  //   2026-12-01;IFOOD;-45,90
  //   2026-12-02;Salário;6500,00
  // Valor negativo = despesa, positivo = receita. Aceita "1.234,56" e "1234.56".
  // Deduplicação: mesma conta + data + valor em centavos + descrição normalizada.
  async importCsv(userId: string, contaId: string, csv: string) {
    const conta = await this.prisma.account.findUnique({ where: { id: contaId } });
    if (!conta || conta.userId !== userId) {
      throw new BadRequestException('Conta não encontrada');
    }
    const regras = await this.prisma.categoryRule.findMany({ where: { userId } });

    const linhas = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let importadas = 0;
    let duplicadas = 0;
    let ignoradas = 0;

    for (const linha of linhas) {
      // Extratos brasileiros costumam usar ';' como separador e ',' como decimal
      // ("45,90"). Se não houver ';', o separador é ',' e o decimal é '.'.
      const partes = linha.split(linha.includes(';') ? ';' : ',').map((p) => p.trim());
      // Pula cabeçalho
      if (/^data/i.test(partes[0] ?? '') || /^date/i.test(partes[0] ?? '')) continue;
      const [dataStr, descricao, valorStr] = partes;
      if (!dataStr || !descricao || valorStr === undefined) { ignoradas++; continue; }
      const data = new Date(dataStr);
      if (Number.isNaN(data.getTime())) { ignoradas++; continue; }

      let valorCentavos: number;
      try {
        valorCentavos = Math.abs(reaisParaCentavos(valorStr));
      } catch {
        ignoradas++;
        continue;
      }
      if (valorCentavos <= 0) { ignoradas++; continue; }
      const tipo = valorStr.trim().startsWith('-') ? 'expense' : 'income';

      const duplicada = await this.prisma.transaction.findFirst({
        where: {
          userId,
          contaId,
          data,
          valorCentavos,
          descricao: { equals: descricao, mode: 'insensitive' },
        },
      });
      if (duplicada) { duplicadas++; continue; }

      const { categoria } = categorizar(descricao, regras);
      await this.create(userId, {
        contaId,
        valorCentavos,
        categoria,
        descricao,
        tipo,
        data: data.toISOString(),
      } as CreateTransactionDto);
      importadas++;
    }

    return { importadas, duplicadas, ignoradas };
  }
}
