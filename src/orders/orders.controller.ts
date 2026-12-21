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
      'À appeler après le paiement, avec son transactionId. Les prix et le total sont recalculés par le backend. ' +
      'Renvoyer la même requête (même client, même transactionId, même panier) répond 201 avec la même commande, ' +
      "sans doublon : c'est ainsi qu'on récupère une commande après une coupure réseau. Le même transactionId " +
      'avec un autre panier, ou par un autre client, répond 409. Vider le panier local après le 201.\n\n' +
      "**Dans Swagger** : remplacez le transactionId de l'exemple par le vôtre (ex. `TEST-awa-001`). " +
      "L'exemple est le même pour tout le monde : une fois utilisé, il répond 409 aux autres.",
  })
  @ApiCreatedResponse({
    type: OrderResponseDto,
    description:
      'Commande créée, ou commande existante si la même requête est renvoyée',
  })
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
