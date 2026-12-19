import { Controller, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { GUEST_HEADER, GuestGuard } from '../auth/guards/guest.guard.js';
import { OrdersController } from './orders.controller.js';

/** V1, sans authentification : les commandes appartiennent à l'invité (X-Guest-Id). */
@ApiTags('Commandes V1 (sans auth)')
@ApiSecurity(GUEST_HEADER)
@UseGuards(GuestGuard)
@Controller({ path: 'orders', version: '1' })
export class OrdersV1Controller extends OrdersController {}
