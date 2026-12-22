-- Plano Basic/Plus (modelo proposto) + Conselheiro de IA.
-- Usuários existentes nascem 'basic'; contador do Conselheiro começa
-- zerado. Contas existentes ganham o país derivado da moeda, para o
-- limite proposto do Basic (1 conta por país) valer também para elas.
-- Sem preço fechado e sem cobrança: isto é só o modelo de limites.
ALTER TABLE "users" ADD COLUMN "plano" TEXT NOT NULL DEFAULT 'basic';
ALTER TABLE "users" ADD COLUMN "conselheiroPerguntasMes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN "conselheiroMesRef" TEXT;

ALTER TABLE "accounts" ADD COLUMN "pais" TEXT;

UPDATE "accounts" SET "pais" = CASE "moeda"
  WHEN 'BRL' THEN 'BR'
  WHEN 'GBP' THEN 'GB'
  WHEN 'USD' THEN 'US'
  WHEN 'EUR' THEN 'EU'
  ELSE "moeda"
END
WHERE "pais" IS NULL;
