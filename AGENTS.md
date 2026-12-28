# AI Agent Instructions

**Give coding agents a clear way to work on the Maseno University Examinations AI Employee demo.**

## 1. Project context

This repository is a **client-side demo prototype** for an Examinations Office assistant: it finds missing CAT and exam marks, reports gaps, and drafts mark changes for human approval. Read the docs and inspect the code before changing anything. Implement with intent; do not invent product requirements.

Hard constraints:

- All data is fake and deterministic. Never add real student records, real staff accounts or secrets.
- The assistant may **draft** changes only. Only `decide(id, 'approve')` may write a mark during normal operation, after explicit human confirmation.
- Branding (logo, palette, fonts) is placeholder. Never present placeholder assets as official Maseno University identity.
- This is not production-ready for real results: no authentication, no backend, no persistent audit.

## 2. Source of truth

Read these before starting a task:

| Document | Canonical for |
|---|---|
| [`docs/PRD.md`](docs/PRD.md) | Purpose, audience, features, MVP scope, acceptance criteria, product open decisions |
| [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md) | Visual direction, colour tokens, typography, spacing, components, responsive and accessibility rules |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Structure, stack, data flow, data model, dependency rules, security gaps, build and caching |
| [`README.md`](README.md) | Quick start, placeholder warnings, caching summary |

There is intentionally **no `SECURITY.md` yet**. Do not create one with invented policies; security/privacy decisions need owner input. If documentation conflicts with code, report the conflict instead of quietly picking one.

## 3. Workflow

For every task, from small fixes to features:

1. **Inspect** — understand the request, read the relevant docs and inspect the affected files.
2. **Plan** — identify impacted modules, constraints and verification steps. Call out anything that needs owner approval.
3. **Implement** — make focused, minimal changes using existing patterns and tokens.
4. **Test** — run the checks below and manually verify the affected browser flows.
5. **Review** — check correctness, escaping/security, accessibility, performance and alignment with PRD rules.
6. **Document** — update docs when behaviour, structure, design tokens or commands change.

### Commands

```bash
npm run dev        # Vite dev server, http://localhost:5173
npm run typecheck  # tsc --noEmit
npm test           # 12 logic checks (parser, tracer, approval rules)
npm run build      # typecheck + production build to dist/
npm run preview    # preview dist/ on 127.0.0.1:4173 with cache headers
```

## 4. Working rules

### Do

- Reuse existing components, CSS variables and helpers before adding new ones.
- Keep changes atomic and reviewable.
- Keep `tsconfig` strict clean (`noUnusedLocals`, `noUnusedParameters`).
- Escape all dynamic text with `esc()` before inserting HTML. Table helper cells are for pre-escaped internal HTML.
- Keep demo data deterministic (`buildStudents(20261)`); update tests and docs if seeded behaviour changes.
- Keep `assistant/intent.ts` pure (no DOM or store imports) and keep Three.js behind the dynamic import in `main.ts`.
- Preserve the draft-only rule and stale-mark guard in `src/state/store.ts`.
- Keep walkthrough and product copy neutral (no “Presenter”, “Dean presentation” or similar internal wording).
- Update `docs/` and `AGENTS.md` when rules or architecture change.

### Avoid

- Do not invent requirements or copy generic features (billing, teams, etc.) from a template.
- Do not add a backend, authentication, database, real LLM call, analytics or new runtime dependency without explicit approval.
- Do not weaken or bypass the approval rule, checkbox confirmation or stale-change check.
- Do not replace branding with guessed official assets or new placeholder claims.
- Do not store demo data in localStorage/sessionStorage or add a service worker unless asked; reload must restore the seed.
- Do not expose secrets, keys or tokens.
- Do not perform unrelated rewrites of working code.
- Do not claim lint, accessibility audit, security review or real-world testing that has not been done.

## 5. Validation checklist

Before calling a task done, when applicable:

- [ ] `npm run typecheck` passes.
- [ ] `npm test` passes.
- [ ] `npm run build` succeeds and `dist/` is current if the task affects shipped output.
- [ ] Browser flow verified: no console errors; affected controls work.
- [ ] For UI changes: check desktop and narrow widths, keyboard operation and reduced-motion impact.
- [ ] For approval changes: verify draft does not write, approve writes, reject does not write, stale mark blocks, out-of-range/unenrolled refused.
- [ ] For caching/3D changes: verify boot, WebGL fallback path if possible, and preview cache headers.
- [ ] Docs updated if behaviour, structure, tokens or commands changed.

There is **no lint script configured**. Do not report “lint passed”; flag the gap if linting is required.

## 6. Conflict handling

Stop and ask the owner before implementing when a request:

- conflicts with the draft-only rule, human approval or the stale-mark guard;
- needs official branding assets or brand interpretation;
- requires authentication, role permissions, real student data, persistence or security policy;
- needs a new dependency, external service or deployment target;
- is ambiguous about product naming, users or approval authority.

Record the conflict in the relevant doc’s open-decisions list and explain the options. Do not guess.

## 7. Definition of done

A task is complete when:

1. The requested behaviour is implemented without violating the hard constraints.
2. Relevant checks pass and key flows were verified by hand when browser behaviour changed.
3. Changes are reviewed for correctness, security, accessibility and consistency with the docs.
4. Related docs are updated, and any unresolved decisions are clearly reported to the owner.

## 8. Current owner decisions still open

Do not implement these silently:

- Official Maseno logo, palette and fonts.
- Official product name and whether “AI / AI Employee” wording stays.
- Real authentication, officer roles and who may approve.
- Approval evidence or second-approver requirements.
- Rule-based assistant vs real language model.
- Persistence, audit retention, privacy and real student data handling.
- Production host, cache/compression headers, security headers and CI.
- Whether to add ESLint and broader automated/browser tests.
