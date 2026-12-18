import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProductSort } from './dto/product-sort.enum.js';
import {
  productInclude,
  type ProductWithRelations,
} from './product.include.js';

export interface ProductSearchCriteria {
  ids?: number[];
  categorySlug?: string;
  search?: string;
  sort: ProductSort;
  skip: number;
  take: number;
}

const ORDER_BY: Record<ProductSort, Prisma.ProductOrderByWithRelationInput[]> =
  {
    [ProductSort.NEWEST]: [{ createdAt: 'desc' }, { id: 'desc' }],
    [ProductSort.PRICE_ASC]: [{ price: 'asc' }, { id: 'asc' }],
    [ProductSort.PRICE_DESC]: [{ price: 'desc' }, { id: 'asc' }],
    [ProductSort.POPULAR]: [{ salesCount: 'desc' }, { id: 'asc' }],
  };

@Injectable()
export class ProductsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async search(
    criteria: ProductSearchCriteria,
  ): Promise<{ items: ProductWithRelations[]; total: number }> {
    const where = this.buildWhere(criteria);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: ORDER_BY[criteria.sort],
        skip: criteria.skip,
        take: criteria.take,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items, total };
  }

  findBestSellers(limit: number): Promise<ProductWithRelations[]> {
    return this.prisma.product.findMany({
      where: { salesCount: { gt: 0 } },
      include: productInclude,
      orderBy: ORDER_BY[ProductSort.POPULAR],
      take: limit,
    });
  }

  findById(id: number): Promise<ProductWithRelations | null> {
    return this.prisma.product.findUnique({
      where: { id },
      include: productInclude,
    });
  }

  private buildWhere(
    criteria: ProductSearchCriteria,
  ): Prisma.ProductWhereInput {
    const where: Prisma.ProductWhereInput = {};
    if (criteria.ids) {
      where.id = { in: criteria.ids };
    }
    if (criteria.categorySlug) {
      where.category = { slug: criteria.categorySlug };
    }
    if (criteria.search) {
      const contains = {
        contains: criteria.search,
        mode: 'insensitive' as const,
      };
      where.OR = [
        { name: contains },
        { description: contains },
        { origin: contains },
      ];
    }
    return where;
  }
}
