# How businesses set up a portfolio — and what Helm covers

> Reference note for the Helm prototype, 18 Dec 2026. The point is to make sure the model is not
> accidentally shaped like one company (domains only) and that the **admin can switch lenses on or off**
> in Settings → Structure or the setup guide.

## The short version

Almost every enterprise PMO slices the same initiatives in several ways at once. None of these is "the"
structure; they are lenses. What differed in the research is which lenses a company actually funds and
reviews. So Helm treats **the initiative** as the accountable unit and lets the workspace pick the
lenses it reports on.

Two rules of thumb from the literature:

- A portfolio should be **one outcome, one budget, one decision forum** (Stephens Insight Group, *PMO
  Portfolio Guide*). A lens you cannot make a decision with is reporting, not a portfolio.
- Portfolio categories that matter to executives are typically: strategic contribution, expected
  benefit, cost, risk, urgency and dependencies (Umbrex, *Management of Portfolios*). Helm's pace/attainment
  and exceptions cover benefit, cost (committed $), risk/urgency (rules) and dependencies (R5).

Sources consulted: Stephens Insight Group *PMO Portfolio Guide*; Umbrex *Management of Portfolios*;
Planisware *Strategic initiatives portfolio management*; Scaled Agile Framework *Portfolio / Lean
Portfolio Management* (strategic themes as OKR-style intent); Planview *What is an EPMO* (three axes
of scope, authority, and information); PMI *In sync* (enterprise portfolio categories: innovation,
growth, etc.).

## Lenses found in common use, and where Helm stands

| Lens | Example at a supply group | Who uses it to decide | In Helm? |
|---|---|---|---|
| **Domain / function** | Technology, Operations, Sales, Supply Chain, People & Safety, Finance & Legal | Function heads on cost and capacity | **Always on** — every initiative has one primary domain (some contribute to a second) |
| **Business segment / division** | Climate Systems, Fluid Systems, Commercial Spaces, Industrial Works | Business-unit leaders on how their business is doing across all functions | **Optional lens** — Settings → Structure (`segment`), 8 seeded |
| **Region / geography / market** | North, South, East, West, Central | Regional VPs, field leadership | **Optional lens** — added this round (`region`), 5 seeded |
| **Strategic theme / pillar / investment theme** | Customer Experience, Market Growth, Operational Discipline, Digital Foundation | Executive team balancing the strategy scorecard; SAFe calls these strategic themes | **Optional lens** — added this round (`theme`), 4 seeded |
| **Cross-domain program** | Customer Experience Program, Market Growth Program, Sustainability Program | Program sponsors where the program is the accountable unit | **Optional lens** (`program`), 3 seeded; programs are portfolio lenses, not initiatives — the initiative stays accountable |
| **Stage / lifecycle** | Discovery, execution, scaling, harvest | Portfolio balancing and stage-gate | **Partly**: `status` on every initiative (In Discovery / In Execution / On Hold / Complete / Deferred). Not a selectable portfolio portfolio |
| **Funding source / bucket / stage-gate** | Run, grow, transform; capital vs operating; funded vs unfunded | CFO and EPMO | **Partly**: `funded` and `approval` (Approved / On hold) fields exist; not a lens |
| **Benefit / result flavor** | OKRs, KPIs, dollars, milestones | Executives reading outcomes | **Measures** — each result is tagged OKR / KPI / $; toggles in Settings → Measures |
| **Risk tier / regulatory scope / compliance** | High/medium/low; SOX, GDPR scope | Risk committee, legal | Not modelled as a lens. Exceptions (R1–R5) and blockers are the risk layer |
| **Legal entity / cost center / GL account** | Halden Supply LLC vs Halden Canada; cost center 4012 | Finance only | Not modelled. This is ERP/finance-system data; the right integration is the future Finance connector, not a manual field |
| **Customer segment / channel / value stream** | Consumer, contractor, project buyer; site, web, inside sales | Marketing / customer teams | Not a separate lens in the prototype. The segment lens covers this angle; a services business would use Segment or Theme for value streams |
| **Product / service line / catalogue** | Supplier catalog categories | Product owners | Not modelled; would be a custom lens ("product line") if a customer needs it |
| **Value / bang for buck** | Benefit ÷ investment | Portfolio investment committee | **Value view** aggregates attainment and benefits; not a portfolio lens |
| **Org hierarchy (delivery)** | Portfolio → program → project → task; team | PMO / delivery leads | **All four levels exist**: initiative → project → task, plus portfolio lenses; people carry reporting lines in the directory |

## What we added from this audit (v15)

1. **Regions** and **strategic themes** as optional portfolio lenses (seed, scope selector, initiative
   tags, structure toggles, setup guide).
2. **The “who answers asks” list is gone.** It was a hand-kept list — exactly the thing that goes stale.
   Helm now reads the **people directory** (Workday report or Teams org chart): every person has a
   manager, and an ask walks up the owner's reporting line to the first executive. Titles are optional.
   The directory can be synced (demo buttons) or pasted from CSV in Settings → People & directory.
3. **Four toggles instead of a fixed taxonomy**: segments, regions, themes, programs; plus measure toggles
   (OKRs, KPIs, Dollars, Milestones). Domains stay always-on because every initiative needs an owner
   domain and a default decision forum.

## What we deliberately did not model as lenses

- **Cost centre / GL / legal entity**: facts about money, owned by Finance. Until a finance connector
  exists they would be stale the week after import. If a customer asks, add one admin-managed "code"
  field, not a new navigational structure.
- **Stage-gate portfolio**: Helm's evidence is pace and attainment, not gate documents. A "Stage" lens
  over `status` would duplicate the status filter; if demand shows up, make status a lens in Settings.
- **Arbitrary custom lenses**: the clean extension is a generic `dimensions` table (name + values + which
  initiatives carry which value) that the four built-ins are implemented on. Not done in the
  prototype; noted in ROADMAP.

## Open questions for the owner

- Is "segment" the right label for this company (business unit? division?)?
- Should strategic themes be fundable budgets ("theme = one decision forum") or just tags?
- When the directory is connected for real, is the **first executive up the line** always the right
  decision forum, or should finance/HR have a named alternate for their own asks?


## v16 principles added after owner review

- **Blocker is not a task.** A task has a due date and a doer; a blocker has one owner who can unblock it and names what it holds up (the task or project). Hiring two people blocks a task two months out: the blocker sits with whoever can hire/approve, and the dependent task stays with its delivery owner. Executives can see every open blocker in their area, but only the blocker owner (or PMO) resolves it.
- **One accountable voice per update.** The default posting rule is owner + project leads + a PMO-named delegate + PMO; executives decide asks rather than posting progress. The setting can be widened if a company works differently.
- **Updates roll up.** Project-level updates can be consolidated into one initiative update; initiative updates across a scope (all of Sales, a region, a theme) can be consolidated into a portfolio update for that scope.
- **Finance/HR control processes.** For approvals that live in another system, the recommended pattern is a blocker owned by the approver (with private details and a "done when approved" resolution) rather than a deep approval workflow inside Helm. A separate control process would only be needed for regulated sign-offs (segregation of duties, audit trail, legal holds) — out of scope for the prototype.
