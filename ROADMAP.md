# Helm — roadmap and point of view

Owner brief, 17 Dec 2026: "think bigger: what else can make us better and set us apart from the pack?"
This file holds the strategy, the integration backlog, and what is built vs next.

## The wedge (unchanged, sharpened)

Executives do not want another work-management tool. They want the answers — **are we on track against our targets, what's winning, what's slipping, where do you need me, what's the plan** — produced automatically from data teams already keep, in something they can read in five minutes. Helm is an **executive briefing and decision system**, not a dashboard: a generated slide deck for the meeting, a social-style live feed for everything else, and a portfolio deep end for PMOs.

## What is in the prototype now (17 Dec 2026)

- Auto-generated **Brief deck** (one idea per slide, ← → keys, Contents, scope by portfolio)
- **Feed** (social stream: decisions, wins, progress, plans, risks; applause; PMO composer)
- **Portfolio** (treemap pulse board + full exception queue + pace filters → e.g. all critical initiatives)
- **Initiative page** (PMO narrative, results vs target with pace plot, projects → tasks, POC card, plan + ask editor; PMO can update results)
- **Sources** (upload + column mapping + snapshot load; demo data loaded)
- **Global keyword search** (`/` — name, code, owner, portfolio, result, milestone)
- **POC everywhere** — a named expert with email on slides, queue rows and the initiative page
- **Live updates** — when the PMO saves a plan or result in another tab, an open brief shows a "Live update" bar with *Jump to the slide* (or *Open the initiative* if not on a slide)
- **Brand studio** — wordmark, 8 color tokens with automatic tints, display/body fonts, 4 presets; saved per browser (per-company style in production)
- **Portfolios as lenses** — by area (Technology, Operations, Sales, Supply Chain, People & Safety, Finance & Legal), by business segment and by cross-domain program; one initiative can sit in an area and one or more segment portfolios
- **Synthetic, genericised data** — Halden Supply Group (fictional): 48 initiatives, 125 projects, 651 tasks, 9 portfolios, invented people with `.example` emails. No real company data anywhere in the repo.

## Big bets — what sets Helm apart from the pack

Ordered by "how much it would be missed if a competitor lacked it". Each one is a differentiator, not a feature list.

### 1. The brief that builds itself — and presents itself
Every other tool asks an exec or PMO to assemble a readout. Helm generates the deck from live data. Push it further:
- **Present mode**: full-screen slides, clicker keys, a "what changed since last brief" slide, speaker notes generated (talking points per slide, likely questions with the POC to answer each).
- **Export / share**: PDF, PowerPoint, email digest, Slack/Teams card, a read-only link that always shows the latest as-of state.
- **Templated briefing types**: Monday brief, MBR/QBR pack, board pre-read — same engine, different slide set.

### 2. Live briefing (built in prototype, make it enterprise-grade)
The brief is alive while it's on screen: PMO updates a plan or result → exec gets a "Live update · Plan updated: X — Jump to the slide" notice. Next: server push (SSE/WebSocket) across users, slide-level "changed" badges, and a *presenter* role that can push everyone to a slide.

### 3. Decision ledger — close the loop on asks
Asks currently live on decision slides and in the feed. Make every ask a record: **who decided, when, which option, why, and what happened next**. Show "decision debt" (asks open longest) and "closed decisions" on the next brief. This is the accountability layer no dashboard has.

### 4. Win replication that proves itself
We already put "why it's working" and "copy it to" on win slides. Next: attach the playbook to the receiving initiative, then track whether its pace improved — **evidence that the secret sauce transferred**. That turns "wins" from celebration into a portfolio learning system.

### 5. Data trust as a feature
Source data is optimistic and hollow (the original export had 0 of 780 mitigation plans filled, interdependency fields empty, reported health nearly all green). Helm already shows reported vs derived health. Next:
- **Confidence score per initiative**: freshness, share of tasks with a recorded status, owner/sponsor present, result evidence.
- **Optimism drift** alert: reported Green vs derived Behind for N weeks.
- **"What changed" diff** between snapshots, and a *never been green* view.

### 6. Portfolios as saved lenses + dependency map
Portfolios by area and type exist. Next: custom saved lenses (rules: tags, value bands, segments, owners) and an **interdependency view** (cross-team blockers as first-class objects) — the field PMO spreadsheets never fill in.

### 7. Narrative with a POC attached (built in prototype, make it effortless)
PMO narrative at initiative and project level, auto-collecting wins/losses/decisions into the story; a named POC with email on every slide item and row. Next: an AI drafting assistant for the PMO (draft narrative from results + tasks + exceptions, human approves), narrative quality checks ("does it cite a result, a risk, a plan?"), and "Ask the POC" one-click from the deck (email / Teams / chat).

### 8. Outcome-first model — not tasks — on two axes
Results vs targets (OKR / KPI / dollars / task completion) drive everything; tasks and projects exist only to explain the pace. Every result is judged on **pace** (trajectory: at risk / behind / on pace / ahead / goal hit) and **attainment** (absolute result: above goal / at goal / within acceptable range / below acceptable range). Goals hit get a jade celebration slide and a post-mortem offer that turns the win into a playbook. Measured three ways: initiative, domain, segment (segment), plus cross-domain programs. Keep it: work-management suites are activity-first, which is why execs don't read them.

### 9. Company style is part of the product (built in prototype)
Brand studio: wordmark, 8 color tokens (soft tints derived automatically), display and body fonts, presets. Presets are fine for now; the long-run need is **easy company onboarding**: paste your website or upload a logo / brand guide and Helm proposes palette and fonts, one click to accept. Then: real logo upload, per-tenant config, custom domain, branded email/Slack digests.

