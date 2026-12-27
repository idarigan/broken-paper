import { Hono } from "hono";
import type { InValue } from "@libsql/client";
import { currentUser } from "../auth.js";
import {
  countPosts,
  findPosts,
  fullPost,
  getCategories,
  getSettings,
  live,
} from "../content.js";
import { all, one, run } from "../db.js";
import { atLeast, fail, limit, voterId, type Env } from "../http.js";
import type { CommentNode, Poll } from "../../shared/types.js";

const pub = new Hono<Env>();

export const reactionSet = [
  { id: "love", emoji: "❤️" },
  { id: "clap", emoji: "👏" },
  { id: "think", emoji: "🤔" },
  { id: "fire", emoji: "🔥" },
];

// ============================================
// SITE AND HOME
// ============================================
pub.get("/site", async (c) => {
  const pages = await all(
    "SELECT slug, title FROM pages WHERE published = 1 AND in_footer = 1 ORDER BY title",
  );
  return c.json({
    settings: await getSettings(),
    categories: await getCategories(),
    pages: pages.map((p) => ({ slug: String(p.slug), title: String(p.title) })),
  });
});

pub.get("/home", async (c) => {
  const { sql, args } = live();
  const categories = (await getCategories()).filter((x) => x.onHome && x.posts);

  const [breaking, featured, latest, picks, videos] = await Promise.all([
    findPosts(`${sql} AND p.breaking = 1`, args, undefined, 6),
    findPosts(`${sql} AND p.featured = 1`, args, undefined, 5),
    findPosts(sql, args, undefined, 9),
    findPosts(`${sql} AND p.editors_pick = 1`, args, undefined, 6),
    findPosts(`${sql} AND p.format = 'video'`, args, undefined, 4),
  ]);

  const sections = await Promise.all(
    categories.map(async (category) => ({
      category,
      posts: await findPosts(
        `${sql} AND p.category_id = ?`,
        [...args, category.id],
        undefined,
        category.layout === "carousel" ? 8 : 5,
      ),
    })),
  );

  return c.json({ breaking, featured, latest, picks, videos, sections });
});

pub.get("/aside", async (c) => {
  const { sql, args } = live();
  const tags = await all(
    `SELECT t.id, t.name, t.slug, COUNT(*) AS total FROM tags t
     JOIN post_tags pt ON pt.tag_id = t.id
     JOIN posts p ON p.id = pt.post_id WHERE ${sql}
     GROUP BY t.id ORDER BY total DESC LIMIT 20`,
    args,
  );
  const comments = await all(
    `SELECT m.id, COALESCE(u.name, m.guest_name) AS name, m.body, p.slug, p.title
     FROM comments m JOIN posts p ON p.id = m.post_id
     LEFT JOIN users u ON u.id = m.user_id
     WHERE m.status = 'approved' AND ${sql}
     ORDER BY m.created_at DESC LIMIT 4`,
    args,
  );

  return c.json({
    popular: await findPosts(sql, args, "p.views DESC", 5),
    tags: tags.map((t) => ({ id: t.id, name: t.name, slug: t.slug, posts: Number(t.total) })),
    comments,
    poll: await activePoll(await voterId(c)),
  });
});

// ============================================
// POLLS
// ============================================
const activePoll = async (voter: string): Promise<Poll | null> => {
  const poll = await one(
    "SELECT * FROM polls WHERE active = 1 ORDER BY created_at DESC LIMIT 1",
  );
  if (!poll) return null;

  const options = await all(
    `SELECT o.id, o.label, (SELECT COUNT(*) FROM poll_votes v
       WHERE v.option_id = o.id) AS votes
     FROM poll_options o WHERE o.poll_id = ? ORDER BY o.position`,
    [String(poll.id)],
  );
  const vote = await one(
    "SELECT option_id FROM poll_votes WHERE poll_id = ? AND voter = ?",
    [String(poll.id), voter],
  );

  return {
    id: String(poll.id),
    question: String(poll.question),
    active: true,
    voted: vote ? String(vote.option_id) : null,
    options: options.map((o) => ({
      id: String(o.id),
      label: String(o.label),
      votes: Number(o.votes),
    })),
  };
};

pub.post("/polls/:option/vote", async (c) => {
  await limit(c, "vote", 20, 600);
  const option = await one(
    `SELECT o.id, o.poll_id FROM poll_options o JOIN polls p ON p.id = o.poll_id
     WHERE o.id = ? AND p.active = 1`,
    [c.req.param("option")],
  );
  if (!option) throw fail(404, "Poll not found");

  const voter = await voterId(c);
  await run("INSERT OR IGNORE INTO poll_votes VALUES (?, ?, ?)", [
    String(option.poll_id),
    voter,
    String(option.id),
  ]);
  return c.json({ poll: await activePoll(voter) });
});

// ============================================
// ARCHIVE
// ============================================
pub.get("/posts", async (c) => {
  const query = c.req.query();
  const base = live();
  const where = [base.sql];
  const args: InValue[] = [...base.args];

  if (query.category) {
    where.push("c.slug = ?");
    args.push(query.category);
  }
  if (query.author) {
    where.push("u.username = ?");
    args.push(query.author);
  }
  if (query.tag) {
    where.push(
      `EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id
         WHERE pt.post_id = p.id AND t.slug = ?)`,
    );
    args.push(query.tag);
  }
  if (query.q) {
    const term = `%${query.q.slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`;
    where.push(
      "(p.title LIKE ? ESCAPE '\\' OR p.excerpt LIKE ? ESCAPE '\\' OR p.content LIKE ? ESCAPE '\\')",
    );
    args.push(term, term, term);
  }

  const size = 9;
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  const order =
    query.sort === "popular" ? "p.views DESC" : "p.published_at DESC";
  const condition = where.join(" AND ");
  const total = await countPosts(condition, args);

  return c.json({
    items: await findPosts(condition, args, order, size, (page - 1) * size),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / size)),
  });
});

