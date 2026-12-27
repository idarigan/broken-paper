import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { one, run, type Row } from "./db.js";
import type { Role, User } from "../shared/types.js";

const SESSION_COOKIE = "bp_session";
const SESSION_DAYS = 30;

// ============================================
// PASSWORDS
// ============================================
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });

export const hashPassword = async (password: string) => {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt);
  return `${salt}:${key.toString("hex")}`;
};

export const verifyPassword = async (password: string, stored: string) => {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const key = await derive(password, salt);
  const expected = Buffer.from(hash, "hex");
  return key.length === expected.length && timingSafeEqual(key, expected);
};

// ============================================
// SESSIONS
// ============================================
const sha = (value: string) => createHash("sha256").update(value).digest("hex");

export const toUser = (row: Row): User => ({
  id: String(row.id),
  email: String(row.email),
  username: String(row.username),
  name: String(row.name),
  role: row.role as Role,
  bio: String(row.bio),
  avatar: String(row.avatar),
  website: String(row.website),
  banned: Boolean(row.banned),
  createdAt: String(row.created_at),
});

export const createSession = async (c: Context, userId: string) => {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);

  await run("INSERT INTO sessions VALUES (?, ?, ?)", [
    sha(token),
    userId,
    expires.toISOString(),
  ]);

  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL),
    sameSite: "Lax",
    path: "/",
    expires,
  });
};

export const destroySession = async (c: Context) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    await run("DELETE FROM sessions WHERE token_hash = ?", [sha(token)]);
  }
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
};

export const currentUser = async (c: Context): Promise<User | null> => {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return null;

  const row = await one(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.banned = 0`,
    [sha(token), new Date().toISOString()],
  );
  return row ? toUser(row) : null;
};
