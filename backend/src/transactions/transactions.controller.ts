import { Body, Controller, Get, Param, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';

// Todas as rotas começam com /transactions e exigem token JWT.
@Controller('transactions')
@UseGuards(JwtAuthGuard)
export class TransactionsController {
  constructor(private transactionsService: TransactionsService) {}

  @Post()
  async create(@Request() req: any, @Body() data: CreateTransactionDto) {
    return this.transactionsService.create(req.user.id, data);
  }

  @Get()
  async findAll(
    @Request() req: any,
    @Query('categoria') categoria?: string,
    @Query('contaId') contaId?: string,
    @Query('limit') limit?: string,
  ) {
    return this.transactionsService.findAll(req.user.id, {
      categoria,
      contaId,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('summary')
  async getSummary(@Request() req: any) {
    return this.transactionsService.getSummary(req.user.id);
  }

  @Get('breakdown')
  async getCategoryBreakdown(
    @Request() req: any,
    @Query('mes') mes?: string,
    @Query('ano') ano?: string,
  ) {
    return this.transactionsService.getCategoryBreakdown(
      req.user.id,
      mes ? parseInt(mes, 10) : undefined,
      ano ? parseInt(ano, 10) : undefined,
    );
  }

  // POST /transactions/import { contaId, csv } — extrato colado como texto.
  // Formato: data;descricao;valor — ex.: 2026-12-01;IFOOD;-45,90
  @Post('import')
  async importCsv(@Request() req: any, @Body() data: { contaId: string; csv: string }) {
    return this.transactionsService.importCsv(req.user.id, data.contaId, data.csv);
  }

  @Get(':id')
  async findOne(@Request() req: any, @Param('id') id: string) {
    return this.transactionsService.findOne(req.user.id, id);
  }

  // PATCH /transactions/:id/category { categoria } — corrige a categoria
  // e ensina o motor de categorização para as próximas vezes.
  @Patch(':id/category')
  async corrigirCategoria(
    @Request() req: any,
    @Param('id') id: string,
    @Body() data: { categoria: string },
  ) {
    return this.transactionsService.corrigirCategoria(req.user.id, id, data.categoria);
  }
}
