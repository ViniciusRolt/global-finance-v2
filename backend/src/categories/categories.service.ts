import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CATEGORIAS, categorizar, normalizarDescricao } from '../common/categorias';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  listarCategorias() {
    return [...CATEGORIAS];
  }

  async listarRegras(userId: string) {
    return this.prisma.categoryRule.findMany({
      where: { userId },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async criarRegra(userId: string, palavraChave: string, categoria: string) {
    if (!CATEGORIAS.includes(categoria as (typeof CATEGORIAS)[number])) {
      throw new NotFoundException(`Categoria inválida. Use uma de: ${CATEGORIAS.join(', ')}`);
    }
    return this.prisma.categoryRule.upsert({
      where: { userId_palavraChave: { userId, palavraChave: normalizarDescricao(palavraChave) } },
      update: { categoria },
      create: { userId, palavraChave: normalizarDescricao(palavraChave), categoria },
    });
  }

  async removerRegra(userId: string, id: string) {
    const regra = await this.prisma.categoryRule.findUnique({ where: { id } });
    if (!regra || regra.userId !== userId) {
      throw new NotFoundException('Regra não encontrada');
    }
    await this.prisma.categoryRule.delete({ where: { id } });
    return { removida: true };
  }

  /** Categoriza uma descrição usando as regras do usuário + mapa padrão. */
  async categorizarDescricao(userId: string, descricao: string) {
    const regras = await this.prisma.categoryRule.findMany({ where: { userId } });
    return categorizar(descricao, regras);
  }
}
