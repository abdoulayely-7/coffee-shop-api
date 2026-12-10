import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

/** Carte de test toujours refusée, pour tester la gestion d'erreur côté front. */
export const DECLINED_TEST_CARD = '4000000000000002';

export interface PaymentRequest {
  amount: number;
  cardNumber: string;
}

export type PaymentResult =
  { approved: true; reference: string } | { approved: false; reason: string };

/**
 * Simule un prestataire de paiement : aucune donnée bancaire n'est stockée
 * ni envoyée. À remplacer par un vrai prestataire (WeChat Pay...) en production.
 */
@Injectable()
export class PaymentSimulator {
  charge(request: PaymentRequest): PaymentResult {
    if (request.cardNumber === DECLINED_TEST_CARD) {
      return {
        approved: false,
        reason: 'Paiement refusé par la banque (carte de test refusée)',
      };
    }
    if (request.amount <= 0) {
      return { approved: false, reason: 'Montant invalide' };
    }
    return { approved: true, reference: `PAY-${randomUUID()}` };
  }
}
