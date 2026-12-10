import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ErrorResponseDto } from '../dto/error-response.dto.js';

/**
 * Transforme toute exception en réponse JSON au format ErrorResponseDto.
 * Les erreurs inattendues sont journalisées et masquées (500).
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const body = this.toErrorBody(
      exception,
      request.originalUrl ?? request.url,
    );
    if (body.statusCode >= 500) {
      this.logger.error(
        exception instanceof Error ? exception.stack : exception,
      );
    }

    response.status(body.statusCode).json(body);
  }

  private toErrorBody(exception: unknown, path: string): ErrorResponseDto {
    const timestamp = new Date().toISOString();

    if (!(exception instanceof HttpException)) {
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Une erreur interne est survenue',
        path,
        timestamp,
      };
    }

    const statusCode = exception.getStatus();
    const payload = exception.getResponse();
    const defaultError = HttpStatus[statusCode] ?? 'ERROR';

    if (typeof payload === 'string') {
      return {
        statusCode,
        error: defaultError,
        message: payload,
        path,
        timestamp,
      };
    }

    const { message, error } = payload as {
      message?: unknown;
      error?: unknown;
    };
    const isValidationError = Array.isArray(message);

    return {
      statusCode,
      error: this.toErrorCode(error, defaultError),
      message: isValidationError
        ? 'Les données envoyées sont invalides'
        : typeof message === 'string'
          ? message
          : exception.message,
      ...(isValidationError && { details: message.map(String) }),
      path,
      timestamp,
    };
  }

  /** "Bad Request" -> "BAD_REQUEST" ; les codes métier (PAYMENT_DECLINED) restent inchangés. */
  private toErrorCode(error: unknown, fallback: string): string {
    if (typeof error !== 'string' || error.length === 0) {
      return fallback;
    }
    return error.trim().toUpperCase().replace(/\s+/g, '_');
  }
}
