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
import { SessionRequestDto } from './dto/session-request.dto.js';
import { SessionResponseDto } from './dto/session-response.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { AuthUser } from './jwt-payload.js';

@ApiTags('Auth V2 (miniSDK)')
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
