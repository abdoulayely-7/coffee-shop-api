const REQUIRED_VARIABLES = [
  'DATABASE_URL',
  'JWT_SECRET',
  'MINIAPP_CLIENT_ID',
  'MINIAPP_CLIENT_SECRET',
] as const;

/**
 * Vérifie au démarrage que les variables indispensables sont présentes.
 * L'application refuse de démarrer plutôt que d'échouer plus tard.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const missing = REQUIRED_VARIABLES.filter((key) => !config[key]);
  if (missing.length > 0) {
    throw new Error(
      `Variables d'environnement manquantes : ${missing.join(', ')}`,
    );
  }

  const expiresIn = Number(config.JWT_EXPIRES_IN ?? 604800);
  if (!Number.isInteger(expiresIn) || expiresIn <= 0) {
    throw new Error('JWT_EXPIRES_IN doit être un nombre entier de secondes');
  }

  const apiV1Enabled = config.API_V1_ENABLED ?? 'true';
  if (apiV1Enabled !== 'true' && apiV1Enabled !== 'false') {
    throw new Error('API_V1_ENABLED doit valoir "true" ou "false"');
  }

  // Render fournit RENDER_EXTERNAL_URL : rien à configurer en ligne.
  const publicUrl = String(
    config.PUBLIC_URL ||
      config.RENDER_EXTERNAL_URL ||
      `http://localhost:${config.PORT ?? 3000}`,
  ).replace(/\/+$/, '');

  return {
    ...config,
    PUBLIC_URL: publicUrl,
    JWT_EXPIRES_IN: expiresIn,
    API_V1_ENABLED: apiV1Enabled === 'true',
  };
}
