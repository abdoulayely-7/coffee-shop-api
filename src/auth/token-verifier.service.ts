import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AuthUser, JwtPayload } from './jwt-payload.js';

/** Lit et vérifie le token "Authorization: Bearer <token>" d'une requête. */
@Injectable()
export class TokenVerifier {
  constructor(private readonly jwt: JwtService) {}

  extractToken(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' && token ? token : undefined;
  }

  async verify(token: string): Promise<AuthUser> {
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token);
      return { id: payload.sub, msisdn: payload.msisdn };
    } catch {
      throw new UnauthorizedException('Token invalide ou expiré');
    }
  }
}
