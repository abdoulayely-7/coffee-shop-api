import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

/**
 * Contrat du broker attendu par miniSDK.session() (boilerplate TCMPP) :
 * noms en camelCase et réponses enveloppées dans "data".
 */
export class BrokerCodeRequestDto {
  @ApiProperty({ example: '770000001' })
  @IsString()
  @Matches(/^\d{9,15}$/, {
    message: 'msisdn : numéro de téléphone de 9 à 15 chiffres',
  })
  msisdn: string;

  @ApiProperty({ example: 'coffee-shop-miniapp' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  appId: string;
}

export class BrokerCodeDto {
  @ApiProperty({ example: 'TESTCODE-770000001' })
  code: string;
}

export class BrokerCodeResponseDto {
  @ApiProperty({ type: BrokerCodeDto })
  data: BrokerCodeDto;
}

export class BrokerSessionRequestDto {
  @ApiProperty({ example: 'TESTCODE-770000001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  code: string;

  @ApiProperty({ example: 'coffee-shop-miniapp' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  appId: string;
}

export class BrokerSessionDto {
  @ApiProperty({ example: 'eyJhbGciOi...' })
  accessToken: string;

  @ApiProperty({ example: 604800, description: 'Durée de validité (s)' })
  expiresIn: number;

  @ApiProperty({
    example: 'https://coffee-shop-api-ic50.onrender.com/api/v2',
    description: "Adresse de l'API à utiliser avec ce token",
  })
  baseUrl: string;
}

export class BrokerSessionResponseDto {
  @ApiProperty({ type: BrokerSessionDto })
  data: BrokerSessionDto;
}
