import { Hono } from "hono";
import { z } from "zod";
import {
  clean,
  findPosts,
  getCategories,
  getSettings,
  uniqueSlug,
} from "../content.js";
import { all, now, one, run, uid } from "../db.js";
import { body, fail, requireRole, type Env } from "../http.js";

const admin = new Hono<Env>();
admin.use("*", requireRole("editor"));

const adminOnly = requireRole("admin");

// ============================================
// DASHBOARD
// ============================================
admin.get("/stats", async (c) => {
  const totals = await one(`SELECT
    (SELECT COUNT(*) FROM posts WHERE status = 'published') AS published,
    (SELECT COUNT(*) FROM posts WHERE status = 'pending') AS pending,
    (SELECT COUNT(*) FROM posts WHERE status = 'draft') AS drafts,
    (SELECT COALESCE(SUM(views), 0) FROM posts) AS views,
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM comments WHERE status = 'pending') AS waiting,
    (SELECT COUNT(*) FROM subscribers) AS subscribers,
    (SELECT COUNT(*) FROM messages WHERE is_read = 0) AS unread`);

  return c.json({
    totals,
    top: await findPosts("p.status = 'published'", [], "p.views DESC", 6),
    queue: await findPosts("p.status = 'pending'", [], "p.updated_at DESC", 6),
  });
});

// ============================================
// CATEGORIES AND TAGS
// ============================================
const categoryShape = z.object({
  name: z.string().trim().min(2).max(40),
  description: z.string().max(300).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  position: z.number().int().min(0).max(999),
  onHome: z.boolean(),
  layout: z.enum(["lead", "grid", "list", "carousel"]),
});

admin.get("/categories", async (c) =>
  c.json({ categories: await getCategories() }),
);

admin.post("/categories", async (c) => {
  const x = await body(c, categoryShape);
  await run("INSERT INTO categories VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
    uid(),
    x.name,
    await uniqueSlug("categories", x.name),
    x.description,
    x.color,
    x.position,
    x.onHome ? 1 : 0,
    x.layout,
  ]);
  return c.json({ ok: true });
});

admin.put("/categories/:id", async (c) => {
  const x = await body(c, categoryShape);
  await run(
    `UPDATE categories SET name = ?, description = ?, color = ?, position = ?,
     on_home = ?, layout = ? WHERE id = ?`,
    [x.name, x.description, x.color, x.position, x.onHome ? 1 : 0, x.layout, c.req.param("id")],
  );
  return c.json({ ok: true });
});

admin.delete("/categories/:id", async (c) => {
  await run("UPDATE posts SET category_id = '' WHERE category_id = ?", [c.req.param("id")]);
  await run("DELETE FROM categories WHERE id = ?", [c.req.param("id")]);
  return c.json({ ok: true });
});

admin.get("/tags", async (c) =>
  c.json({
    tags: await all(
      `SELECT t.*, (SELECT COUNT(*) FROM post_tags pt WHERE pt.tag_id = t.id) AS posts
       FROM tags t ORDER BY t.name`,
    ),
  }),
);

admin.delete("/tags/:id", async (c) => {
  await run("DELETE FROM post_tags WHERE tag_id = ?", [c.req.param("id")]);
  await run("DELETE FROM tags WHERE id = ?", [c.req.param("id")]);
  return c.json({ ok: true });
});

// ============================================
// COMMENTS
// ============================================
admin.get("/comments", async (c) =>
  c.json({
    comments: await all(
      `SELECT m.id, m.body, m.status, m.created_at, p.slug, p.title,
         COALESCE(u.name, m.guest_name) AS name
       FROM comments m JOIN posts p ON p.id = m.post_id
       LEFT JOIN users u ON u.id = m.user_id
       WHERE m.status = ? ORDER BY m.created_at DESC LIMIT 200`,
      [c.req.query("status") ?? "pending"],
    ),
  }),
);

admin.patch("/comments/:id", async (c) => {
  const x = await body(c, z.object({ status: z.enum(["approved", "pending", "spam"]) }));
  await run("UPDATE comments SET status = ? WHERE id = ?", [x.status, c.req.param("id")]);
  return c.json({ ok: true });
});

admin.delete("/comments/:id", async (c) => {
  await run("DELETE FROM comments WHERE id = ? OR parent_id = ?", [
    c.req.param("id"),
    c.req.param("id"),
  ]);
  return c.json({ ok: true });
});

// ============================================
// PAGES
// ============================================
const pageShape = z.object({
  title: z.string().trim().min(2).max(100),
  content: z.string().max(200_000),
  published: z.boolean(),
  inFooter: z.boolean(),
});

admin.get("/pages", async (c) => {
  const rows = await all("SELECT * FROM pages ORDER BY title");
  return c.json({
    pages: rows.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      content: p.content,
      published: Boolean(p.published),
      inFooter: Boolean(p.in_footer),
    })),
  });
});

admin.post("/pages", async (c) => {
  const x = await body(c, pageShape);
  await run("INSERT INTO pages VALUES (?, ?, ?, ?, ?, ?)", [
    uid(),
    await uniqueSlug("pages", x.title),
    x.title,
    clean(x.content),
    x.published ? 1 : 0,
    x.inFooter ? 1 : 0,
  ]);
  return c.json({ ok: true });
});

admin.put("/pages/:id", async (c) => {
  const x = await body(c, pageShape);
  await run(
    "UPDATE pages SET title = ?, content = ?, published = ?, in_footer = ? WHERE id = ?",
    [x.title, clean(x.content), x.published ? 1 : 0, x.inFooter ? 1 : 0, c.req.param("id")],
  );
  return c.json({ ok: true });
});

