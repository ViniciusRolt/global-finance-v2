import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { basisPointsParaTaxa, converterCentavos, taxaParaBasisPoints } from '../common/money';

@Injectable()
export class ExchangeService {
  private readonly FRANKFURTER_API = 'https://api.frankfurter.app';

  constructor(private prisma: PrismaService) {}

  async getRates(from: string, to: string) {
    try {
      const response = await fetch(`${this.FRANKFURTER_API}/latest?from=${from}&to=${to}`);
      if (!response.ok) throw new Error('Erro ao buscar taxas');
      const data = await response.json();
      const taxa = (data as any).rates[to];
      if (!taxa) throw new Error('Taxa não encontrada');

      // Cache no banco em basis points (inteiro), nunca Float.
      await this.prisma.exchangeRate.create({
        data: { moedaBase: from, moedaAlvo: to, taxaBasisPoints: taxaParaBasisPoints(taxa) },
      });

      return { from, to, taxa, timestamp: new Date() };
    } catch (erro) {
      // Sem internet ou API fora: usa a taxa mais recente do cache.
      const taxaCacheada = await this.prisma.exchangeRate.findFirst({
        where: { moedaBase: from, moedaAlvo: to },
        orderBy: { data: 'desc' },
      });
      if (taxaCacheada) {
        return {
          from,
          to,
          taxa: basisPointsParaTaxa(taxaCacheada.taxaBasisPoints),
          timestamp: taxaCacheada.data,
          cacheado: true,
        };
      }
      throw erro;
    }
  }

  async getHistoricalRates(from: string, to: string, dias = 30) {
    const dataLimite = new Date();
    dataLimite.setDate(dataLimite.getDate() - dias);

    const taxas = await this.prisma.exchangeRate.findMany({
      where: { moedaBase: from, moedaAlvo: to, data: { gte: dataLimite } },
      orderBy: { data: 'asc' },
      select: { data: true, taxaBasisPoints: true },
    });

    return {
      from,
      to,
      dias,
      dados: taxas.map((t) => ({ data: t.data, taxa: basisPointsParaTaxa(t.taxaBasisPoints) })),
    };
  }

  /** Converte centavos: 100000 centavos de BRL com taxa 0,1423 -> 14230 centavos de GBP. */
  async convertAmount(valorCentavos: number, from: string, to: string) {
    const dadosTaxa = await this.getRates(from, to);
    const convertidoCentavos = converterCentavos(valorCentavos, dadosTaxa.taxa);
    return {
      original: { valorCentavos, moeda: from },
      convertido: { valorCentavos: convertidoCentavos, moeda: to },
      taxa: dadosTaxa.taxa,
    };
  }
}
