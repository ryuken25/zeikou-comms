import 'server-only';
import { neon } from '@neondatabase/serverless';

/**
 * Neon over HTTPS (one request per query, no pooled sockets to leak in
 * serverless). DATABASE_URL is the pooled connection string.
 */
type Query = ReturnType<typeof neon>;
let client: Query | null = null;
let ready: Promise<void> | null = null;

export const dbConfigured = () => Boolean(process.env.DATABASE_URL?.trim());

export function db(): Query {
  if (!client) client = neon(process.env.DATABASE_URL!.trim());
  return client;
}

export function q<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  return db().query(text, params) as unknown as Promise<T[]>;
}

/** Creates the one table on first use; a failure is retried on the next call. */
export function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = q(
      `create table if not exists cms_content (
         key text primary key,
         data jsonb not null,
         updated_at timestamptz not null default now()
       )`,
    ).then(
      () => undefined,
      (e: unknown) => {
        // Two cold instances racing on the same CREATE: the table exists, carry on.
        if (/already exists|pg_type_typname_nsp_index/.test(String(e))) return;
        throw e;
      },
    );
    ready.catch(() => {
      ready = null;
    });
  }
  return ready;
}
