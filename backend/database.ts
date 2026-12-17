import { Pool, neonConfig, types } from '@neondatabase/serverless';
import type { PoolClient, QueryResult } from '@neondatabase/serverless';

types.setTypeParser(1700, Number as any);
types.setTypeParser(1082, (value: string) => value);

// Cloudflare Workers cannot share sockets between requests, so each call gets a short-lived pool.
// The pool is closed as soon as the query (or the checked-out client) is finished.
const options = () => ({
  connectionString: process.env.DATABASE_URL,
  max: 1,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 10000,
  statement_timeout: 8000,
  lock_timeout: 3000,
  idle_in_transaction_session_timeout: 10000,
});

export const pool = {
  async query(text: string, values?: unknown[]): Promise<QueryResult<any>> {
    const p = new Pool(options());
    p.on('error', () => console.error('Idle database connection failed'));
    try { return await p.query(text, values as any[]); }
    finally { await p.end().catch(() => {}); }
  },
  async connect(): Promise<PoolClient> {
    const p = new Pool(options());
    p.on('error', () => console.error('Idle database connection failed'));
    const client = await p.connect();
    const release = client.release.bind(client);
    client.release = ((err?: unknown) => { release(err as any); void p.end().catch(() => {}); }) as any;
    return client;
  },
};
export { neonConfig };
