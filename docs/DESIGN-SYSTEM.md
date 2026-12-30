# Design System

**A consistent visual language for the Examinations Office workspace.**  
**Last updated:** 28 December 2026

> **Branding status:** colours, logo and fonts are placeholders. Do not publish them as official Maseno University identity. The token names below are the contract; replace token values when official assets arrive.

## 1. Design direction

The interface is a calm, document-focused workspace with a cinematic 3D record room at the top.

- **Workspace:** light paper background, white cards, thin lines, restrained teal actions and gold highlights. Clear tables and queues come before decoration.
- **Story hero:** dark ink background, cream serif headings, a brass-and-glass 3D loupe and subtle motion. The instrument is a visual metaphor for searching records.
- **Tone:** precise, helpful and institutional. The assistant speaks in plain English and repeatedly states that a person must approve changes.
- **Consistency:** shared tokens and components keep the story and workspace feeling like one product.

## 2. Colour palette

All workspace tokens live at the top of `src/styles.css`.

| Token | Hex | Role |
|---|---|---|
| `--ink` | `#0b1417` | Header, story background, dark buttons, toast, matches 3D scene background |
| `--ink-2` | `#13222a` | Secondary dark tone |
| `--paper` | `#eef2f3` | Workspace background |
| `--card` | `#ffffff` | Cards and panels |
| `--text` | `#1c2b33` | Primary text |
| `--muted` | `#5b6b74` | Supporting text |
| `--line` | `#d6dee3` | Borders and dividers |
| `--teal` | `#1d6a72` | Primary actions, active progress, links |
| `--gold` | `#c9a24a` | Focus ring, brand accent, scan progress, pending markers |
| `--amber-bg` | `#fbf0dc` | Missing-state background |
| `--amber` | `#8a5300` | Missing-state text |
| `--red-bg` | `#f7e3e5` | Pending-state background |
| `--red` | `#8c2f39` | Pending-state text, danger actions |
| `--green-bg` | `#e0efe8` | Success background |
| `--green` | `#2a6248` | Success text |
| `--blue-bg` | `#e3eef5` | Info and suggestion chips |

**Placeholder status:** `--gold`, teal and the placeholder SVG logo are not verified against official Maseno brand rules. The 3D gold in `src/scene/loupe.ts` (`0xc9a24a`) must be updated with the palette.

Several story/overlay colours are hard-coded rather than tokenised (for example cream `#f4ecd2`, muted cream `#c9c1a4`, header muted `#9aaab3`, apart-label cream `#e8d9a8`). Consolidate them before a brand refresh.

## 3. Typography

| Role | Family | Weights | Notes |
|---|---|---|---|
| UI and body | `IBM Plex Sans`, `system-ui`, `-apple-system`, `Segoe UI`, `sans-serif` | 400, 500, 600 | Default 15px / 1.55 |
| Headings and numbers | `IBM Plex Serif`, `Georgia`, `serif` | 500, 600 | Hero clamp 30–56px; page title 30px; card/stat values 26–30px |
| Kicker / overline | Sans | 500 | 12px, uppercase, letter-spacing 1.6px |
| Small / supporting | Sans | 400 | 11–13px, muted colour |

Fonts are **placeholders** loaded non-blockingly from Google Fonts in `index.html`; the app falls back to system fonts offline. Official fonts should be self-hosted and wired to the same CSS variables.

## 4. Spacing and layout

- Workspace container: `min(1120px, 92vw)`, centred.
- Workspace padding: 40px top, 60px bottom; panels 22px (cards 16px, compact overlays 14–18px).
- Common spacing steps: 4, 6, 8, 10, 12, 14, 16, 18, 22, 24, 28, 40px.
- Header is sticky; workspace navigation scrolls with an offset for header height and 12px breathing room.
- Dashboard grid: 1.35fr / 1fr, collapsing to one column under 900px.
- Story is scroll-driven (`420vh`, `360vh` on mobile) with a sticky viewport stage.

### Radius scale

| Radius | Used for |
|---|---|
| 6px | Buttons, inputs, labels, focus chips |
| 8px | Stat cards, dash cards, walkthrough actions/panel, approval cards |
| 10px | Main panels, workspace walkthrough card, assistant bot bubble |
| 12–16px | WebGL fallback and scan card |
| 28px / 999px | Pill buttons and sound/walkthrough toggles |
| 50% | Completion ring |

## 5. Components

