import mysql from 'mysql2/promise';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import * as schema from './schema';

export type WmsDb = MySql2Database<typeof schema>;

export interface DbConnection {
  pool: mysql.Pool;
  db: WmsDb;
}

export function createDb(databaseUrl?: string): DbConnection {
  const url = databaseUrl ?? process.env.DATABASE_URL ?? 'mysql://root:root@127.0.0.1:3306/wms';
  const pool = mysql.createPool({
    uri: url,
    waitForConnections: true,
    connectionLimit: 10,
    decimalNumbers: false,
    timezone: '+00:00',
  });
  const db = drizzle(pool, { schema, mode: 'default' });
  return { pool, db };
}