### 10. Integrations as a first-class moat
See the backlog below. The wedge: **read from everything, write to nothing** (no migration, no write-back to source tools); a **universal results mapper** so any tool's measures become Helm results.

## Integrations backlog (major platforms, priority order)

| Priority | Integration | Direction | Why |
|---|---|---|---|
| Now (v1) | **CSV / Excel (.xlsx) upload + column mapping** | Read | What PMOs actually have; built in prototype (seeded mapping) |
| Next | **SharePoint / OneDrive (Excel & Lists)**, **Google Sheets** | Read (scheduled) | Most PMOs keep masters in spreadsheets; pull a snapshot on a schedule |
| Next | **Jira** (Cloud/DC), **Azure DevOps** | Read | Teams live here; map epics/initiatives, statuses, story points, dependencies |
| Next | **Airtable** | Read | PMO trackers and roadmaps; easy API, table/field mapping |
| Next | **Smartsheet**, **Monday.com**, **Asana**, **ClickUp**, **Microsoft Planner / Project** | Read | Wherever teams already plan work |
| Next | **Microsoft Entra ID** (OIDC/SSO), groups for roles | Auth | "SSO is what most will use"; roles from SSO groups |
| Next | **ServiceNow** (ideas / demand / portfolio), **Workday** (initiatives), **Salesforce** (results data) | Read | Enterprise systems of record |
| Next | **Slack**, **Microsoft Teams**, **Outlook** | Out | Push brief, asks, decisions, live updates to where execs already are |
| Later | **OKR tools**: Viva Goals, Workboard, Betterworks, Perdoo, Ally | Read | Import key results and results history |
| Later | **Power BI / Tableau** | Read | Pull measures for results; embed Helm tiles |
| Later | **Snowflake / Databricks / BigQuery** | Read | Warehouse-backed results at scale |
| Later | **Okta / Ping Identity** (in addition to Entra) | Auth | Enterprise SSO choice |

Connector design rules: read-only by default; per-tenant credentials in a secrets store; a **mapping workspace** per connector (source → Helm canonical field); every load is a stamped snapshot (re-load replaces that source's snapshot, never merges silently); recorded health is kept verbatim and derived pace is computed on top.

## Where the "beyond" could go (parked ideas)

- **Portfolio analyst agent** (like WorkBoard's) that answers follow-up questions about the brief using the same computed facts, always linking to the source result and POC.
- **Benchmarking** across anonymised tenants (optional, off by default): "your pace on rollout initiatives vs peers".
- **Scenario sliders** on the decision slide: "what if we approve the moved date?" → show the result pacing change.
- **Mobile pull**: the deck already fits a swipe model; a 60-second phone brief with push when an ask lands.
- **Embeddable brief widget** for intranets and Teams tabs.

## Build order (next sprints)

1. **Production app** — Next.js App Router + Auth.js OIDC (Entra ID) + SQLite via `node:sqlite`, reusing `logic.js` as the rules engine; server persistence, real auth, real CSV/XLSX parsing; per-tenant tables.
2. **Live server push** (SSE) replacing the prototype's BroadcastChannel; decision ledger table + slide for decisions.
3. **Integrations wave 1** — Excel/SharePoint, Google Sheets, Jira, Airtable, Slack/Teams digest; mapping workspace per source.
4. **Brand per tenant** (logo upload, fonts, colors, custom domain) and **PPTX/PDF export + present mode**.
5. **Win replication tracking** and **data trust score**.


## v7 status (17 Dec 2026) and recommended next features

Built since the last roadmap pass: results gated on their enabling work (not measured until the driver goes live); concise why-it's-behind on failing results; story-point forecasts from actual pace with blockers that add days and record how far the estimate moved when removed; execs answering asks on the slide with an assigned executive who works with the POC who raised it; multiple domains and segments per initiative (Sales is a domain, Commercial Spaces a segment); simplified Sources mapping + 11 direct app connectors; plain-language examples with no buzzwords.

Recommended next features, in order:

1. **Decision ledger and follow-through.** Today a decision is recorded on the plan. Next: a ledger of every decision (who, when, which option, why, assignee), how long each ask waited, and whether the assigned executive's work actually started — with an open-decisions slide in the next brief.
2. **Benefit-realization view.** We now know each result's go-live driver and its pace/attainment. Show results grouped by driver state — waiting on go-live · live and on track · live and below range · at goal — with benefits realized vs planned ($ and counts). This is the exec answer to "are the projects actually paying off?".
3. **Forecast history and blocker ageing.** Chart the forecast for an initiative over time, show forecast drift after each blocker/decision, and flag blockers open longer than N days with who is holding them.
4. **Integrations wave 1** (owner-approved): Excel/SharePoint, Google Sheets, Jira, Airtable, Slack/Teams, Entra ID SSO — the connector previews and direct mappings are already in the prototype.
5. **Present mode + export** (PPTX/PDF, share link, email digest) and **brand onboarding** (suggest palette and fonts from a website or brand guide).
6. **Win replication tracking** (attach playbook → watch the receiving initiative's pace) and **data-trust score** (freshness, status coverage, ownership before an exec trusts a green).
7. **Decision options with impact** — when a PMO raises an ask, attach 2–3 options with cost/date effect ("2 extra FTEs ≈ $95k, keeps August date" vs "extend to 28 Feb, no extra cost") so the exec answers from the slide.


## v8 shipped (18 Dec 2026) — and what is left

Shipped: reactive recommendations/next steps after decisions; search filters + operators; live result ETAs; **Decisions** view (decision ledger + follow-through, demo history + live answers); **Value** view (benefit realization, forecast watch, blocker ageing, playbooks copied, data trust); trust score on every initiative; Present mode + Export; brand suggest from colors/URL; Wave 1 badges on Sources; FIELD_AUDIT.md field/audience audit.

Still to build (recommended order): 1) production app + real connectors (wave 1); 2) decision rationale/options with cost-date impact on answers, follow-through dates and nudges; 3) persisted result & forecast history (real trend lines instead of reconstructed from current pace) and blocker ageing alerts; 4) task assignee + last-updated for staleness, data-trust over time; 5) role split Exec / PMO / Chief of Staff-Finance / POC contributor; 6) schema clean-up from FIELD_AUDIT.md (derive aliases, drop duplicate milestones/percent/lowerIsBetter, add missing fields).


