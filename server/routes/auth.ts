import { Hono } from "hono";
import { z } from "zod";
import {
  createSession,
  currentUser,
  destroySession,
  hashPassword,
  toUser,
  verifyPassword,
} from "../auth.js";
import { getSettings } from "../content.js";
import { now, one, run, uid } from "../db.js";
import { body, fail, limit, requireRole, type Env } from "../http.js";

const auth = new Hono<Env>();

const email = z.email().transform((value) => value.toLowerCase());
const password = z.string().min(8, "Use at least 8 characters").max(200);
const username = z
  .string()
  .toLowerCase()
  .regex(/^[a-z0-9_-]{3,24}$/, "3-24 letters, numbers, - or _");
const image = z.string().max(500).regex(/^(https?:\/\/|\/api\/media\/|$)/);

auth.get("/me", async (c) => c.json({ user: await currentUser(c) }));

auth.post("/register", async (c) => {
  await limit(c, "register", 5, 3600);
  const settings = await getSettings();
  if (!settings.allowRegistration) throw fail(403, "Sign up is closed");

  const input = await body(
    c,
    z.object({
      name: z.string().trim().min(2).max(60),
      username,
      email,
      password,
    }),
  );

  const clash = await one(
    "SELECT id FROM users WHERE email = ? OR username = ?",
    [input.email, input.username],
  );
  if (clash) throw fail(409, "That email or username is taken");

  const id = uid();
  await run(
    `INSERT INTO users (id, email, username, name, password_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, input.email, input.username, input.name, await hashPassword(input.password), now()],
  );
  await createSession(c, id);
  return c.json({ ok: true });
});

auth.post("/login", async (c) => {
  await limit(c, "login", 10, 600);
  const input = await body(c, z.object({ email, password: z.string() }));

  const row = await one("SELECT * FROM users WHERE email = ?", [input.email]);
  if (!row || !(await verifyPassword(input.password, String(row.password_hash)))) {
    throw fail(401, "Wrong email or password");
  }
  if (row.banned) throw fail(403, "This account is suspended");

  await createSession(c, String(row.id));
  return c.json({ user: toUser(row) });
});

auth.post("/logout", async (c) => {
  await destroySession(c);
  return c.json({ ok: true });
});

auth.patch("/me", requireRole("reader"), async (c) => {
  const input = await body(
    c,
    z.object({
      name: z.string().trim().min(2).max(60),
      bio: z.string().max(400),
      avatar: image,
      website: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]),
    }),
  );
  await run(
    "UPDATE users SET name = ?, bio = ?, avatar = ?, website = ? WHERE id = ?",
    [input.name, input.bio, input.avatar, input.website, c.get("user").id],
  );
  return c.json({ ok: true });
});

auth.patch("/password", requireRole("reader"), async (c) => {
  await limit(c, "password", 5, 600);
  const input = await body(c, z.object({ current: z.string(), next: password }));
  const userId = c.get("user").id;

  const row = await one("SELECT password_hash FROM users WHERE id = ?", [userId]);
  if (!(await verifyPassword(input.current, String(row?.password_hash)))) {
    throw fail(400, "Your current password is wrong");
  }

  await run("UPDATE users SET password_hash = ? WHERE id = ?", [
    await hashPassword(input.next),
    userId,
  ]);
  await run("DELETE FROM sessions WHERE user_id = ?", [userId]);
  await createSession(c, userId);
  return c.json({ ok: true });
});

export default auth;
