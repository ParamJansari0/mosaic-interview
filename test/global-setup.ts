import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

const server = 'postgres://postgres:postgres@localhost:5433';

/** Recreates the test database and applies the real migrations. */
export default async function setup() {
  const admin = drizzle(`${server}/postgres`);
  await admin.execute('drop database if exists crud_api_test with (force)');
  await admin.execute('create database crud_api_test');
  await admin.$client.end();

  const db = drizzle(`${server}/crud_api_test`);
  await migrate(db, { migrationsFolder: './drizzle' });
  await db.$client.end();
}
