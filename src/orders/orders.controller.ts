import { Body, Get, Inject, Param, ParseIntPipe, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/jwt-payload.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrderResponseDto } from './dto/order-response.dto.js';
import { OrdersService } from './orders.service.js';

/**
 * Routes de commande communes aux deux versions de l'API.
 * Seule l'identification change : numéro de téléphone en V1, session_token en V2.
 */
export abstract class OrdersController {
  constructor(@Inject(OrdersService) private readonly orders: OrdersService) {}

  @Post()
  @ApiOperation({
    summary: 'Créer la commande payée à partir du panier local',
    description:
      'À appeler après le paiement simulé, avec un transactionId unique généré par la mini app. Les prix et le total sont ' +
      'recalculés par le backend. En cas de coupure réseau, renvoyer la même requête (même transactionId) : ' +
      'la commande existante est retournée, sans doublon. Vider le panier local après un 201.',
  })
  @ApiCreatedResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'transactionId absent, panier vide, quantité invalide ou produit en double',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: "Un produit du panier n'existe plus",
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'Stock insuffisant, ou transactionId déjà utilisé pour une autre commande',
  })
  checkout(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOrderDto,
  ): Promise<OrderResponseDto> {
    return this.orders.checkout(user.id, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Historique des commandes, de la plus récente à la plus ancienne',
  })
  @ApiOkResponse({ type: [OrderResponseDto] })
  findAll(@CurrentUser() user: AuthUser): Promise<OrderResponseDto[]> {
    return this.orders.findAll(user.id);
  }

  @Get(':id')
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<OrderResponseDto> {
    return this.orders.findOne(user.id, id);
  }
}
