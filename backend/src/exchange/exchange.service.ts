import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { converterCentavos, microUnidadesParaTaxa, taxaParaMicroUnidades } from '../common/money';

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

      // Data da cotação devolvida pela Frankfurter (ex.: "2026-12-11"),
      // não o horário da chamada: no fim de semana a taxa é a de sexta.
      const dataCotacao = (data as any).date
        ? new Date(`${(data as any).date}T00:00:00.000Z`)
        : new Date();

      // Cache no banco em micro-unidades (inteiro), nunca Float.
      // Uma linha por par de moedas por data de cotação (upsert).
      await this.prisma.exchangeRate.upsert({
        where: {
          moedaBase_moedaAlvo_data: { moedaBase: from, moedaAlvo: to, data: dataCotacao },
        },
        update: { taxaMicroUnidades: taxaParaMicroUnidades(taxa) },
        create: {
          moedaBase: from,
          moedaAlvo: to,
          data: dataCotacao,
          taxaMicroUnidades: taxaParaMicroUnidades(taxa),
        },
      });

      return { from, to, taxa, timestamp: dataCotacao };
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
          taxa: microUnidadesParaTaxa(taxaCacheada.taxaMicroUnidades),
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
      select: { data: true, taxaMicroUnidades: true },
    });

    return {
      from,
      to,
      dias,
      dados: taxas.map((t) => ({ data: t.data, taxa: microUnidadesParaTaxa(t.taxaMicroUnidades) })),
    };
  }

  /** Converte centavos: 100000 centavos de BRL com taxa 0,13452 -> 13452 centavos de GBP. */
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
