import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../common/utils/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  productInclude,
  type ProductWithRelations,
} from '../products/product.include.js';

@Injectable()
export class LikesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Idempotent : liker deux fois un produit ne crée pas de doublon. */
  async add(userId: number, productId: number): Promise<void> {
    try {
      await this.prisma.like.create({ data: { userId, productId } });
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
    }
  }

  async remove(userId: number, productId: number): Promise<void> {
    await this.prisma.like.deleteMany({ where: { userId, productId } });
  }

  countForProduct(productId: number): Promise<number> {
    return this.prisma.like.count({ where: { productId } });
  }

  async findLikedProducts(userId: number): Promise<ProductWithRelations[]> {
    const likes = await this.prisma.like.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { product: { include: productInclude(userId) } },
    });
    return likes.map((like) => like.product);
  }
}
