import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationMetaDto } from '../common/dto/pagination-meta.dto.js';
import type { ProductQueryDto } from './dto/product-query.dto.js';
import {
  type PaginatedProductsDto,
  ProductResponseDto,
} from './dto/product-response.dto.js';
import { ProductsRepository } from './products.repository.js';

@Injectable()
export class ProductsService {
  constructor(private readonly products: ProductsRepository) {}

  async findAll(
    query: ProductQueryDto,
    userId?: number,
  ): Promise<PaginatedProductsDto> {
    const { items, total } = await this.products.search(
      {
        categorySlug: query.category,
        search: query.search,
        sort: query.sort,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      },
      userId,
    );
    return {
      data: items.map((product) => ProductResponseDto.fromEntity(product)),
      meta: PaginationMetaDto.of(query.page, query.limit, total),
    };
  }

  async findBestSellers(
    limit: number,
    userId?: number,
  ): Promise<ProductResponseDto[]> {
    const products = await this.products.findBestSellers(limit, userId);
    return products.map((product) => ProductResponseDto.fromEntity(product));
  }

  async findOne(id: number, userId?: number): Promise<ProductResponseDto> {
    const product = await this.products.findById(id, userId);
    if (!product) {
      throw new NotFoundException(`Produit ${id} introuvable`);
    }
    return ProductResponseDto.fromEntity(product);
  }

  /** Utilisé par les autres modules (likes, panier) pour valider un productId. */
  async ensureExists(id: number): Promise<void> {
    if (!(await this.products.exists(id))) {
      throw new NotFoundException(`Produit ${id} introuvable`);
    }
  }
}