## v9 shipped (18 Dec 2026)

Recent-pace forecasts (last 8 weeks drive velocity; trend vs earlier weeks), at-risk always carries a why and a blocker, PMO-tracked decision log separate from executive asks, more-info keeps the ask open, follow rec names the initiative, cross-domain programs = portfolio lenses over initiatives (initiatives stay accountable), US English across everything, demo forecast numbers softened, brand color matching from real hex codes.

Next (unchanged order): production app + connectors wave 1 (Excel/SharePoint, Google Sheets, Jira, Airtable, Slack/Teams, Entra ID SSO); decision answers with options + rationale and follow-through dates/nudges; persisted history (results, forecasts, trust) for real trend lines; role split Exec / PMO / Chief of Staff-Finance / POC contributor; schema cleanup per FIELD_AUDIT.md (derive aliases, drop duplicate tasks/percent/lowerIsBetter, add assignee/lastUpdated/rationale).


## v10 shipped (18 Dec 2026)

- PMO can work in Helm without another tool: edit details + narrative, task status, add task/project/result, mark results live, add/resolve blockers; data persisted locally and broadcast live.
- Interchange: Export Helm JSON, Export tasks CSV, Import Helm JSON, Reset to demo. (Generic CSV/XLSX parse = production.)
- Color/identity uplift: navy masthead, amber accents, sand dotted paper, navy cover card, cobalt primary actions.
- Gaps listed in SPEC.md "Known gaps": partial edit coverage (rename/re-date/delete/new initiative admin), last-write-wins conflicts, no edit history/undo, real spreadsheet parsing, comments, mobile tables/a11y, and all production items (SSO, server DB, audit log, connectors, notifications).


## v11 shipped (18 Dec 2026)

Share sheet (copy link/summary, email, Slack/Teams demo); collapsible projects and inline task editor (name/due/points/delete) for PMO; calmer whole-app spacing; three new identity lift presets (Cobalt Paper, Terracotta Ledger, Sage Boardroom); security pass with CSP/headers and hardened import (SECURITY.md).

Next: prototype gaps — new initiative + archive/delete, project edit, result target edit, undo + edit history, last-write-wins conflict warning, real CSV/XLSX parsing, accessibility + mobile table pass; then production app + connectors wave 1 + server auth/audit.


## v12 shipped (18 Dec 2026)

Context-aware share: recipient-aware, last-seen-aware digest with deltas since the last share to that person (first share = worth-sharing highlights; later shares = only what changed — decisions, asks, pace, blockers, forecasts, plans, status). Persisted per recipient+scope snapshot.

Recommended next on sharing: scheduled digests (Monday 7:00 auto-send to each exec with their own delta), expiring read-only share links with access log, nudge when a shared ask gets no response in N days, threaded comments on a shared item, real Slack/Teams cards (block kit/adaptive cards), per-recipient frequency preferences.


## v13–v14 shipped (18 Dec 2026)

- Personal view: Signed-in-as switcher (execs by role, PMO operator); Feed defaults to My feed (their domain, asks waiting, their decisions, follows) with Everything toggle; brief cover names the person. Share sheet: "For" removed; Link row with copy-link; highlights = worth sharing / since you last shared.
- Modular workspace: guided first-run setup (5 steps) + Admin & settings — measure toggles (OKRs / KPIs / Dollars / Milestones), structure toggles (segments, programs), pace thresholds, starter rules R1–R5, executives editor; settings apply live (band columns hide, rules/thresholds in logic.js) and persist.
- Next: real SSO identities replacing demo switcher; per-user save of view preferences; more config (custom domains/segments/programs admin, add initiative, archive); production push/connectors.


## v15 shipped (18 Dec 2026)

- Avatar sign-in menu (no persona dropdown, no role switch); shared Exec view with visibility setting.
- My feed for everyone (work, follows, domain for execs, waiting-on-you band with asks/follow-throughs/blockers); scope My feed / Following / Everything; whole-card click; Share on every feed card.
- Change-driven structured posts (status, result, blocker, milestone, decision) with workspace / team / executives-only visibility; Nothing-changed button; demo posts; 5 structured post types in feed.
- Settings: one gear → My preferences (per person: default feed, start page, density, motion, week start, notifications, applause) + Admin (General, Measures, Structure, Rules, People & directory with Workday/Teams sync + CSV import, Brand moved in, Data with archive/restore).
- People directory with reporting lines; answerer derived by manager chain; decision assignee defaults to the answerer; directory editable by CSV import.
- Registers: regions + strategic themes as lenses (26 portfolios); structure audit in STRUCTURE.md.
- Prototype gaps closed: new initiative, archive/restore, project edit, result target edit, directory import, keyboard card activation.
- Next: custom lenses table (products, products lines, stage gates), comments on posts, digest email/rendering, real SSO + server-side permissions, conflict detection on simultaneous edits, notifications, connectors wave 1.


## v16 shipped (18 Dec 2026)

