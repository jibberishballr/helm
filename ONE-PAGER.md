# Helm — One-pager

**Status:** Prototype v47 live · 76 unit/API tests + 29 E2E checks · single clean git history · **Updated:** 2026-12-21

## Links
- Live (shareable, works off this computer): https://jibberishballr.github.io/helm/
- Repo: https://github.com/jibberishballr/helm (public · GitHub Pages from `master` root, `.nojekyll`)
- Local: http://127.0.0.1:4186/ (local prototype server, port 4186)
- Kudos wall: http://127.0.0.1:4186/#/kudos (rollup by initiative, project and portfolio + what we learned)
- App: `index.html` · `app.js` · `logic.js` · `styles.css` · `server.mjs`
- Test & sign-off checklist: `TESTING.md`
- Launch & production gates: `LAUNCH.md`
- Demo script: `DEMO_SCRIPT.md` · Pilot plan: `PILOT_PLAN.md`
- Docs: `README.md` · `SPEC.md` · `DESIGN.md` · `STRUCTURE.md` · `ROADMAP.md` · `SECURITY.md` · `FIELD_AUDIT.md` · `COMPETITORS.md`
- Backup: public repo https://github.com/jibberishballr/helm + git bundles in `E:\AI Important\IMPORTANT OPENCODE BRAIN BACKUP\projects\helm\`
- Reminder: review reminder set for **Sun 20 Dec 2026, 09:00** (automation `Helm v17 review reminder`)

## What I need from you
- [ ] Beta test: use the checklist in TESTING.md (P0 items + K1–K7 / L1) on the local server and hosted preview; send anything that looks wrong, confusing or missing.
- [ ] Review the cleaned synthetic vocabulary (nothing from the earlier source data or taxonomy remains): segments are Climate Systems, Home Services, Builder Solutions, Fluid Systems, Metalworks & Safety, Commercial Spaces, Industrial Works and Facility Essentials; renamed initiatives include North Region Market Expansion, Order Desk Standard Work, Customer Studio Refresh and Private Label Sourcing Expansion. Tell me if you want any other names changed.
- [ ] Share the hosted preview passcode only with invited testers: send it in chat/DM (not committed here). If you want a different passcode, tell me the word/phrase and I will set it.
- [ ] Sign off in TESTING.md when the P0 items pass, or reply with your name/date and "signed off" / "signed off with notes". Phone install check is the only thing still open for next week.

## Backlog
**Next up**
- [x] Email transports (Microsoft Graph for M365, SMTP STARTTLS/TLS, webhook) + scheduled digest + per-kind email preferences — v31 (needs your M365 app registration or Gmail app password to actually send)
- [x] Entra SSO code hardening: ID token verification, group→role mapping, opt-in auto-provision, rate limiting, session sweeps — v31 (app registration on your tenant still needed to test live)
- [ ] Entra ID app registration on the real tenant + HTTPS/TLS proxy before any real data
- [x] Snapshot management: expiry, revoke, list, copy — v32
- [x] CSV exports for Portfolio and Decisions — v32
- [ ] Deck PPTX/PDF export beyond Print / PDF
- [x] First-run guided tour (60-second, auto once per person, replay from prefs/shortcuts) — v31
- [x] PWA manifest, icons, service worker offline shell, brief touch swipe, standalone safe-area padding — v32
- [x] Real-data CSV import with downloadable template, validation and import report — v33
- [x] Browser E2E smoke tests (playwright-core + system Edge, 12 checks) — v33
- [ ] Sources connectors (Jira/ADO/Workday), sample-data "try this" prompts, real phone install check
- [ ] Automated browser E2E tests (Playwright) to guard UI regressions like the sign-in filter bug
- [x] **Briefing visuals (owner ask 2026-12-19):** richer graphics across the Brief/deck and where useful elsewhere — trajectory sparklines per initiative (pace line vs expected), portfolio heat-map or treemap slide, milestone timeline/Gantt (plan vs projected end, blockers as bars), results gauges/target bars, blocker ageing chart, value waterfall; inline SVG so the static Pages demo needs no new dependencies; keep the calm Morning Ledger look (one idea per slide, plenty of negative space).
- [x] **PMO vs Admin, ownership edit grants, change history (owner ask 2026-12-20):** PMO all-seeing not all-editing; Admin all-seeing and editing; owners edit what they own and grant edit to others (initiative & project level); change history with who/when for every portfolio/plan/access/role change — v25
- [x] **Decision routing (owner ask 2026-12-20):** decisions owned by who can actually decide (any level); unsure → mark unknown; PMO/whoever knows routes it or escalates it; non-exec asks stay visible to their decider and off exec slides — v24
- [x] **Permission-based roles + server foundation (owner ask 2026-12-20):** Admin/Executive/Manager/Contributor/Viewer roles from a permission catalog, Access & roles + audit log, server API + SQLite sessions + server-enforced visibility/posting/roles + Entra OIDC scaffold — v23
- [x] **Sub Admin split (owner ask 2026-12-20):** IT sysadmins hold Admin; PMO director holds Sub Admin (everything except IT-owned roles, people/directory management and data reset/import); sticky recovery plan fixed; searchable people selectors + sign-in search; edit-access notifications with Notify them checkbox (Helm + email demo, silent option) and "Edit access you've been given" rail — v26
- [x] Move portfolio data, initiatives, blockers, recovery plans/decisions, preferences and workspace settings to the server API + SQLite — v28/v29
- [x] Portfolio-wide resource-pool what-if (move capacity across initiatives, not just projects) — v19
- [x] Comment notifications / @mentions; bell for comments and waits — v30/v30.1
- [ ] Real digest email delivery (preview exists)
- [ ] Intake sync: approved items from approval/portfolio tools into New initiative
**Later**
- [x] Security hardening, performance pass and mobile readiness (v20 — CSP/headers/sanitisers, cached directory + in-place search, 390px layout verified)
- [x] Permission-based roles + server-enforced visibility/posting rules + Entra ID OIDC scaffold (v23; local server mode)
- [ ] Entra ID app registration + real SSO; directory & profile privacy enforced server-side; rate limiting + HTTPS production hardening
- [ ] Custom lens table (product line, stage-gate) beyond domains/segment/region/theme/program
- [ ] Approval-process blockers for Finance/HR (private note field, approval handoff)
- [ ] Undo for task delete & plan save; conflict detection beyond same-tab BroadcastChannel
- [x] Accessibility & mobile pass — v30 (focus trap, aria-live, reduced motion, mobile CSS; device check still open)

