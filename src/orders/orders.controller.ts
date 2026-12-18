import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt-payload.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrderResponseDto } from './dto/order-response.dto.js';
import { PayOrderDto } from './dto/pay-order.dto.js';
import { OrdersService } from './orders.service.js';

@ApiTags('Commandes')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  @ApiOperation({
    summary: 'Valider le panier local : crée une commande PENDING',
    description:
      'Envoyer uniquement productId et quantity : les prix et le total sont ' +
      'recalculés par le backend. Vider le panier local après un 201.',
  })
  @ApiCreatedResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Panier vide, quantité invalide ou produit en double',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: "Un produit du panier n'existe plus",
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Stock insuffisant',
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

  @Post(':id/pay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Paiement simulé (carte 4000000000000002 = refusée)',
  })
  @ApiOkResponse({ type: OrderResponseDto, description: 'Commande PAID' })
  @ApiResponse({
    status: HttpStatus.PAYMENT_REQUIRED,
    type: ErrorResponseDto,
    description: 'PAYMENT_DECLINED',
  })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Commande déjà payée ou annulée',
  })
  pay(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PayOrderDto,
  ): Promise<OrderResponseDto> {
    return this.orders.pay(user.id, id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Annuler une commande non payée (remet le stock)' })
  @ApiOkResponse({ type: OrderResponseDto, description: 'Commande CANCELLED' })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Commande déjà payée ou annulée',
  })
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<OrderResponseDto> {
    return this.orders.cancel(user.id, id);
  }
}
