import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '../../generated/prisma/enums.js';
import type { OrderWithItems } from '../orders.repository.js';

export class OrderItemDto {
  @ApiProperty({ example: 1 })
  productId: number;

  @ApiProperty({ example: "Moka d'Éthiopie" })
  productName: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/coffee.jpg',
  })
  imageUrl: string;

  @ApiProperty({ example: 4500, description: 'Prix au moment de la commande' })
  unitPrice: number;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: 9000 })
  lineTotal: number;
}

export class OrderResponseDto {
  @ApiProperty({ example: 12 })
  id: number;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.PAID })
  status: OrderStatus;

  @ApiProperty({ example: 13500 })
  total: number;

  @ApiProperty({
    example: 'TXN-1797670026733-k3f9x2ab',
    nullable: true,
    type: String,
  })
  transactionId: string | null;

  @ApiProperty({
    example: '2026-12-10T10:05:00.000Z',
    nullable: true,
    type: Date,
  })
  paidAt: Date | null;

  @ApiProperty({ example: '2026-12-10T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: [OrderItemDto] })
  items: OrderItemDto[];

  static fromEntity(order: OrderWithItems): OrderResponseDto {
    return {
      id: order.id,
      status: order.status,
      total: order.total,
      transactionId: order.transactionId,
      paidAt: order.paidAt,
      createdAt: order.createdAt,
      items: order.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        imageUrl: item.product.imageUrl,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: item.unitPrice * item.quantity,
      })),
    };
  }
}
