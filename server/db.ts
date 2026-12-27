import { createClient, type Client, type InValue } from "@libsql/client";

let client: Client | null = null;

export const db = (): Client => {
  if (client) return client;

  const url = process.env.TURSO_DATABASE_URL;
  if (!url && process.env.VERCEL) {
    throw new Error("TURSO_DATABASE_URL is not set");
  }

  client = createClient({
    url: url || "file:local.db",
    authToken: process.env.TURSO_AUTH_TOKEN,
  });
  return client;
};

// ============================================
// HELPERS
// ============================================
export type Row = Record<string, unknown>;

export const all = async (sql: string, args: InValue[] = []) => {
  const result = await db().execute({ sql, args });
  return result.rows as unknown as Row[];
};

export const one = async (sql: string, args: InValue[] = []) => {
  const rows = await all(sql, args);
  return rows[0] ?? null;
};

export const run = async (sql: string, args: InValue[] = []) => {
  const result = await db().execute({ sql, args });
  return result.rowsAffected;
};

export const uid = () => crypto.randomUUID();

export const now = () => new Date().toISOString();