- Blockers with one owner who can unblock them + what they hold up (project/task) + private; Waiting on you lists only your own blockers (direct Mark unblocked + undo); read-only Blockers in your area band for executives; detail forms and cards updated.
- Executives no longer post updates unless they own the initiative or are named delegate; whoCanPost setting (owners/leads/delegates/PMO default); update delegate per initiative.
- Guided multi-change post form (tick one or more: status, result, blocker, milestone, decision; combined changes[] post, draft-safe toggling, nothing-changed); initiative OR project level (project status/percent, restricted milestones, project blocker default, no results at project level); post Undo.
- Roll-ups: initiative roll-up from selected project updates; portfolio roll-up for any scope (e.g. All-Sales update) from selected candidate changes or status lines; scope posts in Everything + department My feeds; seeded Sales roll-up.
- Comments on posts (feed + detail), seeded comments.
- Directory view + person profile for everyone: reporting line, responsibilities, blockers they can unblock, asks/follow-throughs, visible updates and comments; privacy (hide profile, hide email); person links across the app.
- Monday digest preview (account menu + preferences) and avatar waiting-count badge.
- Plan vs projected dates per project (with blocker days + variance); what-if shared-capacity shift simulator (logic.simulateShift) showing impact on donor and receiver.
- Undo on blocker resolve/post/archive; editing presence over BroadcastChannel; sticky conflict banner when a live update arrives mid-edit (keeps typed input, Load the latest).
- Tests: 26 pass. Next: portfolio-wide resource pool what-if across initiatives, real email/digest delivery, approval-chain tasks for Finance/HR control processes, server-side identity/permissions, custom lens table, comments notifications/mentions.


## v17 shipped (18 Dec 2026)

- Blocker stewardship: blocker owners are directors/leads by default (no exec-owned open blockers in seed); Nudge from the exec area band records nudgedBy/nudgedOn; resolved state reads “Unblocked … next: {lead} moves …”; inline “Blocked by” badges under affected tasks.
- Calmer initiative page: single column, Latest update hero first, three focus stats (Pace / Projected finish / Open blockers), Post/Edit/Roll-up in sheets, Recovery plan only when needed, add-blocker & what-if collapsed, projects & tasks last; trust/POC footer line.
- Narrative portfolio roll-ups: Wins / Progress / Challenges grouping, select-all per section + clear, auto-drafted editable narrative, narrative-styled feed/history cards; initiative roll-up sheet with narrative.
- Directory restricted to PMO & admins by default (General setting can open to everyone); person links plain for staff when restricted.
- Intake fields on new/edit initiative (Approved by / Approved on), shown on header.
- Next: intake integration (approved-item sync from portfolio/approval tools), same what-if across a portfolio resource pool, mention notifications/comments bell, real digest email, SSO + server permissions, custom lens table.


## Briefing visuals (owner ask, 2026-12-19) — NEXT

Make the Brief (and the Detail/Portfolio where it earns its place) look like a designed executive briefing, not a text deck:
- Trajectory sparkline per initiative / result: actual attainment since go-live against the expected pace line, projected to target (SVG, ~8-week velocity slope).
- Portfolio at a glance: treemap or heat-map of initiatives by committed $ and pace (one slide, calm palette).
- Timeline / Gantt: initiative and project bars with plan bar vs projected bar, blocker bars, today marker; a "milestones ahead" slide.
- Results: gauge / target bars for OKRs, KPIs, dollars instead of numbers + dots.
- Momentum: small multiples of on-track counts over time; blocker ageing distribution; value/benefit waterfall (delivered, on track, at risk, waiting on go-live).
- Constraints: pure inline SVG/CSS generated from logic.js (no chart library, no external calls — must work on static GitHub Pages), maintain the Morning Ledger restraint (accent used once per slide), keep the click-through detail for anyone who wants numbers.
- Bonus: animated build-in on slide advance (respect reduce-motion preference).


## v18 shipped (19 Dec 2026)

- Social post controls: Edit post sheet (narrative, change summaries, note, visibility, tags), Delete with Undo, "(edited)" marker, delete own comments.
- Tag people on posts/roll-ups with filterable picker; Tagged notification cards in Waiting on you + digest preview + avatar badge; View post marks seen and lands on the highlighted post.
- Posting any composed update lands on and highlights the new post; removed misleading hover underline on non-clickable scope post titles.
- Briefing visuals: results ring gauges; "Where the slip is" domain bars; Portfolio at a glance treemap slide; win/celebrate trajectory charts; "When it lands — plan vs projected" timeline slide; deep links #/brief/N; deck 14 slides.
- Done from the queue: Briefing visuals. Still queued: portfolio-wide resource-pool what-if, comment notifications/@mentions beyond tag picker, real digest email, intake sync from approval tools, SSO + server permissions, custom lens table, approval-process blockers for Finance/HR, undo for task delete/plan save, a11y/mobile pass.


## v19 shipped (19 Dec 2026)

- New pill on unseen posts (feed, initiative Latest update, Updates list) + "N new updates" bar with Mark as seen; "Your latest update" callout in My feed.
- Feed who-filter: All activity / My posts / My projects / Mentions with counts.
- Edit/Delete available directly on the initiative Latest update hero; "· edited" + tags shown there.
- Applaud micro-animation (floating +1, button pop, in-place count bump; reduced-motion safe).
- Results rings fit long values ($19.5M).
- Timeline slide: Approved plan label, pace trend, "needs X× recent pace" column line, clearer footnote.
- Portfolio-wide resource what-if on Portfolio (move capacity between projects across initiatives; before/after for both projects and initiatives; non-mutating).
- Queue next: comment notifications / mentions bell, real digest email delivery, intake sync from approval tools, SSO (Entra ID) + server permissions, custom lens table, approval-process blockers for Finance/HR, re-baseline workflow for plans (plan history / last re-baselined date), undo for task delete/plan save, a11y/mobile pass.


## v20 shipped (20 Dec 2026)

