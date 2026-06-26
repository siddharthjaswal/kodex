# Kodex 📚

> Interactive Kotlin lessons — learn by watching concepts run, not just reading about them.

Kodex is a small web app for teaching tricky Kotlin/Android concepts through
animated, configurable simulations. The first lesson visualizes **StateFlow** and
**SharedFlow**: emissions flow through the buffer to collectors so you can *see*
replay windows, conflation, back-pressure, drops and dedup as they happen.

> Heads up: this repo previously held a collection of DSA solutions in Kotlin.
> That history is preserved on the **`dsa-archive`** branch.

## Lessons

| Lesson | What it teaches |
|--------|-----------------|
| **Flows** | StateFlow vs SharedFlow: `replay`, `extraBufferCapacity`, `onBufferOverflow` (SUSPEND / DROP_OLDEST / DROP_LATEST), `distinctUntilChanged`, conflation, late-joining collectors, back-pressure, and the suspend-forever gotcha. Includes 8 built-in scenarios and live Kotlin codegen. |

More lessons (coroutines/structured concurrency, cold vs hot flows, recomposition) can drop in as additional modules.

## Run locally

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:5173).

## Deploy to Vercel (free)

Standard Vite app — Vercel auto-detects it.

**CLI**

```bash
npm i -g vercel
vercel --prod
```

**GitHub import**

1. On vercel.com → *New Project* → import `siddharthjaswal/kodex`.
2. Framework preset: **Vite** (auto). Build `npm run build`, output `dist`.
3. Deploy → free `https://kodex-<hash>.vercel.app` domain.

## How the Flows model works

Time is discrete ("steps"). Each step the producer may emit, collectors may
receive or finish processing, and the engine snapshots a frame the UI replays.
It mirrors `kotlinx.coroutines` hot-flow semantics:

- buffer capacity = `replay + extraBufferCapacity`
- new collectors start at the head of the replay window
- a slow collector that hasn't drained the buffer back-pressures the emitter per `onBufferOverflow`
- `StateFlow` == `SharedFlow(replay = 1, DROP_OLDEST)` + `distinctUntilChanged` + a mandatory initial value, and `.value =` never suspends

See [`src/engine/simulate.ts`](src/engine/simulate.ts).

## Stack

Vite · React · TypeScript · framer-motion.
