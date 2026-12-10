import { ApiProperty } from '@nestjs/swagger';

export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 12 })
  limit: number;

  @ApiProperty({ example: 20 })
  total: number;

  @ApiProperty({ example: 2 })
  totalPages: number;

  static of(page: number, limit: number, total: number): PaginationMetaDto {
    return { page, limit, total, totalPages: Math.ceil(total / limit) };
  }
}
