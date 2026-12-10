import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../jwt-payload.js';
import { TokenVerifier } from '../token-verifier.service.js';

/**
 * Route publique qui reconnaît l'utilisateur s'il envoie un token
 * (ex. catalogue : "likedByMe"). Un token fourni mais invalide renvoie 401,
 * pour que le front sache qu'il doit reconnecter l'utilisateur.
 */
@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(private readonly tokens: TokenVerifier) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & AuthenticatedRequest>();
    const token = this.tokens.extractToken(request);
    if (token) {
      request.user = await this.tokens.verify(token);
    }
    return true;
  }
}
