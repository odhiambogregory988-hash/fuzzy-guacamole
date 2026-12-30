# Architecture and Data

**How the Examinations Office demo is structured and how its parts connect.**  
**Last updated:** 28 December 2026

## 1. System overview

The app is a **client-only single-page application** built with Vite and TypeScript. There is no backend, database, authentication service or network API. All records are generated in the browser and live in memory.

```text
Browser
├── index.html + src/styles.css
└── src/main.ts  (UI orchestration, navigation, walkthrough, scan sequence)
    ├── src/ui/          views.ts → reports.ts → html.ts
    ├── src/assistant/   answer.ts → intent.ts
    ├── src/state/       store.ts → data/seed.ts
    └── src/scene/       engine.ts (lazy-loaded chunk)
                         loupe.ts → tracer.ts
                         studio.ts, grain.ts, sfx.ts
```

### Layers

| Layer | Location | Responsibility |
|---|---|---|
| Entry and wiring | `index.html`, `src/main.ts` | DOM wiring, navigation, scan overlay, assistant submission, sound, walkthrough, boot and stage startup |
| Presentation | `src/ui/`, `src/styles.css` | Render dashboard, search views, reports, approvals, activity and HTML escaping |
| Assistant | `src/assistant/` | Parse plain-English text into typed intents and render answers/actions |
| Domain and state | `src/state/store.ts`, `src/data/seed.ts` | Seed data, missing-entry calculation, proposals, approval rule, activity log |
| 3D and sound | `src/scene/` | Three.js loupe scene, scroll camera, post-processing, Web Audio effects |
| Tests | `tests/check.ts` | Logic tests for intent parsing, contour tracing and approval rules |

## 2. Technology stack

