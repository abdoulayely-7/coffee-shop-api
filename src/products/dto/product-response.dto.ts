import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto.js';
import type { ProductWithRelations } from '../product.include.js';

export class ProductCategoryDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Arabica' })
  name: string;

  @ApiProperty({ example: 'arabica' })
  slug: string;
}

export class ProductResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: "Moka d'Éthiopie" })
  name: string;

  @ApiProperty({ example: 'moka-ethiopie' })
  slug: string;

  @ApiProperty({ example: 'Notes florales et fruitées, acidité vive.' })
  description: string;

  @ApiProperty({ example: 'Éthiopie' })
  origin: string;

  @ApiProperty({ example: 3, minimum: 1, maximum: 5 })
  intensity: number;

  @ApiProperty({ example: 4500, description: 'Prix entier (FCFA)' })
  price: number;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/coffee.jpg',
  })
  imageUrl: string;

  @ApiProperty({ example: 25 })
  stock: number;

  @ApiProperty({ example: true })
  inStock: boolean;

  @ApiProperty({ example: 120, description: 'Unités vendues' })
  salesCount: number;

  @ApiProperty({ example: 14 })
  likesCount: number;

  @ApiProperty({
    example: false,
    description: "Toujours false si aucun token n'est envoyé",
  })
  likedByMe: boolean;

  @ApiProperty({ type: ProductCategoryDto })
  category: ProductCategoryDto;

  static fromEntity(product: ProductWithRelations): ProductResponseDto {
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      origin: product.origin,
      intensity: product.intensity,
      price: product.price,
      imageUrl: product.imageUrl,
      stock: product.stock,
      inStock: product.stock > 0,
      salesCount: product.salesCount,
      likesCount: product._count.likes,
      likedByMe: product.likes.length > 0,
      category: product.category,
    };
  }
}

export class PaginatedProductsDto {
  @ApiProperty({ type: [ProductResponseDto] })
  data: ProductResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