- Fixed "Your latest update" headline click (opens/focuses the post) and confirmed Edit/Delete work from it; results band rings now stacked above the value with short % inside the ring ($19.5M no longer overlaps/clips).
- Mobile pass at 390x844 (topbar wrap + scroll tabs, single-column grids, stacked results/timeline, responsive modals, 16px inputs, touch targets, no horizontal overflow); ?demo=1 skips setup wizard.
- Security hardening: server GET/HEAD + timeouts + full security headers + traversal-safe; CSP/referrer meta for GitHub Pages; localStorage sanitizers and bounds for plans/posts/comments/maps/config/prefs with tests.
- Performance: cached directory index; in-place directory filtering; capped storage lists; measured ~477 ms DCL locally; listed font self-hosting/code-split as next.
- Brainstorm only: Teams/Slack integration path (see below).

## Integration options — Microsoft Teams / Slack (brainstorm 2026-12-20, NOT built)

Teams/Slack already hold some teams' updates. Three layers, each optional; keep Helm the structured source of truth:
1. **Out (safe first):** Helm -> Teams/Slack via incoming webhook / bot — post the share card, decision asks, blockers, Monday digest, "tagged you" notification into a channel or DM. No change to where updates are authored.
2. **In (structured capture):** Teams message extension / bot command or Slack slash command + modal that opens the same change-driven form (status/result/blocker/milestone/decision) and writes a Helm post tied to an initiative and channel mapping. Identity via Entra ID (Teams) / Slack OIDC so author and tags map to the directory. Optional "Share to channel" checkbox creates the channel post.
3. **Read-only highlights (optional, later):** ingest selected channel messages into feed as "Teams"/"Slack" source items with a source filter chip; never the system of record, no auto-ingest of chatter, comment sync avoided (link out instead).
Risks: noise, duplicate threads, permission mirroring (channel membership vs directory), retention/legal hold. Recommendation: start with layer 1 + 2 for one pilot portfolio; skip layer 3 until asked.


## v21 shipped (20 Dec 2026)

- Fonts self-hosted (14 woff2 latin/latin-ext, 36 faces, ~791 KB) in assets/fonts + assets/fonts.css; Google Fonts links/preconnects removed; CSP tightened to self fonts/styles; server allow-list + MIME for woff2; scripts/fetch-fonts.cjs regenerates the bundle.
- Settings -> Data -> Reset demo data (clears all helm.* local keys and reloads the shipped seed).
- Zero third-party network requests from the demo now.

## Recommendations — priority order (decided 2026-12-20)

1. **Server foundation + SSO + permissions (next build, recommended before real data):** small API service with SQLite (node:sqlite) as system of record; server sessions; OIDC (Microsoft Entra ID) with a dev/demo sign-in provider for local use; enforce all rules server-side (roles, post visibility, blocker privacy, who can post/edit/delete, directory gate, profile/email privacy, feed scope); optimistic concurrency + audit log for edits/deletes/visibility changes. Keep the GitHub Pages build as the read-only public demo seeded with synthetic data. Tighten CSP further by removing inline style attributes later.
2. **Plan integrity & forecast story:** re-baseline workflow (approve new plan date + reason, keep history), “forecast moved +Nw since last month” trend, confidence range, milestone-based outlook for long-dated work; resource capacity view (who is over-allocated across initiatives) and cross-initiative dependency map.
3. **Adoption loop:** real Monday digest email (existing preview becomes send), notification bell/inbox for tags, comments, asks, blocker nudges; escalation SLAs (ask unanswered > 5 days, blocker open > N days).
4. **Low-friction updates & integrations:** XLSX/CSV import for tasks/results (spreadsheets teams already keep), read-only connectors (Jira/Planner/ADO for delivery, Workday for people, finance/ERP for cost), Teams/Slack layer 1 (push asks/digest/share cards) then layer 2 (structured capture bot/modal).
5. **Trust & audit:** per-initiative change history, immutable weekly snapshots, exportable audit trail, configurable retention.
6. **Demo & craft:** in-app guided tour for first-run (on top of ?demo=1), PWA/offline shell, chart data tables for screen readers, self-hosted analytics-free usage insights (optional).


## v22 shipped (20 Dec 2026)

- Brief visual variety (16 slides): new "Where the committed money sits" stacked value bar + dollar bucket cards + insight line; new "Where to look first" bubble risk map (pace vs investment, clickable, top labels); blocker-age bars on "What's slipping"; "Cost of waiting" bars on decision asks. Verified via screenshots and eval (4 value segments, 25 dots / 7 labels, 2 cost rows, 3 risk age rows); tests 29 pass.
- Still queued as next build: server foundation (API + SQLite + sessions + dev sign-in + OIDC/Entra scaffold + server-side authorization + audit log) keeping GitHub Pages as the public read-only demo.

## v23–v24 shipped (20 Dec 2026)

- **Permission-based roles (v23):** five roles (Admin (PMO), Executive, Manager / lead, Contributor, Viewer) built from an explicit permission catalog in logic.js; role overrides per person (executive without an executive title, director as Manager/Contributor); Settings → Access & roles with role table, people list, role selects, audit log; role select on person profiles; UI gates (brief, directory, posting, editing, commenting, routing) now read permissions rather than HR level.
- **Server foundation (v23):** server.mjs now serves the app plus a JSON API on 127.0.0.1:4186 backed by SQLite (data/helm.db, gitignored): sessions as hashed HttpOnly cookies, dev sign-in (disable with HELM_DEV_LOGIN=0), Entra ID OIDC authorization-code + PKCE scaffold (activates when ENTRA_* env vars + HELM_BASE_URL are set), posts/comments/follows APIs with server-side visibility and authorship checks, role management (last-admin guard), audit log, same-origin CSRF check, 64 KB body cap, 413/403/401 handling. GitHub Pages keeps working as the static local-mode demo (no /api → localStorage). tests/api.test.mjs added (41 tests total).
- **Decision routing (v24):** decisions are owned by who can actually decide — any named person, including a director or manager, not only an executive. If the raiser is unsure, the ask is marked **unknown** (needs routing) and PMO — or whoever knows (ask.route: admin, exec, manager, contributor) — routes it from Decisions or takes it up the line. Non-exec and unknown asks stay off the exec brief's decision slides but are visible in Decisions, on the initiative page, in the feed and in the decider's Waiting on you; a decider of any role answers from a Decide sheet (Approve / Decline / Need more info + who makes it happen). Suggested deciders come from the owner's reporting line, sponsor, program manager, department exec and PMO.
- **Still open:** move portfolio data, recovery plans/decisions, preferences/brand/workspace settings and directory privacy onto the server API + SQLite (today social, roles, sessions and audit are server-side; those remain per-browser); configure Entra ID app registration for real SSO; rate limiting + HTTPS production hardening.

