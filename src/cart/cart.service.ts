import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ProductsService } from '../products/products.service.js';
import { CartRepository } from './cart.repository.js';
import { CartResponseDto } from './dto/cart-response.dto.js';
import type { AddCartItemDto } from './dto/add-cart-item.dto.js';

@Injectable()
export class CartService {
  constructor(
    private readonly cart: CartRepository,
    private readonly products: ProductsService,
  ) {}

  async getCart(userId: number): Promise<CartResponseDto> {
    return CartResponseDto.fromItems(await this.cart.findItems(userId));
  }

  async addItem(userId: number, dto: AddCartItemDto): Promise<CartResponseDto> {
    const product = await this.products.findOne(dto.productId);
    const existing = await this.cart.findItem(userId, dto.productId);
    const quantity = (existing?.quantity ?? 0) + dto.quantity;

    this.assertStock(product.stock, quantity, product.name);
    await this.cart.setQuantity(userId, dto.productId, quantity);
    return this.getCart(userId);
  }

  async updateItem(
    userId: number,
    productId: number,
    quantity: number,
  ): Promise<CartResponseDto> {
    const item = await this.cart.findItem(userId, productId);
    if (!item) {
      throw new NotFoundException(
        `Le produit ${productId} n'est pas dans le panier`,
      );
    }

    this.assertStock(item.product.stock, quantity, item.product.name);
    await this.cart.setQuantity(userId, productId, quantity);
    return this.getCart(userId);
  }

  async removeItem(
    userId: number,
    productId: number,
  ): Promise<CartResponseDto> {
    const removed = await this.cart.removeItem(userId, productId);
    if (removed === 0) {
      throw new NotFoundException(
        `Le produit ${productId} n'est pas dans le panier`,
      );
    }
    return this.getCart(userId);
  }

  async clear(userId: number): Promise<CartResponseDto> {
    await this.cart.clear(userId);
    return this.getCart(userId);
  }

  private assertStock(
    stock: number,
    requested: number,
    productName: string,
  ): void {
    if (requested > stock) {
      throw new ConflictException(
        `Stock insuffisant pour "${productName}" : ${stock} disponible(s), ${requested} demandé(s)`,
      );
    }
  }
}
