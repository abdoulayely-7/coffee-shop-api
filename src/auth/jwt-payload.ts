/** Contenu du token JWT. */
export interface JwtPayload {
  /** Identifiant de l'utilisateur */
  sub: number;
  /** Numéro de téléphone Max it */
  msisdn: string;
}

/** Utilisateur authentifié attaché à la requête par les guards. */
export interface AuthUser {
  id: number;
  msisdn: string;
}

/** Requête Express enrichie par les guards d'authentification. */
export interface AuthenticatedRequest {
  user?: AuthUser;
}
