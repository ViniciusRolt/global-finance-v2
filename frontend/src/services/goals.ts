import api from './api';

export interface Meta {
  id: string;
  nome: string;
  alvoCentavos: number;
  atualCentavos: number;
  prazo: string | null;
  progresso?: number;
  faltamCentavos?: number;
}

export async function listarMetas(): Promise<Meta[]> {
  const { data } = await api.get<Meta[]>('/goals');
  return data;
}

export async function criarMeta(dados: { nome: string; alvoCentavos: number; prazo?: string }): Promise<Meta> {
  const { data } = await api.post<Meta>('/goals', dados);
  return data;
}

export async function aportar(id: string, valorCentavos: number): Promise<Meta> {
  const { data } = await api.post<Meta>(`/goals/${id}/aporte`, { valorCentavos });
  return data;
}

export async function removerMeta(id: string): Promise<void> {
  await api.delete(`/goals/${id}`);
}
