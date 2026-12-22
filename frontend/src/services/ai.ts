import api from './api';

export interface Sugestao {
  id: string;
  titulo: string;
  texto: string;
  base: string;
  moeda: string;
}

export interface SugestoesIA {
  plano: 'basic' | 'plus';
  moeda: string;
  sugestoes: Sugestao[];
  bloqueadas: number;
  aviso: string;
}

export interface RespostaConselheiro {
  resposta: string;
  base: string;
  uso: {
    plano: 'basic' | 'plus';
    perguntasUsadas: number | null;
    limite: number | null;
  };
}

export async function listarSugestoes(): Promise<SugestoesIA> {
  const { data } = await api.get<SugestoesIA>('/ai/sugestoes');
  return data;
}

export async function perguntarConselheiro(pergunta: string): Promise<RespostaConselheiro> {
  const { data } = await api.post<RespostaConselheiro>('/ai/conselheiro', { pergunta });
  return data;
}
