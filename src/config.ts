import { existsSync } from 'node:fs';
import { z } from 'zod';

// Variables that are already set win over .env, so tests can point elsewhere.
if (existsSync('.env') && !process.env.VITEST) process.loadEnvFile('.env');

// Parsing at startup means a missing variable fails immediately, not mid-request.
export const config = z
  .object({
    DATABASE_URL: z.url(),
    PORT: z.coerce.number().int().positive().default(3000),
    WEBHOOK_SECRET: z.string().min(8),
  })
  .parse(process.env);
