/** Contenu du token JWT. */
export interface JwtPayload {
  /** Identifiant de l'utilisateur */
  sub: number;
  email: string;
}

/** Utilisateur authentifié attaché à la requête par les guards. */
export interface AuthUser {
  id: number;
  email: string;
}

/** Requête Express enrichie par les guards d'authentification. */
export interface AuthenticatedRequest {
  user?: AuthUser;
}
