-- Meta vinculada via Open Finance: moeda da meta e conta/caixinha vinculada.
-- Metas existentes ficam em BRL e sem vínculo (contaId NULL), como antes.
-- Desvincular uma conta NÃO apaga a meta: ON DELETE SET NULL.
ALTER TABLE "goals" ADD COLUMN "moeda" TEXT NOT NULL DEFAULT 'BRL';
ALTER TABLE "goals" ADD COLUMN "contaId" TEXT;

CREATE INDEX "goals_contaId_idx" ON "goals"("contaId");

ALTER TABLE "goals"
  ADD CONSTRAINT "goals_contaId_fkey"
  FOREIGN KEY ("contaId") REFERENCES "accounts"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
