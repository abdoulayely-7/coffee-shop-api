import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    // Une seule base de test partagée : les fichiers ne doivent pas tourner en parallèle
    fileParallelism: false,
    hookTimeout: 30000,
  },
});
