import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../jwt-payload.js';
import { TokenVerifier } from '../token-verifier.service.js';

/** Route protégée : un token valide est obligatoire. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly tokens: TokenVerifier) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & AuthenticatedRequest>();
    const token = this.tokens.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Authentification requise');
    }
    request.user = await this.tokens.verify(token);
    return true;
  }
}
