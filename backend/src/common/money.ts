// Dinheiro em centavos — a única forma de representar valor neste projeto.
// Nunca use Float para dinheiro: 0.1 + 0.2 !== 0.3 em ponto flutuante.

/** "10,50" | "10.50" | 10.5 -> 1050 centavos. Aceita "1.234,56" (pt-BR). */
export function reaisParaCentavos(valor: string | number): number {
  if (typeof valor === 'number') return Math.round(valor * 100);
  const limpo = valor.trim().replace(/[^\d.,-]/g, '');
  // Formato pt-BR: ponto é milhar, vírgula é decimal.
  const normalizado = limpo.includes(',')
    ? limpo.replace(/\./g, '').replace(',', '.')
    : limpo;
  const numero = Number(normalizado);
  if (Number.isNaN(numero)) throw new Error(`Valor inválido: "${valor}"`);
  return Math.round(numero * 100);
}

/** 1050 -> 10.5 (reais, para exibição/cálculo de apresentação). */
export function centavosParaReais(centavos: number): number {
  return centavos / 100;
}

/** 1050 -> "R$ 10,50" (ou outra moeda ISO, ex.: GBP -> "£ 10,50"). */
export function formatarCentavos(centavos: number, moeda = 'BRL'): string {
  const simbolos: Record<string, string> = { BRL: 'R$', GBP: '£', USD: '$', EUR: '€' };
  const texto = (centavos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${simbolos[moeda] ?? `${moeda} `}${texto}`;
}

/** Taxa decimal (0,13452) -> micro-unidades (134520), sem truncar a 5ª casa. */
export function taxaParaMicroUnidades(taxa: number): number {
  return Math.round(taxa * 1000000);
}

/** Micro-unidades (134520) -> taxa decimal (0,13452). */
export function microUnidadesParaTaxa(microUnidades: number): number {
  return microUnidades / 1000000;
}

/** Converte centavos entre moedas com uma taxa decimal. Arredonda para o centavo. */
export function converterCentavos(valorCentavos: number, taxa: number): number {
  return Math.round(valorCentavos * taxa);
}
