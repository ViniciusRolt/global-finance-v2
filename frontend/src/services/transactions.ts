import api from './api';

export interface Transacao {
  id: string;
  valorCentavos: number;
  categoria: string;
  descricao: string | null;
  data: string;
  tipo: 'income' | 'expense';
  account?: { banco: string; moeda: string };
}

export interface ResumoMes {
  periodo: { inicio: string; fim: string };
  receitaCentavos: number;
  despesaCentavos: number;
  saldoCentavos: number;
}

export async function listarTransacoes(categoria = 'Todas', contaId?: string): Promise<Transacao[]> {
  const { data } = await api.get<Transacao[]>('/transactions', {
    params: { categoria, contaId: contaId || undefined },
  });
  return data;
}

export async function criarTransacao(dados: {
  contaId: string;
  valorCentavos: number;
  categoria: string;
  descricao?: string;
  tipo: 'income' | 'expense';
}): Promise<Transacao> {
  const { data } = await api.post<Transacao>('/transactions', dados);
  return data;
}

export async function corrigirCategoria(id: string, categoria: string): Promise<Transacao> {
  const { data } = await api.patch<Transacao>(`/transactions/${id}/category`, { categoria });
  return data;
}

export async function resumoMes(): Promise<ResumoMes> {
  const { data } = await api.get<ResumoMes>('/transactions/summary');
  return data;
}

export async function importarCsv(contaId: string, csv: string) {
  const { data } = await api.post<{ importadas: number; duplicadas: number; ignoradas: number }>(
    '/transactions/import',
    { contaId, csv },
  );
  return data;
}
