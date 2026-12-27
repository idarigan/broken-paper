import type { InStatement } from "@libsql/client";
import { hashPassword } from "./auth.js";
import { db, now, one, uid } from "./db.js";
import { slugify, readMinutes } from "./content.js";

// ============================================
// SAMPLE CONTENT
// ============================================
const categories = [
  ["culture", "Culture", "#ff5a36", "lead", "Art, film, books and the noise around them."],
  ["technology", "Technology", "#3fb8af", "grid", "Tools that change how we think."],
  ["life", "Life", "#e8b931", "list", "Slow notes on living well."],
  ["design", "Design", "#b56cff", "carousel", "Objects, type and interfaces."],
];

const stories = [
  ["culture", "The quiet return of the printed page", "Small presses are growing again, and their readers want things they can fold."],
  ["technology", "Interfaces that know when to stay silent", "The best software of the year asked for less of our attention."],
  ["design", "Why broken grids feel more honest", "A little disorder tells the eye that a person was here."],
  ["life", "A week without a single notification", "What happened to my mornings when the phone stopped calling."],
  ["culture", "Cinema is learning to whisper again", "A new wave of directors trusts silence more than spectacle."],
  ["technology", "The repair cafés fixing more than gadgets", "Soldering irons, coffee and neighbours who finally talk."],
  ["design", "Typography for tired eyes", "How generous spacing became an act of kindness."],
  ["life", "The art of walking nowhere", "Aimless routes turn out to be the most useful ones."],
  ["culture", "Archives that refuse to disappear", "Volunteers are saving the small web one page at a time."],
  ["technology", "Small databases, big ambitions", "Putting data close to readers changes how publications are built."],
  ["design", "Paper as an interface", "Folds, tears and margins still teach screens a lot."],
  ["life", "Cooking from the back of the cupboard", "Constraint is the most underrated ingredient."],
];

const article = (lead: string) => `
<p>${lead} This is a sample story, placed here so the magazine has something to show on its first day. Edit or delete it from the studio.</p>
<h2>The first tear</h2>
<p>Every good story starts where the clean version stops. We look for the rough edge, the place where a neat explanation gives way and something more interesting shows through.</p>
<blockquote><p>A page does not need to be perfect to be worth keeping.</p></blockquote>
<h2>What the margins hold</h2>
<p>Margins are where readers argue back. They underline, they doubt, they draw small arrows. Select any sentence on this page while signed in and keep it as a clipping.</p>
<h3>A short list</h3>
<ul><li>Read slowly at least once a day.</li><li>Keep what surprises you.</li><li>Share the piece you disagree with.</li></ul>
<h2>Where it leaves us</h2>
<p>There is no tidy ending here, only an invitation to keep turning pages and to notice which ones you fold at the corner.</p>`;

const about = `<p>Broken Paper is an independent magazine about culture, technology, design and everyday life.</p><h2>Write for us</h2><p>Create an account and send us a message from the contact page. An editor can turn your account into an author account.</p>`;

// ============================================
// SEED
// ============================================
export const seed = async () => {
  if (await one("SELECT value FROM settings WHERE key = 'seeded'")) return;

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 8) return;

  const adminId = uid();
  const stamp = now();
  const categoryIds: Record<string, string> = {};
  const statements: InStatement[] = [
    { sql: "INSERT INTO settings VALUES ('seeded', ?)", args: [stamp] },
    {
      sql: `INSERT INTO users (id, email, username, name, password_hash, role, bio, created_at)
            VALUES (?, ?, 'editor', 'The Editor', ?, 'admin', ?, ?)`,
      args: [
        adminId,
        email,
        await hashPassword(password),
        "Keeper of the torn pages.",
        stamp,
      ],
    },
    {
      sql: "INSERT INTO pages VALUES (?, 'about', 'About', ?, 1, 1)",
      args: [uid(), about],
    },
  ];

  categories.forEach(([slug, name, color, layout, description], position) => {
    categoryIds[slug] = uid();
    statements.push({
      sql: "INSERT INTO categories VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
      args: [categoryIds[slug], name, slug, description, color, position, layout],
    });
  });

  stories.forEach(([category, title, excerpt], index) => {
    const content = article(excerpt);
    const date = new Date(Date.now() - index * 7_200_000).toISOString();
    statements.push({
      sql: `INSERT INTO posts (id, slug, title, excerpt, content, cover, category_id,
              author_id, status, featured, breaking, editors_pick, views,
              read_minutes, published_at, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        uid(),
        slugify(title),
        title,
        excerpt,
        content,
        `https://picsum.photos/seed/broken-${index + 3}/1400/900`,
        categoryIds[category],
        adminId,
        index < 4 ? 1 : 0,
        index < 3 ? 1 : 0,
        index % 4 === 1 ? 1 : 0,
        (12 - index) * 37,
        readMinutes(content),
        date,
        date,
        date,
      ],
    });
  });

  const pollId = uid();
  statements.push({
    sql: "INSERT INTO polls VALUES (?, ?, 1, ?)",
    args: [pollId, "How do you like to read?", stamp],
  });
  ["On paper", "On a phone", "On a big screen"].forEach((label, position) => {
    statements.push({
      sql: "INSERT INTO poll_options VALUES (?, ?, ?, ?)",
      args: [uid(), pollId, label, position],
    });
  });

  // A second cold start loses on the 'seeded' key and the whole batch rolls back
  await db()
    .batch(statements, "write")
    .catch(async (error) => {
      if (!(await one("SELECT value FROM settings WHERE key = 'seeded'"))) {
        throw error;
      }
    });
};
