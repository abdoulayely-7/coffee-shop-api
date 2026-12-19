import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { UsersRepository } from '../../users/users.repository.js';
import type { AuthenticatedRequest } from '../jwt-payload.js';

export const GUEST_HEADER = 'X-Guest-Id';

const GUEST_ID_FORMAT = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * API V1 (sans authentification) : l'utilisateur est un invité, identifié par
 * un identifiant aléatoire que la mini app génère et garde en local.
 * Ce n'est pas une preuve d'identité : un invité n'accède jamais aux comptes V2.
 */
@Injectable()
export class GuestGuard implements CanActivate {
  constructor(private readonly users: UsersRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & AuthenticatedRequest>();
    const guestId = request.header(GUEST_HEADER);
    if (!guestId || !GUEST_ID_FORMAT.test(guestId)) {
      throw new BadRequestException(
        `En-tête ${GUEST_HEADER} obligatoire : 16 à 64 caractères (lettres, chiffres, - ou _)`,
      );
    }
    const guest = await this.users.findOrCreateByGuestId(guestId);
    request.user = { id: guest.id };
    return true;
  }
}
