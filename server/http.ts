import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import type { z } from "zod";
import { currentUser } from "./auth.js";
import { one, run } from "./db.js";
import type { Role, User } from "../shared/types.js";

export type Env = { Variables: { user: User } };

export const fail = (status: 400 | 401 | 403 | 404 | 409 | 413 | 429, message: string) =>
  new HTTPException(status, { message });

export const body = async <T extends z.ZodType>(
  c: Context,
  shape: T,
): Promise<z.infer<T>> => {
  const json = await c.req.json().catch(() => null);
  const result = shape.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw fail(400, `${issue.path.join(".") || "input"}: ${issue.message}`);
  }
  return result.data;
};

// ============================================
// GUARDS
// ============================================
const ranks: Record<Role, number> = {
  reader: 0,
  author: 1,
  editor: 2,
  admin: 3,
};

export const atLeast = (user: User | null, role: Role) =>
  Boolean(user) && ranks[user!.role] >= ranks[role];

export const requireRole =
  (role: Role): MiddlewareHandler<Env> =>
  async (c, next) => {
    const user = await currentUser(c);
    if (!user) throw fail(401, "Please sign in first");
    if (!atLeast(user, role)) throw fail(403, "You do not have access to this");
    c.set("user", user);
    await next();
  };

// ============================================
// VISITORS
// ============================================
export const clientIp = (c: Context) =>
  c.req.header("x-real-ip") ??
  c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
  "local";

export const voterId = async (c: Context) => {
  const user = await currentUser(c);
  if (user) return user.id;

  const existing = getCookie(c, "bp_visitor");
  if (existing) return `guest:${existing}`;

  const id = crypto.randomUUID();
  setCookie(c, "bp_visitor", id, {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL),
    sameSite: "Lax",
    path: "/",
    maxAge: 31_536_000,
  });
  return `guest:${id}`;
};

export const limit = async (
  c: Context,
  action: string,
  max: number,
  seconds: number,
) => {
  const key = `${action}:${clientIp(c)}`;
  const time = Math.floor(Date.now() / 1000);

  await run(
    `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN reset_at < ? THEN 1 ELSE count + 1 END,
       reset_at = CASE WHEN reset_at < ? THEN excluded.reset_at ELSE reset_at END`,
    [key, time + seconds, time, time],
  );

  const row = await one("SELECT count FROM rate_limits WHERE key = ?", [key]);
  if (Number(row?.count) > max) {
    throw fail(429, "Too many attempts, please wait a little");
  }
};
