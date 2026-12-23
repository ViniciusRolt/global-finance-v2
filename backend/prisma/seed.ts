// Seed da conta de demonstração — SOMENTE PARA TESTE.
//
// Cria (ou atualiza) o usuário demo@globalfinance.app com 3 contas e
// transações fictícias espalhadas pelos últimos 3 meses, para que a
// navegação por mês do Dashboard tenha o que mostrar. Sem isso, um
// banco zerado só tem o mês atual — e meses anteriores ficam vazios,
// o que é o comportamento honesto, mas ruim para testar.
//
// A senha vem de DEMO_PASSWORD (padrão: "demo1234", a mesma que o botão
// "Entrar com a conta de demonstração" do app usa). É uma credencial
// pública de teste, com dados fictícios. Antes de qualquer uso com
// usuários reais: delete a conta demo e remova o botão de demonstração
// do app. Nunca rode este seed num banco de produção.
//
// Uso:
//   cd backend && cp .env.example .env && npx prisma migrate deploy
//   npm run seed        (ou: npx prisma db seed)
//   # depois: entrar no app com demo@globalfinance.app / demo1234
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const DEMO_EMAIL = 'demo@globalfinance.app';
const DEMO_SENHA = process.env.DEMO_PASSWORD ?? 'demo1234';

interface LinhaDemo {
  diasAtras: number;
  descricao: string;
  categoria: string;
  valorCentavos: number;
  tipo: 'income' | 'expense';
}

// Transações fictícias, relativas à data de hoje: ~3 meses de histórico.
// Valores em centavos. Os saldos das contas são a soma dos fluxos +
// um saldo inicial, calculados abaixo — nunca inventados à mão.
const FLUXOS: Record<'nubank' | 'wise' | 'usd', LinhaDemo[]> = {
  nubank: [
    { diasAtras: 72, descricao: 'Salário', categoria: 'Renda', valorCentavos: 650000, tipo: 'income' },
    { diasAtras: 71, descricao: 'Aluguel', categoria: 'Habitacao', valorCentavos: 180000, tipo: 'expense' },
    { diasAtras: 68, descricao: 'Mercado Pão de Açúcar', categoria: 'Alimentacao', valorCentavos: 42350, tipo: 'expense' },
    { diasAtras: 61, descricao: 'UBER', categoria: 'Transporte', valorCentavos: 2890, tipo: 'expense' },
    { diasAtras: 55, descricao: 'Netflix', categoria: 'Lazer', valorCentavos: 3990, tipo: 'expense' },
    { diasAtras: 42, descricao: 'Salário', categoria: 'Renda', valorCentavos: 650000, tipo: 'income' },
    { diasAtras: 41, descricao: 'Aluguel', categoria: 'Habitacao', valorCentavos: 180000, tipo: 'expense' },
    { diasAtras: 38, descricao: 'IFOOD', categoria: 'Alimentacao', valorCentavos: 6790, tipo: 'expense' },
    { diasAtras: 30, descricao: 'Farmácia', categoria: 'Saude', valorCentavos: 12400, tipo: 'expense' },
    { diasAtras: 12, descricao: 'Salário', categoria: 'Renda', valorCentavos: 650000, tipo: 'income' },
    { diasAtras: 11, descricao: 'Aluguel', categoria: 'Habitacao', valorCentavos: 180000, tipo: 'expense' },
    { diasAtras: 9, descricao: 'Mercado Pão de Açúcar', categoria: 'Alimentacao', valorCentavos: 38720, tipo: 'expense' },
    { diasAtras: 5, descricao: 'IFOOD', categoria: 'Alimentacao', valorCentavos: 5430, tipo: 'expense' },
    { diasAtras: 2, descricao: 'UBER', categoria: 'Transporte', valorCentavos: 3240, tipo: 'expense' },
  ],
  wise: [
    { diasAtras: 70, descricao: 'Freelance', categoria: 'Renda', valorCentavos: 120000, tipo: 'income' },
    { diasAtras: 66, descricao: 'Tesco', categoria: 'Alimentacao', valorCentavos: 8450, tipo: 'expense' },
    { diasAtras: 58, descricao: 'TFL', categoria: 'Transporte', valorCentavos: 3200, tipo: 'expense' },
    { diasAtras: 40, descricao: 'Freelance', categoria: 'Renda', valorCentavos: 120000, tipo: 'income' },
    { diasAtras: 35, descricao: 'Tesco', categoria: 'Alimentacao', valorCentavos: 9120, tipo: 'expense' },
    { diasAtras: 10, descricao: 'Freelance', categoria: 'Renda', valorCentavos: 120000, tipo: 'income' },
    { diasAtras: 6, descricao: 'Amazon UK', categoria: 'Shopping', valorCentavos: 4599, tipo: 'expense' },
    { diasAtras: 1, descricao: 'TFL', categoria: 'Transporte', valorCentavos: 3150, tipo: 'expense' },
  ],
  usd: [
    { diasAtras: 65, descricao: 'Freelance US', categoria: 'Renda', valorCentavos: 80000, tipo: 'income' },
    { diasAtras: 33, descricao: 'Freelance US', categoria: 'Renda', valorCentavos: 80000, tipo: 'income' },
    { diasAtras: 20, descricao: 'Spotify', categoria: 'Lazer', valorCentavos: 1099, tipo: 'expense' },
    { diasAtras: 3, descricao: 'Freelance US', categoria: 'Renda', valorCentavos: 80000, tipo: 'income' },
  ],
};

