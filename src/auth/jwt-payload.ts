/** Contenu du token JWT. */
export interface JwtPayload {
  /** Identifiant de l'utilisateur */
  sub: number;
  /** Numéro de téléphone Max it */
  msisdn: string;
}

/** Utilisateur attaché à la requête par les guards : compte Max it (V2) ou numéro déclaré (V1). */
export interface AuthUser {
  id: number;
}

/** Requête Express enrichie par les guards d'authentification. */
export interface AuthenticatedRequest {
  user?: AuthUser;
}
