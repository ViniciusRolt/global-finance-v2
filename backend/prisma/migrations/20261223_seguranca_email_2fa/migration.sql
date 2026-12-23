-- Segurança: confirmação de e-mail por código e dois fatores (TOTP).
-- Usuários que já existem ficam com o e-mail como verificado (na data
-- de criação da conta) para não travar quem já usa o app; o usuário
-- demo do seed também é criado já verificado.
ALTER TABLE "users" ADD COLUMN "emailVerificadoEm" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "codigoVerificacaoHash" TEXT;
ALTER TABLE "users" ADD COLUMN "codigoVerificacaoExpiraEm" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "codigoVerificacaoTentativas" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN "codigoVerificacaoEnviadoEm" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "totpSecret" TEXT;
ALTER TABLE "users" ADD COLUMN "totpPendenteSecret" TEXT;
ALTER TABLE "users" ADD COLUMN "totpAtivadoEm" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "loginTentativas" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN "loginBloqueadoAte" TIMESTAMP(3);

UPDATE "users" SET "emailVerificadoEm" = "criadoEm" WHERE "emailVerificadoEm" IS NULL;
