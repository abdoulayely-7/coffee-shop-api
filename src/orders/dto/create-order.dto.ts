import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateOrderItemDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  productId: number;

  @ApiProperty({ example: 2, minimum: 1, maximum: 99 })
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}

/**
 * Contenu du panier local de la mini app.
 * Aucun prix ni total : le backend les recalcule à partir du catalogue.
 */
export class CreateOrderDto {
  @ApiProperty({ type: [CreateOrderItemDto], maxItems: 50 })
  @IsArray()
  @ArrayNotEmpty({ message: 'Le panier est vide' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
