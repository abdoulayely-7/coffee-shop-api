import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import type { DbClient } from '../prisma/db-client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const cartItemInclude = {
  product: {
    select: { id: true, name: true, price: true, imageUrl: true, stock: true },
  },
} satisfies Prisma.CartItemInclude;

export type CartItemWithProduct = Prisma.CartItemGetPayload<{
  include: typeof cartItemInclude;
}>;

@Injectable()
export class CartRepository {
  constructor(private readonly prisma: PrismaService) {}

  findItems(
    userId: number,
    db: DbClient = this.prisma,
  ): Promise<CartItemWithProduct[]> {
    return db.cartItem.findMany({
      where: { userId },
      include: cartItemInclude,
      orderBy: { addedAt: 'asc' },
    });
  }

  findItem(
    userId: number,
    productId: number,
  ): Promise<CartItemWithProduct | null> {
    return this.prisma.cartItem.findUnique({
      where: { userId_productId: { userId, productId } },
      include: cartItemInclude,
    });
  }

  async setQuantity(
    userId: number,
    productId: number,
    quantity: number,
  ): Promise<void> {
    await this.prisma.cartItem.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId, quantity },
      update: { quantity },
    });
  }

  async removeItem(userId: number, productId: number): Promise<number> {
    const { count } = await this.prisma.cartItem.deleteMany({
      where: { userId, productId },
    });
    return count;
  }

  async clear(userId: number, db: DbClient = this.prisma): Promise<void> {
    await db.cartItem.deleteMany({ where: { userId } });
  }
}