## Decisions locked
- 2026-12-20 — People pickers must pop up suggestions while typing (combobox), not just filter a closed select. Email delivery uses server env transport (webhook/SMTP) with queued outbox fallback; directory emails are filtered server-side; snapshot links are read-only frozen capability links.
- 2026-12-20 — Workspace settings/brand, personal preferences and directory privacy flags are stored server-side in server mode; stale portfolio saves are rejected (409) and reloaded rather than silently overwriting.
- 2026-12-20 — The global search bar also finds people; "N new" on Feed must equal N visible New cards, and clicking one marks it read and updates the count.
- 2026-12-20 — IT sysadmin people hold Admin; a PMO person can hold Sub Admin (everything except IT-owned controls: roles, people/directory management, data reset/restore/import).
- 2026-12-20 — Edit-access alerts are opt-out per action (MS-style Notify them checkbox): checked sends Helm notification + email; unchecked grants/removes silently while access stays visible in Who can edit, the project and the feed rail.
- 2026-12-20 — PMO is all-seeing, not all-editing; Admin is all-seeing and all-editing (explicit system administrator). Ownership grants edit: owners of an initiative or project can edit it and give edit access to others; Viewer stays read-only. Change history must show who made what changes and when.
- 2026-12-20 — Roles are permission-based, not job-title-based; admins assign roles (Admin (PMO), Executive, Manager / lead, Contributor, Viewer).
- 2026-12-20 — A decision needed is owned by who can actually decide (any level, director/manager fine); if unsure it is marked unknown and PMO or whoever knows routes it / takes it up the line; non-exec asks stay visible to their decider but off the exec brief's decision slides.
- 2026-12-18 — Synthetic demo data only (Halden Supply Group); US English; navy/sand Morning Ledger look + 7 identity lifts.
- 2026-12-18 — Exec view is a shared Brief (Execs + PMO by default; admin setting).
- 2026-12-18 — Share has no recipient picker: link row + worth-sharing / since-last-shared highlights.
- 2026-12-18 — Blockers have one owner who can unblock them and are separate from tasks; execs mostly don't own blockers.
- 2026-12-18 — Executives don't post updates unless they own the initiative or are named delegate.
- 2026-12-18 — Directory is PMO/admins only by default.
- 2026-12-18 — Workspace is modular: measures (OKRs/KPIs/Dollars/Milestones) and lenses toggleable; guided setup + admin settings.
- 2026-12-18 — Helm starts after approval; intake fields record where/when approved.

