# Blind Build

**Say it so they can build it.**

Blind Build is a two-player English speaking game where you only score if your partner actually understands you. Built for the **Agora Edtech Sprint (HCM)**.

> Status: **M0 complete** — monorepo skeleton and frozen `contract-v1` are in place. Gameplay lanes are ready to start.

## Quickstart

```bash
npm install
cp .env.example .env
npm run dev
```

- Client dev server: `http://localhost:5173` (proxies `/api` and `/socket.io` to the server)
- Server health check: `http://localhost:3000/api/health`

## Scripts

- `npm run dev` — build `@bb/shared`, then run server (`tsx watch`) and client (`vite`) together
- `npm run build` — build `shared`, `server`, and `client`
- `npm start` — run production server (serves `client/dist`)
- `npm run check` — typecheck, ESLint, and unit tests
- `npm run e2e` — Playwright end-to-end tests (Lane F)
- `npm run seed:demo` — seed demo teacher class data (Lane E)

## Docs

- Master build brief: [`docs/BUILD_BRIEF.md`](docs/BUILD_BRIEF.md)
- Lane prompts: [`docs/prompts/LANES.md`](docs/prompts/LANES.md)
- Decision log: [`docs/DECISIONS.md`](docs/DECISIONS.md)
- Handoff & contract requests: [`docs/HANDOFF.md`](docs/HANDOFF.md)
- Playtests: [`docs/PLAYTESTS.md`](docs/PLAYTESTS.md)
