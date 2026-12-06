import api from './api';

export interface Conversao {
  original: { valorCentavos: number; moeda: string };
  convertido: { valorCentavos: number; moeda: string };
  taxa: number;
}

export async function buscarTaxa(from: string, to: string) {
  const { data } = await api.get<{ from: string; to: string; taxa: number; cacheado?: boolean }>(
    '/exchange/rates',
    { params: { from, to } },
  );
  return data;
}

export async function converter(valorCentavos: number, from: string, to: string): Promise<Conversao> {
  const { data } = await api.get<Conversao>('/exchange/convert', {
    params: { valorCentavos, from, to },
  });
  return data;
}
