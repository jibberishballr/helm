# Competitor scan — notes (light pass, 17 Dec 2026)

Owner asked to look at competitors for ideas, with the guardrail that Helm's main goal is **simplistic visuals that are easy to understand and don't overwhelm**. This was a quick Moli web scan (DuckDuckGo HTML results + product pages), not a full teardown.

## What is on the market

| Player | What they sell | Take-away for Helm |
|---|---|---|
| **WorkBoard** (workboard.com/products/cos-status-report-mbr-automation) | "Automate status reporting, initiative briefings, and MBR/QBR preparation" with a "chief of staff agent"; also OKR management, strategic portfolio management, Portfolio Analyst agent, connectors/security | Validates auto-generated executive briefings as a product. They do it as AI summaries inside a dashboard/work-management tool; nobody sells "the brief as a slide deck that builds itself from your file". |
| **Status-report deck tools** (e.g. XLSlides) | Sell "1-slide SteerCo or 5-slide presentation decks" with RAG health indicators, milestone tracking, risk escalations | Execs demonstrably want the output as a short deck, not another dashboard to learn. Helm's `Brief` tab doing exactly this is the right shape. |
| **Slide & template vendors** (SlideGeeks, ProjectManager.co, Smartsheet, strategypunk) | "Executive project dashboard" templates = one-page RAG status, schedule and budget summary, key risks, decisions required; "AI writes the slides and picks the layouts" | Confirms the canonical exec slide set: progress, results, risks, decisions required, next steps. That maps 1:1 to Helm's current slides. |
| **Classic PM suites** (Monday, Asana, ClickUp, Jira/Align, Smartsheet dashboards) | Dashboards, widgets, cross-project roll-ups; Jira Align gives portfolio views | They show everything at once and need teams to work inside them. Helm's wedge stays: feed from files teams already keep, show exceptions, asks and wins, never overwrite reported health. |
| **Social-style work update tools** (Range, Friday, Geekbot, Status Hero, Viva Engage) | Short check-in streams, weekly summaries, praise/wins | Validates the `Feed` tab (asks, wins, progress, applause). Helm's difference: every item links to a result vs target and a plan. |

## Principles we keep from this

1. **One idea per slide** beats one dense dashboard. The Brief is a generated deck, not a page of widgets.
2. **Decisions required** is a first-class slide in every executive template — we already have dedicated decision slides.
3. **Wins get their own slide** with a reason and a replication target — the template market doesn't do this, it is Helm's edge.
4. **The exec never edits**: Exec role reads, applauds and decides; PMO curates plans, results and the feed.
5. Nothing in the scan shows a competitor doing "reported health vs derived health, with the gap as the signal" — keep it.
