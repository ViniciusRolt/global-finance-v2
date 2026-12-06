import { Body, Controller, Delete, Get, Param, Post, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CategoriesService } from './categories.service';

@Controller('categories')
@UseGuards(JwtAuthGuard)
export class CategoriesController {
  constructor(private categoriesService: CategoriesService) {}

  @Get()
  listar() {
    return this.categoriesService.listarCategorias();
  }

  @Get('rules')
  listarRegras(@Request() req: any) {
    return this.categoriesService.listarRegras(req.user.id);
  }

  @Post('rules')
  criarRegra(@Request() req: any, @Body() data: { palavraChave: string; categoria: string }) {
    return this.categoriesService.criarRegra(req.user.id, data.palavraChave, data.categoria);
  }

  @Delete('rules/:id')
  removerRegra(@Request() req: any, @Param('id') id: string) {
    return this.categoriesService.removerRegra(req.user.id, id);
  }

  // GET /categories/suggest?descricao=IFOOD — só sugere, não salva nada.
  @Get('suggest')
  sugerir(@Request() req: any, @Query('descricao') descricao: string) {
    return this.categoriesService.categorizarDescricao(req.user.id, descricao ?? '');
  }
}
