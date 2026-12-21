# Helm v47 — test & sign-off checklist

**Two places to test**
- **Hosted demo:** https://jibberishballr.github.io/helm/ (static: data stays in this browser; no server features).
- **Local server:** `http://127.0.0.1:4186/` (if it is not running: `cd E:\projects\helm` then `node server.mjs`). Adds real login sessions, SQLite persistence, snapshots, email outbox, digest, history versions, role enforcement.

**People to use** (avatar → search by name)
- **Casey Fletcher** — Admin (IT): sees everything, edits everything, Security & email tab.
- **Skyler Quinlan** — Sub Admin (PMO): edits everything except IT controls (no Security & email; cannot change roles).
- **Harriet Calloway** — Executive: Brief, decisions, rollups.
- **Reese Dalton** — Manager/owner of Unified Order Visibility: edits own work, grants edit access.
- **Rowan Bennett** — another owner, used for mention/edit-access tests.

First sign-in as any new person opens the 60-second tour. Skip or step through it.

---

## Must pass before sign-off (P0)

- [ ] **1. Sign-in search** — Hosted or local · any. Avatar → type `reese` or `dalton` in the search box → list narrows to matches; Enter or click signs in. Type `zzzz` → "No one matches that search."
- [ ] **2. Brief cover toolbar** — Hosted · Harriet. Brief slide 1 → Share, Present, Snapshot link, Print / PDF, Contents all clickable. Arrow keys change slides.
- [ ] **3. Print / PDF** — Hosted or local · Harriet. Brief → Print / PDF → clean summary view opens → Print or Close.
- [ ] **4. People picker (Who can edit)** — Local · Reese. Unified Order Visibility → Who can edit → type `rowan bennett` → suggestion pops up → pick → Add. Rowan appears in "Who can edit".
- [ ] **5. Comment + @mention** — Hosted or local · Reese. Feed → comment box → type `Great work @row` → picker shows Rowan Bennett → Enter inserts `@Rowan Bennett` → Comment. Comment appears in place (no jump), box clears, new comment tints. Delete your comment with ×.
- [ ] **6. Mention notification** — Local · sign out, sign in as Rowan Bennett → bell badge → Open on the Mention → lands on Unified Order Visibility, post outlined, the comment highlighted and scrolled into view.
- [ ] **7. Roles** — Local · Skyler Quinlan. Settings shows Access & roles, People & directory, Brand, Change history, Data; no Security & email tab. Role dropdowns and bulk role bar are read-only/hidden. (Casey Fletcher sees Security & email.)
- [ ] **8. CSV import** — Local · Casey. Settings → Data → Download CSV template → replace EXAMPLE rows with 1–2 real-looking initiatives (Owner must be a directory name) → Choose CSV file. Report shows added/updated/skipped with reasons; new initiative appears on Portfolio; reload keeps it.
- [ ] **9. Exports** — Hosted or local · any. Portfolio → Export CSV and Decisions → Export CSV open cleanly in Excel with headers and rows.
- [ ] **10. Mobile install** — Phone · hosted. Open link → Add to Home Screen / Install app → launch from icon → swipe left/right on Brief slides.

## New in v34 — check these too (P0)

- [ ] **A1. Share brief as PDF** — Hosted or local · Harriet. Brief → Share → PDF summary tab is selected by default → Download brief PDF → `helm-brief-YYYY-MM-DD.pdf` downloads and opens in any PDF viewer. Switch to Text only → Copy message / Email work.
- [ ] **A2. Present fills the screen** — Hosted or local · Harriet. Brief → Present: deck uses the whole window (no top bar, no deck bar, slide fills viewport, compact prev/next pill at the bottom). Click "Exit present (Esc)" or press Esc to return.
- [ ] **A3. Jump to an initiative** — Hosted or local · any signed-in person. Top bar → Jump → type part of a name, code, owner or portfolio → Enter or click opens that initiative.
- [ ] **A4. Initiative ⚙ Actions** — Local or hosted · Reese or Casey. Open an initiative → ⚙ Actions → "Who can edit" scrolls to Who can edit, flashes it and focuses the add-editor box. Other items: Edit (if allowed), Recovery plan & decision, Share brief, Copy link, Back to Portfolio, Archive (Admin/Sub Admin).
- [ ] **A5. Two-click confirmations** — Hosted or local. Delete a comment, delete a post, remove edit access (× on editor chip), revoke a snapshot link, archive an initiative, remove a saved view, restore a portfolio version, Reset demo: first click turns the control red with "Click again to …" and a toast; second click (within 4s) performs it. Clicking elsewhere or waiting cancels.
- [ ] **A6. Snapshot link on hosted** — Hosted · any. Brief → Snapshot link now opens a Share sheet (not just a toast) with Share as PDF, Share as text, and Print / PDF view. On local server it opens the snapshot link manager as before.

