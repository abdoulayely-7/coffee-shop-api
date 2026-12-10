import { ApiProperty } from '@nestjs/swagger';
import type { User } from '../../generated/prisma/client.js';

/** Utilisateur exposé par l'API : jamais le mot de passe, même haché. */
export class UserResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'awa@example.com' })
  email: string;

  @ApiProperty({ example: 'Awa' })
  name: string;

  static fromEntity(user: User): UserResponseDto {
    return { id: user.id, email: user.email, name: user.name };
  }
}
