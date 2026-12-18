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

  async findAll(query: ProductQueryDto): Promise<PaginatedProductsDto> {
    const { items, total } = await this.products.search({
      ids: query.ids,
      categorySlug: query.category,
      search: query.search,
      sort: query.sort,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return {
      data: items.map((product) => ProductResponseDto.fromEntity(product)),
      meta: PaginationMetaDto.of(query.page, query.limit, total),
    };
  }

  async findBestSellers(limit: number): Promise<ProductResponseDto[]> {
    const products = await this.products.findBestSellers(limit);
    return products.map((product) => ProductResponseDto.fromEntity(product));
  }

  async findOne(id: number): Promise<ProductResponseDto> {
    const product = await this.products.findById(id);
    if (!product) {
      throw new NotFoundException(`Produit ${id} introuvable`);
    }
    return ProductResponseDto.fromEntity(product);
  }
}