// ============================================
// ARTICLE
// ============================================
const commentTree = async (postId: string, voter: string) => {
  const rows = await all(
    `SELECT m.*, u.name AS user_name, u.avatar, u.role,
       (SELECT COUNT(*) FROM comment_likes l WHERE l.comment_id = m.id) AS likes,
       (SELECT COUNT(*) FROM comment_likes l
         WHERE l.comment_id = m.id AND l.voter = ?) AS liked
     FROM comments m LEFT JOIN users u ON u.id = m.user_id
     WHERE m.post_id = ? AND m.status = 'approved' ORDER BY m.created_at`,
    [voter, postId],
  );

  const nodes = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];

  for (const row of rows) {
    const node: CommentNode = {
      id: String(row.id),
      author: {
        name: String(row.user_name ?? row.guest_name),
        avatar: row.avatar ? String(row.avatar) : undefined,
        badge: row.role && row.role !== "reader" ? String(row.role) : undefined,
      },
      body: String(row.body),
      date: String(row.created_at),
      likes: Number(row.likes),
      liked: Boolean(row.liked),
      replies: [],
    };
    nodes.set(node.id, node);
    const parent = row.parent_id ? nodes.get(String(row.parent_id)) : null;
    (parent ? parent.replies : roots).push(node);
  }
  return roots;
};

pub.get("/posts/:slug", async (c) => {
  const user = await currentUser(c);
  const post = await fullPost("p.slug = ?", [c.req.param("slug")]);
  if (!post) throw fail(404, "Story not found");

  const isLive =
    post.status === "published" &&
    post.publishedAt! <= new Date().toISOString();
  const canPreview =
    atLeast(user, "editor") || (user && user.id === post.author.id);
  if (!isLive && !canPreview) throw fail(404, "Story not found");

  const { sql, args } = live();
  const voter = await voterId(c);
  const date = post.publishedAt ?? post.updatedAt;

  const author = await one(
    `SELECT u.*, 
       (SELECT COUNT(*) FROM posts p WHERE p.author_id = u.id AND p.status = 'published') AS posts,
       (SELECT COUNT(*) FROM follows f WHERE f.author_id = u.id) AS followers,
       (SELECT COUNT(*) FROM follows f WHERE f.author_id = u.id AND f.user_id = ?) AS following
     FROM users u WHERE u.id = ?`,
    [user?.id ?? "", post.author.id],
  );

  const counts = await all(
    `SELECT reaction, COUNT(*) AS total,
       SUM(CASE WHEN voter = ? THEN 1 ELSE 0 END) AS mine
     FROM reactions WHERE post_id = ? GROUP BY reaction`,
    [voter, post.id],
  );

  const [related, previous, next] = await Promise.all([
    findPosts(
      `${sql} AND p.id != ? AND p.category_id = ?`,
      [...args, post.id, post.categoryId],
      undefined,
      3,
    ),
    findPosts(`${sql} AND p.published_at < ?`, [...args, date], undefined, 1),
    findPosts(
      `${sql} AND p.published_at > ?`,
      [...args, date],
      "p.published_at ASC",
      1,
    ),
  ]);

  const bookmarked = user
    ? await one("SELECT 1 AS x FROM bookmarks WHERE user_id = ? AND post_id = ?", [
        user.id,
        post.id,
      ])
    : null;

  return c.json({
    post,
    author: {
      id: String(author!.id),
      username: String(author!.username),
      name: String(author!.name),
      role: author!.role,
      bio: String(author!.bio),
      avatar: String(author!.avatar),
      website: String(author!.website),
      posts: Number(author!.posts),
      followers: Number(author!.followers),
      following: Boolean(author!.following),
    },
    related,
    previous: previous[0] ?? null,
    next: next[0] ?? null,
    comments: await commentTree(post.id, voter),
    reactions: reactionSet.map((r) => {
      const found = counts.find((x) => x.reaction === r.id);
      return {
        ...r,
        count: Number(found?.total ?? 0),
        reacted: Number(found?.mine ?? 0) > 0,
      };
    }),
    bookmarked: Boolean(bookmarked),
  });
});

// ============================================
// AUTHORS AND PAGES
// ============================================
const authorSelect = `
  SELECT u.id, u.username, u.name, u.role, u.bio, u.avatar, u.website,
    (SELECT COUNT(*) FROM posts p WHERE p.author_id = u.id AND p.status = 'published') AS posts,
    (SELECT COUNT(*) FROM follows f WHERE f.author_id = u.id) AS followers
  FROM users u WHERE u.banned = 0 AND u.role != 'reader'`;

pub.get("/authors", async (c) =>
  c.json({ authors: await all(`${authorSelect} ORDER BY posts DESC`) }),
);

pub.get("/authors/:username", async (c) => {
  const author = await one(`${authorSelect} AND u.username = ?`, [
    c.req.param("username"),
  ]);
  if (!author) throw fail(404, "Author not found");

  const user = await currentUser(c);
  const following = user
    ? await one("SELECT 1 AS x FROM follows WHERE user_id = ? AND author_id = ?", [
        user.id,
        String(author.id),
      ])
    : null;

  return c.json({ author: { ...author, following: Boolean(following) } });
});

pub.get("/pages/:slug", async (c) => {
  const page = await one(
    "SELECT slug, title, content FROM pages WHERE slug = ? AND published = 1",
    [c.req.param("slug")],
  );
  if (!page) throw fail(404, "Page not found");
  return c.json({ page });
});

export default pub;
