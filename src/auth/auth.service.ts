import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { User } from '../generated/prisma/client.js';
import { UserResponseDto } from '../users/dto/user-response.dto.js';
import { UsersRepository } from '../users/users.repository.js';
import type {
  BrokerCodeRequestDto,
  BrokerCodeResponseDto,
  BrokerSessionRequestDto,
  BrokerSessionResponseDto,
} from './dto/broker.dto.js';
import type { SessionRequestDto } from './dto/session-request.dto.js';
import type { SessionResponseDto } from './dto/session-response.dto.js';
import type { JwtPayload } from './jwt-payload.js';
import {
  LoginCodeVerifier,
  simulatedLoginCode,
} from './login-code-verifier.js';

/**
 * Authentification de la mini app :
 * 1. la mini app obtient un code via nativeLogin (SDK Max it) ;
 * 2. elle l'envoie avec ses identifiants client ;
 * 3. le backend vérifie le client, puis le code, et ouvre une session
 *    pour l'utilisateur correspondant (créé à sa première connexion).
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly codes: LoginCodeVerifier,
  ) {}

  async createSession(dto: SessionRequestDto): Promise<SessionResponseDto> {
    if (!this.isKnownClient(dto.client_id, dto.client_secret)) {
      throw new UnauthorizedException('Client non autorisé');
    }

    return this.openSession(dto.code);
  }

  /**
   * Broker de formation, étape 1 : code de connexion pour le numéro déclaré.
   * À supprimer avec SimulatedLoginCodeVerifier : en production, l'hôte fournit le code.
   */
  createBrokerCode(dto: BrokerCodeRequestDto): BrokerCodeResponseDto {
    this.assertKnownApp(dto.appId);
    return { data: { code: simulatedLoginCode(dto.msisdn) } };
  }

  /** Broker de formation, étape 2 : échange le code contre un token et l'adresse de l'API. */
  async createBrokerSession(
    dto: BrokerSessionRequestDto,
  ): Promise<BrokerSessionResponseDto> {
    this.assertKnownApp(dto.appId);
    const session = await this.openSession(dto.code);
    return {
      data: {
        accessToken: session.session_token,
        expiresIn: session.expires_in,
        baseUrl: `${this.config.getOrThrow<string>('PUBLIC_URL')}/api/v2`,
      },
    };
  }

  async me(userId: number): Promise<UserResponseDto> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }
    return UserResponseDto.fromEntity(user);
  }

  private async openSession(code: string): Promise<SessionResponseDto> {
    const msisdn = await this.codes.verify(code);
    if (!msisdn) {
      throw new UnauthorizedException('Code de connexion invalide ou expiré');
    }
    const user = await this.users.findOrCreateByMsisdn(msisdn);
    return this.buildSession(user, msisdn);
  }

  /** L'appId identifie l'application, sans secret : il est public dans la mini app. */
  private assertKnownApp(appId: string): void {
    if (appId !== this.config.getOrThrow<string>('MINIAPP_CLIENT_ID')) {
      throw new UnauthorizedException('Application inconnue');
    }
  }

  private isKnownClient(clientId: string, clientSecret: string): boolean {
    return (
      safeEqual(
        clientId,
        this.config.getOrThrow<string>('MINIAPP_CLIENT_ID'),
      ) &&
      safeEqual(
        clientSecret,
        this.config.getOrThrow<string>('MINIAPP_CLIENT_SECRET'),
      )
    );
  }

  private async buildSession(
    user: User,
    msisdn: string,
  ): Promise<SessionResponseDto> {
    const payload: JwtPayload = { sub: user.id, msisdn };
    return {
      session_token: await this.jwt.signAsync(payload),
      token_type: 'Bearer',
      expires_in: this.config.getOrThrow<number>('JWT_EXPIRES_IN'),
      user: UserResponseDto.fromEntity(user),
    };
  }
}

/** Comparaison en temps constant, pour ne pas révéler le secret par la durée de réponse. */
function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}
