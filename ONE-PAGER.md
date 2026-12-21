# Helm — owner one-pager

**Status:** Prototype v47 live · 76 unit/API tests + 29 E2E checks pass · synthetic data only · **Updated:** 2026-12-21

## Start here

| What | Open |
|---|---|
| Hosted preview (GitHub Pages) | https://jibberishballr.github.io/helm/ — passcode shared separately in chat |
| Local server (all features, SQLite) | http://127.0.0.1:4186/ — no passcode; start with `node server.mjs` in `E:\projects\helm` |
| Kudos wall (local) | http://127.0.0.1:4186/#/kudos |
| Demo script (10 min) | [DEMO_SCRIPT.md](DEMO_SCRIPT.md) |
| Pilot plan (3 weeks) | [PILOT_PLAN.md](PILOT_PLAN.md) |
| Test & sign-off checklist | [TESTING.md](TESTING.md) |
| Launch & production gates | [LAUNCH.md](LAUNCH.md) |
| What it is / how it works | [README.md](README.md) · [SPEC.md](SPEC.md) · [ROADMAP.md](ROADMAP.md) |
| Design & structure notes | [DESIGN.md](DESIGN.md) · [STRUCTURE.md](STRUCTURE.md) · [PRODUCT.md](PRODUCT.md) |
| Security, audit & comparison | [SECURITY.md](SECURITY.md) · [FIELD_AUDIT.md](FIELD_AUDIT.md) · [COMPETITORS.md](COMPETITORS.md) |
| Older changelog | [docs/CHANGELOG.md](docs/CHANGELOG.md) |
| Repo & backup | https://github.com/jibberishballr/helm · git bundles in `E:\AI Important\IMPORTANT OPENCODE BRAIN BACKUP\projects\helm\` |

## Beta test in 10 minutes

1. Open the hosted preview and enter the passcode (your browser remembers it on that device). Use `http://127.0.0.1:4186/` for server features.
2. Sign in as **Harriet Calloway** (Executive) first. Use the avatar menu to switch people or sign out.
3. **Brief:** switch length Quick read / Standard / Full (6 / 13 / 18 slides), try Share PDF and Present.
4. **Portfolio:** check the By segment list, then open **Order Desk Standard Work**. Check the "Did it deliver?" hero, PIR evidence, 30/60/90 checks and Kudos.
5. **Kudos wall:** `#/kudos` — search, filters, and "What we learned".
6. **Decisions:** check the follow-through section and Chase buttons.
7. Write down anything broken, confusing or missing, then use [TESTING.md](TESTING.md) for the full P0 list and sign-off.

Test people (avatar → search): **Harriet Calloway** Executive · **Casey Fletcher** Admin (IT) · **Skyler Quinlan** Sub Admin (PMO) · **Reese Dalton** owner/manager · **Rowan Bennett** another owner · **Sawyer Garner** VP Sales (has a decision waiting).

## What I need from you

- [x] 2026-12-21 — cleaned synthetic vocabulary accepted (segments, Market Growth, Order Desk Standard Work, Customer Service Lead, etc.).
- [ ] Beta test on the local server and hosted preview using [TESTING.md](TESTING.md) (P0 items + K1–K7 / L1). Send anything that looks wrong, confusing or missing.
- [ ] Share the hosted passcode only with invited testers via chat/DM. Tell me if you want a different passcode.
- [ ] Run the phone install check when you can; it is the only open item for next week.
- [ ] Sign off in [TESTING.md](TESTING.md) when P0 passes, or reply with your name/date and "signed off" / "signed off with notes".

## Backlog

**Next up**
- [ ] Entra ID app registration on the real tenant + HTTPS/TLS proxy before any real data
- [ ] Real mail transport credentials (SMTP app password or Microsoft Graph app registration) + real digest email delivery
- [ ] Entra ID SSO live validation; directory/profile privacy enforced server-side; rate limiting in production
- [ ] Deck PPTX/PDF export beyond Print / PDF
- [ ] Sources connectors (Jira/ADO/Workday) and sample-data "try this" prompts
- [ ] Real phone install check (PWA on home screen)
- [ ] Intake sync: approved items from approval/portfolio tools into New initiative

**Later**
- [ ] Custom lens table (product line, stage-gate) beyond domains/segment/region/theme/program
- [ ] Approval-process blockers for Finance/HR (private note field, approval handoff)
- [ ] Undo for task delete & plan save; conflict detection beyond same-tab BroadcastChannel
- [ ] Automated browser E2E coverage expansion (29 checks today) to guard UI regressions

