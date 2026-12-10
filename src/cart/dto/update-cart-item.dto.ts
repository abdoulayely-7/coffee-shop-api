import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateCartItemDto {
  @ApiProperty({
    example: 2,
    minimum: 1,
    maximum: 99,
    description: "Nouvelle quantité (remplace l'ancienne)",
  })
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}
