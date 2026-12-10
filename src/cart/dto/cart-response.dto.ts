import { ApiProperty } from '@nestjs/swagger';
import type { CartItemWithProduct } from '../cart.repository.js';

export class CartItemDto {
  @ApiProperty({ example: 1 })
  productId: number;

  @ApiProperty({ example: "Moka d'Éthiopie" })
  name: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/coffee.jpg',
  })
  imageUrl: string;

  @ApiProperty({ example: 4500 })
  unitPrice: number;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: 9000 })
  lineTotal: number;

  @ApiProperty({
    example: 25,
    description: 'Stock disponible, pour limiter le sélecteur de quantité',
  })
  stock: number;
}

export class CartResponseDto {
  @ApiProperty({ type: [CartItemDto] })
  items: CartItemDto[];

  @ApiProperty({
    example: 3,
    description: "Nombre total d'articles (badge du panier)",
  })
  itemsCount: number;

  @ApiProperty({ example: 13500 })
  total: number;

  static fromItems(items: CartItemWithProduct[]): CartResponseDto {
    const lines: CartItemDto[] = items.map((item) => ({
      productId: item.productId,
      name: item.product.name,
      imageUrl: item.product.imageUrl,
      unitPrice: item.product.price,
      quantity: item.quantity,
      lineTotal: item.product.price * item.quantity,
      stock: item.product.stock,
    }));
    return {
      items: lines,
      itemsCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      total: lines.reduce((sum, line) => sum + line.lineTotal, 0),
    };
  }
}