const SALDO_INICIAL: Record<'nubank' | 'wise' | 'usd', number> = {
  nubank: 800000, // R$ 8.000,00 antes do período do seed
  wise: 45000, // £ 450,00
  usd: 30000, // US$ 300,00
};

async function main() {
  if (!process.env.DEMO_PASSWORD) {
    console.warn(
      '⚠️  DEMO_PASSWORD não definida — usando a senha padrão de teste "demo1234". ' +
        'Defina DEMO_PASSWORD no .env para trocar. Nunca use este seed em produção.',
    );
  }

  const senhaHash = await bcrypt.hash(DEMO_SENHA, 10);
  // Demo em plano Plus SÓ para demonstração (ver sugestões da IA,
  // Conselheiro liberado e metas ilimitadas). Usuário real nasce Basic;
  // não há cobrança real neste código.
  const usuario = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    // Demo já nasce com e-mail verificado (não recebe código).
    update: { nome: 'Usuário Demo', senha: senhaHash, plano: 'plus', emailVerificadoEm: new Date() },
    create: {
      email: DEMO_EMAIL,
      nome: 'Usuário Demo',
      senha: senhaHash,
      plano: 'plus',
      emailVerificadoEm: new Date(),
    },
  });

  // Limpa os dados demo anteriores para o seed ser idempotente.
  await prisma.transaction.deleteMany({ where: { userId: usuario.id } });
  await prisma.goal.deleteMany({ where: { userId: usuario.id } });
  await prisma.account.deleteMany({ where: { userId: usuario.id } });

  const contas = {
    nubank: await prisma.account.create({
      data: { userId: usuario.id, banco: 'Nubank', moeda: 'BRL', pais: 'BR', saldoCentavos: 0 },
    }),
    wise: await prisma.account.create({
      data: { userId: usuario.id, banco: 'Wise', moeda: 'GBP', pais: 'GB', saldoCentavos: 0 },
    }),
    usd: await prisma.account.create({
      data: { userId: usuario.id, banco: 'Chase', moeda: 'USD', pais: 'US', saldoCentavos: 0 },
    }),
  };

  const hoje = new Date();
  for (const chave of Object.keys(FLUXOS) as (keyof typeof FLUXOS)[]) {
    let saldo = SALDO_INICIAL[chave];
    for (const linha of FLUXOS[chave]) {
      const data = new Date(hoje);
      data.setDate(data.getDate() - linha.diasAtras);
      await prisma.transaction.create({
        data: {
          contaId: contas[chave].id,
          userId: usuario.id,
          valorCentavos: linha.valorCentavos,
          categoria: linha.categoria,
          descricao: linha.descricao,
          tipo: linha.tipo,
          data,
        },
      });
      saldo += linha.tipo === 'income' ? linha.valorCentavos : -linha.valorCentavos;
    }
    await prisma.account.update({ where: { id: contas[chave].id }, data: { saldoCentavos: saldo } });
  }

  // Uma meta vinculada à conta Nubank (BRL): a progressão acompanha o
  // saldo da conta, como no modelo Open Finance. A outra fica sem vínculo.
  await prisma.goal.createMany({
    data: [
      {
        userId: usuario.id,
        nome: 'Viagem ao Brasil',
        moeda: 'BRL',
        alvoCentavos: 500000,
        atualCentavos: 180000,
        contaId: contas.nubank.id,
        prazo: new Date(hoje.getFullYear(), hoje.getMonth() + 4, 1),
      },
      {
        userId: usuario.id,
        nome: 'Reserva de emergência',
        moeda: 'BRL',
        alvoCentavos: 1000000,
        atualCentavos: 320000,
        prazo: new Date(hoje.getFullYear() + 1, hoje.getMonth(), 1),
      },
    ],
  });

  console.log(`✅ Seed concluído: ${DEMO_EMAIL} (3 contas, ${Object.values(FLUXOS).flat().length} transações, 2 metas)`);
  console.log('   Entre no app com a conta de demonstração para testar, incluindo a navegação por mês.');
}

main()
  .catch((e) => {
    console.error('❌ Seed falhou:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
