import 'dotenv/config';

/** Base dédiée aux tests e2e (créée par docker/init-test-db.sql). Jamais la base de dev. */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://coffee:coffee@localhost:5433/coffee_shop_test?schema=public';

export function useTestEnv(): void {
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  process.env.JWT_SECRET = 'e2e-test-secret';
  process.env.JWT_EXPIRES_IN = '3600';
  process.env.API_V1_ENABLED = 'true';
  process.env.PUBLIC_URL = 'https://api.test/';
  process.env.MINIAPP_CLIENT_ID = 'e2e-miniapp';
  process.env.MINIAPP_CLIENT_SECRET = 'e2e-miniapp-secret';
}
