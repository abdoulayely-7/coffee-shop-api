import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { BestSellersQueryDto } from './dto/best-sellers-query.dto.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import {
  PaginatedProductsDto,
  ProductResponseDto,
} from './dto/product-response.dto.js';
import { ProductsService } from './products.service.js';

@ApiTags('Produits')
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Catalogue : filtre par catégorie, recherche, ids, tri et pagination',
    description:
      'ids=3,7,12 recharge en un appel les produits likés ou du panier local.',
  })
  @ApiOkResponse({ type: PaginatedProductsDto })
  findAll(@Query() query: ProductQueryDto): Promise<PaginatedProductsDto> {
    return this.products.findAll(query);
  }

  @Get('best-sellers')
  @ApiOperation({ summary: 'Meilleures ventes' })
  @ApiOkResponse({ type: [ProductResponseDto] })
  findBestSellers(
    @Query() query: BestSellersQueryDto,
  ): Promise<ProductResponseDto[]> {
    return this.products.findBestSellers(query.limit);
  }

  @Get(':id')
  @ApiOperation({ summary: "Détail d'un produit" })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number): Promise<ProductResponseDto> {
    return this.products.findOne(id);
  }
}
