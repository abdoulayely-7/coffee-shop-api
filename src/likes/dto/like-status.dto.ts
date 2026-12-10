import { ApiProperty } from '@nestjs/swagger';

export class LikeStatusDto {
  @ApiProperty({ example: 3 })
  productId: number;

  @ApiProperty({ example: true })
  liked: boolean;

  @ApiProperty({ example: 15 })
  likesCount: number;
}
