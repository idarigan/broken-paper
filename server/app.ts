import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { db } from "./db.js";
import { schema } from "./schema.js";
import { seed } from "./seed.js";
import auth from "./routes/auth.js";
import pub from "./routes/public.js";
import reader from "./routes/reader.js";
import studio from "./routes/studio.js";
import admin from "./routes/admin.js";
import feeds from "./routes/feeds.js";

let ready: Promise<void> | null = null;

// Creates the tables and the first admin on the first request
const prepare = () => {
  ready ??= (async () => {
    await db().batch(schema, "write");
    await seed();
  })().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
};

const app = new Hono().basePath("/api");

app.use("*", async (c, next) => {
  const origin = c.req.header("origin");
  const host = c.req.header("x-forwarded-host") ?? c.req.header("host");
  if (c.req.method !== "GET" && origin && new URL(origin).host !== host) {
    return c.json({ error: "Cross-site request blocked" }, 403);
  }
  await prepare();
  await next();
});

app.route("/auth", auth);
app.route("/", pub);
app.route("/", reader);
app.route("/", feeds);
app.route("/studio", studio);
app.route("/admin", admin);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((error, c) => {
  if (error instanceof HTTPException) {
    return c.json({ error: error.message }, error.status);
  }
  console.error(error);
  return c.json({ error: "Something tore. Please try again." }, 500);
});

export default app;
