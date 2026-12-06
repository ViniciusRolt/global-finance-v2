-- Global Finance — dinheiro em centavos (Int), nunca Float.
-- Converte os valores existentes multiplicando por 100 e arredondando.
-- Em banco novo, rode primeiro a migration 20260930021234_init e depois esta.
-- ATENÇÃO: faça backup antes de rodar em qualquer banco com dados reais.

-- accounts.saldo (Float) -> saldoCentavos (Int)
ALTER TABLE "accounts"
  ADD COLUMN "saldoCentavos" INTEGER NOT NULL DEFAULT 0;

UPDATE "accounts"
  SET "saldoCentavos" = CAST(ROUND("saldo" * 100) AS INTEGER);

ALTER TABLE "accounts" DROP COLUMN "saldo";

-- transactions.valor (Float) -> valorCentavos (Int)
ALTER TABLE "transactions"
  ADD COLUMN "valorCentavos" INTEGER NOT NULL DEFAULT 0;

UPDATE "transactions"
  SET "valorCentavos" = CAST(ROUND("valor" * 100) AS INTEGER);

ALTER TABLE "transactions" DROP COLUMN "valor";

-- exchange_rates.taxa (Float) -> taxaBasisPoints (Int, taxa × 10.000)
ALTER TABLE "exchange_rates"
  ADD COLUMN "taxaBasisPoints" INTEGER NOT NULL DEFAULT 0;

UPDATE "exchange_rates"
  SET "taxaBasisPoints" = CAST(ROUND("taxa" * 10000) AS INTEGER);

ALTER TABLE "exchange_rates" DROP COLUMN "taxa";

-- Novas tabelas: regras de categorização do usuário e metas
CREATE TABLE "category_rules" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "palavraChave" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "category_rules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "category_rules_userId_palavraChave_key" ON "category_rules"("userId", "palavraChave");
CREATE INDEX "category_rules_userId_idx" ON "category_rules"("userId");

CREATE TABLE "goals" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "alvoCentavos" INTEGER NOT NULL,
    "atualCentavos" INTEGER NOT NULL DEFAULT 0,
    "prazo" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "goals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "goals_userId_idx" ON "goals"("userId");

ALTER TABLE "category_rules" ADD CONSTRAINT "category_rules_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "goals" ADD CONSTRAINT "goals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
