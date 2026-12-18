import type { Prisma } from '../generated/prisma/client.js';

/** Relations chargées pour afficher un produit : sa catégorie. */
export const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.ProductInclude;

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;
