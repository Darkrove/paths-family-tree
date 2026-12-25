# 🌌 The Paths — Family Tree

A generational family tree as a glowing world of Paths (Attack-on-Titan-inspired, original artwork only).
Anyone can sign in with Google, create their own family tree, grow branches as members are added, and
share with family — **view-only by default**, editor/admin only when the tree admin grants it.
The homepage shows public aggregate stats (trees created, total members, people) and explains how to
create and share.

## Stack
Next.js 14 (App Router, TypeScript) · Tailwind + shadcn-style theme/components · Auth.js (NextAuth v5 beta,
same as Famous Bag) with Google provider · Prisma 6 + PostgreSQL.

## Roles
| Role | Can |
|---|---|
| 👑 OWNER | Everything, incl. delete tree |
| 🛡️ ADMIN | Invite people, change roles, edit members |
| ✏️ EDITOR | Add / edit / remove family members |
| 👀 VIEWER | Explore the tree, change nothing |

Invite links (viewer/editor/admin) expire in 7 days and can be locked to one email.

## Setup (Metro's steps)
1. **Database (free):** create a Postgres DB on [Neon](https://neon.tech) or [Supabase](https://supabase.com), copy the connection string → `DATABASE_URL`.
2. **Google sign-in:** [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials →
   Create OAuth client ID (Web). Authorised redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://YOUR-VERCEL-DOMAIN/api/auth/callback/google`
   Copy Client ID/Secret → `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.
3. **Env:** copy `.env.example` to `.env`, fill values. `AUTH_SECRET`: run `npx auth secret` or `openssl rand -base64 32`.
4. **Install & migrate:**
   ```bash
   npm install
   npx prisma migrate dev --name init
   npm run dev
   ```
5. **Deploy (Vercel):** import the GitHub repo, add the same env vars (`AUTH_URL` = your Vercel URL),
   build command stays `npm run build`. Then run migrations against production once:
   `DATABASE_URL="<prod-url>" npx prisma migrate deploy`
6. Optional demo data: sign in once, then `SEED_OWNER_EMAIL=you@example.com npm run db:seed`.

## Privacy
Trees are private: every read/mutation checks tree role server-side. Public stats are aggregate counts only.