## v25 shipped (20 Dec 2026)

- **PMO vs Admin split:** PMO is all seeing, not all editing (views brief, portfolio, directory including hidden profiles, everything feed, exec/team posts, Access & roles read-only, audit and change history; routes unowned decisions and comments; edits only what they own/manage/are granted). Admin (explicit system administrator account) sees and edits everything. Seed now includes an explicit Admin account (Casey Fletcher); Skyler Quinlan (Director, PMO) is the PMO role. Viewer stays read-only even when named.
- **Owners edit their own things and grant edit:** initiative owner/program manager can edit the initiative and grant edit to others (initiative editors); project leads can edit their own project and grant edit on it (project editors). Initiative detail page editing (plan, results, blockers, projects, tasks, statuses) follows ownership instead of admin-only; server enforces grants for posting and team/exec visibility (editors table + POST /api/initiatives/:id/editors), and roles/editors are synced back to the client so grants work across sessions.
- **Change history:** who changed what and when for initiatives, plans, decisions, results, blockers, projects, tasks, edit access and roles. Initiative page section + Settings → Change history (Admin & PMO, searchable, server refresh); server change_log via POST/GET /api/changes (session user recorded; role changes and edit grants logged server-side); localStorage history in static mode. 46 tests pass.

## v26 shipped (20 Dec 2026)

- **Sub Admin role for PMO:** IT sysadmins keep Admin; PMO director (Skyler Quinlan) is seeded as Sub Admin — everything except IT-owned controls (roles/people management, directory sync/import/titles, data reset/restore/import). New settings.manage permission; Sub Admin gets all workspace settings, brand, Sources mapping, network initiative/archive and full edit/moderation; Access & roles and People & directory are read-only for them; no Data tab.
- **Sticky recovery plan fixed:** .plan-panel no longer position: sticky, scrolls with page.
- **Searchable people lists:** every people dropdown gets a live search filter (who decides, edit-access pickers, update delegate, owner, blocker owners, decide assignee, brief assignee); Account sheet gets a people search. Directory and Access & roles already searchable.
- **Edit-access notifications:** "Notify them" checkbox on Who can edit (default on, MS-style) sends a Helm notification + email (demo) on grant/revoke; unchecking grants/removes silently. Recipients get a Notifications band on the feed (Open / Mark as read, read state persisted server-side via /api/notifications) and a persistent "Edit access you've been given" rail section so silent grants are discoverable. Server notifications table + endpoints; 49 tests pass.

## v27–v28 shipped (20 Dec 2026)

- **People in the global search bar:** search finds people by name/title/department/role/email (subject to privacy and sign-in), `@name` shortcut and People filter chip; clicking opens their profile for signed-in users even when the Directory tab is gated.
- **New count matches the cards:** "N new" counts only rendered new cards in the current feed view; each New pill marks that update read in place and decrements the count; opening a new card marks it read.
- **Server-side portfolio + plans:** SQLite workspace_doc stores portfolio data (initiatives, results, blockers, projects, tasks, meta, portfolios, decision log) and recovery plans/decisions in server mode; GET/PUT /api/portfolio with permission-checked diff authorization (owner/editor/project lead/blocker owner/exec decider/routing rules; Sub Admin/Admin broad), 2MB cap, same-origin, seeded from seed and kept in sync with editor grants. Client loads it on sign-in, debounced-saves changes, rolls back to the server document on refusal, and resets to seed on sign-out. Static GitHub Pages stays localStorage.
- **Next:** move workspace settings/brand/preferences and directory privacy to the server, add conflict/version handling for concurrent edits (snapshot saves are last-writer; per-action endpoints later), then Entra ID SSO and real email delivery / notification bell.

## v29 shipped (20 Dec 2026)

- **Settings, brand, preferences & directory privacy flags server-side:** workspace config + brand persist in SQLite via GET/PUT /api/workspace-settings (settings.manage only, server sanitizers); personal preferences in user_prefs via /api/me/preferences; directory/privacy exposes only directoryVisible/showEmail flags so privacy choices follow users across browsers (seed.json remains public synthetic in server mode).
- **Portfolio conflict check:** PUT /api/portfolio baseUpdatedAt; stale saves get 409 and the client reloads the latest version instead of overwriting (editors grants return updatedAt).
- **Notification bell:** top-bar bell with unread badge and overlay list (Open / Mark as read / Mark all as read), refreshing from the server in server mode. 54 tests pass.

## v30 shipped (20 Dec 2026)

