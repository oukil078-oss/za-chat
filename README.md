# Za-Chat

> A premium, privacy-first real-time messaging platform — direct messages, private groups, voice notes, camera capture, and file sharing, built on a mutual-approval contact graph.

Za-Chat is a full-stack, production-oriented chat product. Two users can only message each other once **both** sides accept the connection — privacy is a first-class product principle, not an afterthought.

This repository is a **monorepo**:

```
za-chat/
├─ apps/
│  ├─ api/   → Express + Socket.IO + Prisma (PostgreSQL) backend
│  └─ web/   → Next.js + TypeScript + Tailwind frontend
└─ README.md
```

## Status / Build Milestones

This project is being built milestone by milestone. Current progress:

- [x] **M1** — Monorepo, Prisma schema (18 models), backend foundation, full auth (signup/login by email·phone·username, JWT access + refresh, forgot/reset password)
- [ ] **M2** — Contact & mutual-invite system, conversations, REST message history
- [ ] **M3** — Socket.IO realtime core (presence, typing, delivery/read receipts), groups
- [ ] **M4** — Media / voice / camera uploads, notifications, settings
- [ ] **M5** — Frontend: design system, landing, auth screens, chat workspace, all app screens
- [ ] **M6** — Seed data, deployment config, live URLs

## Tech Stack

**Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, Socket.IO client, React Hook Form + Zod
**Backend:** Node.js, Express, Socket.IO, Prisma ORM, JWT auth, Zod validation, Helmet, rate limiting
**Database:** PostgreSQL (Prisma migrations + seed)
**Storage:** Local disk in dev, S3-compatible strategy in prod
**Deploy:** Frontend → Vercel · Backend → Render · DB → managed PostgreSQL

## Local Setup

Prerequisites: Node 20+, a PostgreSQL database.

```bash
# 1. Backend
cd apps/api
cp .env.example .env        # fill in DATABASE_URL + secrets
npm install
npm run prisma:generate
npm run prisma:migrate      # creates tables
npm run seed                # demo users, contacts, chats
npm run dev                 # http://localhost:4000

# 2. Frontend
cd ../web
cp .env.example .env.local  # point NEXT_PUBLIC_API_URL at the backend
npm install
npm run dev                 # http://localhost:3000
```

## Environment Variables

See `apps/api/.env.example` and `apps/web/.env.example`. **No secrets are committed** to this repository — every secret is injected at runtime via the host platform's encrypted environment store.

## Security Notes

- Passwords hashed with bcrypt (cost 12).
- Short-lived JWT access tokens + rotating refresh tokens (hashed at rest).
- Rate limiting on all auth endpoints.
- Authorization checks on every chat/group/contact action (no IDOR).
- Strict file-type & size validation on uploads.
- **Chatting is impossible before mutual contact acceptance** — enforced at the data layer.

---

_Detailed deployment instructions and demo credentials are added in later milestones._
