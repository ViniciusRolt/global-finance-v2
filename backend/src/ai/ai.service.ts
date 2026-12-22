import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { PlansService } from '../plans/plans.service';
import { limitesDoPlano } from '../plans/planos';

// IA do Global Finance — determinística de propósito.
//
// Quem calcula é o sistema, com as transações/contas/metas reais do
// usuário; a "IA" só transforma o cálculo em frase clara. Sem chave de
// LLM, sem API externa, sem número inventado, sem recomendação de
// investimento e sem mover dinheiro. Dinheiro sempre em centavos, e
// moedas nunca são somadas (BRL não vira GBP aqui dentro).

export interface Sugestao {
  id: string;
  titulo: string;
  texto: string;
  /** Base curta do cálculo, para a pessoa conferir de onde veio. */
  base: string;
  moeda: string;
}

const SIMBOLOS: Record<string, string> = { BRL: 'R$', GBP: '£', USD: '$', EUR: '€' };

export function formatarCentavos(centavos: number, moeda = 'BRL'): string {
  const texto = (centavos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${SIMBOLOS[moeda] ?? `${moeda} `}${texto}`;
}

const ROTULO_CATEGORIA: Record<string, string> = {
  Alimentacao: 'Alimentação',
  Habitacao: 'Habitação',
  Saude: 'Saúde',
  Transporte: 'Transporte',
  Lazer: 'Lazer',
  Shopping: 'Compras',
  Renda: 'Renda',
  Outros: 'Outros',
};

export function rotuloCategoria(categoria: string): string {
  return ROTULO_CATEGORIA[categoria] ?? categoria;
}

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

interface Tx {
  valorCentavos: number;
  categoria: string;
  tipo: string;
  data: Date;
  moeda: string;
}

interface MetaCalc {
  nome: string;
  moeda: string;
  alvoCentavos: number;
  atualCentavos: number;
  prazo: Date | null;
}

@Injectable()
export class AiService {
  constructor(
    private prisma: PrismaService,
    private plans: PlansService,
  ) {}

  private async carregar(userId: string) {
    const [contas, transacoes, metas] = await Promise.all([
      this.prisma.account.findMany({ where: { userId } }),
      this.prisma.transaction.findMany({
        where: { userId },
        include: { account: { select: { moeda: true } } },
        orderBy: { data: 'desc' },
        take: 1000,
      }),
      this.prisma.goal.findMany({
        where: { userId },
        include: { conta: { select: { saldoCentavos: true } } },
        orderBy: { criadoEm: 'desc' },
      }),
    ]);
    const txs: Tx[] = transacoes.map((t: any) => ({
      valorCentavos: t.valorCentavos,
      categoria: t.categoria,
      tipo: t.tipo,
      data: new Date(t.data),
      moeda: t.account?.moeda ?? 'BRL',
    }));
    const metasCalc: MetaCalc[] = metas.map((m: any) => ({
      nome: m.nome,
      moeda: m.moeda,
      alvoCentavos: m.alvoCentavos,
      atualCentavos: m.conta ? m.conta.saldoCentavos : m.atualCentavos,
      prazo: m.prazo ? new Date(m.prazo) : null,
    }));
    // Moeda principal: BRL se houver conta/transação em BRL; senão, a
    // moeda da primeira conta. Sugestões são calculadas numa moeda só.
    const moedaPrincipal =
      contas.some((c) => c.moeda === 'BRL') || txs.some((t) => t.moeda === 'BRL')
        ? 'BRL'
        : (contas[0]?.moeda ?? 'BRL');
    return { contas, txs, metas: metasCalc, moedaPrincipal };
  }

  private noMes(txs: Tx[], moeda: string, ano: number, mes: number, tipo?: string) {
    return txs.filter(
      (t) =>
        t.moeda === moeda &&
        t.data.getFullYear() === ano &&
        t.data.getMonth() === mes &&
        (!tipo || t.tipo === tipo),
    );
  }

  private soma(txs: Tx[]): number {
    return txs.reduce((s, t) => s + t.valorCentavos, 0);
  }

  private porCategoria(txs: Tx[]): Map<string, number> {
    const mapa = new Map<string, number>();
    for (const t of txs) mapa.set(t.categoria, (mapa.get(t.categoria) ?? 0) + t.valorCentavos);
    return mapa;
  }

  /** Cálculos compartilhados entre sugestões e Conselheiro. */
  private calcular(txs: Tx[], metas: MetaCalc[], moeda: string, hoje = new Date()) {
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    const anoAnt = mes === 0 ? ano - 1 : ano;
    const mesAnt = mes === 0 ? 11 : mes - 1;

    const despesasMes = this.noMes(txs, moeda, ano, mes, 'expense');
    const despesasAnt = this.noMes(txs, moeda, anoAnt, mesAnt, 'expense');
    const receitaMes = this.soma(this.noMes(txs, moeda, ano, mes, 'income'));
    const despesaMes = this.soma(despesasMes);
    const catMes = this.porCategoria(despesasMes);
    const catAnt = this.porCategoria(despesasAnt);

    // Previsão de fechamento: despesa até hoje projetada para o mês
    // inteiro, no ritmo atual. Receita: a já recebida no mês (se ainda
    // não caiu nenhuma, usa a do mês anterior como referência e diz isso).
    const diaAtual = hoje.getDate();
    const diasNoMes = new Date(ano, mes + 1, 0).getDate();
    const despesaProjetada =
      diaAtual > 0 ? Math.round((despesaMes / diaAtual) * diasNoMes) : despesaMes;
    const receitaAnt = this.soma(this.noMes(txs, moeda, anoAnt, mesAnt, 'income'));
    const receitaReferencia = receitaMes > 0 ? receitaMes : receitaAnt;
    const sobraPrevista = receitaReferencia - despesaProjetada;

    // Quanto precisa guardar por mês para as metas com prazo nesta moeda.
    let necessarioMetasMes = 0;
    for (const meta of metas) {
      if (meta.moeda !== moeda || !meta.prazo) continue;
      const faltam = Math.max(0, meta.alvoCentavos - meta.atualCentavos);
      const mesesRestantes = Math.max(
        1,
        (meta.prazo.getFullYear() - ano) * 12 + (meta.prazo.getMonth() - mes),
      );
      necessarioMetasMes += Math.round(faltam / mesesRestantes);
    }
    const daParaGuardar = Math.max(0, sobraPrevista - necessarioMetasMes);

    return {
      ano, mes, anoAnt, mesAnt, catMes, catAnt,
      receitaMes, despesaMes, receitaReferencia, receitaAnt,
      despesaProjetada, sobraPrevista, necessarioMetasMes, daParaGuardar,
      diaAtual, diasNoMes,
    };
  }

  /** Dias que o prazo de uma meta encurta ao somar `extraMes` ao aporte mensal necessário. */
  private diasQueEncurta(meta: MetaCalc, extraMes: number, hoje = new Date()): number | null {
    if (!meta.prazo || extraMes <= 0) return null;
    const faltam = Math.max(0, meta.alvoCentavos - meta.atualCentavos);
    if (faltam === 0) return null;
    const mesesRestantes =
      (meta.prazo.getFullYear() - hoje.getFullYear()) * 12 +
      (meta.prazo.getMonth() - hoje.getMonth());
    if (mesesRestantes <= 0) return null;
    const necessarioMes = faltam / mesesRestantes;
    const novosMeses = faltam / (necessarioMes + extraMes);
    return Math.max(0, Math.round((mesesRestantes - novosMeses) * 30));
  }

  async sugestoes(userId: string) {
    const { txs, metas, moedaPrincipal: moeda } = await this.carregar(userId);
    const plano = await this.plans.planoDoUsuario(userId);
    const c = this.calcular(txs, metas, moeda);
    const lista: Sugestao[] = [];

    // 1) Categoria que mais subiu vs. mês anterior + direcionar 7% p/ meta.
    let maiorAlta: { categoria: string; atual: number; anterior: number; pct: number } | null = null;
    for (const [categoria, atual] of c.catMes) {
      const anterior = c.catAnt.get(categoria) ?? 0;
      if (anterior <= 0 || atual <= anterior) continue;
      const pct = Math.round(((atual - anterior) / anterior) * 100);
      if (!maiorAlta || pct > maiorAlta.pct) maiorAlta = { categoria, atual, anterior, pct };
    }
    if (maiorAlta) {
      const extra = Math.round(maiorAlta.atual * 0.07);
      const meta = metas.find((m) => m.moeda === moeda && m.atualCentavos < m.alvoCentavos);
      const dias = meta ? this.diasQueEncurta(meta, extra) : null;
      lista.push({
        id: 'categoria-subiu',
        titulo: `${rotuloCategoria(maiorAlta.categoria)} subiu ${maiorAlta.pct}%`,
        texto:
          `Você gastou ${formatarCentavos(maiorAlta.atual, moeda)} com ${rotuloCategoria(maiorAlta.categoria)} este mês, ` +
          `${maiorAlta.pct}% a mais que no mês passado. Se reduzir esse custo e direcionar 7% dele ` +
          `(${formatarCentavos(extra, moeda)}/mês)` +
          (meta
            ? ` para a meta ${meta.nome}${dias !== null && dias > 0 ? `, o prazo dela encurta em cerca de ${dias} dias` : ', ela avança mais rápido'}.`
            : ', esse valor pode virar uma reserva.'),
        base: `Base: ${formatarCentavos(maiorAlta.anterior, moeda)} no mês passado → ${formatarCentavos(maiorAlta.atual, moeda)} este mês, só em ${moeda}.`,
        moeda,
      });
    }

    // 2) Previsão de fechamento do mês.
    if (c.receitaReferencia > 0 || c.despesaMes > 0) {
      lista.push({
        id: 'previsao-fechamento',
        titulo: 'Previsão de fechamento do mês',
        texto:
          c.sobraPrevista >= 0
            ? `No ritmo atual, você fecha o mês com sobra de cerca de ${formatarCentavos(c.sobraPrevista, moeda)}.`
            : `No ritmo atual, você fecha o mês faltando cerca de ${formatarCentavos(-c.sobraPrevista, moeda)}. Vale olhar as maiores categorias.`,
        base:
          `Base: receita de referência ${formatarCentavos(c.receitaReferencia, moeda)}` +
          `${c.receitaMes > 0 ? ' (já recebida no mês)' : ' (mês passado, ainda sem receita neste mês)'} ` +
          `menos despesa projetada de ${formatarCentavos(c.despesaProjetada, moeda)} ` +
          `(${formatarCentavos(c.despesaMes, moeda)} em ${c.diaAtual} de ${c.diasNoMes} dias), só em ${moeda}.`,
        moeda,
      });
    }

    // 3) Quanto dá pra guardar além do necessário pras metas.
    if (c.daParaGuardar > 0) {
      lista.push({
        id: 'da-para-guardar',
        titulo: 'Dá pra guardar este mês',
        texto: `Além do necessário para suas metas, sobram cerca de ${formatarCentavos(c.daParaGuardar, moeda)} este mês para guardar ou adiantar uma meta.`,
        base: `Base: sobra prevista de ${formatarCentavos(c.sobraPrevista, moeda)} menos ${formatarCentavos(c.necessarioMetasMes, moeda)}/mês necessários para as metas com prazo em ${moeda}.`,
        moeda,
      });
    }

    // 4) Gasto fora do padrão vs. média dos 3 meses anteriores.
    let foraDoPadrao: { categoria: string; atual: number; media: number; pct: number } | null = null;
    for (const [categoria, atual] of c.catMes) {
      let soma3 = 0;
      for (let i = 1; i <= 3; i++) {
        const ref = new Date(c.ano, c.mes - i, 1);
        soma3 += this.porCategoria(
          this.noMes(txs, moeda, ref.getFullYear(), ref.getMonth(), 'expense'),
        ).get(categoria) ?? 0;
      }
      const media = Math.round(soma3 / 3);
      if (media <= 0 || atual <= media * 1.5) continue;
      const pct = Math.round(((atual - media) / media) * 100);
      if (!foraDoPadrao || pct > foraDoPadrao.pct) foraDoPadrao = { categoria, atual, media, pct };
    }
    if (foraDoPadrao && foraDoPadrao.categoria !== maiorAlta?.categoria) {
      lista.push({
        id: 'fora-do-padrao',
        titulo: `${rotuloCategoria(foraDoPadrao.categoria)} fora do padrão`,
        texto: `Seus gastos com ${rotuloCategoria(foraDoPadrao.categoria)} estão ${foraDoPadrao.pct}% acima da sua média dos últimos 3 meses.`,
        base: `Base: ${formatarCentavos(foraDoPadrao.atual, moeda)} este mês contra média de ${formatarCentavos(foraDoPadrao.media, moeda)}/mês, só em ${moeda}.`,
        moeda,
      });
    }

    // Basic vê a primeira sugestão; o restante é do Plus (modelo proposto).
    const limite = limitesDoPlano(plano).sugestoesVisiveis;
    const visiveis = limite === null ? lista : lista.slice(0, limite);
    return {
      plano,
      moeda,
      sugestoes: visiveis,
      bloqueadas: lista.length - visiveis.length,
      aviso: 'Quem calcula é o sistema, com os seus dados. A IA só explica — sem recomendação de investimento e sem mover dinheiro.',
    };
  }

  async perguntar(userId: string, pergunta: string) {
    const uso = await this.plans.consumirPerguntaConselheiro(userId);
    const { contas, txs, metas, moedaPrincipal: moeda } = await this.carregar(userId);
    const c = this.calcular(txs, metas, moeda);
    const p = normalizar(pergunta ?? '');
    let resposta = '';
    let base = '';

    const categoriasConhecidas: Record<string, string[]> = {
      Alimentacao: ['alimentacao', 'ifood', 'delivery', 'mercado', 'comida', 'restaurante'],
      Transporte: ['transporte', 'uber', 'onibus', 'metro', 'gasolina'],
      Habitacao: ['habitacao', 'aluguel', 'moradia', 'casa'],
      Lazer: ['lazer', 'netflix', 'spotify', 'streaming', 'assinatura'],
      Saude: ['saude', 'farmacia', 'medico'],
      Shopping: ['shopping', 'compras', 'amazon'],
    };
    const categoriaPerguntada = Object.entries(categoriasConhecidas).find(([, termos]) =>
      termos.some((t) => p.includes(t)),
    )?.[0];

    // Atenção: nada de /acao/ solto aqui — "alimentacao" contém "acao"
    // e a pergunta de gasto caía na recusa de investimento.
    if (/\binvest|bolsa de valores|\bacoes\b|cripto|bitcoin|fundo de investimento/.test(p)) {
      resposta =
        'Isso eu não faço: não recomendo investimento. Posso ajudar a organizar gastos, metas e quanto dá pra guardar — a decisão de onde aplicar é sua, no seu banco.';
      base = 'Base: regra do Conselheiro — organização e educação financeira, sem recomendação de investimento.';
    } else if (/saldo|quanto (eu )?tenho|patrimonio/.test(p)) {
      const porMoeda = new Map<string, number>();
      for (const conta of contas) {
        porMoeda.set(conta.moeda, (porMoeda.get(conta.moeda) ?? 0) + conta.saldoCentavos);
      }
      resposta = porMoeda.size
        ? 'Seu saldo por moeda: ' +
          [...porMoeda.entries()].map(([m, v]) => `${formatarCentavos(v, m)} em ${m}`).join(', ') +
          '. Não somo moedas diferentes, porque isso engana.'
        : 'Você ainda não tem conta vinculada, então não há saldo para mostrar.';
      base = `Base: soma dos saldos das suas ${contas.length} conta(s), separada por moeda.`;
    } else if (/meta|objetivo/.test(p)) {
      const meta =
        metas.find((m) => p.includes(normalizar(m.nome))) ?? metas[0];
      if (!meta) {
        resposta = 'Você ainda não tem meta criada. Na tela de Metas dá pra criar e vincular a uma conta.';
        base = 'Base: nenhuma meta encontrada na sua conta.';
      } else {
        const pct = meta.alvoCentavos > 0
          ? Math.min(100, Math.round((meta.atualCentavos / meta.alvoCentavos) * 100))
          : 0;
        const faltam = Math.max(0, meta.alvoCentavos - meta.atualCentavos);
        resposta =
          `Sua meta ${meta.nome} está em ${pct}%: ${formatarCentavos(meta.atualCentavos, meta.moeda)} ` +
          `de ${formatarCentavos(meta.alvoCentavos, meta.moeda)}. Faltam ${formatarCentavos(faltam, meta.moeda)}` +
          (meta.prazo
            ? `, com prazo para ${meta.prazo.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}.`
            : '.');
        base = `Base: valor atual e alvo da meta ${meta.nome}, em ${meta.moeda}. Meta vinculada acompanha o saldo da conta.`;
      }
    } else if (/guardar|economizar|sobra|poupar/.test(p)) {
      resposta =
        c.daParaGuardar > 0
          ? `Este mês dá pra guardar cerca de ${formatarCentavos(c.daParaGuardar, moeda)}, além do necessário para suas metas. A maior categoria de gasto é ${rotuloCategoria([...c.catMes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—')}, onde costuma estar o espaço pra economizar.`
          : `No ritmo atual não sobra para guardar além das metas em ${moeda}. A previsão de fechamento é ${c.sobraPrevista >= 0 ? 'sobra' : 'falta'} de ${formatarCentavos(Math.abs(c.sobraPrevista), moeda)}.`;
      base = `Base: sobra prevista de ${formatarCentavos(c.sobraPrevista, moeda)} menos ${formatarCentavos(c.necessarioMetasMes, moeda)}/mês das metas com prazo, só em ${moeda}.`;
    } else if (categoriaPerguntada || /gastei|gasto|gastos/.test(p)) {
      const categoria = categoriaPerguntada ??
        [...c.catMes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!categoria) {
        resposta = `Ainda não há gastos registrados este mês em ${moeda} para eu calcular.`;
        base = `Base: nenhuma despesa neste mês em ${moeda}.`;
      } else {
        const atual = c.catMes.get(categoria) ?? 0;
        const anterior = c.catAnt.get(categoria) ?? 0;
        const comparacao =
          anterior > 0
            ? ` No mês passado foram ${formatarCentavos(anterior, moeda)} (${atual >= anterior ? '+' : ''}${Math.round(((atual - anterior) / anterior) * 100)}%).`
            : ' No mês passado não houve gasto nessa categoria.';
        resposta = `Você gastou ${formatarCentavos(atual, moeda)} com ${rotuloCategoria(categoria)} este mês.${comparacao}`;
        base = `Base: soma das despesas de ${rotuloCategoria(categoria)} neste mês, só em ${moeda}.`;
      }
    } else {
      resposta =
        'Consigo responder com os seus números sobre: gasto por categoria no mês, saldo por moeda, como está uma meta, quanto dá pra guardar e onde economizar. Tenta uma dessas perguntas.';
      base = 'Base: o Conselheiro responde só a partir dos seus dados, sem inventar número.';
    }

    return { resposta, base, uso };
  }
}
