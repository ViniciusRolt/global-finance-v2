import api from './api';

export const CATEGORIAS = ['Alimentacao', 'Transporte', 'Moradia', 'Saude', 'Lazer', 'Renda', 'Outros'];

export async function listarCategorias(): Promise<string[]> {
  const { data } = await api.get<string[]>('/categories');
  return data;
}