admin.delete("/pages/:id", async (c) => {
  await run("DELETE FROM pages WHERE id = ?", [c.req.param("id")]);
  return c.json({ ok: true });
});

// ============================================
// POLLS
// ============================================
admin.get("/polls", async (c) => {
  const polls = await all("SELECT * FROM polls ORDER BY created_at DESC");
  const options = await all(
    `SELECT o.*, (SELECT COUNT(*) FROM poll_votes v WHERE v.option_id = o.id) AS votes
     FROM poll_options o ORDER BY o.position`,
  );
  return c.json({
    polls: polls.map((p) => ({
      id: p.id,
      question: p.question,
      active: Boolean(p.active),
      voted: null,
      options: options
        .filter((o) => o.poll_id === p.id)
        .map((o) => ({ id: o.id, label: o.label, votes: Number(o.votes) })),
    })),
  });
});

admin.post("/polls", async (c) => {
  const x = await body(
    c,
    z.object({
      question: z.string().trim().min(5).max(160),
      options: z.array(z.string().trim().min(1).max(80)).min(2).max(6),
    }),
  );
  const id = uid();
  await run("UPDATE polls SET active = 0");
  await run("INSERT INTO polls VALUES (?, ?, 1, ?)", [id, x.question, now()]);
  for (const [position, label] of x.options.entries()) {
    await run("INSERT INTO poll_options VALUES (?, ?, ?, ?)", [uid(), id, label, position]);
  }
  return c.json({ ok: true });
});

admin.patch("/polls/:id", async (c) => {
  const x = await body(c, z.object({ active: z.boolean() }));
  if (x.active) await run("UPDATE polls SET active = 0");
  await run("UPDATE polls SET active = ? WHERE id = ?", [x.active ? 1 : 0, c.req.param("id")]);
  return c.json({ ok: true });
});

admin.delete("/polls/:id", async (c) => {
  for (const sql of [
    "DELETE FROM poll_votes WHERE poll_id = ?",
    "DELETE FROM poll_options WHERE poll_id = ?",
    "DELETE FROM polls WHERE id = ?",
  ]) {
    await run(sql, [c.req.param("id")]);
  }
  return c.json({ ok: true });
});

// ============================================
// INBOX AND SUBSCRIBERS
// ============================================
admin.get("/messages", async (c) =>
  c.json({
    messages: await all("SELECT * FROM messages ORDER BY created_at DESC LIMIT 200"),
  }),
);

admin.patch("/messages/:id", async (c) => {
  await run("UPDATE messages SET is_read = 1 WHERE id = ?", [c.req.param("id")]);
  return c.json({ ok: true });
});

admin.delete("/messages/:id", async (c) => {
  await run("DELETE FROM messages WHERE id = ?", [c.req.param("id")]);
  return c.json({ ok: true });
});

admin.get("/subscribers", adminOnly, async (c) =>
  c.json({
    subscribers: await all("SELECT * FROM subscribers ORDER BY created_at DESC"),
  }),
);

admin.delete("/subscribers/:email", adminOnly, async (c) => {
  await run("DELETE FROM subscribers WHERE email = ?", [c.req.param("email")]);
  return c.json({ ok: true });
});

// ============================================
// USERS AND SETTINGS
// ============================================
admin.get("/users", adminOnly, async (c) =>
  c.json({
    users: await all(
      `SELECT id, name, username, email, role, banned, created_at
       FROM users ORDER BY created_at DESC LIMIT 500`,
    ),
  }),
);

admin.patch("/users/:id", adminOnly, async (c) => {
  const x = await body(
    c,
    z.object({
      role: z.enum(["reader", "author", "editor", "admin"]),
      banned: z.boolean(),
    }),
  );
  if (c.req.param("id") === c.get("user").id) {
    throw fail(400, "You cannot change your own role");
  }
  await run("UPDATE users SET role = ?, banned = ? WHERE id = ?", [
    x.role,
    x.banned ? 1 : 0,
    c.req.param("id"),
  ]);
  if (x.banned) {
    await run("DELETE FROM sessions WHERE user_id = ?", [c.req.param("id")]);
  }
  return c.json({ ok: true });
});

const link = z.union([z.literal(""), z.url({ protocol: /^https?$/ })]);

admin.get("/settings", adminOnly, async (c) =>
  c.json({ settings: await getSettings() }),
);

admin.put("/settings", adminOnly, async (c) => {
  const x = await body(
    c,
    z.object({
      name: z.string().trim().min(2).max(40),
      tagline: z.string().max(120),
      description: z.string().max(300),
      announcement: z.string().max(200),
      issueLabel: z.string().max(40),
      footerNote: z.string().max(200),
      social: z
        .array(z.object({ platform: z.string().max(20), url: z.url({ protocol: /^https?$/ }) }))
        .max(8),
      adImage: z.string().max(500).regex(/^(https?:\/\/|\/api\/media\/|$)/),
      adLink: link,
      showTicker: z.boolean(),
      showNewsletter: z.boolean(),
      allowRegistration: z.boolean(),
      allowGuestComments: z.boolean(),
      moderateComments: z.boolean(),
    }),
  );
  await run(
    `INSERT INTO settings VALUES ('site', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [JSON.stringify(x)],
  );
  return c.json({ ok: true });
});

export default admin;
