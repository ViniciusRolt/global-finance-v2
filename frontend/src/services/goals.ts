import api from './api';

export interface Meta {
  id: string;
  nome: string;
  moeda: string;
  alvoCentavos: number;
  atualCentavos: number;
  contaId: string | null;
  contaVinculada: { id: string; banco: string; moeda: string; saldoCentavos: number } | null;
  prazo: string | null;
  progresso?: number;
  faltamCentavos?: number;
}

export async function listarMetas(): Promise<Meta[]> {
  const { data } = await api.get<Meta[]>('/goals');
  return data;
}

export async function criarMeta(dados: {
  nome: string;
  alvoCentavos: number;
  moeda?: string;
  contaId?: string;
  prazo?: string;
}): Promise<Meta> {
  const { data } = await api.post<Meta>('/goals', dados);
  return data;
}

export async function removerMeta(id: string): Promise<void> {
  await api.delete(`/goals/${id}`);
}