**Recently shipped:** v41–v47: hosted gate, Brief length presets (6/13/18) and outcome bridge, prioritized Feed, decisions with named deciders, Complete styling, post-implementation review gate, 30/60/90 benefit checks, what-we-learned library, Kudos wall, decision follow-through, clean synthetic vocabulary.

## Decisions locked

- 2026-12-21 — Synthetic data vocabulary is fully invented (Halden Supply Group, `.example` emails, segments/initiatives renamed); no source-derived terms remain in tracked files or hosted data.
- 2026-12-20 — People pickers must pop up suggestions while typing (combobox), not just filter a closed select. Email delivery uses server env transport (webhook/SMTP) with queued outbox fallback; directory emails are filtered server-side; snapshot links are read-only frozen capability links.
- 2026-12-20 — Workspace settings/brand, personal preferences and directory privacy flags are stored server-side in server mode; stale portfolio saves are rejected (409) and reloaded rather than silently overwriting.
- 2026-12-20 — The global search bar also finds people; "N new" on Feed must equal N visible New cards, and clicking one marks it read and updates the count.
- 2026-12-20 — IT sysadmin people hold Admin; a PMO person can hold Sub Admin (everything except IT-owned controls: roles, people/directory management, data reset/restore/import).
- 2026-12-20 — Edit-access alerts are opt-out per action (MS-style Notify them checkbox): checked sends Helm notification + email; unchecked grants/removes silently while access stays visible in Who can edit, the project and the feed rail.
- 2026-12-20 — PMO is all-seeing, not all-editing; Admin is all-seeing and all-editing. Ownership grants edit: owners of an initiative or project can edit it and give edit access to others; Viewer stays read-only. Change history must show who made what changes and when.
- 2026-12-20 — Roles are permission-based, not job-title-based; admins assign roles (Admin, Executive, Manager / lead, Contributor, Viewer, plus Sub Admin, PMO, Creator).
- 2026-12-20 — A decision needed is owned by who can actually decide (any level); if unsure it is marked unknown and PMO or whoever knows routes it / takes it up the line; non-exec asks stay visible to their decider but off the exec brief's decision slides.
- 2026-12-18 — Synthetic demo data only (Halden Supply Group); US English; navy/sand Morning Ledger look + 7 identity lifts.
- 2026-12-18 — Exec view is a shared Brief (Execs + PMO by default; admin setting).
- 2026-12-18 — Share has no recipient picker: link row + worth-sharing / since-last-shared highlights.
- 2026-12-18 — Blockers have one owner who can unblock them and are separate from tasks; execs mostly don't own blockers.
- 2026-12-18 — Executives don't post updates unless they own the initiative or are named delegate.
- 2026-12-18 — Directory is PMO/admins only by default.
- 2026-12-18 — Workspace is modular: measures (OKRs/KPIs/Dollars/Milestones) and lenses toggleable; guided setup + admin settings.
- 2026-12-18 — Helm starts after approval; intake fields record where/when approved.

## Changelog

- 2026-12-21 — v47: full vocabulary cleanup with invented dummy replacements; renamed segment data fields, portfolio IDs, CSV sample role, tests and docs; public repo history reset to clean commit `e2f51b4`; hosted seed verified clean; 76 unit/API + 29 E2E pass.
- 2026-12-21 — v46: Did-it-deliver hero, Kudos rollup wall, mandatory signed-off PIR to close, 30/60/90 benefit checks, outcome bridge slide, decision follow-through.
- 2026-12-21 — v45: decisions name who decides ("asked by" + "Decision from" or needs a decision maker), Complete violet and distinct from Ahead/On pace, post-implementation review block, completed-outcomes Brief slide.
- 2026-12-21 — v44: prioritized Feed (For you + folded realm preview, counts add up) and Brief flow + length presets (Quick 6 / Standard 13 / Full 18).
- 2026-12-21 — v43: calmer My feed: one header/scope/filter row, Needs you action panel, slim update round, scannable cards with folded comments; leaders see whole portfolio.
- 2026-12-21 — v42: Brief available to every signed-in role, scoped to own work/edits/follows/department; scope setting labels updated.
- 2026-12-21 — v41: hosted preview passcode gate + noindex/robots.txt; Brief cover tiles, results spotlight, protect/watch chips, blocker ageing, ask stakes, close recap; DEMO_SCRIPT.md + PILOT_PLAN.md added.
- Older entries: [docs/CHANGELOG.md](docs/CHANGELOG.md).
