# 🌌 World of Paths — Family Tree

**Every family is a tree of light. Grow yours.**

World of Paths is a generational family-tree web app set in a glowing realm of sand, stars and aurora. Anyone can sign in with Google, plant their own family tree, and watch branches of light grow as members are added — ancestors at the trunk, each new generation branching further into the stars. Trees are shared with family through invite links: **view-only by default**, with editor/admin access granted only by the tree's admin.

🔗 **Live:** [worldofpaths.vercel.app](https://worldofpaths.vercel.app)

> Inspired by the concept of the Paths; all artwork is original and procedurally generated.

## ✨ Features

- **Interactive 3D world** — a real-time three.js realm: aurora sky, endless sand desert, a towering pillar of light, and family members as glowing orbs on branching paths of light. Drag to orbit, pinch/scroll to zoom, move your cursor over the sand to ripple waves and raise dust, tap a member to fly to them. A 2D view is included as a fallback.
- **Branches are earned** — an empty world is just a seed of light. Every member added grows exactly one new branch, so a young family is a young tree and a large family becomes a full canopy.
- **Grow your family** — add children, spouses, parents and siblings; edit or remove members, with confirmation dialogs on every important action and a type-to-confirm + slide-to-delete flow for deleting a whole tree.
- **Sharing with roles** — invite links (viewer / editor / admin) expire in 7 days and can be locked to a single email address. Roles are enforced server-side on every read and mutation.
- **Public stats** — the homepage shows live aggregate counts (trees created, members across all trees, people growing their Paths). Totals only — never names or private trees.
- **Private by default** — only invited family can enter your world.

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router, TypeScript) |
| Styling | Tailwind CSS + shadcn-style components |
| 3D | three.js (procedural shaders, particles, raycasting) |
| Auth | Auth.js (NextAuth v5) with Google provider |
| Database | PostgreSQL via Prisma 6 |
| Hosting | Vercel |

## 👥 Roles

| Role | Permissions |
|---|---|
| 👑 OWNER | Everything, including deleting the tree |
| 🛡️ ADMIN | Invite people, change roles, edit members |
| ✏️ EDITOR | Add / edit / remove family members |
| 👀 VIEWER | Explore the tree, change nothing |

## 🚀 Setup Guide

### Prerequisites

- Node.js 18+ and npm
- A PostgreSQL database (free tiers work: [Neon](https://neon.tech) or [Supabase](https://supabase.com))
- A Google account for OAuth credentials

### 1. Clone and install

```bash
git clone https://github.com/Darkrove/paths-family-tree.git
cd paths-family-tree
npm install
```

### 2. Create a database

Create a PostgreSQL database on Neon or Supabase and copy its connection string:

```
postgresql://user:password@host/dbname?sslmode=require
```

### 3. Create Google OAuth credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com) → **APIs & Services → Credentials**
2. **Create Credentials → OAuth client ID → Web application**
3. Add authorised redirect URIs:
   - `http://localhost:3000/api/auth/callback/google` (local development)
   - `https://YOUR-DOMAIN/api/auth/callback/google` (production)
4. Copy the **Client ID** and **Client Secret**

### 4. Configure environment variables

```bash
cp .env.example .env
```

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string from step 2 |
| `AUTH_GOOGLE_ID` | Google OAuth Client ID |
| `AUTH_GOOGLE_SECRET` | Google OAuth Client Secret |
| `AUTH_SECRET` | Random secret — generate with `npx auth secret` or `openssl rand -base64 32` |
| `AUTH_URL` | App URL, e.g. `http://localhost:3000` locally, your domain in production |

> ⚠️ Never commit your `.env` file or share these values publicly.

### 5. Set up the database and run locally

```bash
npx prisma migrate dev --name init   # create tables
npm run dev                          # start dev server
```

Open [http://localhost:3000](http://localhost:3000), sign in with Google, and plant your first tree.

Optional demo data (sign in once first, so your user exists):

```bash
SEED_OWNER_EMAIL=you@example.com npm run db:seed
```

### 6. Deploy to Vercel

1. Import the GitHub repository in [Vercel](https://vercel.com/new)
2. Add the same environment variables from step 4, with `AUTH_URL` set to your Vercel URL (e.g. `https://worldofpaths.vercel.app`)
3. Keep the default build command (`npm run build` — it runs `prisma generate` automatically)
4. Add your production redirect URI in Google Cloud Console (step 3)
5. Run migrations against the production database once:

```bash
DATABASE_URL="<production-connection-string>" npx prisma migrate deploy
```

Every push to `main` then auto-deploys.

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Generate Prisma client and build for production |
| `npm start` | Start the production server |
| `npm run db:migrate` | Create/apply a development migration |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:seed` | Seed optional demo data |

## 🔐 Privacy

Trees are private: every read and mutation checks the user's tree role on the server. Public statistics are aggregate counts only and never expose names, trees, or member details.

## 🤝 Contributing

Issues and pull requests are welcome. Please keep the experience magical — this project prioritises how growing a family *feels*, not just feature count.
