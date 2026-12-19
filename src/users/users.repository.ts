import { Injectable } from '@nestjs/common';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: number): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** Retrouve l'utilisateur par son numéro, ou le crée à sa première connexion. */
  findOrCreateByMsisdn(msisdn: string): Promise<User> {
    return this.prisma.user.upsert({
      where: { msisdn },
      create: { msisdn },
      update: {},
    });
  }

  /** API V1 : retrouve l'invité par son identifiant local, ou le crée. */
  findOrCreateByGuestId(guestId: string): Promise<User> {
    return this.prisma.user.upsert({
      where: { guestId },
      create: { guestId },
      update: {},
    });
  }
}
