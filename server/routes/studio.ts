import { Hono } from "hono";
import { z } from "zod";
import type { InValue } from "@libsql/client";
import {
  clean,
  countPosts,
  findPosts,
  fullPost,
  getCategories,
  readMinutes,
  setTags,
  uniqueSlug,
} from "../content.js";
import { all, now, one, run, uid } from "../db.js";
import { atLeast, body, fail, limit, requireRole, type Env } from "../http.js";

const studio = new Hono<Env>();
studio.use("*", requireRole("author"));

const image = z.string().max(500).regex(/^(https?:\/\/|\/api\/media\/|$)/);

const postShape = z.object({
  title: z.string().trim().min(3).max(180),
  slug: z.string().max(100).default(""),
  excerpt: z.string().max(400).default(""),
  content: z.string().max(400_000).default(""),
  cover: image.default(""),
  categoryId: z.string().default(""),
  status: z.enum(["draft", "pending", "published"]),
  format: z.enum(["standard", "video", "gallery", "review"]),
  videoUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]).default(""),
  gallery: z.array(image).max(30).default([]),
  reviewScore: z.number().min(0).max(10).nullable().default(null),
  reviewPros: z.string().max(1000).default(""),
  reviewCons: z.string().max(1000).default(""),
  featured: z.boolean().default(false),
  breaking: z.boolean().default(false),
  editorsPick: z.boolean().default(false),
  allowComments: z.boolean().default(true),
  seoTitle: z.string().max(180).default(""),
  seoDescription: z.string().max(300).default(""),
  publishedAt: z.iso.datetime().nullable().default(null),
  tags: z.array(z.string().max(40)).max(12).default([]),
});

// ============================================
// POSTS
// ============================================
studio.get("/categories", async (c) =>
  c.json({ categories: await getCategories() }),
);

studio.get("/posts", async (c) => {
  const user = c.get("user");
  const query = c.req.query();
  const where = ["1 = 1"];
  const args: InValue[] = [];

  if (!atLeast(user, "editor") || query.mine) {
    where.push("p.author_id = ?");
    args.push(user.id);
  }
  if (query.status) {
    where.push("p.status = ?");
    args.push(query.status);
  }
  if (query.q) {
    where.push("p.title LIKE ?");
    args.push(`%${query.q}%`);
  }

  const size = 15;
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  const condition = where.join(" AND ");
  const total = await countPosts(condition, args);

  return c.json({
    items: await findPosts(condition, args, "p.updated_at DESC", size, (page - 1) * size),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / size)),
  });
});

const ownPost = async (id: string, userId: string, editor: boolean) => {
  const post = await fullPost("p.id = ?", [id]);
  if (!post || (!editor && post.author.id !== userId)) {
    throw fail(404, "Story not found");
  }
  return post;
};

studio.get("/posts/:id", async (c) => {
  const user = c.get("user");
  return c.json({
    post: await ownPost(c.req.param("id"), user.id, atLeast(user, "editor")),
  });
});

