-- Le panier et les likes sont désormais stockés localement par la mini app.
-- Seules les commandes restent en base : POST /api/orders reçoit les articles.

-- DropForeignKey
ALTER TABLE "likes" DROP CONSTRAINT "likes_user_id_fkey";
ALTER TABLE "likes" DROP CONSTRAINT "likes_product_id_fkey";
ALTER TABLE "cart_items" DROP CONSTRAINT "cart_items_user_id_fkey";
ALTER TABLE "cart_items" DROP CONSTRAINT "cart_items_product_id_fkey";

-- DropTable
DROP TABLE "likes";
DROP TABLE "cart_items";
