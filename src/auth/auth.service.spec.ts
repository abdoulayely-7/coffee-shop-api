import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client.js';
import type { UsersRepository } from '../users/users.repository.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let users: Record<keyof UsersRepository, ReturnType<typeof vi.fn>>;
  let service: AuthService;

  beforeEach(() => {
    users = { findByEmail: vi.fn(), findById: vi.fn(), create: vi.fn() };
    const jwt = { signAsync: vi.fn().mockResolvedValue('signed-token') };
    const config = { getOrThrow: vi.fn().mockReturnValue(604800) };
    service = new AuthService(
      users as unknown as UsersRepository,
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
    );
  });

  it("renvoie le token et l'utilisateur sans mot de passe à l'inscription", async () => {
    users.create.mockImplementation(
      (data: { email: string; name: string; passwordHash: string }) => ({
        id: 1,
        createdAt: new Date(),
        ...data,
      }),
    );

    const result = await service.register({
      email: 'awa@example.com',
      name: 'Awa',
      password: 'Password123',
    });

    expect(result).toEqual({
      accessToken: 'signed-token',
      tokenType: 'Bearer',
      expiresIn: 604800,
      user: { id: 1, email: 'awa@example.com', name: 'Awa' },
    });
    const { passwordHash } = users.create.mock.calls[0][0] as {
      passwordHash: string;
    };
    expect(passwordHash).not.toBe('Password123');
    expect(await bcrypt.compare('Password123', passwordHash)).toBe(true);
  });

  it("renvoie 409 si l'email est déjà utilisé", async () => {
    users.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.register({
        email: 'awa@example.com',
        name: 'Awa',
        password: 'Password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('renvoie 401 avec un mauvais mot de passe', async () => {
    users.findByEmail.mockResolvedValue({
      id: 1,
      email: 'awa@example.com',
      name: 'Awa',
      passwordHash: await bcrypt.hash('Password123', 4),
      createdAt: new Date(),
    });
    await expect(
      service.login({ email: 'awa@example.com', password: 'wrong' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('renvoie 401 pour un email inconnu', async () => {
    users.findByEmail.mockResolvedValue(null);
    await expect(
      service.login({ email: 'x@example.com', password: 'whatever' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
