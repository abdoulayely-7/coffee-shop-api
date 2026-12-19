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
    return this.findOrCreate({ msisdn });
  }

  /** API V1 : retrouve l'utilisateur par le numéro déclaré, ou le crée. */
  findOrCreateByGuestMsisdn(guestMsisdn: string): Promise<User> {
    return this.findOrCreate({ guestMsisdn });
  }

  /**
   * skipDuplicates (ON CONFLICT DO NOTHING) plutôt que upsert : sans erreur
   * d'unicité quand plusieurs premières requêtes arrivent en même temps.
   */
  private async findOrCreate(
    identity: { msisdn: string } | { guestMsisdn: string },
  ): Promise<User> {
    const existing = await this.prisma.user.findUnique({ where: identity });
    if (existing) {
      return existing;
    }
    await this.prisma.user.createMany({
      data: [identity],
      skipDuplicates: true,
    });
    return this.prisma.user.findUniqueOrThrow({ where: identity });
  }
}