- **Site header:** utility row, logo/wordmark, primary nav, officer selector, sound toggle, mobile menu.
- **3D stage:** fixed canvas; hero controls (Hold to scan with SVG progress ring, Take apart, Blueprint view); clickable stage labels and leader lines when apart.
- **Orbit cards (decorative):** vanilla adaptation of the @floodesign Orbit Hero feel — two floating note cards with dashed connector lines and a rotating circular badge, revealed only in the apart beat alongside the stage labels, hidden under 900px. No React/Tailwind migration was done for this.
- **Boot loader:** brief full-screen status panel; it dismisses as soon as the workspace is initialized while the 3D stage loads in the background.
- **WebGL fallback:** message in the story area when 3D fails; workspace remains usable.
- **Scan overlay:** dark overlay with progress bar, live student/unit/gap counters and step status.
- **Workspace header:** page title + demo-data note + Walkthrough toggle.
- **Walkthrough panel:** inline card under the workspace header with progress label, clickable 5-segment rail, active step title/description, Next/Finish, Reset demo data and close button.
- **Stats:** four KPI cards with count-up numbers.
- **Dashboard cards:** horizontal bar chart, conic-gradient completion ring, pending list, recent activity mini-log.
- **Assistant:** ask form, suggestion chips, chat bubbles, thinking indicator with animated dots.
- **Data display:** `.tbl-wrap` horizontal scroll container, tables, status pills, diff block.
- **Approval cards:** status pill, student/unit detail, mark diff, confirmation checkbox, Approve and Reject buttons.
- **Buttons:** `.btn` primary, `.btn.ghost` secondary, `.btn.danger` destructive. Disabled buttons reduce opacity to 0.45. All buttons squeeze to `scale(0.96)` while pressed (brightness-only under reduced motion). The Ask submit button briefly becomes `✓ Received` (`.btn.sent`) after sending.
- **Field feedback:** the registration-number field shows a live hint under the input (`.field-hint`): muted format guidance, green `✓ Format looks right`, or amber correction with `aria-invalid`.
- **Boot shimmer:** the boot loader shows skeleton blocks (`.boot-skel`) with a shimmer sweep so the layout never flashes blank.
- **Toast:** dark bottom-centre status message, auto-hides after 3.2 seconds.
- **Footer:** demo disclaimer.

## 6. States

| State | Presentation |
|---|---|
| Loading | Boot loader; assistant “Checking records…” thinking row |
| Empty | Muted `.empty` block for no pending items, no missing entries, or no input |
| Success | Green pill, confirmation toast, recorded/approved status |
| Warning / missing | Amber pill, pending gaps, scan status |
| Error / blocked | Red pill for waiting items and danger actions; blocked approvals explain the mark changed |
| Scan running | Full-screen overlay; 3D loupe pulse while scan is active |
| 3D unavailable | Fallback notice; all workspace features continue |
| Muted | Header toggle reads “Sound off”; `aria-pressed="false"` |
| Reduced motion | All animation/transition durations reduced to 0.01ms; scroll behaviour set to auto |

## 7. Responsive behaviour

| Breakpoint | Changes |
|---|---|
| `≤ 900px` | Stats become 2 columns; dashboard becomes 1 column; top nav collapses behind Menu |
| `≤ 760px` | Stage labels and leader lines hidden; story height reduced; copy moved up; scan and walkthrough panels use compact padding; walkthrough footer buttons stack full-width |

Responsive behaviour is implemented in CSS but must be manually checked on real tablet and phone widths before a public release.

## 8. Accessibility rules

- Visible focus ring uses a 2px gold outline with offset on buttons, inputs, selects and links.
- Hold-to-scan supports pointer and keyboard (Enter/Space); window blur cancels the hold.
- `/` focuses the assistant input when not typing.
- Walkthrough closes with `Esc` and returns focus to the Walkthrough button.
- Live regions announce scan, toast and assistant updates; existing tables use `scope="col"`.
- Decorative SVG/icons use `aria-hidden`; the 3D canvas is hidden from assistive tech.
- Reduced-motion preference is respected.

No formal WCAG audit, screen-reader pass or contrast verification has been completed. Treat accessibility as designed-for but unverified until tested.

## 9. Content and tone

- Use plain, neutral English: **Scan all records**, **Ask about a unit**, **Draft a mark change**, **Review and approve**, **View the audit trail**.
- Avoid internal presentation language such as “Presenter”, “Dean presentation” or “demo guide” in product UI.
- Keep the draft-only promise explicit: “Nothing is saved until it is approved.”
- Label fake data clearly: “Demo records only. Nothing here changes a real result.”
- Mark placeholders as placeholders; never imply official Maseno branding before assets are approved.

## 10. Change rules

1. Change colour, type and radius values through CSS variables at the top of `src/styles.css`; avoid new hard-coded colours.
2. Keep the 3D palette (`src/scene/loupe.ts`) and dark scene background in sync with `--gold` and `--ink`.
3. Reuse existing component classes before creating new ones; update this document when components or tokens change.
4. Replace the placeholder logo (`public/maseno-logo.svg`), palette and fonts only with assets approved by the university.
5. Re-run typecheck, tests and build after visual changes, and inspect the main flows at desktop and mobile widths.
