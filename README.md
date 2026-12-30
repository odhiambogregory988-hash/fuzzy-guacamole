# Maseno University · Examinations AI Employee (demo)

An AI assistant for exam officers. It finds missing marks, builds reports, and drafts mark changes. A person must approve each change before it is recorded.

## Project documents
- [Product Requirements](docs/PRD.md) — purpose, users, features, MVP scope and open product decisions.
- [Design System](docs/DESIGN-SYSTEM.md) — tokens, typography, components, states, responsive and accessibility rules.
- [Architecture](docs/ARCHITECTURE.md) — structure, data flow, data model, security gaps, build and caching.
- [AI Agent Instructions](AGENTS.md) — how coding agents should inspect, plan, implement, test and document changes.

## Run it
```bash
npm install
npm run dev        # local preview
npm test           # logic checks (parser, tracer, approval rule)
npm run build      # type check + production build
```

## Before you show it to anyone
1. **Logo.** `public/maseno-logo.svg` is a placeholder crest. Replace it with the official Maseno University logo, using the file from the university's own portal or communications office. Check the brand rules first.
2. **Palette.** Colours and fonts are set as tokens at the top of `src/styles.css` and the gold in `src/scene/loupe.ts`. Change them to the official identity.
3. **Data.** All records are fake and generated in `src/data/seed.ts`. Real results must never be pushed to this demo.

## Structure
- `src/scene/` is the 3D object and camera script. It follows the "live 3D" method: procedural geometry, an SDF outline traced into a shape, physical metal, a PMREM photo studio, a scroll camera, exploded view, bloom/ACES/grain, and Web Audio.
- `src/state/store.ts` holds the data and the approval rule. Only `decide(id, 'approve')` writes a mark.
- `src/assistant/` turns plain English into a typed intent. It has no DOM code and is easy to test.
- `src/ui/` renders the workspace views.

## Caching and performance
- `npm run build` emits content-hashed files under `dist/assets/` and splits the app, 3D engine and Three.js into separate chunks. The boot overlay dismisses when the workspace is initialized while the 3D stage loads in the background; its render loop pauses when the story is off-screen or the tab is hidden.
- `npm run preview` applies production cache headers: `/assets/*` are `public, max-age=31536000, immutable`, while HTML and unhashed files use `no-cache` with ETag revalidation. Apply the same rules on the production host and enable gzip or Brotli compression there.
- Demo records, approvals and the activity log live in memory only. There is no service worker or browser storage cache, so a reload restores the seeded state.

## Production notes
The assistant uses keyword rules. For real use, connect a language model behind `parseIntent`, and move the store to a database with role-based permissions (only senior officers can approve).
