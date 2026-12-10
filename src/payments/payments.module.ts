import { Module } from '@nestjs/common';
import { PaymentSimulator } from './payment-simulator.service.js';

@Module({
  providers: [PaymentSimulator],
  exports: [PaymentSimulator],
})
export class PaymentsModule {}
