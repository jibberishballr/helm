# Helm — 3-week pilot plan

**Goal:** prove that a small group of owners and executives will run their weekly portfolio rhythm in Helm using real initiatives, and measure whether it saves time and surfaces decisions earlier.

**Scope**
- 8–15 real initiatives (one or two portfolios), imported with the CSV template in Settings → Data.
- 5–10 people: 1 executive sponsor (uses Brief + Decisions), 4–6 initiative owners (update round + Feed), 1 PMO operator (Admin or Sub Admin), optional IT contact for SSO/hosting.
- Deploy on a company host behind HTTPS with company SSO; turn demo sign-in OFF when SSO works. Email can stay in-app for the pilot or be enabled via Microsoft Graph (IT, ~15 min once the Entra app exists).
- Hosted GitHub Pages is not used for real data: it is a public synthetic demo with a passcode preview only.

**Timeline**
- **Week 0 — setup (owner + IT, ~1 hour):** load real initiatives via CSV; confirm roles (Creator/Admin/Sub Admin/owners/execs); SSO login test; sharing link with pilot group; 15-min kickoff call.
- **Week 1 — brief + updates:** Monday brief opens by execs; owners use **Your update round → Log what moved** after their weekly meeting (target: every owned initiative gets at least one movement per week — result, blocker, milestone, decision or status).
- **Week 2 — decisions + notifications:** PMO routes any ask with an unknown decider; execs answer decisions in Decisions; owners use ⚙ Actions (Who can edit, plan, quick log); check bell/mentions.
- **Week 3 — review + tune:** review metrics, wording (e.g. "Benefits & value" naming), and any missing fields; decide rollout.

**Success measures (review at week 3)**
- ≥70% of pilot initiatives have a movement update in the last 7 days.
- ≥70% of open decision asks have a named decider (unknown asks routed within 2 days).
- ≥80% of pilot execs open the Brief at least twice a week.
- Time to answer a decision ask: median ≤ 5 working days.
- Qualitative: execs say the Brief replaces at least one status meeting; owners say the update round takes <5 minutes a week.

**Weekly rhythm**
- Monday AM: execs read Brief; PMO checks decisions needing routing.
- Owners: update movement before/after their weekly review; no free-text-only updates.
- Friday: PMO reviews unresolved asks and data gaps (milestones with no status recorded).

**Feedback capture**
- One shared note (or email) with three questions at week 1 and week 3: What did Helm replace this week? What was wrong or missing? What would stop you using it?
- Log bugs/asks with the role and screen so they can be triaged.

**Out of scope during pilot**
- Company-wide rollout, historical dashboards, custom connectors (CSV import first), external email personalization. Digest scheduling is optional once Graph/SMTP is configured.

**Exit criteria / decision**
- Go to rollout if success measures are met and no blocking security/data issues; otherwise fix the top 3 findings and repeat a 2-week pilot.
