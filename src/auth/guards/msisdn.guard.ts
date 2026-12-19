import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { UsersRepository } from '../../users/users.repository.js';
import type { AuthenticatedRequest } from '../jwt-payload.js';

export const MSISDN_HEADER = 'X-Msisdn';

const MSISDN_FORMAT = /^\d{9,15}$/;

/**
 * API V1 (sans authentification) : l'utilisateur est identifié par le numéro de
 * téléphone que la mini app envoie. Ce n'est pas une preuve d'identité : ce numéro
 * ne donne jamais accès au compte V2 correspondant.
 */
@Injectable()
export class MsisdnGuard implements CanActivate {
  constructor(private readonly users: UsersRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & AuthenticatedRequest>();
    const msisdn = request.header(MSISDN_HEADER);
    if (!msisdn || !MSISDN_FORMAT.test(msisdn)) {
      throw new BadRequestException(
        `En-tête ${MSISDN_HEADER} obligatoire : numéro de téléphone de 9 à 15 chiffres, sans espace ni +`,
      );
    }
    const guest = await this.users.findOrCreateByGuestMsisdn(msisdn);
    request.user = { id: guest.id };
    return true;
  }
}
