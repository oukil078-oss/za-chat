<div align="center">

# Za-Chat

**A premium, privacy-first real-time messaging platform.**
Direct messages · private groups · voice notes · camera capture · file sharing — built on a mutual-approval contact graph.

[Live App](https://za-chat-web.vercel.app) · [API](https://za-chat-api.onrender.com/api/health)

</div>

---

## ✨ What makes Za-Chat different

Most messengers let strangers reach you instantly. Za-Chat doesn't. **Two people can only message each other once both sides accept the connection** — privacy is enforced at the data layer, not just the UI.

## Demo credentials

Any of email / phone / username works as the login identifier.

| Field | Value |
|---|---|
| **username** | `demo` |
| email | `demo@za-chat.app` |
| phone | `+213700000000` |
| **password** | `password123` |

Other seeded users (same password): `maya`, `leo`, `sara`, `omar`, `nina`.
The `demo` account starts with live conversations, an unread group, a pending incoming request, and a notification.

## Features

**Auth & identity**
- Sign up with email + phone + username (each unique), bcrypt-hashed passwords
- Log in with **email, phone, OR username** + password
- Short-lived JWT access tokens + rotating refresh tokens (hashed at rest, reuse detection)
- Forgot / reset password (invalidates all sessions on change)

**Contacts (mutual approval)**
- Search users by email, phone, or username (privacy-aware results)
- Send / accept / reject / cancel contact requests
- Auto-accept on reciprocal request, duplicate & self-add prevention
- Block / unblock, remove contact
- **Chatting is impossible before mutual acceptance** (enforced server-side)

**Real-time chat** (Socket.IO)
- Instant 1:1 and group messaging with optimistic UI + server acks
- Typing indicators, online/offline presence, last seen
- Delivered & read receipts, unread counters
- Reactions, replies, copy, edit, delete-for-me / delete-for-everyone
- Pin, archive, mute per-conversation; reconnection handling

**Groups / channels**
- Create groups, owner/admin/member roles, announcement-only mode
- Add/remove members, promote/demote, leave (with ownership transfer), delete
- System messages for membership changes, invite links

**Media**
- Image, file & voice uploads with type + size validation
- In-chat image preview + lightbox, file download cards
- **Voice recording** with live timer & waveform playback
- **Camera capture** straight from device
- Per-conversation media gallery

**More**
- Global search (messages, groups, contacts)
- Notifications center + preferences
- Dark / light themes, polished mobile-first responsive UI
- Premium landing page

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS, Framer Motion, Zustand, Socket.IO client |
| Backend | Node.js, Express, Socket.IO, Prisma ORM, Zod, Helmet, JWT, bcrypt, rate limiting |
| Database | PostgreSQL (18-model relational schema, migrations + seed) |
| Storage | Local disk in dev; S3-compatible strategy in prod |
| Deploy | Frontend → **Vercel** · Backend → **Render** · DB → **Supabase Postgres** |

## Monorepo layout

```
za-chat/
├─ apps/
│  ├─ api/                  Express + Socket.IO + Prisma backend
│  │  ├─ prisma/            schema.prisma · migrations · seed.ts
│  │  └─ src/
│  │     ├─ config/         env loading & validation
│  │     ├─ lib/            prisma, jwt, password, errors, relations
│  │     ├─ middleware/     auth, validate, rateLimit, error
│  │     ├─ modules/        auth · users · contacts · conversations ·
│  │     │                  messages · groups · uploads · notifications ·
│  │     │                  settings · search
│  │     └─ sockets/        realtime gateway, presence, io helpers
│  └─ web/                  Next.js frontend
│     └─ src/
│        ├─ app/            landing, auth, /app workspace + pages
│        ├─ components/     ui, app (chat), landing, auth
│        ├─ lib/            api client, socket, types, utils
│        └─ store/          auth & chat (Zustand)
└─ render.yaml              Render blueprint
```

## Local setup

Prerequisites: Node 20+, a PostgreSQL database.

```bash
# 1) Backend
cd apps/api
cp .env.example .env             # set DATABASE_URL + JWT secrets
npm install
npm run prisma:generate
npm run prisma:migrate           # create tables
npm run seed                     # demo users, chats, groups
npm run dev                      # http://localhost:4000

# 2) Frontend (new terminal)
cd apps/web
cp .env.example .env.local       # NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                      # http://localhost:3000
```

## Environment variables

**API** (`apps/api/.env`)

| Var | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | token signing secrets (`openssl rand -base64 48`) |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL` | e.g. `15m` / `30d` |
| `CORS_ORIGINS` | comma-separated allowed web origins |
| `PUBLIC_API_URL` | public base URL of the API (for media links) |
| `MAX_UPLOAD_MB` | max upload size (default 25) |
| `PORT` | server port |

**Web** (`apps/web/.env.local`)

| Var | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | base URL of the API |

> **No secrets are committed.** All secrets are injected via the host platform's encrypted env store.

## Migrations & seeding

```bash
npm run prisma:migrate     # dev: create + apply a migration
npm run prisma:deploy      # prod: apply existing migrations
npm run seed               # populate realistic demo data
npm run prisma:studio      # browse the DB
```

## Deployment summary

- **Backend (Render):** root `apps/api`, build `npm install --include=dev && npx prisma generate && npm run build`, start `npx prisma migrate deploy && node dist/server.js`, health check `/api/health`. Secrets set in the Render dashboard.
- **Frontend (Vercel):** root `apps/web`, framework Next.js, env `NEXT_PUBLIC_API_URL` → the Render URL.
- **Database (Supabase):** connect via the IPv4 session pooler; `prisma migrate deploy` runs on each backend boot.

## Architecture notes

- **Single emit path:** REST controllers and the socket gateway broadcast through the same `sockets/io` helpers, so realtime stays consistent regardless of how an action was triggered.
- **Conversation integrity:** every DM has a deterministic `directKey` (sorted user ids) guaranteeing exactly one conversation per pair.
- **Authorization everywhere:** membership and role checks guard every conversation, message, group, and media action — no IDOR.
- **Optimistic UI with reconciliation:** messages send with a `clientId`; the server ack swaps the optimistic bubble for the persisted record, or flags it failed.
- **Presence:** in-memory per-instance tracker broadcasts ONLINE/OFFLINE to users who share a conversation. For multi-instance scale, layer the Socket.IO Redis adapter (documented hook in `sockets/presence.ts`).

## Security

- bcrypt (cost 12) password hashing
- Rotating refresh tokens, hashed at rest, with reuse detection
- Rate limiting on auth + general API
- Zod validation on every input
- Helmet headers, CORS allow-list, httpOnly refresh cookie
- Strict upload MIME + size validation

## Known notes

- The free Render tier sleeps after inactivity; the first request after idle may take ~30–60s to wake.
- A build-time-only transitive `postcss` advisory exists inside Next 15's internals; it carries no runtime impact and is not patchable without downgrading Next.

---

© Za-Chat — crafted as a full product, not a demo.
