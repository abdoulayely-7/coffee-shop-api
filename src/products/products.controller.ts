import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt-payload.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { BestSellersQueryDto } from './dto/best-sellers-query.dto.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import {
  PaginatedProductsDto,
  ProductResponseDto,
} from './dto/product-response.dto.js';
import { ProductsService } from './products.service.js';

@ApiTags('Produits')
@ApiBearerAuth()
@UseGuards(OptionalJwtAuthGuard)
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Catalogue : filtre par catégorie, recherche, tri et pagination (token optionnel)',
  })
  @ApiOkResponse({ type: PaginatedProductsDto })
  findAll(
    @Query() query: ProductQueryDto,
    @CurrentUser() user?: AuthUser,
  ): Promise<PaginatedProductsDto> {
    return this.products.findAll(query, user?.id);
  }

  @Get('best-sellers')
  @ApiOperation({ summary: 'Meilleures ventes (token optionnel)' })
  @ApiOkResponse({ type: [ProductResponseDto] })
  findBestSellers(
    @Query() query: BestSellersQueryDto,
    @CurrentUser() user?: AuthUser,
  ): Promise<ProductResponseDto[]> {
    return this.products.findBestSellers(query.limit, user?.id);
  }

  @Get(':id')
  @ApiOperation({ summary: "Détail d'un produit (token optionnel)" })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user?: AuthUser,
  ): Promise<ProductResponseDto> {
    return this.products.findOne(id, user?.id);
  }
}
