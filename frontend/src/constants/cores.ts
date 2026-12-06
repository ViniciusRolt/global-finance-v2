// Tokens do design do Figma — "North Finance App" (Projeto global finance).
// Fonte: Inter. Fundo #0F1217, cartões #1A1C21, destaque menta #21D499.
// Regra da casa: dinheiro sempre em centavos (nada aqui muda isso).

export const Cores = {
  fundo: '#0F1217',
  card: '#1A1C21',
  cardAlt: '#1A1F26',
  chip: '#21262E',
  borda: '#262E38',
  bordaClara: '#333840',
  texto: '#FFFFFF',
  textoSuave: '#B2B2BF',
  textoSecundario: '#80808C',
  destaque: '#21D499',
  destaqueEscuro: '#1AB280',
  perigo: '#E54D4D',
  amarelo: '#FFBF33',
  amareloEscuro: '#FFAF00',
  laranja: '#E58033',
  azul: '#4D99FF',
  roxo: '#801ACC',
  avatar: '#4D6699',
} as const;

// Cores dos pontos de categoria, como no gráfico "Análise de gastos" do Figma.
export const CoresCategoria: Record<string, string> = {
  Habitacao: '#21D499',
  Alimentacao: '#4D99FF',
  Transporte: '#801ACC',
  Shopping: '#E58033',
  Entretenimento: '#FFBF33',
  Lazer: '#FFBF33',
  Saude: '#E54D4D',
  Renda: '#21D499',
  Outros: '#80808C',
};

export function corCategoria(categoria: string): string {
  return CoresCategoria[categoria] ?? CoresCategoria.Outros;
}

// Gradientes dos cartões de conta, como no Figma (cada banco tem o seu).
// O Nubank vem do SVG do próprio Figma (#530281 → #11011B); os demais
// seguem as cores dos cartões da tela de Contas.
export const GradientesConta: Record<string, [string, string]> = {
  nubank: ['#530281', '#11011B'],
  barclays: ['#4D99FF', '#004DB2'],
  wise: ['#E55933', '#4E1505'],
  monzo: ['#E58033', '#7A2E0B'],
  inter: ['#E55933', '#4E1505'],
  c6: ['#1A1C21', '#0F1217'],
};

const GRADIENTES_PADRAO: [string, string][] = [
  ['#264D40', '#0F1217'],
  ['#334059', '#0F1217'],
  ['#581313', '#0F1217'],
  ['#6F5317', '#0F1217'],
];

export function gradienteBanco(banco: string, indice = 0): [string, string] {
  const chave = banco
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');
  return GradientesConta[chave] ?? GRADIENTES_PADRAO[indice % GRADIENTES_PADRAO.length];
}

export const BandeirasMoeda: Record<string, string> = {
  BRL: '🇧🇷',
  GBP: '🇬🇧',
  USD: '🇺🇸',
  EUR: '🇪🇺',
};

export function bandeiraMoeda(moeda: string): string {
  return BandeirasMoeda[moeda] ?? '💱';
}

// Família Inter carregada via @expo-google-fonts/inter no _layout raiz.
export const Fontes = {
  regular: 'Inter_400Regular',
  media: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;
