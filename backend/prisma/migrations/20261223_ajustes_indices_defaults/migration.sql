-- Ajustes de consistência entre schema e migrations (drifts benignos
-- encontrados ao aplicar as migrations num PostgreSQL vazio):
--
-- 1. O schema declara @@index([moedaBase, moedaAlvo]) em ExchangeRate,
--    mas nenhuma migration criava esse índice de leitura do conversor.
CREATE INDEX "exchange_rates_moedaBase_moedaAlvo_idx"
  ON "exchange_rates"("moedaBase", "moedaAlvo");

-- 2. A migration 20261206_money_cents criou valorCentavos com DEFAULT 0
--    para a conversão Float -> Int, mas o schema não declara default:
--    toda transação nasce com valor explícito em centavos.
ALTER TABLE "transactions"
  ALTER COLUMN "valorCentavos" DROP DEFAULT;
