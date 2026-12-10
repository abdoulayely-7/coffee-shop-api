import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ProductsService } from '../products/products.service.js';
import type { CartItemWithProduct, CartRepository } from './cart.repository.js';
import { CartService } from './cart.service.js';

const USER_ID = 1;

function item(quantity: number, stock = 5): CartItemWithProduct {
  return {
    userId: USER_ID,
    productId: 10,
    quantity,
    addedAt: new Date(),
    product: { id: 10, name: 'Moka', price: 2000, imageUrl: 'img', stock },
  };
}

describe('CartService', () => {
  let cart: Record<keyof CartRepository, ReturnType<typeof vi.fn>>;
  let products: { findOne: ReturnType<typeof vi.fn> };
  let service: CartService;

  beforeEach(() => {
    cart = {
      findItems: vi.fn().mockResolvedValue([]),
      findItem: vi.fn().mockResolvedValue(null),
      setQuantity: vi.fn(),
      removeItem: vi.fn().mockResolvedValue(1),
      clear: vi.fn(),
    };
    products = {
      findOne: vi.fn().mockResolvedValue({ id: 10, name: 'Moka', stock: 5 }),
    };
    service = new CartService(
      cart as unknown as CartRepository,
      products as unknown as ProductsService,
    );
  });

  it('additionne la quantité à celle déjà présente', async () => {
    cart.findItem.mockResolvedValue(item(2));
    await service.addItem(USER_ID, { productId: 10, quantity: 3 });
    expect(cart.setQuantity).toHaveBeenCalledWith(USER_ID, 10, 5);
  });

  it('refuse de dépasser le stock', async () => {
    cart.findItem.mockResolvedValue(item(4));
    await expect(
      service.addItem(USER_ID, { productId: 10, quantity: 2 }),
    ).rejects.toThrow(ConflictException);
    expect(cart.setQuantity).not.toHaveBeenCalled();
  });

  it('refuse de modifier un produit absent du panier', async () => {
    await expect(service.updateItem(USER_ID, 10, 1)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('refuse de supprimer un produit absent du panier', async () => {
    cart.removeItem.mockResolvedValue(0);
    await expect(service.removeItem(USER_ID, 10)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('calcule les totaux du panier', async () => {
    cart.findItems.mockResolvedValue([item(3)]);
    const result = await service.getCart(USER_ID);
    expect(result).toMatchObject({ itemsCount: 3, total: 6000 });
    expect(result.items[0]).toMatchObject({
      unitPrice: 2000,
      lineTotal: 6000,
      stock: 5,
    });
  });
});
