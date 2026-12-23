// Conta de demonstração — SOMENTE PARA TESTE.
//
// O botão "Preencher conta demo" da tela de login só preenche e-mail
// e senha com estas credenciais; a pessoa toca em "Entrar" depois.
// A conta demo é criada já com e-mail verificado pelo seed do backend
// (backend/prisma/seed.ts) — rode `npm run seed` uma vez no backend.
//
// ATENÇÃO: estas credenciais são públicas e a conta só tem dados
// fictícios. Antes de qualquer uso com usuários reais, remova o botão
// de demonstração da tela de login e delete a conta demo do banco.
// A senha pode ser trocada sem mexer no código com a variável
// EXPO_PUBLIC_DEMO_PASSWORD (o seed do backend lê DEMO_PASSWORD).
export const DEMO_EMAIL = 'demo@globalfinance.app';
export const DEMO_NOME = 'Usuário Demo';
export const DEMO_SENHA = process.env.EXPO_PUBLIC_DEMO_PASSWORD ?? 'demo1234';