| Area | Choice |
|---|---|
| Language | TypeScript 5.6, strict mode, `noUnusedLocals`, `noUnusedParameters`, ES2022 target |
| Build/dev server | Vite 5.4 (`vite --host 0.0.0.0 --port 5173`) |
| UI | Vanilla HTML, CSS and DOM APIs; no framework |
| 3D | Three.js 0.170 with `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, custom grain `ShaderPass` |
| Sound | Web Audio API generated at runtime; no audio files |
| Fonts | IBM Plex Sans/Serif via non-blocking Google Fonts preload with fallback stacks (placeholder) |
| Tests | `tsx tests/check.ts` with Node `assert/strict` |
| Persistence / auth / API | None — demo only |

## 3. Request and data lifecycles

### Page boot

1. `index.html` paints the boot overlay and links the CSS and hashed app entry.
2. `main.ts` initialises units, subscribes rendering to the store, resets the demo data and renders Dashboard.
3. `initStage()` dynamically imports `src/scene/engine.ts` so Three.js stays out of the initial app script.
4. `startStage()` builds the renderer, studio environment, loupe and post-processing chain, then compiles shaders (`compileAsync`).
5. The boot overlay is dismissed as soon as the workspace is initialized; the 3D stage continues loading in the background. If the import fails or WebGL throws, the fallback notice is shown and the workspace remains usable.
6. The 3D render loop runs only while the story is visible and the document is active. It pauses when the story leaves view and resumes when the user returns.

### Assistant question

1. `sendAsk()` appends the user message and a thinking bubble.
2. After a short delay, `answer(text)` calls `parseIntent(text, Object.keys(UNITS))`.
3. Read intents (`student`, `unit`, `report`, `approvals`) call report/store helpers and return escaped HTML tables.
4. A `propose` intent calls `proposeChange()` in the store. This adds a **pending** change and log entry; it never changes a mark. Invalid student, unit, range or enrolment is refused with a message.
5. If pending count increased, a toast reminds the user that approval is required.

### Approval lifecycle

1. `resetDemo()` seeds pending, approved and rejected changes in a silent batch, then emits once.
2. In Approvals, each pending change requires the confirmation checkbox before the Approve button enables.
3. `decide(id, 'approve' | 'reject')` is the only normal path that writes a mark:
   - Reject → status `rejected`, no mark write.
   - Approve → compare current mark to `change.before`; if different or missing, status `blocked`; otherwise write `change.after`, status `approved`.
4. The store records the officer, timestamp, action and outcome, then notifies subscribers; `renderAll()` refreshes the views.

### Scan sequence

1. Pointer hold (1.2s) or the first Walkthrough step calls `completeScan()`.
2. A scan event is logged, the scan overlay animates real totals (students, units, gaps), and the 3D stage pulses.
3. On completion the app chimes, shows a toast and navigates to Missing marks.

## 4. Data model

All domain types are in `src/data/seed.ts` and `src/state/store.ts`.

| Type | Fields / meaning |
|---|---|
| `Programme` | `'BIT' \| 'BCM' \| 'EDU'` |
| `Mark` | `cat: number \| null`, `exam: number \| null` |
| `Student` | `reg`, `name`, `programme`, `marks: Record<unitCode, Mark>` |
| `MarkChange` | `id`, `reg`, `studentName`, `unit`, `field`, `before`, `after`, `reason`, `requestedBy`, `status`, `requestedAt`, optional `decidedBy`, `decidedAt` |
| `ChangeStatus` | `'pending' \| 'approved' \| 'rejected' \| 'blocked'` |
| `LogEntry` | `at`, `actor`, `action`, `detail`, `outcome` |
| `MissingEntry` | `reg`, `name`, `unit`, `part: 'CAT' \| 'Exam' \| 'CAT and exam'` |
| `Intent` | `student`, `unit`, `report`, `approvals`, `propose`, `error`, `help` |

### Seed data

- Generated by `buildStudents(seed = 20261)` using a deterministic `mulberry32` generator.
- 38 students across 3 programmes, 8 units in total.
- Under the default seed: 17 students with a gap, 21 missing entries.
- Unit catalog and programme enrolment lists are in `UNITS` and `PROGRAMMES`.
- Mark rules: CAT max 30, exam max 70, integer values only.
- `resetDemo()` produces 2 pending changes, 1 approved change, 1 rejected change and 7 activity entries.

### State management

`src/state/store.ts` keeps module-level arrays for students, changes and log, plus the current officer name. Subscribers are notified through a `Set`; `resetDemo()` sets a `silent` flag while seeding so listeners are called once at the end. There is no persistence; reloading or resetting restores the seed.

## 5. Dependency rules and directory structure

```text
fuzzy-guacamole/
├── index.html                 Markup, boot overlay, panels, overlays, walkthrough
├── src/
│   ├── main.ts                Entry wiring and interaction flows
│   ├── styles.css             Tokens, layout, components, states, responsive rules
│   ├── assistant/
│   │   ├── intent.ts          Pure text → typed intent parser (no DOM)
│   │   └── answer.ts          Intent → HTML answer + draft proposal
│   ├── data/seed.ts           Static types, catalogues, deterministic data builder
│   ├── scene/
│   │   ├── engine.ts          WebGL scene, camera cues, composer, adaptive quality
│   │   ├── loupe.ts           Loupe geometry/materials, explode and blueprint modes
│   │   ├── studio.ts          Procedural photo studio environment
│   │   ├── tracer.ts          Signed-distance contour tracing
│   │   ├── grain.ts           Film grain shader
│   │   └── sfx.ts             Web Audio tick/chime with mute
│   ├── state/store.ts         Domain state, proposals, approval rule, audit log
│   └── ui/
│       ├── html.ts            DOM helper, escaping, pills, tables
│       ├── reports.ts         Student, unit, report HTML and CSV
│       └── views.ts           View switching, rendering, animations, toast
├── public/maseno-logo.svg     Placeholder crest
├── tests/check.ts             Logic checks
├── docs/                      PRD, design system, architecture
├── AGENTS.md                  Instructions for coding agents
└── vite.config.ts             Dev/preview servers, chunk split, preview cache headers
```

### Rules that keep boundaries clear

- `assistant/intent.ts` stays pure: no DOM, store or side effects.
- `assistant/answer.ts` may read the store and call `proposeChange`, but must never approve or write a mark.
- `ui/` reads state via store getters; only the approval action calls `decide`.
- `scene/` must not import UI or domain state; `main.ts` passes callbacks and progress.
- All dynamic text rendered through HTML templates must pass through `esc()`; table helper cells intentionally accept pre-escaped HTML from internal helpers.
- `main.ts` is the composition root; keep it orchestration-focused rather than moving domain rules into it.
- Three.js stays behind the dynamic import in `initStage()` so the initial app chunk remains small.

## 6. Security, privacy and failure handling

### Current safeguards

- Demo contains **fake data only**; no credentials or secrets.
- HTML output is escaped with `esc()` in views, reports and assistant answers.
- Mark proposals are validated on the client: known student, enrolled unit, integer value, CAT 0–30, exam 0–70.
- Approval requires a confirmation checkbox and is blocked if the mark changed after drafting.
- Rejected or blocked changes never write.
- CSV cells are quoted and embedded quotes are doubled.
- WebGL/3D failure is caught with a fallback; the top-level scan/walkthrough flows still work.

### Known gaps — demo only, not production ready

- **No authentication or session.** The officer dropdown can be changed by any visitor.
- **No enforced roles.** Both officers can approve; there is no server-side permission check. The README’s note about senior officers approving is a production intention, not implemented behaviour.
- **No persistence or immutable audit.** State is in memory and resets on reload; logs are not tamper-evident.
- **No server-side validation.** All data and validation live in the browser.
- **Approval is self-attestation.** The checkbox says the mark sheet was checked; no evidence is attached.
- **No security headers or CSP.** Google Fonts is an external request; self-host fonts for stricter privacy/CSP.
- **No error boundary or API failure handling.** There is no API, retry or backoff yet.
- **Privacy/retention policy undefined.** Real student marks would require access control, lawful handling and retention rules.

### Failure paths implemented

| Failure | Response |
|---|---|
| WebGL unavailable / 3D startup throws / engine chunk fails to load | Console error, boot dismissed, `#webglFallback` shown; workspace works |
| Stage takes too long | Boot overlay hides after 5 seconds |
| Unknown unit or malformed assistant request | Friendly error message; no state change |
| Out-of-range or unenrolled proposal | Refused with explanation in chat |
| Mark changed after draft | Approval blocked and logged; original mark preserved |
| No missing entries / no pending items | Empty state message |
| Reduced-motion preference | Animations and smooth scrolling disabled |

