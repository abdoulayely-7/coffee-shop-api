-- API V1 (sans authentification) : un invité est identifié par le X-Guest-Id
-- généré par la mini app. Les comptes V2 (MSISDN) existants sont conservés.

-- AlterTable
ALTER TABLE "users" ADD COLUMN "guest_id" TEXT,
ALTER COLUMN "msisdn" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "users_guest_id_key" ON "users"("guest_id");

-- Un utilisateur est soit un invité (V1), soit un compte Max it (V2), jamais les deux.
ALTER TABLE "users" ADD CONSTRAINT "users_identity_check"
CHECK (num_nonnulls("msisdn", "guest_id") = 1);
