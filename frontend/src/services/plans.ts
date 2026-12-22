import api from './api';

export type Plano = 'basic' | 'plus';

export interface MeuPlano {
  plano: Plano;
  precoPlus: number | null;
  limites: {
    contasPorPais: number | null;
    metas: number | null;
    perguntasConselheiroMes: number | null;
    sugestoesVisiveis: number | null;
  };
  uso: {
    contasPorPais: Record<string, number>;
    metas: number;
    perguntasConselheiroMes: number;
  };
}

export async function meuPlano(): Promise<MeuPlano> {
  const { data } = await api.get<MeuPlano>('/plans/me');
  return data;
}

/** Mensagem de erro da API (pt-BR), para mostrar sem inventar texto. */
export function mensagemErro(e: any, padrao: string): string {
  const msg = e?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join('. ');
  return typeof msg === 'string' && msg ? msg : padrao;
}

/** True quando o erro é limite do Basic (convite ao Plus). */
export function ehLimitePlus(e: any): boolean {
  return (
    e?.response?.data?.codigo === 'LIMITE_PLUS' ||
    String(e?.response?.data?.message ?? '').includes('Plus')
  );
}
