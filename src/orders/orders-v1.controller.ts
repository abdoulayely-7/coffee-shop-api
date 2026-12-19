import { Controller, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { MSISDN_HEADER, MsisdnGuard } from '../auth/guards/msisdn.guard.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { OrdersController } from './orders.controller.js';

/** V1, sans authentification : les commandes appartiennent au numéro de téléphone envoyé (X-Msisdn). */
@ApiTags('Commandes V1 (sans auth)')
@ApiSecurity(MSISDN_HEADER)
@ApiBadRequestResponse({
  type: ErrorResponseDto,
  description: `En-tête ${MSISDN_HEADER} absent ou mal formé`,
})
@UseGuards(MsisdnGuard)
@Controller({ path: 'orders', version: '1' })
export class OrdersV1Controller extends OrdersController {}
