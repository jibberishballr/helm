# Helm — 10-minute exec demo script

**Setup before the meeting (5 min)**
- Local server (recommended for the demo): `cd E:\projects\helm` then `node server.mjs`; open http://127.0.0.1:4186/.
- Or hosted preview (passcode shared separately by the owner): https://jibberishballr.github.io/helm/.
- Sign in as **Harriet Calloway** (CEO) for the Brief. Keep the Account menu handy to switch to **Reese Dalton** (owner) and **Sawyer Garner** (VP Sales; has a decision waiting) — in the local server use Settings → Testing sign-in (beta) or sign out → avatar.
- **Pick the length for the room** in the Brief bar beside the scope: **Quick read** (6 slides, 60-second scan or 1:1), **Standard** (13 slides, weekly exec review), **Full** (18 slides, board / deep dive). Full is used below; switch to Standard mid-demo to show it trimmed. The choice persists and drives Share/PDF.

**Opening line (30 sec)**
"Helm is the Monday brief for the portfolio: what's wrong, what we can do to help, what's working, and the recap and next steps — in five minutes, built from the data your teams already update."

**Story order:** What's wrong → what we can do to help → what's working → recap → next steps.

**1. The Brief — the cover (1 min)** · Harriet, Brief
- Headline: decisions waiting and initiatives behind pace; then three at-a-glance tiles: **Decisions waiting** (with committed dollars behind them), **Spend behind pace**, **Results on pace**.
- Say: "If you read nothing else, this is the whole story in three numbers." Click **Start with the results**.

**2. What's wrong — results vs targets (1 min)** · slide 2
- Four rings: OKRs, KPIs, Dollars, Milestones — what is on pace vs behind.
- **"N results behind pace — worst gaps to close first"**: each bar is actual progress vs the tick for expected today.
- Next slide 3 (**How results move — outcome bridge**): baseline → completed work → in flight → gap to target for dollar results, with the completed contribution and largest in-flight movers named.

**3. What's wrong — where the committed money sits (1 min)** · slide 4
- Stacked bar: delivered, on track, behind/at risk, waiting on go-live; four cards with dollars.
- **Protect first** chips name the at-risk initiatives holding the most spend: "This is where attention protects the most money."

**4. What's wrong — where to look first + what's slipping (1 min)** · slides 5 / 6
- Risk map: bubbles = initiatives, x = pace vs target, y = committed investment; top-right is healthy.
- What's slipping: each card shows the reason, the oldest open blocker in days and **Blocker ageing** buckets; owners are named.

**5. What we can do to help — the decisions (1 min)** · slides 9–10 (ask)
- Read the ask aloud. Point out **asked by** and **Decision from <name>** (or "Needs a decision maker — route it"), **At stake**, **Wanted by / overdue**, **Cost of waiting** (projected finish now vs two weeks later).
- "Every ask has a named decider and a POC; nothing waits on 'the exec team'."
- Slide 11 (**What we recommend**) is the session's own to-do list: Decide / Follow / Chase / Celebrate / Copy.

**6. What's working (45 sec)** · slides 12–16 · switch the length selector to **Standard** first to show the trim
- Portfolio at a glance → Goal hit → wins: big metric, progress vs pace track, **Why it's working**, and peers to copy. **Attach playbook**. Complete is violet; ahead is green.
- Slide 16 **What's complete — did it deliver?**: two finished initiatives — delivery vs plan, cost vs approved, adoption, benefit realised, the result impact bars, **Why the result moved**, **Copy this** and **Watch**. Open **Kudos wall & what we learned** from its footer to show the showcase.

**7. Portfolio, Decisions, Feed (3 min)** · switch to Reese (owner) then back to Harriet
- **Portfolio:** treemap of every initiative (size = investment, color = pace); open one initiative → ⚙ Actions → **Who can edit** shows ownership and edit grants.
- **Feed as Reese (My work):** **Update round** → **Log what moved** → tick **Result moved**, enter a new value, post. "Owners update movement, not diary entries — no change, no post."
- **Feed as Harriet (executive):** "For you" holds only things directly on you — posts by you, your initiatives and comments or @mentions on you; the rest of the portfolio is folded under **More in your realm** — open Preview for one-line headlines and click a row to open the initiative. Needs you stays pinned at the top.
- **Decisions:** the ledger — routed, answered, decided, with who makes it happen.

**8. Close (45 sec)** · slides 17–18 (recap, then next steps) / Present
- Recap tiles: decisions waiting, dollars behind pace, wins to copy. Then **Next steps**: who does what, by when.
- Optional: switch to **Quick read** to show the 60-second version: cover → results → first ask → a win → recap → next steps.
- Optional: **Present** for the full-screen version; **Share → PDF summary** to hand out the deck at the chosen length; **Snapshot link** for a read-only text copy.
- Close: "The pilot is 3 weeks with 8–15 real initiatives; owners update movement, execs bring questions here instead of status meetings."

**Q&A quick answers**
- *Where does data come from?* Portfolio CSV import / connectors later; every change is logged in Change history with who and when.
- *Roles?* Creator/Admin (IT), Sub Admin (PMO), Project managers and owners edit their own work and grant edit; execs read and decide; everyone else views.
- *Security?* SSO (Microsoft Entra ID) at launch; hosted link is a synthetic demo preview with a passcode.
- *Email?* Notifications are in-app in the prototype; production sends via Microsoft Graph from the company tenant.
- *How long is the brief?* Quick (6) / Standard (13) / Full (18) in the Brief bar; Share PDF and Print follow the chosen length.
- *How do we know it worked?* Completed initiatives open with a **Did it deliver?** hero and a post-implementation review (delivery, cost, adoption, benefit realisation, 30/60/90-day benefit checks, result impact bars, why the result moved, what worked / what to watch); closing an initiative requires the review to be signed off by the sponsor or PMO with evidence.
- *How do we show off wins?* **Kudos** on every initiative (win, why, impact, people credited, evidence) roll up on the Kudos wall by initiative, project and portfolio — with what we learned from completed reviews. Open Portfolio → **Kudos & wins →**.