## Changelog
- 2026-12-21 — v47: full vocabulary cleanup — all inherited third-party business taxonomy, portfolio labels and source terms removed from seed data, code, segment data fields renamed to segments/segment, CSV template, tests and docs; replaced with invented equivalents; public repo history reset to a single clean commit; 76 unit/API + 29 E2E pass.
- 2026-12-21 — v43: calmer My feed — one header + one scope switch + one type-filter row (zero-count chips hidden, saved views inline), compact "Needs you" action panel with folded exec area-blockers, slim collapsible Update round, scannable single-column cards (actor/verb/time/type header, initiative eyebrow, bold change headline, short context, quiet footer), comments folded behind a count toggle, leaders get the whole portfolio in My feed, filter-aware empty state; old duplicate who-filter row and separate composer removed.
- 2026-12-21 — v42: Brief available to every signed-in role, scoped to own work/edits/follows/department unless leader/Admin/PMO or workspace scope says all; scoped deck, scope dropdown, "Scoped · N of M" pill and empty state; General → Brief scope setting labels updated.
- 2026-12-21 — v41: hosted preview passcode gate + noindex/robots.txt; Brief cover tiles, results spotlight, protect/watch chips, blocker ageing chart, ask stakes, close recap; DEMO_SCRIPT.md + PILOT_PLAN.md.
- 2026-12-21 — v40: signed-in avatar opens a dropdown account menu (identity, My feed, My preferences, Settings, digest, Sign out); testing sign-in moved to Settings → Testing sign-in (beta), auto-hidden when demo sign-in off; LAUNCH.md added; 23 E2E checks.
- 2026-12-21 — v39: gear removed from header (Settings via avatar only); Gmail connection collapsed as optional; ad hoc mail links use official Gmail mailto compose + Mail app mailto + .eml; prototype email treated as optional/simulated.
- 2026-12-21 — v38: ad hoc email using your own Gmail: outbox rows get Open in Gmail (pre-filled compose) and .eml draft download; SMTP settings form writes secrets/helm.env and applies immediately; 70 unit/API + 21 E2E.
- 2026-12-21 — v37: final header (Brief/Feed/Portfolio/Decisions + Search/bell/gear/avatar), More/Jump removed; Search gains Initiatives filter; Benefits & value, Directory and Sources & connections moved into Settings tabs with role gates; avatar account sheet clarified; Gmail client ID/secret paste form saves to secrets/helm.env and enables Connect Gmail without restart; 69 unit/API + 21 E2E.
- 2026-12-21 — v36: simpler top bar (4 tabs + More menu; Search/bell/avatar only) and Account → Settings; role-based settings verified; updates now require movement (update round/cog open the change-driven post form); Gmail connection via Google OAuth (connect/callback/disconnect, Gmail API send, SQLite token) and clear SMTP empty-password handling; 68 tests + 21 E2E.
- 2026-12-21 — v35: visual 16-slide landscape deck PDF for share/print/snapshot; text-only share and snapshot helper copy; Present fixed 16:9 stage scaled to fit; Creator role + protected last Creator/Admin + secrets/helm.env with Creator jibberishballr@gmail.com and Gmail SMTP ready for app password; profile photo upload (local + server); daily "Your update round" + one-sentence quick update; 21 E2E checks.
- 2026-12-21 — v34: Share defaults to PDF (real client-side PDF) with Text option; full-screen Present mode with Exit button; top-bar Jump palette; initiative gear Actions (incl. Who can edit focus); two-click confirmation on all deletes/revokes/archives/resets/restores; hosted Snapshot link opens Share sheet; 18 E2E checks.
- 2026-12-20 — v33 sign-off checklist added in TESTING.md (P0/P1 items with roles, steps and expected results, plus sign-off block); ONE-PAGER asks updated.
- 2026-12-20 — v33: real CSV initiative import (template, header aliases, add-or-update by code, plan/result columns, validation report, server persistence); browser E2E smoke suite (npm run e2e, 12 checks); fixed cover-slide CSS that overlapped the Brief toolbar buttons.
- 2026-12-20 — v32: snapshot links now expire (default 30 days), list/copy/revoke in a sheet, revoked/expired return 410; Portfolio and Decisions Export CSV (UTF-8 BOM, Excel-safe); PWA manifest + icons + service worker offline shell (never caches /api); brief swipe navigation and standalone safe-area padding; 66 tests.
- 2026-12-20 — v31: Microsoft Graph sendMail + SMTP STARTTLS/TLS transports and guidance; per-kind email preferences (mentions/comments/tags/access/digest); scheduled digest with admin schedule, test, run-now and background sender; Entra OIDC ID-token verification (RS256/JWKS, aud/iss/nonce/exp), group→role mapping, opt-in auto-provision; auth rate limiting and session/state sweeps; first-run 60-second tour; 65 tests.
- 2026-12-20 — v30.2: comments now append inline without jumping (box clears and keeps focus, new comment highlights then fades); deleting a comment removes it in place; comment/mention/tag notifications store postId + commentId and Open jumps to the initiative, highlights the post and the exact comment (auto-scrolls to it); comment/mention notifications show Open even without an initiative.
- 2026-12-20 — v30.1: fixed avatar sign-in search (rows were hidden by CSS but still shown; now filters live and Enter picks the first match); comment box now shows an @mention people picker (type @ + name, arrows/Enter or click, inserts @Full Name and notifies them).
- 2026-12-20 — v27: global search finds people (name/title/department/role, @name, People chip; opens profiles with privacy respected); Feed "N new" count equals rendered New cards and clicking a New pill/card marks it read and decrements the count.
- 2026-12-20 — v28: portfolio data + recovery plans/decisions persist server-side in SQLite (/api/portfolio GET/PUT) with diff-based ownership authorization (editors, project leads, blocker owners, exec decisions, routing, Sub Admin/Admin), debounced client saves and rollback/reload on refusal; static Pages stays localStorage; 51 tests.
- 2026-12-20 — v26: Sub Admin role for PMO (everything except IT-owned roles, people/directory and data controls; Admin stays IT sysadmin); recovery plan no longer sticky; searchable people dropdowns everywhere + sign-in search; edit-access notifications with "Notify them" checkbox (Helm + email demo, silent option), Notifications feed band and "Edit access you've been given" rail; 49 tests.
- 2026-12-20 — v25: PMO vs Admin split (PMO all seeing, not all editing; Admin sees & edits everything, explicit admin account added); owners edit their initiative/project and grant edit (server-enforced editors table + API, role/editor sync to client); change history (who/when for portfolio, plans, decisions, access, roles) on initiative pages + Settings → Change history; 46 tests.
- 2026-12-20 — v24: decision routing — named decider of any level, unknown → "Needs routing" for PMO/whoever knows, Decide sheet for non-exec deciders, non-exec asks stay off exec brief decision slides; 41 tests.
- 2026-12-20 — v23: permission-based roles (5 roles + permission catalog) with Settings → Access & roles and audit log; server foundation (JSON API + SQLite sessions, server-enforced visibility/posting/roles, Entra ID OIDC scaffold, CSRF + body limits); static Pages demo falls back automatically.
- 2026-12-20 — v22: brief visual variety (16 slides) — value stacked bar + bucket cards, clickable risk bubble map, blocker-age bars, cost-of-waiting on asks.
- 2026-12-20 — v21: fonts self-hosted (zero third-party requests, tighter CSP: font-src/style-src self), server allow-list + woff2 MIME, Settings → Data → Reset demo data; recommendations priority list recorded in ROADMAP (server+SSO first).
- 2026-12-20 — v20: latest-update title opens the post; results ring overlap fixed (ring % above value, verified screenshot); mobile readiness (390x844 verified); security hardening (server limits/CSP/headers/traversal, meta CSP, localStorage sanitisers + tests); performance (directory index cache, in-place search, caps); ?demo=1 skip-setup; Teams/Slack brainstorm recorded; 29 tests.
- 2026-12-19 — v19: New pills + mark-as-seen bar, Your latest update callout, who-filter (My posts / My projects / Mentions), Edit/Delete on Latest update card, applaud animation, ring fit fix ($19.5M), timeline "needs × pace" + Approved plan wording, portfolio-wide resource what-if.
- 2026-12-19 — v18: briefing visuals (ring gauges, domain slip bars, treemap slide, trajectory charts, plan-vs-projected timeline slide, deep links #/brief/N); social post Edit/Delete (+ Undo, edited marker, comment delete); tag people with notification cards/badge/deep jump; posting lands on and highlights the new post; fixed hover underline on non-clickable scope post titles.
- 2026-12-19 — Hosted demo on GitHub Pages (https://jibberishballr.github.io/helm/); public repo `jibberishballr/helm`; `.nojekyll`; verified all views load with zero errors from Pages.
- 2026-12-18 — v17: calmer detail page (Latest update hero, focus stats, sheets for Post/Edit/Roll-up, recovery plan only when needed); blocker Nudge + handoff wording + inline Blocked-by task badges; narrative portfolio/initiative roll-ups (Wins / Progress / Challenges, select-all, drafted editable narrative); Directory PMO-only default; intake Approved by/on.
- 2026-12-18 — v16: blocker owners + blocks (project/task) + private; execs don't post; guided multi-change initiative/project posts; initiative + portfolio roll-ups; comments; Directory profiles + privacy; digest preview + avatar badge; Plan → Projected rows + what-if capacity shift; undo, editing presence, conflict banner.
- 2026-12-18 — v15: avatar sign-in + shared Exec view; My feed for everyone with Waiting on you; structured change-driven posts; Settings split (My preferences + Admin) with Brand moved in; people directory routing asks by reporting line; regions/themes lenses; share from feed; new initiative, archive, project/result edits.
- 2026-12-18 — v13–v14: personal view (signed-in-as, My feed), simpler share with link row, modular workspace with setup wizard and admin settings.
- 2026-12-18 — v12: context-aware share with last-shared digest; role-aware ranking.
