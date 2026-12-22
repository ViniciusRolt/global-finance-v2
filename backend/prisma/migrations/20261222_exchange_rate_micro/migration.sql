-- exchange_rates: taxa em micro-unidades (taxa × 1.000.000) em vez de
-- basis points (taxa × 10.000), que truncava 0,13452 para 0,1345 no cache.
-- E uma linha por par de moedas por data de cotação: antes cada chamada
-- gravava uma linha nova e o histórico acumulava vários pontos no mesmo dia.

-- Nova coluna, convertendo os valores existentes (basis points × 100).
ALTER TABLE "exchange_rates"
  ADD COLUMN "taxaMicroUnidades" INTEGER NOT NULL DEFAULT 0;

UPDATE "exchange_rates"
  SET "taxaMicroUnidades" = "taxaBasisPoints" * 100;

ALTER TABLE "exchange_rates"
  ALTER COLUMN "taxaMicroUnidades" DROP DEFAULT;

ALTER TABLE "exchange_rates"
  DROP COLUMN "taxaBasisPoints";

-- Remove duplicatas do mesmo par no mesmo dia, mantendo a mais recente.
DELETE FROM "exchange_rates" a
USING "exchange_rates" b
WHERE a."moedaBase" = b."moedaBase"
  AND a."moedaAlvo" = b."moedaAlvo"
  AND date_trunc('day', a."data") = date_trunc('day', b."data")
  AND (a."criadoEm" < b."criadoEm"
       OR (a."criadoEm" = b."criadoEm" AND a."id" < b."id"));

-- Normaliza `data` para o dia da cotação (meia-noite), como o upsert grava.
UPDATE "exchange_rates"
  SET "data" = date_trunc('day', "data");

CREATE UNIQUE INDEX "exchange_rates_moedaBase_moedaAlvo_data_key"
  ON "exchange_rates"("moedaBase", "moedaAlvo", "data");
