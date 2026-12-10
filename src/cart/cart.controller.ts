import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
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
import { CartService } from './cart.service.js';
import { AddCartItemDto } from './dto/add-cart-item.dto.js';
import { CartResponseDto } from './dto/cart-response.dto.js';
import { UpdateCartItemDto } from './dto/update-cart-item.dto.js';

/** Chaque modification renvoie le panier complet mis à jour. */
@ApiTags('Panier')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  @ApiOkResponse({ type: CartResponseDto })
  getCart(@CurrentUser() user: AuthUser): Promise<CartResponseDto> {
    return this.cart.getCart(user.id);
  }

  @Post('items')
  @ApiOperation({
    summary: "Ajouter un produit (la quantité s'additionne si déjà présent)",
  })
  @ApiCreatedResponse({ type: CartResponseDto })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Produit introuvable',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Stock insuffisant',
  })
  addItem(
    @CurrentUser() user: AuthUser,
    @Body() dto: AddCartItemDto,
  ): Promise<CartResponseDto> {
    return this.cart.addItem(user.id, dto);
  }

  @Patch('items/:productId')
  @ApiOperation({ summary: "Modifier la quantité d'une ligne" })
  @ApiOkResponse({ type: CartResponseDto })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Produit absent du panier',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Stock insuffisant',
  })
  updateItem(
    @CurrentUser() user: AuthUser,
    @Param('productId', ParseIntPipe) productId: number,
    @Body() dto: UpdateCartItemDto,
  ): Promise<CartResponseDto> {
    return this.cart.updateItem(user.id, productId, dto.quantity);
  }

  @Delete('items/:productId')
  @ApiOperation({ summary: 'Retirer une ligne du panier' })
  @ApiOkResponse({ type: CartResponseDto })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Produit absent du panier',
  })
  removeItem(
    @CurrentUser() user: AuthUser,
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<CartResponseDto> {
    return this.cart.removeItem(user.id, productId);
  }

  @Delete()
  @ApiOperation({ summary: 'Vider le panier' })
  @ApiOkResponse({ type: CartResponseDto })
  clear(@CurrentUser() user: AuthUser): Promise<CartResponseDto> {
    return this.cart.clear(user.id);
  }
}
