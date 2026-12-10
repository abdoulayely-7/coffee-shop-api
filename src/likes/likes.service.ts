import { Injectable } from '@nestjs/common';
import { ProductResponseDto } from '../products/dto/product-response.dto.js';
import { ProductsService } from '../products/products.service.js';
import type { LikeStatusDto } from './dto/like-status.dto.js';
import { LikesRepository } from './likes.repository.js';

@Injectable()
export class LikesService {
  constructor(
    private readonly likes: LikesRepository,
    private readonly products: ProductsService,
  ) {}

  async like(userId: number, productId: number): Promise<LikeStatusDto> {
    await this.products.ensureExists(productId);
    await this.likes.add(userId, productId);
    return this.status(productId, true);
  }

  async unlike(userId: number, productId: number): Promise<LikeStatusDto> {
    await this.products.ensureExists(productId);
    await this.likes.remove(userId, productId);
    return this.status(productId, false);
  }

  async findLikedProducts(userId: number): Promise<ProductResponseDto[]> {
    const products = await this.likes.findLikedProducts(userId);
    return products.map((product) => ProductResponseDto.fromEntity(product));
  }

  private async status(
    productId: number,
    liked: boolean,
  ): Promise<LikeStatusDto> {
    return {
      productId,
      liked,
      likesCount: await this.likes.countForProduct(productId),
    };
  }
}
