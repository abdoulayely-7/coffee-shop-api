import { ApiProperty } from '@nestjs/swagger';
import type { CategoryWithCount } from '../categories.repository.js';

export class CategoryResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Arabica' })
  name: string;

  @ApiProperty({
    example: 'arabica',
    description: 'À utiliser dans GET /products?category=',
  })
  slug: string;

  @ApiProperty({ example: 'Doux et aromatique', nullable: true, type: String })
  description: string | null;

  @ApiProperty({ example: 5 })
  productCount: number;

  static fromEntity(category: CategoryWithCount): CategoryResponseDto {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      productCount: category._count.products,
    };
  }
}
