import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt-payload.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { ProductResponseDto } from '../products/dto/product-response.dto.js';
import { LikeStatusDto } from './dto/like-status.dto.js';
import { LikesService } from './likes.service.js';

@ApiTags('Likes')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@UseGuards(JwtAuthGuard)
@Controller()
export class LikesController {
  constructor(private readonly likes: LikesService) {}

  @Post('products/:id/like')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Liker un produit (idempotent)' })
  @ApiOkResponse({ type: LikeStatusDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  like(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) productId: number,
  ): Promise<LikeStatusDto> {
    return this.likes.like(user.id, productId);
  }

  @Delete('products/:id/like')
  @ApiOperation({ summary: 'Retirer son like (idempotent)' })
  @ApiOkResponse({ type: LikeStatusDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  unlike(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) productId: number,
  ): Promise<LikeStatusDto> {
    return this.likes.unlike(user.id, productId);
  }

  @Get('me/likes')
  @ApiOperation({
    summary: 'Page "mes likes" : produits likés, du plus récent au plus ancien',
  })
  @ApiOkResponse({ type: [ProductResponseDto] })
  findMine(@CurrentUser() user: AuthUser): Promise<ProductResponseDto[]> {
    return this.likes.findLikedProducts(user.id);
  }
}
