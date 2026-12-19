-- V1 : l'utilisateur est identifié par son numéro de téléphone (X-Msisdn), plus par un identifiant aléatoire.
-- Colonne distincte de "msisdn" : un numéro déclaré sans preuve ne donne jamais accès à un compte V2.
ALTER TABLE "users" RENAME COLUMN "guest_id" TO "guest_msisdn";
ALTER INDEX "users_guest_id_key" RENAME TO "users_guest_msisdn_key";

-- La mini app paie d'abord, puis crée la commande avec l'identifiant de transaction reçu.
-- Reste nullable : les commandes créées avant cette migration peuvent ne pas en avoir.
ALTER TABLE "orders" RENAME COLUMN "payment_reference" TO "transaction_id";
ALTER INDEX "orders_payment_reference_key" RENAME TO "orders_transaction_id_key";
