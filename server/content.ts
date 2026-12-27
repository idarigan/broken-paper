import sanitizeHtml from "sanitize-html";
import type { InValue } from "@libsql/client";
import { all, now, one, run, uid, type Row } from "./db.js";
import type {
  Category,
  Post,
  PostSummary,
  SiteSettings,
} from "../shared/types.js";

// ============================================
// TEXT
// ============================================
export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90) || uid().slice(0, 8);

export const uniqueSlug = async (
  table: "posts" | "categories" | "pages" | "tags",
  wanted: string,
  ignoreId = "",
) => {
  const base = slugify(wanted);
  let slug = base;
  for (let n = 2; ; n++) {
    const clash = await one(
      `SELECT id FROM ${table} WHERE slug = ? AND id != ?`,
      [slug, ignoreId],
    );
    if (!clash) return slug;
    slug = `${base}-${n}`;
  }
};

export const clean = (html: string) =>
  sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "hr", "h2", "h3", "h4", "strong", "em", "u", "s", "a",
      "ul", "ol", "li", "blockquote", "code", "pre", "img", "figure",
      "figcaption",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title"],
      code: ["class"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
    },
  });

export const readMinutes = (html: string) => {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean);
  return Math.max(1, Math.round(words.length / 220));
};

// ============================================
// POSTS
// ============================================
const columns = `
  p.id, p.slug, p.title, p.excerpt, p.cover, p.status, p.format, p.featured,
  p.breaking, p.editors_pick, p.views, p.read_minutes, p.review_score,
  p.published_at, p.updated_at,
  c.name AS category_name, c.slug AS category_slug, c.color AS category_color,
  u.id AS author_id, u.name AS author_name, u.username AS author_username,
  u.avatar AS author_avatar,
  (SELECT COUNT(*) FROM comments m
    WHERE m.post_id = p.id AND m.status = 'approved') AS comment_count`;

const joins = `
  FROM posts p
  JOIN users u ON u.id = p.author_id
  LEFT JOIN categories c ON c.id = p.category_id`;

export const toSummary = (row: Row): PostSummary => ({
  id: String(row.id),
  slug: String(row.slug),
  title: String(row.title),
  excerpt: String(row.excerpt),
  cover: String(row.cover),
  status: row.status as PostSummary["status"],
  format: row.format as PostSummary["format"],
  featured: Boolean(row.featured),
  breaking: Boolean(row.breaking),
  editorsPick: Boolean(row.editors_pick),
  views: Number(row.views),
  readMinutes: Number(row.read_minutes),
  reviewScore: row.review_score === null ? null : Number(row.review_score),
  publishedAt: row.published_at ? String(row.published_at) : null,
  updatedAt: String(row.updated_at),
  category: row.category_name
    ? {
        name: String(row.category_name),
        slug: String(row.category_slug),
        color: String(row.category_color),
      }
    : null,
  author: {
    id: String(row.author_id),
    name: String(row.author_name),
    username: String(row.author_username),
    avatar: String(row.author_avatar),
  },
  comments: Number(row.comment_count),
});

// Scheduled posts stay hidden until their publish date
export const live = () => ({
  sql: "p.status = 'published' AND p.published_at <= ?",
  args: [now()] as InValue[],
});

export const findPosts = async (
  where: string,
  args: InValue[],
  order = "p.published_at DESC",
  limit = 12,
  offset = 0,
) => {
  const rows = await all(
    `SELECT ${columns} ${joins} WHERE ${where}
     ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...args, limit, offset],
  );
  return rows.map(toSummary);
};

export const countPosts = async (where: string, args: InValue[]) => {
  const row = await one(
    `SELECT COUNT(*) AS total ${joins} WHERE ${where}`,
    args,
  );
  return Number(row?.total ?? 0);
};

export const fullPost = async (
  where: string,
  args: InValue[],
): Promise<Post | null> => {
  const row = await one(
    `SELECT ${columns}, p.content, p.category_id, p.video_url, p.gallery,
       p.review_pros, p.review_cons, p.allow_comments, p.seo_title,
       p.seo_description
     ${joins} WHERE ${where}`,
    args,
  );
  if (!row) return null;

  const tags = await all(
    `SELECT t.name, t.slug FROM post_tags pt JOIN tags t ON t.id = pt.tag_id
     WHERE pt.post_id = ? ORDER BY t.name`,
    [String(row.id)],
  );

  return {
    ...toSummary(row),
    content: String(row.content),
    categoryId: String(row.category_id),
    videoUrl: String(row.video_url),
    gallery: JSON.parse(String(row.gallery)) as string[],
    reviewPros: String(row.review_pros),
    reviewCons: String(row.review_cons),
    allowComments: Boolean(row.allow_comments),
    seoTitle: String(row.seo_title),
    seoDescription: String(row.seo_description),
    tags: tags.map((t) => ({ name: String(t.name), slug: String(t.slug) })),
  };
};

export const setTags = async (postId: string, names: string[]) => {
  await run("DELETE FROM post_tags WHERE post_id = ?", [postId]);

  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    const slug = slugify(name);
    await run("INSERT OR IGNORE INTO tags VALUES (?, ?, ?)", [uid(), name, slug]);
    await run(
      `INSERT OR IGNORE INTO post_tags
       SELECT ?, id FROM tags WHERE slug = ?`,
      [postId, slug],
    );
  }
};

// ============================================
// SITE
// ============================================
export const defaultSettings: SiteSettings = {
  name: "Broken Paper",
  tagline: "Stories with torn edges",
  description: "A magazine about culture, technology and the ways we live.",
  announcement: "",
  issueLabel: "Issue No. 01",
  footerNote: "Printed on pixels. Torn by hand.",
  social: [
    { platform: "instagram", url: "https://instagram.com" },
    { platform: "x", url: "https://x.com" },
    { platform: "telegram", url: "https://telegram.org" },
  ],
  adImage: "",
  adLink: "",
  showTicker: true,
  showNewsletter: true,
  allowRegistration: true,
  allowGuestComments: true,
  moderateComments: true,
};

export const getSettings = async (): Promise<SiteSettings> => {
  const row = await one("SELECT value FROM settings WHERE key = 'site'");
  return { ...defaultSettings, ...(row ? JSON.parse(String(row.value)) : {}) };
};

export const getCategories = async (): Promise<Category[]> => {
  const rows = await all(
    `SELECT c.*, (SELECT COUNT(*) FROM posts p
       WHERE p.category_id = c.id AND p.status = 'published'
       AND p.published_at <= ?) AS total
     FROM categories c ORDER BY c.position, c.name`,
    [now()],
  );
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description),
    color: String(row.color),
    position: Number(row.position),
    onHome: Boolean(row.on_home),
    layout: row.layout as Category["layout"],
    posts: Number(row.total),
  }));
};
