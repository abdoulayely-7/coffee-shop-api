import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class AddCartItemDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  productId: number;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    maximum: 99,
    default: 1,
    description: 'Ajouté à la quantité déjà présente',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number = 1;
}
