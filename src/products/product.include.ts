import type { Prisma } from '../generated/prisma/client.js';

/**
 * Relations chargées pour afficher un produit :
 * sa catégorie, son nombre de likes et le like de l'utilisateur courant.
 * Sans utilisateur, l'id 0 n'existe jamais : "likes" revient vide.
 */
export function productInclude(userId?: number) {
  return {
    category: { select: { id: true, name: true, slug: true } },
    _count: { select: { likes: true } },
    likes: {
      where: { userId: userId ?? 0 },
      select: { userId: true },
      take: 1,
    },
  } satisfies Prisma.ProductInclude;
}

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: ReturnType<typeof productInclude>;
}>;
