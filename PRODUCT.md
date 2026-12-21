# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Prototype: static HTML/CSS/JS served by `server.mjs` (port 4186), no build step, localStorage state. Production build delegated to the developer: recommended Next.js (App Router) + Auth.js OIDC (Entra ID) + SQLite via `node:sqlite`, reusing `logic.js`.

## Users

- **Customer: executives.** They open this between meetings, often on a laptop before a Monday leadership session. In under five minutes with no training they must answer: what is going on, where do I need to help, why is it going well or not, and what is the plan. They drill into detail only when something is failing. They want to see results against targets — OKRs, KPIs, dollars, task completion — at a high level, and to give a spotlight to what is succeeding and why.
- **Operator: PMO / PM.** They own the data: upload the feeds, map columns, curate results, write mitigation plans, flag asks that need an executive decision, and write "why it's working" evidence notes for wins.
- A named executive can follow a specific project they have invested money or people into and see how it is going.

## Product Purpose

A project-management suite that answers the executive's four questions from the data the organization already keeps. Success means an executive can read the Monday brief in about five minutes, act on the short "help needed" queue, see results versus targets, and never see a risk without either a plan or an explicit "no plan" flag.

## Positioning

Exception-and-decision suite, not a work-management suite. It feeds from existing tools (CSV/Excel/Airtable first, Jira adapters later) and never forces teams to migrate. It shows reported health beside derived health computed from explicit rules, and treats the disagreement as a signal. Every risk carries a plan, or is flagged as having none. Every win carries a short evidence note and suggestions for where to replicate it.

## Operating Context

- **Synthetic prototype data (since 17 Dec 2026):** Halden Supply Group, a fictional distributor invented by `scripts/seed.mjs`. 9 portfolios (6 by area, 3 by type), 48 initiatives, 125 projects, 651 tasks, 44 results, 22 plans, 2 asks; fictional people with reserved `.example` emails. Shape mirrors a real PMO export: reported health optimistic, statuses and owners sometimes missing, plans thin.
- **Hierarchy:** tasks → projects → initiatives (programs) → portfolios. Portfolios are lenses by area (Technology, Operations, Sales, Supply Chain, People & Safety, Finance & Legal), by business segment (eight invented segments such as Climate Systems and Fluid Systems) or by cross-domain program. Every initiative and project carries a PMO narrative; wins, losses, decisions and progress are auto-collected.
- **POC:** every initiative names a POC (role + email) shown on slides, queue rows and the initiative page.
- Import in v1: generic column mapper from CSV/XLSX to canonical fields; saved mapping per feed; re-upload replaces that feed's snapshot with an "as of" date.
- Authentication: OIDC from day one. Two roles — Exec (read-only) and PMO Operator (upload + edit). Prototype signs in with seeded dev accounts; real SSO (Microsoft Entra ID or the organization's IdP) is switched on by configuration.
- **Live updates:** PMO changes in one tab reach an open brief in another with a "Live update" bar and jump-to-slide link (prototype: BroadcastChannel + storage events; production: server push).
- **Brand:** company wordmark, 8 color tokens, display/body fonts and presets are configurable per company (prototype: per browser).

## Capabilities and Constraints

- **Monday brief (landing):** portfolio snapshot by group, results band across four result flavours (OKR, KPI, $, tasks), the ranked help-needed queue, wins spotlight, and followed-projects callout.
- **Results vs targets:** one Result shape — label, unit type (%, $, #, count, yes/no), target, current, direction (higher/lower is better), period, optional baseline; several results per initiative; task completion can derive from milestones. "Failing" is pace-based: expected-to-date from baseline to target across elapsed time; flags Ahead / On pace / Behind / Critical; defaults Behind under 90% of expected and Critical under 75%, tunable; "Hit" when target reached. Results are PMO-editable in v1 and can be bound by import mapping; no live connectors in v1.
- **Starter exception rules:** (1) milestone overdue or past end date and not Completed; (2) reported Yellow/Red at milestone or initiative; (3) at risk with no mitigation plan, or plan missing owner/when; (4) accountability gap — no owner, no sponsor, or ExCom approval on hold; (5) dependency flagged or blocked. Every card states which rule fired and why.
- **Plans and asks live in the app:** PMO Operator writes a plan on an exception (what / owner / when), optionally flags "needs exec decision" with the ask; the exec sees risk, plan and ask on one card.
- **Spotlight:** win = ahead of pace or target hit with no critical exceptions. The card shows result vs target, trend, "Why it's working" — a short evidence note authored by the PMO/owner (the app does not infer causality) — and "Replicate", a suggested list of similar at-risk initiatives (same group/category) with an action to attach that playbook.
- **Following:** an exec can pin specific projects they have invested in; pinned projects surface as a "Following" callout on the brief.
- Out of scope for v1: live Jira/Airtable connectors, write-back to source tools, task-level editing, notifications.
- Verdict language for the exec: no risk may render without a plan or an explicit "no plan" marker.

## Brand Commitments

Working project name "Helm" (changeable). Visual direction was left to the designer: light, calm executive brief, large data-driven interactive visuals ("wow"), palette adjustable later. No brand colors, logo or tone assets were supplied.

## Evidence on Hand

- `data/seed.json` — synthetic Halden portfolio (no real company data).
- `ROADMAP.md` — bigger differentiators and integration backlog; `COMPETITORS.md` — light competitor scan.
- No real company data, no real employee names anywhere in the repo.

## Product Principles

1. Executive first: answer "what's going on, where do I help, why, what's the plan" in about five minutes with no training.
2. Reported is never overwritten; derived health carries its reasons and disagreement is a signal.
3. Feed, don't migrate: meet teams where their data already lives.
4. No risk without a plan or an explicit "no plan" flag.
5. Wins are as important as failures: explain why and suggest where to replicate.

## Accessibility & Inclusion

No product-specific requirement was established. Standard: WCAG AA contrast, keyboard reachable controls, visible focus.
