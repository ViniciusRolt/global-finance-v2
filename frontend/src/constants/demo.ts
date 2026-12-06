// Conta de demonstração — SOMENTE PARA TESTE.
//
// O botão "Entrar com a conta de demonstração" da tela de login usa
// estas credenciais contra a API real (/auth/login). Se a conta ainda
// não existir no banco, o app tenta criá-la via /auth/register e entra
// em seguida — por isso o botão funciona mesmo num banco zerado, desde
// que o seed (backend/prisma/seed.ts) ou o botão tenham rodado uma vez.
//
// ATENÇÃO: estas credenciais são públicas e a conta só tem dados
// fictícios. Antes de qualquer uso com usuários reais, remova o botão
// de demonstração da tela de login e delete a conta demo do banco.
// A senha pode ser trocada sem mexer no código com a variável
// EXPO_PUBLIC_DEMO_PASSWORD (o seed do backend lê DEMO_PASSWORD).
export const DEMO_EMAIL = 'demo@globalfinance.app';
export const DEMO_NOME = 'Usuário Demo';
export const DEMO_SENHA = process.env.EXPO_PUBLIC_DEMO_PASSWORD ?? 'demo1234';
