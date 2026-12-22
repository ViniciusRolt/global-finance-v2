// Planos Basic/Plus — MODELO PROPOSTO (2026-12-22), ainda em conversa
// entre os sócios. O limite de contas do Basic (1 por país) e o preço do
// Plus NÃO são decisão comercial fechada: por isso todos os limites vivem
// aqui, num lugar só, fáceis de mudar quando a conversa fechar.
// Não há cobrança real nem gateway de pagamento neste código.

export type Plano = 'basic' | 'plus';

export interface LimitesPlano {
  /** Contas vinculadas por país. null = ilimitado. */
  contasPorPais: number | null;
  /** Metas criadas. null = ilimitado. */
  metas: number | null;
  /** Perguntas ao Conselheiro de IA por mês. null = ilimitado. */
  perguntasConselheiroMes: number | null;
  /** Sugestões da IA visíveis na Visão geral. null = todas. */
  sugestoesVisiveis: number | null;
}

export const LIMITES: Record<Plano, LimitesPlano> = {
  basic: {
    // Proposta: quem mora fora consegue 1 banco no Brasil + 1 no país
    // onde vive sem pagar; mais que isso é Plus. A confirmar com o sócio.
    contasPorPais: 1,
    metas: 1,
    perguntasConselheiroMes: 10,
    sugestoesVisiveis: 1,
  },
  plus: {
    contasPorPais: null,
    metas: null,
    perguntasConselheiroMes: null,
    sugestoesVisiveis: null,
  },
};

/** Preço do Plus: em definição. Nada aqui cobra ninguém. */
export const PRECO_PLUS = null;

export function normalizarPlano(plano: string | null | undefined): Plano {
  return plano === 'plus' ? 'plus' : 'basic';
}

export function limitesDoPlano(plano: string | null | undefined): LimitesPlano {
  return LIMITES[normalizarPlano(plano)];
}

/** País padrão de uma conta a partir da moeda (ISO 3166-1 alfa-2). */
const PAIS_DA_MOEDA: Record<string, string> = {
  BRL: 'BR',
  GBP: 'GB',
  USD: 'US',
  EUR: 'EU',
};

export function paisDaMoeda(moeda: string): string {
  return PAIS_DA_MOEDA[moeda.toUpperCase()] ?? moeda.toUpperCase();
}

export const NOME_PAIS: Record<string, string> = {
  BR: 'Brasil',
  GB: 'Reino Unido',
  US: 'Estados Unidos',
  EU: 'Europa',
};

export function nomePais(pais: string): string {
  return NOME_PAIS[pais.toUpperCase()] ?? pais.toUpperCase();
}

/** Mês de referência do contador do Conselheiro, ex.: "2026-12". */
export function mesReferencia(data = new Date()): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}
