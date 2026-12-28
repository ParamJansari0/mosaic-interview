import {
  Global,
  Inject,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { config } from '../config.js';

// Interfaces don't exist at runtime, so injection needs an explicit token.
export const DB = Symbol('DB');
const POOL = Symbol('POOL');

export type Database = NodePgDatabase;

@Global()
@Module({
  providers: [
    {
      provide: POOL,
      useFactory: () => {
        const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
        // Without a listener, losing an idle connection crashes the process.
        pool.on('error', (err) => console.error('Idle client error', err));
        return pool;
      },
    },
    {
      provide: DB,
      inject: [POOL],
      useFactory: (pool: pg.Pool): Database => drizzle(pool),
    },
  ],
  exports: [DB],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly pool: pg.Pool) {}

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
