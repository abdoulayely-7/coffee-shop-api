import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Format unique de toutes les erreurs renvoyées par l'API. */
export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({
    example: 'BAD_REQUEST',
    description: 'Code stable, utilisable côté front',
  })
  error: string;

  @ApiProperty({ example: 'Les données envoyées sont invalides' })
  message: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['email must be an email'],
    description: 'Détail des erreurs de validation',
  })
  details?: string[];

  @ApiProperty({ example: '/api/auth/register' })
  path: string;

  @ApiProperty({ example: '2026-12-10T10:00:00.000Z' })
  timestamp: string;
}
