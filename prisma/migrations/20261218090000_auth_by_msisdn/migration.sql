-- Authentification par la mini app : l'utilisateur est identifié par son MSISDN
-- (numéro de téléphone Max it) et non plus par email + mot de passe.
-- Les comptes existants n'ont pas de MSISDN connu : ils sont supprimés,
-- ainsi que leurs likes, paniers et commandes (données de démonstration).
DELETE FROM "users";

-- DropIndex
DROP INDEX "users_email_key";

-- AlterTable
ALTER TABLE "users" DROP COLUMN "email",
DROP COLUMN "password_hash",
DROP COLUMN "name",
ADD COLUMN "msisdn" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "users_msisdn_key" ON "users"("msisdn");
