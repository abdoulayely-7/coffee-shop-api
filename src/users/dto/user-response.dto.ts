import { ApiProperty } from '@nestjs/swagger';
import type { User } from '../../generated/prisma/client.js';

/** Utilisateur exposé par l'API. */
export class UserResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({
    example: '770000000',
    description: 'Numéro de téléphone Max it (MSISDN)',
  })
  msisdn: string;

  static fromEntity(user: User): UserResponseDto {
    return { id: user.id, msisdn: user.msisdn };
  }
}
