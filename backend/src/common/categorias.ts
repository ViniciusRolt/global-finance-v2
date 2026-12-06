// Motor de categorização — regras, não mágica.
// Ordem de decisão:
//   1. Regra criada pelo usuário (correção dele sempre vence)
//   2. Palavra-chave do mapa padrão (estabelecimento conhecido)
//   3. "Outros" — e o usuário corrige, o que cria uma regra nova.

export const CATEGORIAS = [
  'Alimentacao',
  'Transporte',
  'Moradia',
  'Saude',
  'Lazer',
  'Renda',
  'Outros',
] as const;

export type Categoria = (typeof CATEGORIAS)[number];

export type OrigemCategoria = 'regra-usuario' | 'palavra-chave' | 'padrao';

const MAPA_PADRAO: Array<{ palavras: string[]; categoria: Categoria }> = [
  { palavras: ['ifood', 'rappi', 'uber eats', 'mcdonald', 'burger king', 'subway', 'pizza', 'restaurante', 'lanchonete', 'padaria', 'cafeteria'], categoria: 'Alimentacao' },
  { palavras: ['mercado', 'supermercado', 'carrefour', 'pao de acucar', 'extra', 'atacadao', 'assai'], categoria: 'Alimentacao' },
  { palavras: ['uber', '99', 'cabify', 'metro', 'onibus', 'passagem', 'combustivel', 'posto', 'shell', 'ipiranga', 'estacionamento'], categoria: 'Transporte' },
  { palavras: ['aluguel', 'condominio', 'iptu', 'energia', 'luz', 'agua', 'internet', 'telefone', 'celular'], categoria: 'Moradia' },
  { palavras: ['farmacia', 'drogaria', 'hospital', 'clinica', 'dentista', 'plano de saude', 'academia'], categoria: 'Saude' },
  { palavras: ['cinema', 'netflix', 'spotify', 'show', 'teatro', 'parque', 'viagem', 'hotel', 'airbnb', 'steam', 'playstation'], categoria: 'Lazer' },
  { palavras: ['salario', 'pagamento', 'pix recebido', 'reembolso', 'freelance'], categoria: 'Renda' },
];

export function normalizarDescricao(descricao: string): string {
  return descricao
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface RegraUsuario {
  palavraChave: string;
  categoria: string;
}

export function categorizar(
  descricao: string | null | undefined,
  regrasUsuario: RegraUsuario[] = [],
): { categoria: string; origem: OrigemCategoria } {
  const texto = normalizarDescricao(descricao ?? '');
  if (!texto) return { categoria: 'Outros', origem: 'padrao' };

  // 1. Regra do usuário vence tudo.
  for (const regra of regrasUsuario) {
    if (texto.includes(normalizarDescricao(regra.palavraChave))) {
      return { categoria: regra.categoria, origem: 'regra-usuario' };
    }
  }

  // 2. Mapa padrão.
  for (const entrada of MAPA_PADRAO) {
    if (entrada.palavras.some((p) => texto.includes(p))) {
      return { categoria: entrada.categoria, origem: 'palavra-chave' };
    }
  }

  return { categoria: 'Outros', origem: 'padrao' };
}
