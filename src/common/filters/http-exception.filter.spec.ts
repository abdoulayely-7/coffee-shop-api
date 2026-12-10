import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter.js';

function mockHost() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ originalUrl: '/api/test' }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  it('formate une erreur HTTP simple', () => {
    const { host, status, json } = mockHost();
    filter.catch(new NotFoundException('Produit 9 introuvable'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        error: 'NOT_FOUND',
        message: 'Produit 9 introuvable',
        path: '/api/test',
      }),
    );
  });

  it('regroupe les erreurs de validation dans details', () => {
    const { host, json } = mockHost();
    filter.catch(new BadRequestException(['email must be an email']), host);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'BAD_REQUEST',
        message: 'Les données envoyées sont invalides',
        details: ['email must be an email'],
      }),
    );
  });

  it('conserve les codes métier', () => {
    const { host, json } = mockHost();
    filter.catch(
      new HttpException(
        { message: 'Refusé', error: 'PAYMENT_DECLINED' },
        HttpStatus.PAYMENT_REQUIRED,
      ),
      host,
    );
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 402, error: 'PAYMENT_DECLINED' }),
    );
  });

  it('masque les erreurs inattendues', () => {
    const { host, status, json } = mockHost();
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    filter.catch(new Error('connexion perdue'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Une erreur interne est survenue',
      }),
    );
  });
});
