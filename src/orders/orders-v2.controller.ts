import { Controller, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { OrdersController } from './orders.controller.js';

/** V2, avec authentification : les commandes appartiennent au compte du session_token. */
@ApiTags('Commandes V2 (avec auth)')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@UseGuards(JwtAuthGuard)
@Controller({ path: 'orders', version: '2' })
export class OrdersV2Controller extends OrdersController {}
