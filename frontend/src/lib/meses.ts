// Navegação por mês do Dashboard e da tela de Transações.
//
// Antes, a pill "Este mês" era só um texto — não abria nada e nada
// filtrava por mês. Agora o mês é um estado ({ ano, mes }) e tudo no
// Dashboard deriva dele: saldo, variação, gráfico, donut, recentes e
// insights. Meses sem transação mostram estado vazio honesto, nunca
// números inventados.

export interface MesRef {
  ano: number;
  /** 0 = janeiro, 11 = dezembro */
  mes: number;
}

export function mesAtual(): MesRef {
  const d = new Date();
  return { ano: d.getFullYear(), mes: d.getMonth() };
}

export function mesDeData(data: string | Date): MesRef {
  const d = new Date(data);
  return { ano: d.getFullYear(), mes: d.getMonth() };
}

export function chaveMes(m: MesRef): string {
  return `${m.ano}-${String(m.mes + 1).padStart(2, '0')}`;
}

export function mesmoMes(a: MesRef, b: MesRef): boolean {
  return a.ano === b.ano && a.mes === b.mes;
}

export function ehMesAtual(m: MesRef): boolean {
  return mesmoMes(m, mesAtual());
}

/** "novembro de 2026" */
export function rotuloMes(m: MesRef): string {
  return new Date(m.ano, m.mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

/** "nov 2026" */
export function rotuloMesCurto(m: MesRef): string {
  return new Date(m.ano, m.mes, 1).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
}

export function somarMeses(m: MesRef, delta: number): MesRef {
  const d = new Date(m.ano, m.mes + delta, 1);
  return { ano: d.getFullYear(), mes: d.getMonth() };
}

export function diasNoMes(m: MesRef): number {
  return new Date(m.ano, m.mes + 1, 0).getDate();
}

/** Primeiro instante do mês (00:00 do dia 1). */
export function inicioDoMesRef(m: MesRef): Date {
  return new Date(m.ano, m.mes, 1, 0, 0, 0, 0);
}

/**
 * Último instante do mês selecionado. No mês atual é "agora" — o futuro
 * do mês ainda não aconteceu e não entra nas contas.
 */
export function fimDoMesRef(m: MesRef): Date {
  if (ehMesAtual(m)) return new Date();
  return new Date(m.ano, m.mes + 1, 0, 23, 59, 59, 999);
}

/** O mês é no futuro? Não há dados nele — mostra estado vazio. */
export function ehMesFuturo(m: MesRef): boolean {
  const hoje = mesAtual();
  return m.ano > hoje.ano || (m.ano === hoje.ano && m.mes > hoje.mes);
}

/**
 * Meses distintos presentes nas transações, do mais recente ao mais
 * antigo, sempre incluindo o mês atual (mesmo vazio) para o usuário
 * poder voltar a ele.
 */
export function mesesComDados(datas: (string | Date)[]): { mes: MesRef; total: number }[] {
  const mapa = new Map<string, { mes: MesRef; total: number }>();
  for (const data of datas) {
    const m = mesDeData(data);
    const chave = chaveMes(m);
    const atual = mapa.get(chave) ?? { mes: m, total: 0 };
    atual.total += 1;
    mapa.set(chave, atual);
  }
  const atual = mesAtual();
  if (!mapa.has(chaveMes(atual))) mapa.set(chaveMes(atual), { mes: atual, total: 0 });
  return [...mapa.values()].sort((a, b) =>
    b.mes.ano !== a.mes.ano ? b.mes.ano - a.mes.ano : b.mes.mes - a.mes.mes,
  );
}