## New in v35 — check these too (P0)

- [ ] **B1. Visual deck PDF** — Hosted or local · Harriet or Creator. Brief → Share (PDF summary default) → Download brief PDF. The file is a landscape 16-slide deck with the same chapters as the brief (cover, results bars, money bar + cards, momentum, treemap, risk map, wins, ask, risks, timeline, recommendations, next steps, close), not a text list.
- [ ] **B2. Text share helper** — Same Share sheet → Text only: helper line explains it is lightweight text only (highlights + link, no charts).
- [ ] **B3. Snapshot is text-only + deck download** — Local · Casey/Creator: create a snapshot link, open it. Banner says read-only snapshot · text only with helper text; button Download PDF (visual deck) downloads the landscape deck. Hosted Snapshot link sheet explains snapshots are text-only and offers the visual PDF / text share.
- [ ] **B4. Present scaling** — Hosted or local · Harriet. Brief → Present: slide is a fixed 16:9 stage scaled to fit the window (no giant empty areas), dark cinema background, floating nav pill and Exit present. Try a narrower window.
- [ ] **B5. Creator account (local server)** — Local · sign-in sheet lists Creator (email jibberishballr@gmail.com; name from HELM_CREATOR_NAME in secrets/helm.env). Creator sees everything including Security & email, Access & roles with the Creator role option; no other role can promote to Creator or demote the last Creator.
- [ ] **B6. Profile photo** — Local or hosted · any person. Settings → My preferences → Upload photo (a square image works best). Avatar changes top-right, sign-in sheet, directory, feed and mentions; Remove photo restores initials. Server mode persists across reload.
- [ ] **B7. Daily update round** — Hosted or local · Reese Dalton (Feed). "Your update round" card lists initiatives you own with last-update age and a Log update button; one sentence posts straight to the feed and the initiative. Initiative ⚙ Actions → Log a quick update opens the same sheet.

## New in v36 — check these too (P0)

