import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedRequest, AuthUser } from '../jwt-payload.js';

/** Injecte l'utilisateur authentifié (ou undefined sur une route à auth optionnelle). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser | undefined =>
    context.switchToHttp().getRequest<Request & AuthenticatedRequest>().user,
);
