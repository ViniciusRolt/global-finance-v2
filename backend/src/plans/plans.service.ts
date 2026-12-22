import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import {
  limitesDoPlano,
  mesReferencia,
  nomePais,
  normalizarPlano,
  paisDaMoeda,
  PRECO_PLUS,
  type Plano,
} from './planos';

// Enforcement dos limites Basic/Plus (modelo proposto — ver planos.ts).
// Erros de limite carregam codigo 'LIMITE_PLUS' para o app mostrar o
// convite ao Plus em vez de um erro genérico.
@Injectable()
export class PlansService {
  constructor(private prisma: PrismaService) {}

  private erroLimite(mensagem: string) {
    return new ForbiddenException({ message: mensagem, codigo: 'LIMITE_PLUS' });
  }

  async planoDoUsuario(userId: string): Promise<Plano> {
    const usuario = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { plano: true },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    return normalizarPlano(usuario.plano);
  }

  /** Basic: no máximo N contas por país (proposta: 1). Plus: ilimitado. */
  async assertPodeVincularConta(userId: string, pais: string) {
    const plano = await this.planoDoUsuario(userId);
    const limite = limitesDoPlano(plano).contasPorPais;
    if (limite === null) return;
    const contas = await this.prisma.account.findMany({
      where: { userId },
      select: { pais: true, moeda: true },
    });
    const noPais = contas.filter(
      (c) => (c.pais ?? paisDaMoeda(c.moeda)).toUpperCase() === pais.toUpperCase(),
    ).length;
    if (noPais >= limite) {
      throw this.erroLimite(
        `No plano Basic você pode vincular ${limite} conta por país, e já tem uma em ${nomePais(pais)}. ` +
          'Com o Plus, contas ilimitadas por país.',
      );
    }
  }

  /** Basic: 1 meta. Plus: metas ilimitadas. */
  async assertPodeCriarMeta(userId: string) {
    const plano = await this.planoDoUsuario(userId);
    const limite = limitesDoPlano(plano).metas;
    if (limite === null) return;
    const total = await this.prisma.goal.count({ where: { userId } });
    if (total >= limite) {
      throw this.erroLimite(
        `No plano Basic você pode ter ${limite} meta. Com o Plus, metas ilimitadas.`,
      );
    }
  }

  /**
   * Consome uma pergunta do Conselheiro. Basic: proposta de 10/mês,
   * contador zera ao virar o mês (mesReferencia). Plus: liberado.
   * Retorna o uso atualizado para o app mostrar o contador.
   */
  async consumirPerguntaConselheiro(userId: string) {
    const usuario = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { plano: true, conselheiroPerguntasMes: true, conselheiroMesRef: true },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    const plano = normalizarPlano(usuario.plano);
    const limite = limitesDoPlano(plano).perguntasConselheiroMes;
    if (limite === null) {
      return { plano, perguntasUsadas: null, limite: null };
    }
    const mes = mesReferencia();
    const usadas = usuario.conselheiroMesRef === mes ? usuario.conselheiroPerguntasMes : 0;
    if (usadas >= limite) {
      throw this.erroLimite(
        `Você usou as ${limite} perguntas do Conselheiro deste mês no plano Basic. ` +
          'Com o Plus, a conversa é liberada.',
      );
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { conselheiroPerguntasMes: usadas + 1, conselheiroMesRef: mes },
    });
    return { plano, perguntasUsadas: usadas + 1, limite };
  }

  /** Plano, limites e uso atual — para a tela do Plus e contadores. */
  async meuPlano(userId: string) {
    const usuario = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { plano: true, conselheiroPerguntasMes: true, conselheiroMesRef: true },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    const plano = normalizarPlano(usuario.plano);
    const [contas, metas] = await Promise.all([
      this.prisma.account.findMany({ where: { userId }, select: { pais: true, moeda: true } }),
      this.prisma.goal.count({ where: { userId } }),
    ]);
    const contasPorPais: Record<string, number> = {};
    for (const c of contas) {
      const pais = (c.pais ?? paisDaMoeda(c.moeda)).toUpperCase();
      contasPorPais[pais] = (contasPorPais[pais] ?? 0) + 1;
    }
    const mes = mesReferencia();
    return {
      plano,
      // Modelo proposto, preço em definição — sem cobrança real.
      precoPlus: PRECO_PLUS,
      limites: limitesDoPlano(plano),
      uso: {
        contasPorPais,
        metas,
        perguntasConselheiroMes:
          usuario.conselheiroMesRef === mes ? usuario.conselheiroPerguntasMes : 0,
      },
    };
  }

  /**
   * Alternar plano SÓ para teste/demo, protegido por variável de
   * ambiente (ALLOW_DEV_PLAN_SWITCH=true). Sem ela, ninguém vira Plus
   * por aqui — em produção, plano muda por cobrança de verdade, que
   * ainda não existe.
   */
  async alternarPlanoDev(userId: string, plano: string) {
    if (process.env.ALLOW_DEV_PLAN_SWITCH !== 'true') {
      throw new ForbiddenException('Alternar plano está desativado neste ambiente');
    }
    const novo = normalizarPlano(plano);
    await this.prisma.user.update({ where: { id: userId }, data: { plano: novo } });
    return this.meuPlano(userId);
  }
}
