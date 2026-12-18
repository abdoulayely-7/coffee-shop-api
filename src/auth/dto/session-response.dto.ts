import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from '../../users/dto/user-response.dto.js';

/** Session renvoyée à la mini app. Noms en snake_case : contrat de la mini app. */
export class SessionResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description:
      'À envoyer sur chaque requête : Authorization: Bearer <session_token>',
  })
  session_token: string;

  @ApiProperty({ example: 'Bearer' })
  token_type: 'Bearer';

  @ApiProperty({
    example: 604800,
    description: 'Durée de validité en secondes',
  })
  expires_in: number;

  @ApiProperty({ type: UserResponseDto })
  user: UserResponseDto;
}