## 7. Build, caching, testing and deployment

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server on `0.0.0.0:5173`, strict port |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | 12 logic checks with `tsx` |
| `npm run build` | Type check + production bundle into `dist/` |
| `npm run preview` | Serve `dist/` on `127.0.0.1:4173` with production-like cache headers |

### Production bundle

- `assets/index-*.js` — app code, about 29 KB (11 KB gzip); initial UI load.
- `assets/engine-*.js` — 3D orchestration, about 9 KB (4 KB gzip); lazy-loaded.
- `assets/three-*.js` — Three.js vendor chunk, about 522 KB (133 KB gzip); lazy-loaded and long-cached.
- `assets/index-*.css` — about 18 KB (5 KB gzip).
- `index.html` — about 12.6 KB (3.5 KB gzip).

The Vite preview middleware sends `Cache-Control: public, max-age=31536000, immutable` for `/assets/*` and `no-cache` for everything else. These headers are **not** applied automatically by every production host; configure equivalent rules and gzip/Brotli compression there. There is no service worker and no browser storage cache.

### Test coverage

- Intent parser: 7 checks.
- Contour tracer: 1 check.
- Approval rules: 4 checks (draft does not write, approval writes, reject does not write, stale mark blocked, invalid/unenrolled refused combined).
- Not covered: UI rendering, accessibility, browser flows, reduced motion, 3D engine, caching headers, load failure, persistence (none exists), lint (no lint script configured), CI (none configured).

### Open technical decisions

- Add ESLint/lint script and CI, or rely on typecheck/tests/build.
- Choose production hosting, then configure cache headers, compression, HTTPS and security headers.
- Replace placeholder logo, palette and fonts with official assets; self-host fonts if required.
- Decide backend, authentication, role enforcement, database and audit storage before handling real marks.