- [ ] **C1. Slimmer header** — Hosted or local. Top bar shows Brand, Brief, Feed, Portfolio, Decisions, More; right side only Search icon (/), bell and your avatar. More ▾ holds Jump to an initiative…, Value, Sources, Directory, Settings, Keyboard shortcuts.
- [ ] **C2. Role-based settings** — Local · Reese (manager): Account (avatar) → Settings shows only My preferences. Creator or Admin sees all tabs including Security & email; Sub Admin sees no Security & email; PMO/Exec only what their role allows.
- [ ] **C3. Updates require movement** — Hosted or local · Reese. Feed → Your update round → Log what moved (or initiative ⚙ Actions → Log what moved). The change-driven form opens (tick status/result/blocker/milestone/decision). There is no plain free-text update; result movement changes the actual result value and pacing. Submitting with nothing ticked is blocked.
- [ ] **C4. Gmail connection (Google OAuth)** — Local · Creator. Settings → Security & email → Gmail connection: either Connect Gmail (after setting HELM_GMAIL_CLIENT_ID / HELM_GMAIL_CLIENT_SECRET from a Google Cloud OAuth client with redirect URI http://127.0.0.1:4186/api/admin/gmail/callback and enabling the Gmail API) or replace HELM_SMTP_PASS with a 16-character Google App Password (normal Gmail password is rejected). Restart, then Send me a test email / Send test digest to me.

## New in v37 — check these too (P0)

- [ ] **D1. Header final shape** — Hosted or local. Top bar: Brand, Brief, Feed, Portfolio, Decisions; right side only Search (/), bell, **gear (Settings)**, avatar. No More menu, no Jump button. Brief hides for people who cannot see the Exec brief (e.g. Reese sees Feed, Portfolio, Decisions).
- [ ] **D2. Search filters** — Hosted or local. Click Search (or press /) → chips Everything, Initiatives, People, plus blocker/risk/ask/pending/overdue. Pick Initiatives and type a name/code: only initiatives show. Pick People and type a name: only people show. Reopening search resets to Everything.
- [ ] **D3. Secondary views live in Settings** — Local · Creator/Admin: Settings tabs include **Benefits & value**, **Directory**, **Sources & connections** at the end. Clicking each opens that view; gear returns to Settings. Manager (Reese) sees only My preferences + Benefits & value. Sources only for Admin/Sub Admin/PMO; Directory only when that person can view Directory.
- [ ] **D4. Avatar account menu** — Click avatar: profile header + My feed, My preferences, Settings, Preview Monday digest, Sign out, and (testing only, while demo sign-in is on) the people list to switch accounts. With demo sign-in off (SSO mode) the roster disappears and it is just account actions + Sign out.
- [ ] **D5. Gmail client paste form** — Local · Creator: Settings → Security & email → Gmail connection shows the redirect URI plus fields for Google OAuth Client ID and Client Secret. Saving writes them to secrets/helm.env and Connect Gmail appears without a restart.

## New in v38 — ad hoc email using your own Gmail (P0)

- [ ] **E1. Open in Gmail draft** — Local · Creator. Settings → Security & email → Send me a test email (or Send test digest to me). In the outbox row click **Open in Gmail**: Gmail compose opens in a new tab pre-filled with your address, subject and body. Press Send there; the message arrives from your own Gmail. (The outbox row may show failed SMTP 535 first — the draft button still works.)
- [ ] **E2. Download .eml** — Same outbox row → **.eml** downloads a draft file that opens in Outlook/Mail/Apple Mail with the same To, Subject and body.
- [ ] **E3. SMTP settings form** — Settings → Security & email → expand **SMTP settings — send from your own email**. Host smtp.gmail.com, port 587, user your Gmail, password = a 16-character Google App Password (spaces are stripped automatically), From Helm <your address>. Save → Retry a queued email (or Send me a test email). When the app password is valid the outbox shows sent and real mail is delivered; if it is wrong, the row shows the 535 message.

## New in v39 — final header and email simplification (P0)

- [ ] **F1. Avatar-only settings** — Hosted or local. Top-right is only Search (/), bell and avatar (no gear). Avatar → Settings opens the role-based Settings page. Signed-in account sheet still lists My feed, My preferences, Settings, digest preview, Sign out (plus demo roster while testing).
- [ ] **F2. Ad hoc email fallbacks** — Local · Creator. Outbox rows have **Open in Gmail** (official Gmail mailto-compose link), **Mail app** (mailto: opens your default mail client), and **.eml** download. Gmail connection block is collapsed under "optional for later". No Google Cloud setup is needed for the prototype; email is simulated in-app (bell + outbox) unless IT configures SMTP/Graph/Gmail later.

## New in v40 — avatar dropdown + testing sign-in under Settings (P0)

- [ ] **G1. Avatar dropdown** — Hosted or local, signed in. Click the avatar: a compact menu opens under it (not a full popup) with your photo/name/role, then My feed, My preferences, Settings, Preview Monday digest, and Sign out (server mode). Esc or clicking elsewhere closes it. When not signed in, the avatar still opens the sign-in sheet.
- [ ] **G2. Testing sign-in lives in Settings** — Settings → **Testing sign-in (beta)**: explains it is prototype-only and disappears in production; current person + Sign out; searchable roster to switch people instantly. Switch to another person from here and confirm the header updates. When Admin turns demo sign-in off (SSO configured), this tab and the roster disappear.
- [ ] **G3. Final/live feel** — Header is Brand + Brief/Feed/Portfolio/Decisions; right side Search, bell, avatar only. Avatar menu replaces the old account modal for signed-in users.

## New in v41 — private preview gate + richer Brief (P0)

- [ ] **H1. Passcode gate on hosted** — Open https://jibberishballr.github.io/helm/ in a private window: a "Private preview" passcode screen appears (passcode shared separately by the owner, not stored in this repo). Wrong code shows an error; the right code opens Helm and is remembered in that browser. Local http://127.0.0.1:4186/ skips the gate. (Client-side gate is casual protection for the synthetic demo, not real security.)
- [ ] **H2. Brief storytelling additions** — Local or hosted · Harriet. Brief slide 1: three at-a-glance tiles (Decisions waiting + committed behind them + first due; Spend behind pace; Results on pace/milestones). Slide 2: "N results behind pace — worst gaps" rows with progress bar + expected-today tick. Slide 3: "Protect first" chips naming at-risk initiatives. Slide 4: "Watch first" chips. Slide 12: Blocker ageing buckets. Ask slide: "At stake / Wanted by / Plan owner" chips. Close slide: three recap tiles. No slide overflows or clips.

## New in v42 — Brief for everyone, scoped to what they can see (P0)

- [ ] **H3. Brief for every role** — Local, sign in as Reese Dalton (Manager): Brief tab is visible. Opening it shows "Your brief", a "Scoped · 15 of 48" pill, cover tiles/results/money/momentum computed only over the initiatives in his scope (own work, edits, follows and Technology department), and the scope dropdown lists only portfolios in his scope ("All in my scope (15)").
- [ ] **H4. Full view unchanged for leaders** — Sign in as Harriet Calloway (Executive) or Casey Fletcher (Admin): Brief shows the full portfolio (no scoped pill, "Exec view · 48 initiatives") and all 26 portfolios. Settings → General → Brief scope lets Admin pick Role-scoped (default), Executives & Admin only full view, or Everyone sees the whole portfolio.
- [ ] **H5. Empty scope** — A person with no owned, edited or followed initiatives and a department that matches no portfolio sees a friendly "Your Brief" empty state explaining how to get initiatives in scope.

## New in v43 — calmer My feed (P0)

- [ ] **F1. One clear header** — Local or hosted · Reese Dalton. Feed → header is just "My feed" + one line + one scope switch (My work / Following / Everything). Below it a single compact row: type chips **only for types that have items** (e.g. All 2 · Progress 1) and Saved views on the right in the same row. The old second row (All activity / My posts / My projects / Mentions) is gone.
- [ ] **F2. Needs you** — Sign in as **Sawyer Garner** (or Rowan Bennett). A single "Needs you" panel at the top lists each waiting item as one compact row with its action (Decide now / Open, Mark unblocked). For execs, "open blockers elsewhere in your area" is a collapsed strip you open only if curious.
- [ ] **F3. Scannable cards** — Actors + verb + time + type on one line; initiative eyebrow above a bold headline that states the change; short why/note below; footer has Applaud, comments count, Share, Open initiative. Comments are folded behind "N comments" / "Add comment" and open on click with the cursor in the box.
- [ ] **F4. Update round is one slim strip** — Reese: collapsed when everything was updated this week ("1 initiative · all updated this week", Show). When an initiative has no update in 7+ days it opens expanded; Log what moved opens the movement form.
- [ ] **F5. Roles** — Harriet Calloway (Executive) or Casey Fletcher (Admin): "My feed" shows the whole portfolio ("What moved across the portfolio, and what needs you"), with My feed / Following only. Reese (Manager) keeps My work / Following / Everything with My work scoped to his work. A pure filter with no matches shows a plain "No wins updates in this scope right now" message instead of the onboarding empty state.
- [ ] **F6. Saved views** — Save current view → name it → it appears as a chip on the toolbar right; click applies, × removes (two-click confirm). Saved views are remembered per person.

## New in v44 — prioritized executive Feed + Brief flow & length (P0)

- [ ] **G1. Executive feed folds the realm** — Local or hosted · **Harriet Calloway** (CEO) or **Casey Fletcher** (Admin). Feed → "For you" line says nothing is directly on you yet; below it a collapsed **More in your realm · 20** bar ("Across the portfolio — 5 new · headlines first, open only what matters" · Preview ▾). Open it: one-line preview rows grouped Today / Earlier this week with a type pill, actor, change, initiative, time. Click a row → opens that initiative. A New pill on a row marks it read.
- [ ] **G2. Priority puts your stuff first** — **Sawyer Garner** (VP Sales). "For you" shows his Sales initiatives, posts by him, comments/@mentions and his waiting decision; the other 14 updates are folded under **More in your realm**. Post an update or get a comment on one of your posts and that item moves into For you. **Reese Dalton** in My work still sees just his cards, no folded realm.
- [ ] **G3. Counts add up** — Feed chips read e.g. All 20 · Updates 5 · Decisions 2 · Wins 5 · Progress 2 · Plans 4 · Risks 2 (Updates is the new category for posts; the rest of the chips sum to All). Click a type chip: the folded realm goes away and the list is a plain filtered set.
- [ ] **G4. Brief story order** — Brief → Contents: The headline → Results vs targets → How results move — outcome bridge → Where the committed money sits → Where to look first → What's slipping → Portfolio momentum → When it lands → Decision needed (×2) → What we recommend → Portfolio at a glance → Goal hit → Win (×2) → What's complete — did it deliver? → That's the brief → Next steps. Wrong stuff first, then what to do, then wins and completed outcomes, then recap and next steps.
- [ ] **G5. Brief length presets** — The Brief bar shows a length selector next to the scope: **Quick read · 6 slides**, **Standard · 13 slides**, **Full · 18 slides** (hover each for its use: 60-second scan, weekly exec review, board / deep-dive). Switch to Quick: slide count/dots become 6 and the deck is headline → results → first decision ask → goal hit/top win → recap → next steps. Standard (13) is the weekly review: results, outcome bridge, money, what's slipping, both asks, recommendation, goal hit + top win, what's complete — did it deliver?, recap, next steps. The choice is remembered per person.
- [ ] **G6. Share / PDF follows the length** — Share → PDF summary while on Quick: the note says "6 slides (Quick read brief …)" and the downloaded PDF has 6 pages; Standard downloads 13; Full downloads 18. Print / PDF → Download visual deck PDF uses the same length.

## New in v45 — who decides, Complete colour, completed outcomes & motion (P0)

- [ ] **J1. Decisions say who decides** — Local or hosted · Sawyer Garner. Feed → "For you" decision card shows a "DECISION FROM Sawyer Garner · VP Sales" chip under the ask (or "Needs a decision maker — route it" when no decider is set). Brief → Decision needed slide top-right says "Sales · asked by Parker Underwood" and the chips include "Decision from Sawyer Garner · VP Sales". Needs you for an unrouted ask reads "Needs a decision maker". Share → PDF summary: ask pages read "Decision from: Sawyer Garner · VP Sales".
- [ ] **J2. Complete is violet, ahead is green** — Local or hosted · Harriet. Brief → Where to look first / Portfolio momentum / Portfolio at a glance: On pace is blue, Ahead of pace is green, Complete is violet (momentum now has its own Complete segment and stat). Portfolio filter chips show "Ahead of pace" and "Complete" separately. Initiative detail (Order Desk Standard Work) shows Pace "Complete" in violet. Feed goal cards show a violet Complete pill.
- [ ] **J3. Completed outcomes slide** — Brief (Full, slide 15; Standard slide 10) "What's complete — did it deliver?": five tiles (Completed 2 · Benefit realised 105% · On time 1 of 2 · On budget 1 of 2 · Adoption 85%), two initiative cards with result impact bars (Before → After vs Target, % of the gain), "Why the result moved", "Copy this" and "Watch". Bar fills animate in on slide entry (unless reduced motion).
- [ ] **J4. Post-implementation review on the initiative** — Open Order Desk Standard Work (init-015) and scroll below the focus stats: "Post-implementation review — did it deliver?" with a violet verdict pill ("Delivered ahead of plan"), summary, four stats (Delivered 18 days early; Cost $0.7M under; Adoption 91%; Benefit realised 109%), "How it moved the results" bars with Why it moved notes, What worked — copy this and What to watch. Invoice Automation Rollout shows "Delivered late — adoption still short" (7d late, $0.2M over, 78% adoption, 100% of gain).
- [ ] **J5. Length counts + PDF** — The selector reads Quick read · 6 slides, Standard · 13 slides, Full · 18 slides. Share PDF pages: Quick 6, Standard 13, Full 18; the Full and Standard PDFs include the completed slide with violet bars and the ask slide names who decides. Print / PDF → Download visual deck PDF follows the same length.

## New in v46 — Did it deliver? front door, Kudos wall, close gate, benefit checks, outcome bridge, follow-through (P0)

- [ ] **K1. Did it deliver? hero** — Local or hosted · any signed-in person. Open **Order Desk Standard Work** (init-015). Above the fold: violet **Did it deliver?** card with verdict "Delivered ahead of plan", headline "Annual run-rate savings: $0M → $4.9M (target $4.5M) · 109% of the committed gain", **Why it moved**, Delivered 18 days early / Cost $0.7M under / Adoption 91% / Benefit 109%, sign-off line, Evidence link, checks line (30d ✓ · 60d ✓ · 90d upcoming), **+ Add Kudos** and Kudos wall button. Header pills show just **Complete** + plain "Reported Green · closed …"; generic focus stats are gone; hero has a Kudos strip.
- [ ] **K2. PIR detail + benefit checks** — Same page, further down: "Post-implementation review — did it deliver?" with Signed off by Avery Mercer · ExCom sponsor, Evidence ↗, Edit review, four stats, result impact bars, 30 / 60 / 90-day benefit checks (two recorded, 90-day upcoming), What worked / What to watch. Open "Record a benefit check", pick 90-day, enter 5.1 and a note, Save → third step turns recorded. Open Invoice Automation Rollout (init-044) to see all three checks recorded and "Delivered late — adoption still short".
- [ ] **K3. Kudos on the initiative** — init-015 → Kudos section shows the seeded win. Click **+ Add Kudos**: enter title, what happened and why, impact, credit people, evidence link, save. Card appears on the initiative (count increments) and in the Kudos wall. (Viewers cannot add; contributors/managers/PMO/execs/Admin can.)
- [ ] **K4. Kudos wall & learnings** — Portfolio → **Kudos & wins →** (or open #/kudos). Five seeded wins plus any you added; tiles (wins, initiatives, portfolios/groups, people, completed reviews), search (try "checklist"), portfolio/group filter, and **What we learned** cards from completed reviews (Copy this / Watch, Open the review, Evidence). Open an initiative's "Kudos wall" button to see it filtered to that initiative; × clears. Portfolio → Kudos & wins with a portfolio scoped passes the group filter.
- [ ] **K5. Outcome bridge** — Brief (Full slide 3; Standard slide 3; Quick stays 6 slides) **How results move — outcome bridge**: baseline → completed work (violet, +$4.9M) → in flight (blue, +$14.6M) → gap to target (hatched, $37.5M), Today $19.5M of $57M target; left lists completed contribution (Order Desk Standard Work), right the largest in-flight movers. Length selector reads 6 / 13 / 18; Share PDF and Print follow.
- [ ] **K6. Decisions follow-through** — Decisions → "Follow-through — from decision to benefit": six rows with Asked → Decided → Owner → First update → Benefit, stats show 3d median days to first update and 2 stale follow-throughs. Two stale rows (S-02, T-05) show **Chase**; click one → toast "Nudge sent to …" and the row shows "Chased <date> by <you>".
- [ ] **K7. Closing requires a signed-off PIR** — Local · Reese on an initiative not yet Complete (or Casey/Admin). ⚙ Actions → Edit initiative details → set Status to **Complete** → Save. The edit form is replaced by "Close initiative · post-implementation review required". Required: verdict, what it delivered, planned/actual finish, actual cost, adoption, why results moved, what worked (one per line), what to watch, evidence link, signed off by sponsor/PMO. Save → initiative closes and immediately shows the **Did it deliver?** hero + PIR signed off by the sponsor/PMO. Cancel leaves the status unchanged. (CSV import remains a data-load path.)

## New in v47 — clean synthetic vocabulary (P0)

- [ ] **L1. No inherited terms** — Local or hosted. Portfolio → Scope select groups read By domain / By segment / By region / By theme / By program; the segment list shows Climate Systems, Home Services, Builder Solutions, Fluid Systems, Metalworks & Safety, Commercial Spaces, Industrial Works, Facility Essentials. Portfolio tiles/filters and the Brief show the renamed initiatives (North Region Market Expansion on Sales, Order Desk Standard Work in Operations, Customer Studio Refresh in Operations, Private Label Sourcing Expansion in Supply Chain). Settings → General → Optional lenses shows **Segments** and the Structure tab names segments. Search for any old segment abbreviation or earlier source term returns nothing; the CSV template (Settings → Data) shows Customer Service Lead (CSL). No old taxonomy terms appear anywhere in the UI, seed JSON, or docs.

## Should check when you can (P1)

- [ ] **11. First-run tour** — Hosted or local · a person you have not signed in as yet. Tour opens once; replay from Settings → My preferences → "Take the 60-second tour" or `?` → "Take the 60-second tour".
- [ ] **12. Snapshot links** — Local · Harriet. Brief → Snapshot link → choose 7 days → Create (URL copied) → list shows Active → Revoke → open the link → "This snapshot link was revoked". Hosted: button explains it needs the server.
- [ ] **13. Email + digest** — Local · Casey. Settings → Security & email: transport shows Not configured (queued demo); Send me a test email → appears in outbox as queued; Scheduled digest: Save schedule, Send test digest to me, Send digest to everyone now → outbox shows digest rows. With a real transport set (see README), status becomes sent.
- [ ] **14. Email preferences** — Local · Rowan. Settings → My preferences → uncheck Mentions (or Digest) → server remembers it; mention emails are suppressed.
- [ ] **15. Change history** — Local · Skyler or Casey. Settings → Change history: filter by person/date, Export CSV, Portfolio versions → View diff → Restore an older version (new version row appears, restore logged).
- [ ] **16. Edit-access notification** — Local · Reese. Grant Rowan edit with "Notify them" checked → Rowan's bell shows edit access; uncheck it → grant is silent but shows under "Who can edit" / feed rail.
- [ ] **17. Directory privacy** — Local · Rowan. My preferences → hide email → sign in as Reese → Directory → Rowan's email is hidden; Rowan still sees own email.
- [ ] **18. Saved views, shortcuts, bulk roles** — Portfolio → + Save current view → chip applies/removes. Press `?` for shortcuts, `g` then `p` goes to Portfolio. As Casey: Access & roles → tick two people → pick role → Apply.
- [ ] **19. Security pane** — Local · Casey. Security & email shows SSO status (Not configured), redirect URI, role-mapping / auto-provision notes, hardening note, demo sign-in toggle (turning off asks to confirm when SSO is not set; turn it back on afterwards).
- [ ] **20. Mobile layout** — Phone. Top tabs scroll horizontally; Brief, Feed, Portfolio readable; bottom sheets scroll; comment box and picker usable.

## Sign-off

Reply with: version tested (v33), your name/date, any item that failed with what you saw, and either **"signed off"** or **"signed off with notes"**. Anything not tested can be listed as "not tested" and stays open.

- Signed off by: ____________________  Date: ____________  Version: **v47**
- Result: [ ] Signed off  [ ] Signed off with notes  [ ] Blocked (list items): ____________________
- Notes: ____________________________________________________________________
