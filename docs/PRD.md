# Product Requirements Document

**Product:** Maseno University · Examinations AI Employee (demo)  
**Version:** 0.2.0  
**Last updated:** 28 December 2026  
**Status:** Client-side demo prototype with deterministic fake data. Not approved for real student records.

> **Naming note:** “AI Employee” is the current demo label. The assistant is a deterministic keyword parser, not a language model. Confirm the official product name and claims before external use.

## 1. Product overview

| Item | Description |
|---|---|
| Product | Examinations Office assistant for finding missing marks and drafting mark corrections |
| Platform | Responsive single-page web app (desktop-first, mobile supported) |
| Audience | Examinations Office staff and reviewers of the demo |
| Data | Fake, deterministic results generated in the browser; no backend or real student data |
| Core rule | The assistant may draft a change, but a person must review and approve it before a mark is recorded |

**Goal:** reduce the time and manual effort spent finding missing CAT and exam marks, while keeping every mark change visible, attributable and under human control.

## 2. Problem and goal

Missing marks are spread across students and units, so staff must check records repeatedly and chase corrections. Changing a mark without a visible review step creates avoidable risk.

**What success looks like for this demo:**

- An officer can scan every record, find missing entries, ask questions and inspect a unit or student in a few actions.
- A mark change can be drafted but never recorded until it is approved in the queue.
- Every scan, draft and decision appears in the activity log.
- A first-time user can follow a five-step walkthrough without instructions.
- The build, type check and logic checks pass, and the live demo has no console errors.

Production success measures (time saved, error rate, adoption) are not defined yet and need stakeholder agreement.

## 3. Target users

| User | Needs | Current demo behaviour |
|---|---|---|
| **Exam Officer** (primary) | Look up student and unit marks, scan for gaps, draft corrections, review the queue | Can do everything; placeholder officer is Wanjiru Kamau |
| **Senior Exam Officer** (supervisor) | Oversee approvals and audit activity | Same access as Exam Officer; placeholder officer is Peter Odhiambo |
| **Demo facilitator** (not a product role) | Run a reliable end-to-end demonstration | Can open the Walkthrough and reset demo data |

**Important:** the officer dropdown is a demo device, not authentication. Both officers can approve in the current build. Real role permissions must be agreed before production.

## 4. Core features

| Feature | What it does | Status |
|---|---|---|
| 3D story hero | Interactive loupe: hold-to-scan, take apart, blueprint view and labelled parts | Implemented (WebGL fallback included) |
| Scan all records | Hold the scan button or use the Walkthrough; shows progress and counts, then opens Missing marks | Implemented |
| Dashboard | Stat counters, missing-by-unit bar chart, completion rate ring, pending approvals and recent activity | Implemented |
| Search by registration number | Shows a student’s units, CAT/exam marks, totals and missing status | Implemented |
| Search by unit | Lists students missing CAT, exam or both for one unit | Implemented |
| Missing marks view | Semester report by unit plus every missing entry | Implemented |
| CSV export | Downloads the full missing-marks list for the semester | Implemented (client-side) |
| Assistant | Answers unit, registration, report and approval-queue questions; drafts mark changes | Implemented (rule-based) |
| Approvals queue | Shows pending drafts; approval requires a confirmation checkbox; rejection is logged | Implemented |
| Stale-change guard | Approval is blocked if the mark changed after the draft was created | Implemented |
| Activity log | Records scans, drafts, approvals, rejections, exports and resets for the session | Implemented (in memory) |
| Guided walkthrough | Five neutral steps with progress rail, Next/Finish, reset and Esc-to-close | Implemented |
| Sound and motion controls | Sound mute toggle; reduced-motion handling; scan overlay | Implemented |
| Officer selector | Switches the displayed officer name | Demo placeholder only |

## 5. MVP scope

### In scope for the demo (must work)

- Deterministic seeded data: 38 students, 3 programmes, 8 units.
- Mark rules: CAT is 0–30, exam is 0–70, integer marks only.
- Proposals only for units the student is registered for.
- Assistant drafts changes only; it never records a mark.
- Approval requires an explicit checkbox, then an officer decision.
- Rejected changes never write; blocked changes report why they were not recorded.
- Demo seed includes 2 pending changes, 1 approved change, 1 rejected change and activity history.
- Responsive layout, keyboard support, visible focus states and reduced-motion CSS.
- Boot loader and a usable workspace if WebGL or the 3D chunk is unavailable.
- Reset demo data restores the seed, chat, approvals and walkthrough.

### Later / not in this MVP

- Authentication, sessions and enforced roles.
- Server-side persistence, database and tamper-evident audit trail.
- Real language-model integration behind the assistant.
- Official Maseno University logo, colours and fonts.
- Notifications, lecturer mark-sheet uploads, evidence attachments or bulk imports.
- Student quick-picks, table filters/sorting and 3D hover highlights.
- Multi-semester or multi-programme administration.
- Offline app shell / service worker.

## 6. Acceptance criteria

A release of this demo is acceptable when:

- [ ] `npm run typecheck`, `npm test` (12 logic checks) and `npm run build` pass.
- [ ] The Walkthrough completes all five steps and Reset demo data restores the seed.
- [ ] A proposal appears in Approvals without changing the mark; approval changes it only after confirmation; rejection leaves it unchanged.
- [ ] A mark edited after a draft is created is blocked on approval.
- [ ] Scan overlay reaches real totals (38 students, 8 units, 21 gaps) before opening Missing marks.
- [ ] Sound toggle and reduced-motion behaviour work; WebGL or 3D-load failure shows the fallback message.
- [ ] No console errors occur during the main demo flow.
- [ ] All visible data is clearly labelled as demo records.

## 7. Product rules and constraints

1. **Draft-only assistant:** the assistant cannot write a mark directly.
2. **Human decision:** only `decide(id, 'approve')` records a mark during normal use.
3. **Validation:** reject unknown students, unregistered units, non-integers and out-of-range marks.
4. **Stale approval protection:** approval fails if the current mark no longer matches the draft’s `before` value.
5. **Demo integrity:** all records are fake; reloading or resetting restores the seed.
6. **Placeholder identity:** branding assets, palette and fonts must not be presented as official Maseno identity.

## 8. Open decisions needing owner input

These are deliberately not implemented until confirmed:

- Official product name, tagline and whether “AI” or “AI Employee” should remain in user-facing copy.
- Official Maseno University logo, colour palette and fonts.
- Who may approve: should Senior Exam Officer be the only approver, and can an officer approve their own draft?
- Whether approval needs evidence (lecturer mark sheet upload/reference) or a second approver.
- Whether the assistant stays rule-based or connects to a real model.
- Persistence, audit retention and privacy requirements for real student data.
- Production hosting, security headers and deployment process.