- Fixed people pickers with a real searchable combobox (suggestions pop up as you type; no-match feedback).
- Real email outbox with webhook/SMTP transports (queued demo when unconfigured), recipient email preference, tag/comment/@mention notifications, Admin Security & email pane (SSO status, redirect URI, demo sign-in toggle, test email, outbox retry).
- Directory served through /api/directory with server-side email filtering; seed.json no longer exposes directory/executives in server mode; minimal demo roster for the Account sheet only while demo sign-in is on.
- Change history: person/date filters, CSV export, server portfolio versions with field-level diff and restore.
- Brief: print/PDF summary view and read-only frozen snapshot links (/api/snapshots).
- Keyboard shortcuts overlay (?) + g-navigation, saved views on Portfolio & Feed, bulk role changes in Access & roles.
- Accessibility/mobile: overlay focus trap + restore, aria-live toasts, reduced-motion CSS, 640px rules for all new pieces, sign-in sheet scroll + full people search. 59 tests pass.

## v30.2 shipped (20 Dec 2026)

- Inline comment submit (no jump, input clears and stays focused, new comment highlights), inline delete, notification postId/commentId, Open jumps to the initiative detail with post + exact comment highlighted and scrolled into view.

## v31 shipped (20 Dec 2026)

- Email transports: Microsoft Graph sendMail (M365 recommended), SMTP with STARTTLS/TLS, webhook, queued outbox; transport guidance in Admin Security & email.
- Per-kind email preferences (mentions, comments, tags, edit access, digest) with master switch.
- Scheduled digest: server digest builder, Admin schedule (weekly/daily, day, hour), send test, send to everyone, background scheduler, outbox + last-run.
- Entra SSO hardening: ID token RS256/JWKS verification with nonce/aud/iss/exp checks, group→role mapping, opt-in auto-provision, auth rate limiting, expired session/state sweeps, Secure cookies on HTTPS.
- First-run 60-second tour with auto-open once per person, replay from My preferences and the shortcuts overlay.
- 65 tests pass.

## v32 shipped (20 Dec 2026)

- Snapshot management: expiry (7/30/90 days or never, default 30), list, copy, revoke; revoked/expired links return 410; creator or settings.manage can revoke.
- CSV exports: Portfolio (current scope + pace filter) and Decisions (open asks + decided) as UTF-8 BOM CSV that opens cleanly in Excel.
- PWA: manifest, generated icons, service worker (network-first app shell, offline fallback, never caches /api), installable on phone/desktop, standalone safe-area padding; brief touch swipe navigation.
- 66 tests pass.

## v33 shipped (20 Dec 2026)

- Real CSV import in Settings → Data: template download, robust CSV parsing, header aliases, add-or-update by Code/Name, plan and result columns, owner/date/number validation, import report with skipped rows, change-log entries, server persistence.
- Browser E2E smoke suite (npm run e2e, playwright-core + system Edge): 12 checks across sign-in search, tour, mention picker, inline comment, notification deep link, snapshots, CSV exports, CSV import + reload persistence, combobox, digest test email, page errors.
- Fixed cover-slide bleed CSS that overlapped the Brief deck toolbar buttons.
- 66 unit/API tests + 12 E2E checks pass.

## v34 shipped (21 Dec 2026)

- Share brief as PDF by default or text only; real client-side PDF download; initiative shares can switch to PDF.
- Full-screen present mode (no chrome, slide fills viewport, floating nav pill, Exit present button).
- Top-bar Jump palette to find and open any initiative quickly; initiative gear Actions menu (Who can edit, plan, share, copy link, edit, archive, portfolio).
- Two-click confirmations on every delete/remove/revoke/archive/reset/restore/apply action.
- Hosted Snapshot link now opens a Share sheet (PDF/text/print) instead of only a toast.
- 66 unit/API tests + 18 E2E smoke checks pass.

## v35 shipped (21 Dec 2026)

- Visual 16-slide landscape deck PDF for brief share/print/snapshot download, with helper text that Text only is lightweight text and snapshots are text-only.
- Present mode is a fixed 1280x760 stage scaled to fit the window on a dark cinema backdrop.
- Creator role (top role, all powers; protected), secrets/helm.env loader, Creator bootstrap for jibberishballr@gmail.com, Gmail SMTP settings ready for an app password.
- Profile photos: upload/resize in preferences, stored locally and server-side, shown across avatars.
- Daily update round on the Feed with one-sentence quick updates, plus a quick update action on the initiative gear.
- 67 unit/API tests + 21 E2E checks pass.

## v36 shipped (21 Dec 2026)

- Slimmer top bar: Brief, Feed, Portfolio, Decisions + More menu (Jump, Value, Sources, Directory, Settings, Shortcuts); top-right only Search, bell, avatar. Account sheet gets Settings.
- Role-based settings verified (Reese: My preferences only; Creator/Admin: all tabs incl Security & email; Sub Admin excludes IT-owned Security & email).
- Updates require movement: update round and initiative actions open the change-driven post form; free-text quick update removed.
- Gmail connection via Google OAuth (status/connect/callback/disconnect, Gmail API send, token stored in SQLite) plus clear SMTP empty-password handling; tested with injected fetch.
- 68 unit/API tests + 21 E2E checks pass.

## v37 shipped (21 Dec 2026)

- Final header: Brief, Feed, Portfolio, Decisions; right side Search icon, bell, gear Settings, avatar. More/Jump/shortcuts button removed; ? still works.
- Search gains Initiatives filter alongside Everything and People.
- Benefits & value, Directory and Sources & connections moved into Settings tabs (role-gated); Portfolio links to Benefits & value.
- Avatar account sheet documented and clarified (identity, settings/preferences, digest preview, sign out; demo roster only while demo sign-in is on).
- Gmail Client ID/Secret can be pasted into Settings → Security & email; saved to secrets/helm.env and activated without restart, then Connect Gmail.
- 69 unit/API + 21 E2E checks pass.

## v38 shipped (21 Dec 2026)

- Ad hoc email without a transport: every outbox row has Open in Gmail (pre-filled compose) and .eml draft download; works for test emails and digest drafts.
- SMTP settings form in Security & email; saves to secrets/helm.env and applies immediately; looks up current settings from the outbox API.
- 70 unit/API + 21 E2E checks pass.