const save = async (
  id: string | null,
  input: z.infer<typeof postShape>,
  userId: string,
  editor: boolean,
) => {
  const existing = id ? await ownPost(id, userId, editor) : null;
  const postId = existing?.id ?? uid();

  // Authors can only submit for review, editors publish
  const status =
    !editor && input.status === "published" ? "pending" : input.status;
  const flags = editor
    ? [input.featured, input.breaking, input.editorsPick]
    : [existing?.featured, existing?.breaking, existing?.editorsPick];

  const publishedAt =
    status === "published"
      ? ((editor ? input.publishedAt : null) ?? existing?.publishedAt ?? now())
      : (existing?.publishedAt ?? null);

  const content = clean(input.content);
  const slug = await uniqueSlug("posts", input.slug || input.title, postId);

  const values: InValue[] = [
    slug,
    input.title,
    input.excerpt,
    content,
    input.cover,
    input.categoryId,
    status,
    input.format,
    input.videoUrl,
    JSON.stringify(input.gallery),
    input.format === "review" ? input.reviewScore : null,
    input.reviewPros,
    input.reviewCons,
    ...flags.map((flag) => (flag ? 1 : 0)),
    input.allowComments ? 1 : 0,
    readMinutes(content),
    input.seoTitle,
    input.seoDescription,
    publishedAt,
    now(),
  ];
  const names = [
    "slug", "title", "excerpt", "content", "cover", "category_id", "status",
    "format", "video_url", "gallery", "review_score", "review_pros",
    "review_cons", "featured", "breaking", "editors_pick", "allow_comments",
    "read_minutes", "seo_title", "seo_description", "published_at", "updated_at",
  ];

  if (existing) {
    await run(
      `UPDATE posts SET ${names.map((n) => `${n} = ?`).join(", ")} WHERE id = ?`,
      [...values, postId],
    );
  } else {
    await run(
      `INSERT INTO posts (id, author_id, created_at, ${names.join(", ")})
       VALUES (?, ?, ?, ${names.map(() => "?").join(", ")})`,
      [postId, userId, now(), ...values],
    );
  }

  await setTags(postId, input.tags);
  return { id: postId, slug, status };
};

studio.post("/posts", async (c) => {
  const user = c.get("user");
  const input = await body(c, postShape);
  return c.json(await save(null, input, user.id, atLeast(user, "editor")));
});

studio.put("/posts/:id", async (c) => {
  const user = c.get("user");
  const input = await body(c, postShape);
  return c.json(
    await save(c.req.param("id"), input, user.id, atLeast(user, "editor")),
  );
});

studio.delete("/posts/:id", async (c) => {
  const user = c.get("user");
  const post = await ownPost(c.req.param("id"), user.id, atLeast(user, "editor"));
  for (const table of ["post_tags", "comments", "reactions", "bookmarks", "clippings"]) {
    await run(`DELETE FROM ${table} WHERE post_id = ?`, [post.id]);
  }
  await run("DELETE FROM posts WHERE id = ?", [post.id]);
  return c.json({ ok: true });
});

// ============================================
// MEDIA
// ============================================
const MAX_BYTES = 3 * 1024 * 1024;
const types = ["image/webp", "image/jpeg", "image/png", "image/gif"];

studio.get("/media", async (c) => {
  const user = c.get("user");
  const editor = atLeast(user, "editor");
  const rows = await all(
    `SELECT id, filename, size, created_at FROM media
     ${editor ? "" : "WHERE user_id = ?"} ORDER BY created_at DESC LIMIT 100`,
    editor ? [] : [user.id],
  );
  return c.json({
    media: rows.map((m) => ({
      id: String(m.id),
      filename: String(m.filename),
      size: Number(m.size),
      url: `/api/media/${m.id}`,
    })),
  });
});

studio.post("/media", async (c) => {
  await limit(c, "upload", 60, 3600);
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw fail(400, "Choose an image");
  if (!types.includes(file.type)) throw fail(400, "Only JPG, PNG, WEBP or GIF");
  if (file.size > MAX_BYTES) throw fail(413, "Images must be under 3 MB");

  const id = uid();
  await run("INSERT INTO media VALUES (?, ?, ?, ?, ?, ?, ?)", [
    id,
    c.get("user").id,
    file.name.slice(0, 120),
    file.type,
    file.size,
    new Uint8Array(await file.arrayBuffer()),
    now(),
  ]);
  return c.json({ id, url: `/api/media/${id}` });
});

studio.delete("/media/:id", async (c) => {
  const user = c.get("user");
  const file = await one("SELECT user_id FROM media WHERE id = ?", [c.req.param("id")]);
  if (!file || (!atLeast(user, "editor") && file.user_id !== user.id)) {
    throw fail(404, "Image not found");
  }
  await run("DELETE FROM media WHERE id = ?", [c.req.param("id")]);
  return c.json({ ok: true });
});

export default studio;
