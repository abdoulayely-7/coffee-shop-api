import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsString,
  Matches,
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
 * Transaction payée dans la mini app et contenu du panier local.
 * Aucun prix ni total : le backend les recalcule à partir du catalogue.
 */
export class CreateOrderDto {
  @ApiProperty({
    example: 'TEST-prenom-001',
    description:
      'Identifiant du paiement, un nouveau par commande. Dans Swagger, mettez une valeur à vous : ' +
      "l'exemple est le même pour tout le monde.",
    maxLength: 64,
  })
  @IsString()
  @Matches(/^[A-Za-z0-9._-]{1,64}$/, {
    message:
      'transactionId obligatoire : 1 à 64 caractères (lettres, chiffres, . _ -)',
  })
  transactionId: string;

  @ApiProperty({ type: [CreateOrderItemDto], maxItems: 50 })
  @IsArray()
  @ArrayNotEmpty({ message: 'Le panier est vide' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
