const simbolos: Record<string, string> = { GBP: '£', BRL: 'R$', USD: '$', EUR: '€' };

/** Formata centavos: 1050 + 'BRL' -> "R$ 10,50". Fonte da verdade: centavos. */
export function formatarCentavos(centavos: number | null | undefined, moeda = 'BRL'): string {
  const valor = (centavos ?? 0) / 100;
  const texto = valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${simbolos[moeda] ?? `${moeda} `}${texto}`;
}

/** Legado: formata um valor já em reais (ex.: 10.5 -> "R$ 10,50").
 *  Prefira formatarCentavos; esta função existe só para não quebrar telas antigas. */
export function formatarMoeda(valor: number | string | null | undefined, moeda = 'GBP'): string {
  const numero = Number(valor ?? 0);
  const texto = numero.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${simbolos[moeda] ?? `${moeda} `}${texto}`;
}

/** "10,50" (pt-BR) ou "10.50" -> 1050 centavos. */
export function reaisParaCentavos(texto: string): number {
  const limpo = texto.trim().replace(/[^\d.,-]/g, '');
  const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  const numero = Number(normalizado);
  if (Number.isNaN(numero)) throw new Error('Valor inválido');
  return Math.round(numero * 100);
}

export function formatarData(data: string): string {
  return new Date(data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}
