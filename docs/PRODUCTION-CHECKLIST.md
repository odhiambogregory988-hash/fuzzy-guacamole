# Production-readiness checklist (mapped to this demo)

Source: `CEO-Notes-Production-Ready-App.pdf` (16 prompts) and
`CEO-Notes-Website-Details-That-Feel-Expensive.pdf` (8 polish details).
Re-audited 29 December 2026. **Nothing below marked "needs owner" is implemented.**

## A. "Expensive" polish details

| # | Detail | Status |
|---|---|---|
| 1 | Buttons squeeze when pressed | ✅ Implemented 29 Dec — `button:active { transform: scale(.96) }`, brightness-only under reduced motion |
| 2 | Loading shimmer | ✅ Boot loader now shows shimmer skeleton blocks; assistant keeps the thinking row. Page weight: no images except 550-byte logo |
| 3 | Fly-to-basket | ⚠️ Not applicable (no basket). Equivalent feedback exists: toast + Approvals badge count. Skip |
| 4 | Sticky action bar | ✅ Sticky site header already keeps nav reachable |
| 5 | Form ticks as you type | ✅ Registration field now shows `✓ Format looks right` / format hint live, with `aria-invalid` |
| 6 | Sliding tabs + count-up numbers | ✅ Count-ups and panel rise already existed (dashboard stats, view panels) |
| 7 | Sections rise on scroll | ✅ Story copy is scroll-driven; panels rise once. All respect reduced-motion |
| 8 | Send button becomes a tick | ✅ Ask button flashes `✓ Received` on submit, then reverts |

## B. The 16 production prompts

| # | Prompt | Verdict for this demo |
|---|---|---|
| 1 | Index slowest DB queries | N/A — no database. In-memory scans over 38 fake students are trivial |
| 2 | Cache rarely-changing pages | ✅ Done — Vite content-hashed `/assets/*` are `immutable` for 1 year (preview verified); HTML revalidates |
| 3 | Compress/resize images | ✅ Nothing to compress: one 550-byte SVG logo, code-generated textures |
| 4 | Paginate long lists | Not needed at 38 students / 21 gaps. Revisit if real data arrives |
| 5 | Move API keys to server | ✅ Verified: no keys/secrets anywhere in the frontend (only dependency is `three`) |
| 6 | Server-side ownership checks | ❌ **Needs owner** — no server, no auth. Anyone can see/approve everything in this demo |
| 7 | Limit login attempts | ❌ **Needs owner** — no login exists |
| 8 | Validate every input on server | ⚠️ Client validation exists (reg format, mark ranges, enrolment, stale-mark guard). Server validation needs the backend decision |
| 9 | Idempotency keys | ⚠️ Double-tap on Approve is already guarded (`decide` only acts on `pending`); payment idempotency N/A |
| 10 | Background email jobs | N/A — no email |
| 11 | Timeout on external API calls | N/A — no API calls. Google Fonts is the only external request and is non-blocking with fallbacks |
| 12 | Retry with backoff | N/A — no network calls to retry |
| 13 | Nightly backup + tested restore | ❌ **Needs owner** — no database to back up. Data is generated from a seed, so "restore" = reload |
| 14 | Tests for sign-up/payment | ⚠️ No sign-up/payment. Equivalent critical flows are covered: 12 logic checks (parser, tracer, approval rule incl. stale-block and invalid-refusal) |
| 15 | Alert owner on error spikes | ❌ **Needs owner** — no monitoring/logging service configured |
| 16 | One-command rollback | ⚠️ Git holds history; `dist/` is rebuilt per deploy. No hosting rollback procedure defined yet |

## C. Needs your decision before any of this is built

1. **Authentication + roles** — who may approve (Senior Officer only?), can an officer approve their own draft?
2. **Persistence + audit** — database choice, retention, tamper-evident log.
3. **Approval evidence** — mark-sheet upload/reference and/or second approver.
4. **Hosting** — where this deploys, HTTPS, security headers (preview now sends `nosniff`, `Referrer-Policy`, `Permissions-Policy`), backup ownership.
5. **Monitoring/alerts + rollback procedure** once a host exists.
6. **Official branding** — logo, colours and fonts (still placeholders).

Until 1–3 are decided, this app must stay a fake-data demo. Do not load real student marks into it.
