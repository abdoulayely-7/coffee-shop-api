import { execSync } from 'node:child_process';
import { TEST_DATABASE_URL } from './test-env.js';

/** Applique les migrations sur la base de test avant les tests e2e. */
export default function setup(): void {
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
