import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

/** Paiement simulé : ces données ne sont ni stockées ni envoyées à un tiers. */
export class PayOrderDto {
  @ApiProperty({
    example: '4242424242424242',
    description:
      '16 chiffres. 4000000000000002 = paiement refusé ; toute autre carte est acceptée.',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\s+/g, '') : value,
  )
  @Matches(/^\d{16}$/, { message: 'cardNumber doit contenir 16 chiffres' })
  cardNumber: string;

  @ApiProperty({ example: 'AWA DIOP' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  cardHolder: string;
}
