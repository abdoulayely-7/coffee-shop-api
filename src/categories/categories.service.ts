import { Injectable } from '@nestjs/common';
import { CategoriesRepository } from './categories.repository.js';
import { CategoryResponseDto } from './dto/category-response.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly categories: CategoriesRepository) {}

  async findAll(): Promise<CategoryResponseDto[]> {
    const categories = await this.categories.findAllWithProductCount();
    return categories.map((category) =>
      CategoryResponseDto.fromEntity(category),
    );
  }
}
