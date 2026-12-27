import { Hono } from "hono";
import { z } from "zod";
import { currentUser } from "../auth.js";
import { findPosts, getSettings, live } from "../content.js";
import { all, now, one, run, uid } from "../db.js";
import { body, fail, limit, requireRole, voterId, type Env } from "../http.js";
import { reactionSet } from "./public.js";

const reader = new Hono<Env>();

const livePost = async (id: string) => {
  const post = await one(
    `SELECT id, allow_comments FROM posts
     WHERE id = ? AND status = 'published' AND published_at <= ?`,
    [id, now()],
  );
  if (!post) throw fail(404, "Story not found");
  return post;
};

// ============================================
// ENGAGEMENT
// ============================================
reader.post("/posts/:id/view", async (c) => {
  await limit(c, `view:${c.req.param("id")}`, 1, 1800).then(
    () =>
      run("UPDATE posts SET views = views + 1 WHERE id = ?", [
        c.req.param("id"),
      ]),
    () => 0,
  );
  return c.json({ ok: true });
});

reader.post("/posts/:id/react", async (c) => {
  await limit(c, "react", 60, 600);
  const input = await body(
    c,
    z.object({
      reaction: z.enum(reactionSet.map((r) => r.id) as [string, ...string[]]),
      active: z.boolean(),
    }),
  );
  await livePost(c.req.param("id"));

  const args = [c.req.param("id"), await voterId(c), input.reaction];
  await run(
    input.active
      ? "INSERT OR IGNORE INTO reactions VALUES (?, ?, ?)"
      : "DELETE FROM reactions WHERE post_id = ? AND voter = ? AND reaction = ?",
    args,
  );
  return c.json({ ok: true });
});

reader.post("/posts/:id/comments", async (c) => {
  await limit(c, "comment", 6, 300);
  const settings = await getSettings();
  const user = await currentUser(c);
  if (!user && !settings.allowGuestComments) {
    throw fail(401, "Sign in to comment");
  }

  const input = await body(
    c,
    z.object({
      body: z.string().trim().min(3).max(1000),
      name: z.string().trim().max(60).default(""),
      parentId: z.string().optional(),
    }),
  );
  if (!user && input.name.length < 2) throw fail(400, "Please add your name");

  const post = await livePost(c.req.param("id"));
  if (!post.allow_comments) throw fail(403, "Comments are closed");

  if (input.parentId) {
    const parent = await one(
      "SELECT id FROM comments WHERE id = ? AND post_id = ?",
      [input.parentId, String(post.id)],
    );
    if (!parent) throw fail(400, "That comment no longer exists");
  }

  const trusted = user && user.role !== "reader";
  const status = settings.moderateComments && !trusted ? "pending" : "approved";
  const id = uid();

  await run("INSERT INTO comments VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
    id,
    String(post.id),
    user?.id ?? null,
    user ? "" : input.name,
    input.body,
    input.parentId ?? null,
    status,
    now(),
  ]);

  return c.json({ id, status });
});

reader.post("/comments/:id/like", async (c) => {
  await limit(c, "like", 60, 600);
  const input = await body(c, z.object({ liked: z.boolean() }));
  await run(
    input.liked
      ? "INSERT OR IGNORE INTO comment_likes VALUES (?, ?)"
      : "DELETE FROM comment_likes WHERE comment_id = ? AND voter = ?",
    [c.req.param("id"), await voterId(c)],
  );
  return c.json({ ok: true });
});

reader.post("/newsletter", async (c) => {
  await limit(c, "newsletter", 5, 3600);
  const input = await body(c, z.object({ email: z.email() }));
  await run("INSERT OR IGNORE INTO subscribers VALUES (?, ?)", [
    input.email.toLowerCase(),
    now(),
  ]);
  return c.json({ ok: true });
});

reader.post("/contact", async (c) => {
  await limit(c, "contact", 4, 3600);
  const input = await body(
    c,
    z.object({
      name: z.string().trim().min(2).max(60),
      email: z.email(),
      subject: z.string().trim().min(2).max(120),
      body: z.string().trim().min(10).max(3000),
    }),
  );
  await run("INSERT INTO messages VALUES (?, ?, ?, ?, ?, 0, ?)", [
    uid(),
    input.name,
    input.email,
    input.subject,
    input.body,
    now(),
  ]);
  return c.json({ ok: true });
});

// ============================================
// LIBRARY
// ============================================
reader.post("/authors/:id/follow", requireRole("reader"), async (c) => {
  const input = await body(c, z.object({ following: z.boolean() }));
  await run(
    input.following
      ? "INSERT OR IGNORE INTO follows VALUES (?, ?)"
      : "DELETE FROM follows WHERE user_id = ? AND author_id = ?",
    [c.get("user").id, c.req.param("id")],
  );
  return c.json({ ok: true });
});

reader.put("/bookmarks/:postId", requireRole("reader"), async (c) => {
  const input = await body(c, z.object({ saved: z.boolean() }));
  const args = [c.get("user").id, c.req.param("postId")];
  await run(
    input.saved
      ? "INSERT OR IGNORE INTO bookmarks VALUES (?, ?, ?)"
      : "DELETE FROM bookmarks WHERE user_id = ? AND post_id = ?",
    input.saved ? [...args, now()] : args,
  );
  return c.json({ ok: true });
});

reader.post("/clippings", requireRole("reader"), async (c) => {
  await limit(c, "clip", 60, 600);
  const input = await body(
    c,
    z.object({ postId: z.string(), quote: z.string().trim().min(3).max(500) }),
  );
  await livePost(input.postId);
  await run("INSERT INTO clippings VALUES (?, ?, ?, ?, ?)", [
    uid(),
    c.get("user").id,
    input.postId,
    input.quote,
    now(),
  ]);
  return c.json({ ok: true });
});

reader.delete("/clippings/:id", requireRole("reader"), async (c) => {
  await run("DELETE FROM clippings WHERE id = ? AND user_id = ?", [
    c.req.param("id"),
    c.get("user").id,
  ]);
  return c.json({ ok: true });
});

reader.get("/library", requireRole("reader"), async (c) => {
  const userId = c.get("user").id;
  const { sql, args } = live();

  const saved = await findPosts(
    `${sql} AND p.id IN (SELECT post_id FROM bookmarks WHERE user_id = ?)`,
    [...args, userId],
    undefined,
    60,
  );
  const following = await findPosts(
    `${sql} AND p.author_id IN (SELECT author_id FROM follows WHERE user_id = ?)`,
    [...args, userId],
    undefined,
    12,
  );
  const clippings = await all(
    `SELECT k.id, k.quote, p.slug, p.title FROM clippings k
     JOIN posts p ON p.id = k.post_id
     WHERE k.user_id = ? ORDER BY k.created_at DESC`,
    [userId],
  );

  return c.json({ saved, following, clippings });
});

export default reader;
