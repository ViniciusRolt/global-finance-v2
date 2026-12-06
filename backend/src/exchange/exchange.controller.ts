import { Controller, Get, Query } from '@nestjs/common';
import { ExchangeService } from './exchange.service';

// Taxas de câmbio são dados públicos: estas rotas não exigem login.
// Nada aqui lê dados do usuário.
@Controller('exchange')
export class ExchangeController {
  constructor(private exchangeService: ExchangeService) {}

  // GET /exchange/rates?from=BRL&to=GBP
  @Get('rates')
  async getRates(@Query('from') from = 'BRL', @Query('to') to = 'GBP') {
    return this.exchangeService.getRates(from, to);
  }

  // GET /exchange/historical?from=BRL&to=GBP&dias=30
  @Get('historical')
  async getHistorical(
    @Query('from') from = 'BRL',
    @Query('to') to = 'GBP',
    @Query('dias') dias = '30',
  ) {
    return this.exchangeService.getHistoricalRates(from, to, parseInt(dias, 10));
  }

  // GET /exchange/convert?valorCentavos=100000&from=BRL&to=GBP
  // (valorCentavos: R$ 1.000,00 = 100000. Também aceita ?valor=1000 em reais,
  // por compatibilidade com o app antigo — prefira valorCentavos.)
  @Get('convert')
  async convert(
    @Query('valorCentavos') valorCentavos?: string,
    @Query('valor') valor?: string,
    @Query('from') from = 'BRL',
    @Query('to') to = 'GBP',
  ) {
    const centavos = valorCentavos
      ? parseInt(valorCentavos, 10)
      : Math.round(parseFloat(valor ?? '0') * 100);
    return this.exchangeService.convertAmount(centavos, from, to);
  }
}
