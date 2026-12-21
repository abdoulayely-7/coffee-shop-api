import { Injectable } from '@nestjs/common';

/**
 * Vérifie le code renvoyé par nativeLogin et retourne le MSISDN
 * (numéro de téléphone) de l'utilisateur Max it, ou null si le code est invalide.
 *
 * Point d'extension : la vérification réelle auprès de TCMPP se branche ici
 * (nouvelle implémentation déclarée dans AuthModule), sans toucher au reste.
 */
export abstract class LoginCodeVerifier {
  abstract verify(code: string): Promise<string | null>;
}

/** Code de formation pour un numéro, accepté par SimulatedLoginCodeVerifier. */
export function simulatedLoginCode(msisdn: string): string {
  return `TESTCODE-${msisdn}`;
}

/** Format produit par le SDK en mode simulation : TESTCODE-<msisdn>. */
const SIMULATED_CODE = /^TESTCODE-(\d{9,15})$/;

/**
 * Implémentation de formation : accepte les codes du SDK en mode simulation.
 * Aucune vérification auprès de l'hôte : n'importe qui peut fabriquer un code,
 * à ne pas utiliser en production.
 */
@Injectable()
export class SimulatedLoginCodeVerifier extends LoginCodeVerifier {
  verify(code: string): Promise<string | null> {
    return Promise.resolve(SIMULATED_CODE.exec(code.trim())?.[1] ?? null);
  }
}
