import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import type { UsersRepository } from '../users/users.repository.js';
import { AuthService } from './auth.service.js';
import type { SessionRequestDto } from './dto/session-request.dto.js';
import { SimulatedLoginCodeVerifier } from './login-code-verifier.js';

const CONFIG: Record<string, unknown> = {
  MINIAPP_CLIENT_ID: 'coffee-shop-miniapp',
  MINIAPP_CLIENT_SECRET: 'miniapp-secret',
  JWT_EXPIRES_IN: 604800,
  PUBLIC_URL: 'https://api.test',
};

const request = (
  overrides: Partial<SessionRequestDto> = {},
): SessionRequestDto => ({
  client_id: 'coffee-shop-miniapp',
  client_secret: 'miniapp-secret',
  grant_type: 'client_credentials',
  code: 'TESTCODE-770000000',
  ...overrides,
});

describe('AuthService', () => {
  let users: {
    findById: ReturnType<typeof vi.fn>;
    findOrCreateByMsisdn: ReturnType<typeof vi.fn>;
  };
  let jwt: { signAsync: ReturnType<typeof vi.fn> };
  let service: AuthService;

  beforeEach(() => {
    users = {
      findById: vi.fn(),
      findOrCreateByMsisdn: vi.fn((msisdn: string) => ({
        id: 1,
        msisdn,
        createdAt: new Date(),
      })),
    };
    jwt = { signAsync: vi.fn().mockResolvedValue('signed-token') };
    const config = { getOrThrow: vi.fn((key: string) => CONFIG[key]) };
    service = new AuthService(
      users as unknown as UsersRepository,
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
      new SimulatedLoginCodeVerifier(),
    );
  });

  it('ouvre une session pour le MSISDN contenu dans le code', async () => {
    const session = await service.createSession(request());

    expect(session).toEqual({
      session_token: 'signed-token',
      token_type: 'Bearer',
      expires_in: 604800,
      user: { id: 1, msisdn: '770000000' },
    });
    expect(users.findOrCreateByMsisdn).toHaveBeenCalledWith('770000000');
    expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 1, msisdn: '770000000' });
  });

  it.each([
    ['un client_id inconnu', { client_id: 'autre-app' }],
    ['un mauvais client_secret', { client_secret: 'mauvais' }],
  ])('renvoie 401 avec %s', async (_label, overrides) => {
    await expect(service.createSession(request(overrides))).rejects.toThrow(
      new UnauthorizedException('Client non autorisé'),
    );
    expect(users.findOrCreateByMsisdn).not.toHaveBeenCalled();
  });

  it.each(['n-importe-quoi', 'TESTCODE-', 'TESTCODE-77abc', 'TESTCODE-12'])(
    'renvoie 401 pour le code invalide "%s"',
    async (code) => {
      await expect(service.createSession(request({ code }))).rejects.toThrow(
        new UnauthorizedException('Code de connexion invalide ou expiré'),
      );
      expect(users.findOrCreateByMsisdn).not.toHaveBeenCalled();
    },
  );

  it('échange le code du broker contre un token pour le même numéro', async () => {
    const appId = 'coffee-shop-miniapp';
    const { data } = service.createBrokerCode({ msisdn: '770000001', appId });
    const session = await service.createBrokerSession({ ...data, appId });

    expect(session).toEqual({
      data: {
        accessToken: 'signed-token',
        expiresIn: 604800,
        baseUrl: 'https://api.test/api/v2',
      },
    });
    expect(users.findOrCreateByMsisdn).toHaveBeenCalledWith('770000001');
  });

  it('renvoie 401 au broker pour un appId inconnu', async () => {
    const appId = 'autre-app';
    expect(() =>
      service.createBrokerCode({ msisdn: '770000001', appId }),
    ).toThrow(UnauthorizedException);
    await expect(
      service.createBrokerSession({ code: 'TESTCODE-770000001', appId }),
    ).rejects.toThrow(UnauthorizedException);
    expect(users.findOrCreateByMsisdn).not.toHaveBeenCalled();
  });

  it("renvoie 401 sur /me si l'utilisateur n'existe plus", async () => {
    users.findById.mockResolvedValue(null);
    await expect(service.me(1)).rejects.toThrow(UnauthorizedException);
  });
});