## v40 shipped (21 Dec 2026)

- Button-style profile avatar opens a right-anchored dropdown account menu (identity, My feed, My preferences, Settings, digest preview, Sign out) instead of the full account modal; guests still get the sign-in sheet.
- Passwordless demo sign-in/roster moved to Settings → Testing sign-in (beta); hidden automatically when demo sign-in is off (production SSO mode).
- Launch readiness checklist added in LAUNCH.md.
- 70 unit/API + 23 E2E checks pass.

## v41 shipped (21 Dec 2026)

- Hosted preview passcode gate + noindex/robots.txt (synthetic demo only; local server bypass).
- Brief storytelling: cover at-a-glance tiles, results off-pace spotlight, protect-first and watch-first chips, blocker ageing chart, ask stake chips, close recap tiles.
- DEMO_SCRIPT.md and PILOT_PLAN.md created.
- 70 unit/API + 23 E2E checks pass.

## v42 shipped (21 Dec 2026)

- Brief open to all signed-in roles, scoped to own work, edits, follows and department/portfolio unless exec/Admin/PMO or workspace setting shows everything; scoped deck, scope dropdown, cover label and empty state.
- 71 unit/API + 23 E2E checks pass.

## v43 shipped (21 Dec 2026)

- Feed redesign from owner feedback ("too much to look at and hard to follow").
- One header + one scope switch (My feed/My work, Following, Everything) + one compact type-filter row with zero-count chips hidden; saved views inline on the same row; duplicate who-filter row removed.
- "Needs you" becomes a compact action panel; exec area blockers folded into a details strip; notifications live inside the same panel.
- Update round is a one-line strip collapsed when everything is fresh; separate composer removed (Log what moved is the single path).
- Cards: actor + verb + time + type header, initiative eyebrow, bold change headline, optional why/note/metric bar, quiet footer (Applaud, comment count, Share, Open initiative), comments collapsed behind a toggle.
- Leaders (Exec/Admin/Sub Admin/PMO) see the whole portfolio in "My feed"; others see their own work/follows scope; filter-aware empty state.
- 71 unit/API + 23 E2E checks pass (E2E updated for collapsed comments toggle and the new feed structure).

## v44 shipped (21 Dec 2026)

- Feed prioritization for leaders and execs: "For you" (posts by you, your initiatives/domain, follows, comments on your posts, comments/@mentions by you, decisions/blockers/plan ownership on you) then "More in your realm" as a folded one-line preview grouped Today / Earlier this week / Older. Opening a row goes to the initiative; New pills mark read. Type filters show a plain filtered list.
- Feed taxonomy fixed: new "Updates" category for posts; Decisions = decision + decided; Wins = win + celebrate; Risks = risk + blocker, so chips add up to All.
- Brief story order: what's wrong (results, value, riskmap, what's slipping, momentum, timeline) → what we can do to help (asks, recommendation) → what's working (landscape, goal hit, wins) → recap (That's the brief) → next steps.
- Brief length presets in the deck bar: Quick read (6), Standard / weekly exec review (11), Full / board deep-dive (16); persisted per person; slide count, dots, Share PDF (pages + note) and Print/PDF download follow it.
- 71 unit/API + 25 E2E checks pass; hosted verified.

## v45 shipped (21 Dec 2026)

- Decisions name who decides: "asked by" + "Decision from <name>" on Feed decision cards, realm rows, Brief ask slides, PDF ask pages, Decide sheet/Decisions; unknown asks read "Needs a decision maker — route it".
- Complete is violet, separate from Ahead (green) and On pace (blue): pills, treemap, risk map, momentum (6 segments incl. Complete), Portfolio Complete filter, focus stats, timeline, win slide tag, PDF palette.
- Completed initiatives: postReview data for init-015 and init-044; logic postReviewFor/completedReviews (delivery vs plan, cost vs approved, adoption, benefit realisation, per-result impact, why notes, lessons); PIR block on the initiative page; new Brief slide "What's complete — did it deliver?" (Quick 6 / Standard 12 / Full 17) with result impact bars, PDF rendering and animated entry motion.
- 72 unit/API + 26 E2E checks pass.

## v46 shipped (21 Dec 2026)

- Owner asks: make "did it deliver" obvious on completed initiatives (a succinct win + why instead of Complete/Goal hit/green everywhere); build a Kudos section/rollup that can be showcased against an initiative, project or portfolio; plus the agreed PIR close gate, 30/60/90-day benefit checks, what-we-learned library, outcome bridge and decision follow-through.
- Shipped: Did it deliver? hero; Kudos on initiatives + add form + #/kudos wall with rollup/search/portfolio/initiative filters and What we learned; mandatory signed-off PIR (evidence + sponsor/PMO sign-off) to close; benefit checks with recording; outcome bridge Brief/PDF slide (Quick 6 / Standard 13 / Full 18); Decisions follow-through tracker with stale chase; server-side kudos persistence/authorization with kudos.add.
- 76 unit/API + 29 E2E checks pass.

## v47 shipped (21 Dec 2026)

- Clean synthetic vocabulary: replaced all inherited source taxonomy/terms with invented segments (Climate Systems, Home Services, Builder Solutions, Fluid Systems, Metalworks & Safety, Commercial Spaces, Industrial Works, Facility Essentials), Market Growth Program/theme, renamed initiatives (North Region Market Expansion, Order Desk Standard Work, Customer Studio Refresh, Private Label Sourcing Expansion), CSL CSV sample role; renamed the earlier segment data fields to segments/segment across code, seed, tests and docs.
- Reset public repo history to a single clean commit; 76 unit/API + 29 E2E checks pass.
