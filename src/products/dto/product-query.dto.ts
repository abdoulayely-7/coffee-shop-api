import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { ProductSort } from './product-sort.enum.js';

const trimOrUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;

/** "3,7,12" → [3, 7, 12]. Une valeur non numérique est gardée pour être rejetée par IsInt. */
const toIdList = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() !== ''
    ? value.split(',').map((id) => (/^\s*\d+\s*$/.test(id) ? Number(id) : id))
    : undefined;

export class ProductQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    type: String,
    example: '3,7,12',
    description:
      'Identifiants séparés par des virgules (50 max) : produits likés ou du panier local',
  })
  @IsOptional()
  @Transform(toIdList)
  @ArrayMaxSize(50)
  @IsInt({
    each: true,
    message: 'ids doit contenir des identifiants numériques',
  })
  @Min(1, { each: true })
  ids?: number[];

  @ApiPropertyOptional({
    example: 'arabica',
    description: 'Slug de la catégorie',
  })
  @IsOptional()
  @Transform(trimOrUndefined)
  @IsString()
  @MaxLength(80)
  category?: string;

  @ApiPropertyOptional({
    example: 'éthiopie',
    description: "Recherche dans le nom, la description et l'origine",
  })
  @IsOptional()
  @Transform(trimOrUndefined)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: ProductSort, default: ProductSort.NEWEST })
  @IsOptional()
  @IsEnum(ProductSort)
  sort: ProductSort = ProductSort.NEWEST;
}
