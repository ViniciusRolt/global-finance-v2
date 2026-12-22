import api from './api';

export interface Conta {
  id: string;
  banco: string;
  moeda: string;
  pais?: string | null;
  saldoCentavos: number;
  criadoEm?: string;
}

export async function listarContas(): Promise<Conta[]> {
  const { data } = await api.get<Conta[]>('/users/accounts');
  return data;
}

export async function criarConta(dados: {
  banco: string;
  moeda: string;
  pais?: string;
  saldoCentavos?: number;
}): Promise<Conta> {
  const { data } = await api.post<Conta>('/users/accounts', dados);
  return data;
}

export async function desvincularConta(id: string): Promise<void> {
  await api.delete(`/users/accounts/${id}`);
}
