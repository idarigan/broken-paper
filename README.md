# Broken Paper

A full magazine with a CMS, built with [Dara UI](https://github.com/idarigan/dara-ui), React, TypeScript, Vite, Hono and Turso.

## Run it

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173 and sign in with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.
The database tables, the admin account and the sample stories are created on the first visit.

## Deploy on Vercel

Set these environment variables, then deploy:

| Name                 | Value                              |
| -------------------- | ---------------------------------- |
| `TURSO_DATABASE_URL` | `libsql://...` from Turso          |
| `TURSO_AUTH_TOKEN`   | the database token from Turso      |
| `ADMIN_EMAIL`        | your email                         |
| `ADMIN_PASSWORD`     | a long password, 8 characters min  |

## Roles

| Role   | Can do                                             |
| ------ | -------------------------------------------------- |
| reader | comment, react, save, clip, follow                 |
| author | write stories and submit them for review           |
| editor | publish, schedule, moderate, manage sections       |
| admin  | everything, including people and site settings     |

## Folders

```
api/      Vercel entry point
server/   backend (routes, database, auth)
shared/   types used by both sides
src/      frontend
```
