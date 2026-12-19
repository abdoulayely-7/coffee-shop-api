import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module.js';
import { OrdersV1Controller } from './orders-v1.controller.js';
import { OrdersV2Controller } from './orders-v2.controller.js';
import { OrdersRepository } from './orders.repository.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [PaymentsModule],
  controllers: [OrdersV1Controller, OrdersV2Controller],
  providers: [OrdersService, OrdersRepository],
})
export class OrdersModule {}
