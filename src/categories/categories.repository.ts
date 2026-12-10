import { Injectable } from '@nestjs/common';
import type { Category } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type CategoryWithCount = Category & { _count: { products: number } };

@Injectable()
export class CategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllWithProductCount(): Promise<CategoryWithCount[]> {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: true } } },
    });
  }
}
