import { Pool } from "pg";

/**
 * Optional Postgres persistence adapter (works seamlessly with 1-click Railway Postgres
 * or Supabase Postgres via `DATABASE_URL`).
 *
 * When `DATABASE_URL` is unset, every method is a silent no-op and GameStore falls back
 * to `DATA_DIR/.diamondhands-data.json`.
 */

let pool: Pool | null = null;
let initialized = false;
let initPromise: Promise<boolean> | null = null;

export function isPostgresConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function getPool(): Pool | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  if (!pool) {
    const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
    pool = new Pool({
      connectionString: url,
      max: 6,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return pool;
}

async function ensureSchema(): Promise<boolean> {
  if (initialized) return true;
  if (initPromise) return initPromise;

  const pg = getPool();
  if (!pg) return false;

  initPromise = (async () => {
    try {
      await pg.query(`
        CREATE TABLE IF NOT EXISTS diamondhands_snapshot (
          id TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      initialized = true;
      return true;
    } catch {
      initPromise = null;
      return false;
    }
  })();

  return initPromise;
}

export async function loadStateFromPostgres<T>(): Promise<T | null> {
  if (!isPostgresConfigured()) return null;
  const ready = await ensureSchema();
  if (!ready) return null;
  const pg = getPool();
  if (!pg) return null;

  try {
    const res = await pg.query<{ payload: T }>(
      "SELECT payload FROM diamondhands_snapshot WHERE id = $1 LIMIT 1",
      ["main"]
    );
    return res.rows[0]?.payload ?? null;
  } catch {
    return null;
  }
}

export async function saveStateToPostgres(payload: unknown): Promise<boolean> {
  if (!isPostgresConfigured()) return false;
  const ready = await ensureSchema();
  if (!ready) return false;
  const pg = getPool();
  if (!pg) return false;

  try {
    await pg.query(
      `INSERT INTO diamondhands_snapshot (id, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (id)
       DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      ["main", JSON.stringify(payload)]
    );
    return true;
  } catch {
    return false;
  }
}
