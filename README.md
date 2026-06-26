# Flow Playground

An interactive visualizer for Kotlin **StateFlow** and **SharedFlow**. Configure
`replay`, `extraBufferCapacity`, `onBufferOverflow`, collectors and their speeds,
then watch emissions flow through the buffer to collectors — with replay windows,
conflation, back-pressure, drops and dedup all animated step by step.

Built to make the senior-interview questions ("why does StateFlow conflate?",
"what does DROP_OLDEST guarantee?", "why does emit() suspend forever?") obvious
by watching them happen.

## Features

- **StateFlow & SharedFlow** with the full buffer model (capacity = replay + extraBufferCapacity).
- **Overflow policies**: SUSPEND (back-pressure), DROP_OLDEST, DROP_LATEST.
- **distinctUntilChanged** dedup, late-joining collectors, per-collector processing speed.
- **8 built-in scenarios** covering conflation, the dedup trap, replay, back-pressure, and the suspend-forever gotcha.
- **Live Kotlin codegen** of whatever you configure.
- **Step / scrub / play** transport with a full event log.

## Run locally

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:5173).

## Deploy to Vercel (free)

The repo is a standard Vite app — Vercel detects it automatically.

**Option A — CLI**

```bash
npm i -g vercel
vercel          # first run links/creates the project
vercel --prod   # production deploy
```

**Option B — GitHub**

1. Push this folder to a new GitHub repo.
2. On vercel.com → *New Project* → import the repo.
3. Framework preset: **Vite** (auto-detected). Build: `npm run build`, output: `dist`.
4. Deploy.

You get a free `https://<project>.vercel.app` domain immediately. Add a custom
domain later under Project → Settings → Domains.

## How the model works

Time is discrete ("steps"). Each step the producer may emit, collectors may
receive or finish processing, and the engine snapshots a frame. The simulation
mirrors `kotlinx.coroutines` hot-flow semantics:

- New collectors start at the head of the replay window.
- A slow collector that hasn't drained the buffer back-pressures the emitter
  per `onBufferOverflow`.
- `StateFlow` == `SharedFlow(replay = 1, onBufferOverflow = DROP_OLDEST)` +
  `distinctUntilChanged` + a mandatory initial value, and `.value =` never suspends.

See `src/engine/simulate.ts`.
