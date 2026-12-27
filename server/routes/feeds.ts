import { Hono, type Context } from "hono";
import { findPosts, getCategories, getSettings, live } from "../content.js";
import { one } from "../db.js";
import { fail, type Env } from "../http.js";

const feeds = new Hono<Env>();

// ============================================
// HELPERS
// ============================================
const escape = (value: string) =>
  value.replace(/[<>&'"]/g, (char) => `&#${char.charCodeAt(0)};`);

const origin = (c: Context) => {
  const host = c.req.header("x-forwarded-host") ?? c.req.header("host");
  const protocol = c.req.header("x-forwarded-proto") ?? "http";
  return `${protocol}://${host}`;
};

// ============================================
// FILES
// ============================================
feeds.get("/media/:id", async (c) => {
  const file = await one("SELECT mime, data FROM media WHERE id = ?", [
    c.req.param("id"),
  ]);
  if (!file) throw fail(404, "Image not found");

  return new Response(new Uint8Array(file.data as ArrayBuffer), {
    headers: {
      "Content-Type": String(file.mime),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

// ============================================
// FEEDS
// ============================================
feeds.get("/rss.xml", async (c) => {
  const settings = await getSettings();
  const { sql, args } = live();
  const posts = await findPosts(sql, args, undefined, 30);
  const base = origin(c);

  const items = posts
    .map(
      (p) => `<item><title>${escape(p.title)}</title>
<link>${base}/article/${p.slug}</link><guid>${base}/article/${p.slug}</guid>
<description>${escape(p.excerpt)}</description>
<pubDate>${new Date(p.publishedAt!).toUTCString()}</pubDate></item>`,
    )
    .join("");

  return c.body(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>
<title>${escape(settings.name)}</title><link>${base}</link>
<description>${escape(settings.description)}</description>${items}</channel></rss>`,
    200,
    { "Content-Type": "application/rss+xml; charset=utf-8" },
  );
});

feeds.get("/sitemap.xml", async (c) => {
  const { sql, args } = live();
  const posts = await findPosts(sql, args, undefined, 1000);
  const categories = await getCategories();
  const base = origin(c);
  const urls = [
    "/",
    "/latest",
    ...categories.map((x) => `/category/${x.slug}`),
    ...posts.map((p) => `/article/${p.slug}`),
  ];

  return c.body(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
      .map((u) => `<url><loc>${escape(base + u)}</loc></url>`)
      .join("")}</urlset>`,
    200,
    { "Content-Type": "application/xml; charset=utf-8" },
  );
});

export default feeds;
