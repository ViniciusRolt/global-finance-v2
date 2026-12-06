// Open Finance — ADAPTADOR STUB, NÃO USAR EM PRODUÇÃO AINDA.
//
// Por que um stub? Conectar banco de verdade exige consentimento do usuário,
// homologação do agregador (Pluggy/Belvo no Brasil, Open Banking no Reino
// Unido), contrato e revisão de LGPD. Nada disso existe neste repositório.
// O beta valida primeiro com importação manual de extrato (CSV) — ver
// TransactionsService.importCsv.
//
// Quando chegar a hora, implemente esta interface com o SDK do agregador
// escolhido, sem mudar quem chama o adaptador. Até lá, todo método lança
// erro explícito em vez de fingir que conectou.

export interface ContaExterna {
  idExterno: string;
  banco: string;
  moeda: string;
  saldoCentavos: number;
}

export interface TransacaoExterna {
  idExterno: string;
  data: Date;
  descricao: string;
  valorCentavos: number;
  tipo: 'income' | 'expense';
}

export interface OpenFinanceAdapter {
  listarContas(consentimentoId: string): Promise<ContaExterna[]>;
  listarTransacoes(consentimentoId: string, contaIdExterno: string, desde: Date): Promise<TransacaoExterna[]>;
  revogarConsentimento(consentimentoId: string): Promise<void>;
}

export class PluggyAdapterStub implements OpenFinanceAdapter {
  async listarContas(): Promise<ContaExterna[]> {
    throw new Error(
      'Open Finance não implementado: conecte o SDK da Pluggy e registre o consentimento do usuário antes de usar este adaptador.',
    );
  }

  async listarTransacoes(): Promise<TransacaoExterna[]> {
    throw new Error(
      'Open Finance não implementado: conecte o SDK da Pluggy e registre o consentimento do usuário antes de usar este adaptador.',
    );
  }

  async revogarConsentimento(): Promise<void> {
    throw new Error(
      'Open Finance não implementado: não há consentimento para revogar.',
    );
  }
}
