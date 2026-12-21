import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { UserResponseDto } from '../users/dto/user-response.dto.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import {
  BrokerCodeRequestDto,
  BrokerCodeResponseDto,
  BrokerSessionRequestDto,
  BrokerSessionResponseDto,
} from './dto/broker.dto.js';
import { SessionRequestDto } from './dto/session-request.dto.js';
import { SessionResponseDto } from './dto/session-response.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { AuthUser } from './jwt-payload.js';

@ApiTags('Authentification')
@Controller({ path: 'auth', version: '2' })
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Ouvrir une session pour la mini app',
    description:
      'La mini app envoie le code obtenu par miniSDK.login() (nativeLogin) avec ses identifiants client. ' +
      "L'utilisateur est identifié par son MSISDN et créé à sa première connexion.",
  })
  @ApiConsumes('application/x-www-form-urlencoded', 'application/json')
  @ApiOkResponse({ type: SessionResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Champ manquant ou grant_type différent de client_credentials',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Client non autorisé ou code de connexion invalide',
  })
  createSession(@Body() dto: SessionRequestDto): Promise<SessionResponseDto> {
    return this.auth.createSession(dto);
  }

  @Post('code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'SDK, étape 1 : obtenir un code de connexion (formation)',
    description:
      'Appelée automatiquement par miniSDK.session() quand DEV: true.',
  })
  @ApiOkResponse({ type: BrokerCodeResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'appId inconnu',
  })
  createBrokerCode(@Body() dto: BrokerCodeRequestDto): BrokerCodeResponseDto {
    return this.auth.createBrokerCode(dto);
  }

  @Post('session')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'SDK, étape 2 : échanger le code contre un token',
    description: 'Appelée automatiquement par miniSDK.session().',
  })
  @ApiOkResponse({ type: BrokerSessionResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'appId inconnu ou code invalide',
  })
  createBrokerSession(
    @Body() dto: BrokerSessionRequestDto,
  ): Promise<BrokerSessionResponseDto> {
    return this.auth.createBrokerSession(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOkResponse({ type: UserResponseDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Token absent, invalide ou expiré',
  })
  me(@CurrentUser() user: AuthUser): Promise<UserResponseDto> {
    return this.auth.me(user.id);
  }
}
