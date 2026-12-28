import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    globalSetup: './test/global-setup.ts',
    // A separate database, so running tests never touches development data.
    env: {
      DATABASE_URL: 'postgres://postgres:postgres@localhost:5433/crud_api_test',
      WEBHOOK_SECRET: 'e2e-webhook-secret',
    },
  },
});
