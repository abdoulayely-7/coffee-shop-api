import { Controller, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { MSISDN_HEADER, MsisdnGuard } from '../auth/guards/msisdn.guard.js';
import { OrdersController } from './orders.controller.js';

/** V1, sans authentification : les commandes appartiennent au numéro de téléphone envoyé (X-Msisdn). */
@ApiTags('Commandes V1 (sans auth)')
@ApiSecurity(MSISDN_HEADER)
@UseGuards(MsisdnGuard)
@Controller({ path: 'orders', version: '1' })
export class OrdersV1Controller extends OrdersController {}
