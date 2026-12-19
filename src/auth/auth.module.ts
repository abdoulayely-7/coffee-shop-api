import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { MsisdnGuard } from './guards/msisdn.guard.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import {
  LoginCodeVerifier,
  SimulatedLoginCodeVerifier,
} from './login-code-verifier.js';
import { TokenVerifier } from './token-verifier.service.js';

/** Global : les guards sont utilisables dans tous les modules métier. */
@Global()
@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: config.getOrThrow<number>('JWT_EXPIRES_IN') },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenVerifier,
    JwtAuthGuard,
    MsisdnGuard,
    // Remplacer par la vérification réelle TCMPP le moment venu.
    { provide: LoginCodeVerifier, useClass: SimulatedLoginCodeVerifier },
  ],
  // UsersModule : MsisdnGuard est instancié dans le module qui l'utilise.
  exports: [TokenVerifier, JwtAuthGuard, MsisdnGuard, UsersModule],
})
export class AuthModule {}
