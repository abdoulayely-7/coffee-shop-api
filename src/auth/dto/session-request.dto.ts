import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export const GRANT_TYPE = 'client_credentials';

/**
 * Corps envoyé par la mini app (utils/apis/auth.js) pour ouvrir une session.
 * Noms en snake_case : c'est le contrat attendu par la mini app.
 * Accepté en application/x-www-form-urlencoded (format de la mini app) ou en JSON.
 */
export class SessionRequestDto {
  @ApiProperty({ example: 'coffee-shop-miniapp' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  client_id: string;

  @ApiProperty({ example: 'change-me-miniapp-secret' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  client_secret: string;

  @ApiProperty({ example: GRANT_TYPE, enum: [GRANT_TYPE] })
  @IsIn([GRANT_TYPE])
  grant_type: string;

  @ApiProperty({
    example: 'TESTCODE-770000000',
    description:
      'Code à usage unique renvoyé par miniSDK.login() (nativeLogin)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  code: string;
}
