**Live demo (shareable link):** https://jibberishballr.github.io/helm/ · **Repo:** https://github.com/jibberishballr/helm

# Helm (working name) — executive project-management suite, sign-off prototype

A project-management suite for executives, operated by the PMO: an auto-generated slide-deck brief, a social-style feed, and a portfolio deep end — results against targets, where help is needed, why, what the plan is, and which wins to replicate. Prototype data is fully synthetic.

- `SPEC.md` — one-page v1 spec and every decision behind it
- `PRODUCT.md` — product record (impeccable)
- `DESIGN.md` — "Morning Ledger" design record, tokens, layout
- `ROADMAP.md` — bigger differentiators, integration backlog, build order
- `COMPETITORS.md` — light competitor scan (WorkBoard, deck tools, template vendors, classic PM suites) and the principles kept
- `index.html`, `styles.css`, `app.js`, `logic.js` — the prototype (vanilla ES modules, no build step)
- `assets/fonts/` + `assets/fonts.css` — self-hosted woff2 subsets (no external font requests; regenerate with `node scripts/fetch-fonts.cjs`)
- `server.mjs` — app + JSON API server on `127.0.0.1:4186` (`/health`, `/api/health`): static allow-list, SQLite (`data/helm.db`, gitignored) sessions/users/posts/comments/follows/audit, permission-based roles, Entra ID OIDC scaffold
- `scripts/seed.mjs` — builds `data/seed.json` from the FY24 EPMO CSV, pseudonymising all person names
- `tests/logic.test.mjs`, `tests/api.test.mjs` — `node --test tests/`

## Run

```
node server.mjs
# open http://127.0.0.1:4186/
```

Sign in is simulated from the **avatar** (top right): the Account dialog lists executives, the PMO admin account and initiative owners/leads. The PMO account edits settings, data and recovery plans; executives get the shared **Brief (Exec view)** and their own **My feed** (work, follows, Waiting on you). Demo state persists in browser `localStorage` (`helm.proto.v1`, `helm.data.v1`, `helm.config.v1`, `helm.prefs.v1`, `helm.brand.v1`); clear site data to reset to the shipped demo.

## Server mode & permissions

When served by `node server.mjs`, the app also talks to its own JSON API: sessions live in an HttpOnly cookie, posts/comments/follows/roles are stored in SQLite and every action is checked against **permission-based roles** (Admin (IT), Sub Admin, PMO, Executive, Manager / lead, Contributor, Viewer). The Account sheet has a Sign out button; admins manage roles and read the audit log under Settings → Access & roles. Without a server (GitHub Pages) the app falls back to the all-browser demo automatically.

Environment: `PORT` (4186), `HELM_DB` (default `data/helm.db`), `HELM_DEV_LOGIN=0` (disable demo sign-in), `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID`, `ENTRA_CLIENT_SECRET`, `HELM_BASE_URL` (https URL for the Entra ID OIDC redirect `/api/auth/oidc/callback`).

## Decision routing

A decision needed is owned by whoever can actually decide it — a named director or manager is fine, not only an executive. If the raiser is unsure, the ask is marked **unknown (needs routing)**; PMO — or anyone who knows (ask.route permission) — routes it from **Decisions** to the right person or takes it up the line. Executive-decided asks appear on the brief's decision slides; other asks live in Decisions, the initiative page, the feed and the decider's Waiting on you.

## Roles, ownership & change history

- **Admin** is the explicit system administrator: sees and edits everything (settings, people, roles, data, all initiatives and plans). **PMO** is all-seeing, not all-editing: sees the brief, portfolio, directory, everything feed, exec/team posts, Access & roles (read-only), audit log and change history; edits only initiatives or projects they own/manage or are granted edit on. Executive / Manager / Contributor / Viewer follow the same ownership rule (Viewer is always read-only). The demo seeds **Casey Fletcher** as the Admin account and **Skyler Quinlan** (Director, PMO) as the PMO account.
- **Owners edit their own things and grant edit:** initiative owners and program managers can edit the initiative (plan, results, blockers, projects, tasks) and give edit access to others; project leads can edit their own project and grant edit on it. The initiative page has "Who can edit" controls; the server enforces grants for posting.
- **Change history:** every initiative edit, plan save, decision, result, blocker, project/task change, edit-access grant and role change is recorded with who and when. See it on each initiative page and under Settings → Change history (Admin & PMO). In server mode it is stored in SQLite (POST/GET /api/changes) and shared across sessions; in the static demo it lives in this browser.

## Edit access & notifications

When giving or removing edit access, the **Notify them** checkbox (default on) sends the person a Helm notification and email (demo). Uncheck it for a silent grant or removal; access still shows in **Who can edit**, on the project, and in **Edit access you've been given** on their feed. Notifications appear on the recipient's feed with Open / Mark as read; they are stored server-side in SQLite (`/api/notifications`). People pickers throughout the app (who decides, grant edit, owner, blocker owner, update delegate, assignee) are searchable, and the Account sheet has a people search.

## Server-side portfolio data & plans

In server mode the portfolio (initiatives, results, blockers, projects, tasks, meta) and recovery plans/decisions live in SQLite (workspace_doc, via GET/PUT /api/portfolio), not in one browser. The client loads them on sign-in, debounces saves after edits, and reloads from the server if a change is refused. Ownership is enforced server-side on every save: Sub Admin/Admin can change all; initiative owners, program managers and granted editors edit their initiative and plans; project leads and project editors edit their projects; people working on an initiative can update results, health, milestones and blockers; blocker owners can resolve their blockers; executives and named deciders can record decisions; ask.route holders can route unknown decisions. On sign-out the client returns to the seed. Static GitHub Pages has no server and keeps everything in the browser.

**Global search** (Search button, / or Ctrl+K) finds initiatives and people: type a name, title, department or role, use `@name`, or pick the **People** filter. Clicking a person opens their profile.

**New updates on Feed:** the "N new" count always equals the cards marked New in the current view; click a New pill or open a card to mark it read and update the count.

## Workspace settings & preferences

In server mode workspace settings and brand persist in SQLite (GET/PUT /api/workspace-settings, Admin/Sub Admin only) and personal preferences persist per user (GET/PUT /api/me/preferences); directory visibility/email flags follow users across browsers through /api/directory/privacy. Portfolio saves send a base version and reload the latest document if someone else changed it in the meantime (409). The top-bar bell shows unread notifications (edit access granted/removed) with Open / Mark as read.

## v30 additions

- **People pickers:** type in any people field (Who decides, edit-access grant, owner, blocker owner, delegate, assignee) and a suggestion list pops up; Enter or click picks it.
- **Notifications & email:** tags, comments and @mentions create bell/feed notifications; recipients can turn email off in My preferences. Configure real delivery with `HELM_EMAIL_WEBHOOK` or `HELM_SMTP_HOST`/`HELM_SMTP_PORT`/`HELM_SMTP_SECURE`/`HELM_SMTP_USER`/`HELM_SMTP_PASS` + `HELM_EMAIL_FROM`; otherwise emails queue in the outbox (Admin → Settings → Security & email, with test email and retry).
- **Security & SSO:** Settings → Security & email (Admin, server mode) shows Entra SSO status, the redirect URI, environment variables, and a demo sign-in toggle (blocked from turning off until SSO is configured).
- **Directory privacy:** server mode serves the directory via /api/directory with emails filtered by each person's showEmail setting; seed.json no longer exposes directory/executives.
- **History:** filter by person/date, export CSV; server portfolio versions with View diff and Restore.
- **Brief:** Print / PDF summary view and read-only frozen Snapshot links (server mode).
- **Shortcuts & saved views:** press ? for shortcuts, g then b/f/p/v/d/s/y to navigate; save/apply views on Portfolio and Feed; bulk role changes in Access & roles.

## v31 additions

- **Enterprise email (server env):** Microsoft Graph is recommended for Microsoft 365: register an Entra app with application permission **Mail.Send**, set `HELM_MSGRAPH_SENDER` (the sending mailbox) plus `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID`, `ENTRA_CLIENT_SECRET`, then restart. Any SMTP relay works with `HELM_SMTP_HOST`, `HELM_SMTP_PORT` (587 STARTTLS or 465 TLS), `HELM_SMTP_USER`, `HELM_SMTP_PASS`, `HELM_EMAIL_FROM`; for a quick test with Gmail use smtp.gmail.com, port 587, your address and a Google app password. Webhook: `HELM_EMAIL_WEBHOOK`. Without any of these, emails queue in the outbox as demo.
- **Per-kind email preferences:** Settings → My preferences has checkboxes for mentions, comments, tags, edit access and digest under the master email switch.
- **Scheduled digest:** Admin → Settings → Security & email has a Scheduled digest section: on/off, weekly (pick day) or daily, hour, Save, Send test digest to me, Send digest to everyone now. The server checks every 5 minutes and sends when due. People can opt out with the digest email preference.
- **SSO:** Entra OIDC now verifies the ID token (RS256/JWKS, audience, issuer, nonce, expiry). Optional `HELM_OIDC_GROUP_ROLES="group-id=admin,group-id=executive"` maps Entra groups to Helm roles at sign-in; `HELM_OIDC_AUTO_PROVISION=1` with `HELM_OIDC_DEFAULT_ROLE` (default viewer) creates accounts on first sign-in. Sign-in endpoints are rate limited; expired sessions are swept hourly.
- **Tour:** first sign-in opens a 60-second tour (Brief, Feed, Portfolio, Decisions/Value, search/bell). Replay it from My preferences or the ? shortcuts overlay.

## v32 additions

- **Snapshot links:** Brief → Snapshot link opens a sheet where you choose an expiry (7/30/90 days or never, default 30 days), create a link, copy existing ones, and revoke any active link (creator, Admin or Sub Admin). Revoked or expired links show a clear message and no content.
- **CSV exports:** Portfolio and Decisions pages have an Export CSV button that downloads the current view (scope and pace filter applied) with a UTF-8 BOM so Excel opens it cleanly.
- **Install as an app (PWA):** Helm has a web manifest, icons and a service worker. On a phone browser use "Add to Home Screen" (Chrome/Edge: Install app; iOS Safari: Share → Add to Home Screen). The app shell loads offline; data still comes from the network when online. Add ?nosw=1 to the URL to bypass the service worker. Icons are generated by node scripts/make-icons.cjs.
- **Mobile:** swipe left/right on the Brief stage to move between slides.

## v33 additions

- **Import initiatives from CSV:** Settings → Data → Import initiatives from CSV. Download the template, keep one row per initiative (Code, Name, Portfolio, Owner, Investment, Why, Reported health, optional Plan what/finish and Result label/current/target/unit/baseline/deadline/lower-is-better), and choose the file. A Code that matches an existing initiative updates it; new codes add initiatives. Unknown owners or bad dates/numbers skip that row and are listed in the report. Admin and Sub Admin only.
- **Browser smoke tests:** npm install once, then npm run e2e. The script boots a temporary local server and drives Microsoft Edge headless through sign-in search, the tour, mentions and comments, notification deep links, snapshots, CSV exports, CSV import and digest test email. Set EDGE_PATH if Edge lives elsewhere.

## v34 additions

- **Share:** Brief → Share defaults to a PDF summary; switch to Text only for copy/email. Print / PDF view also has Download PDF.
- **Present:** Brief → Present fills the screen; Exit present (Esc) returns.
- **Jump:** top bar Jump searches all initiatives by name, code, owner or portfolio.
- **Actions:** every initiative has a gear Actions menu (Edit, Who can edit, Recovery plan & decision, Share brief, Copy link, Back to Portfolio, Archive).
- **Two-click delete:** every delete/remove/revoke/archive/reset/restore/apply turns red and asks for a second click within 4 seconds.
- **Snapshot link on hosted:** opens a Share sheet with PDF / text / Print options instead of only a toast.

## v35 additions

- **Visual deck PDF:** Share → PDF summary, Print view → Download PDF, and snapshot → Download PDF build a landscape 16-slide visual deck from the brief data. Share → Text only stays lightweight text with highlights + link. Snapshots stay a frozen text-only copy.
- **Present:** fixed 16:9 stage scaled to fit the screen on a dark background; Exit present or Esc returns.
- **Creator + local config:** copy secrets/helm.env.example to secrets/helm.env (gitignored). HELM_CREATOR_NAME / HELM_CREATOR_EMAIL creates a protected Creator account with all Admin powers. Gmail SMTP is pre-filled for jibberishballr@gmail.com; paste a Google App password into HELM_SMTP_PASS and restart to send real email. Never commit the password.
- **Profile photos:** Settings → My preferences → Upload photo (square crop, resized to 128px). Shown across Helm; Remove photo restores initials.
- **Daily updates:** Feed → Your update round lists your initiatives and last-update age; Log update posts one sentence (Progress / Blocker / Needs a decision) to the feed and initiative. Also under initiative ⚙ Actions → Log a quick update.

## v36 additions

- **Simpler header:** Brief, Feed, Portfolio, Decisions and More ▾ (Jump to an initiative, Value, Sources, Directory, Settings, Keyboard shortcuts). Top-right: Search icon (/), bell, avatar. Account sheet has a Settings button.
- **Movement-only updates:** Your update round and initiative ⚙ Actions → Log what moved open the change-driven post form. No change, no post.
- **Gmail connection (Google OAuth):** in Google Cloud Console enable the Gmail API, create an OAuth client (Web application) with redirect URI http://127.0.0.1:4186/api/admin/gmail/callback, put the Client ID and Secret into secrets/helm.env as HELM_GMAIL_CLIENT_ID / HELM_GMAIL_CLIENT_SECRET, restart. Then Settings → Security & email → Connect Gmail → approve. Email and digest then send through Gmail API with no app password. Alternative: a 16-character Google App Password in HELM_SMTP_PASS (a normal Gmail password is rejected).

## v37 additions

- **Header:** Brief, Feed, Portfolio, Decisions only; Search icon, bell, gear Settings and avatar on the right. Secondary views live under Settings: Benefits & value, Directory, Sources & connections (role-gated). Search has Initiatives / People / status filter chips.
- **Avatar:** account menu with identity, My feed, My preferences, Settings, digest preview, Sign out; the people roster is shown only while demo sign-in is on (testing).
- **Gmail connection without editing files:** Settings → Security & email → Gmail connection → paste Google OAuth Client ID and Client Secret → Save, then Connect Gmail. Values are written to secrets/helm.env on the server and activated immediately.

## v38 additions

- **Ad hoc email with your own Gmail:** Security & email → Send me a test email (or Send test digest to me). In the outbox table click **Open in Gmail** — Gmail compose opens pre-filled to the recipient with the subject and body; press Send from your own account. **.eml** downloads the same draft for Outlook/Mail.
- **SMTP form:** Security & email → SMTP settings lets you enter smtp.gmail.com, port 587, your Gmail address, and a 16-character Google App Password (spaces are stripped automatically). Save applies immediately and stores values in secrets/helm.env. Afterwards Send me a test email / Send digest to everyone now / Retry send through Gmail SMTP.

## v40 additions

- **Avatar menu:** clicking your avatar while signed in opens a small dropdown (identity, My feed, My preferences, Settings, Preview Monday digest, Sign out). When signed out, it opens the sign-in sheet.
- **Testing sign-in:** Settings → Testing sign-in (beta) holds the passwordless roster and switch-person list for the prototype; it disappears when demo sign-in is off (SSO mode).
- **Launch checklist:** see LAUNCH.md for the production gates and pilot plan.

## v41 additions

- **Hosted preview is passcode-gated:** visitors to the GitHub Pages demo see a "Private preview" screen; the passcode is shared separately (not in this repo). Search engines are blocked with noindex + robots.txt. Local server mode skips the gate. This is casual protection for synthetic demo data only — real data needs SSO/authenticated hosting.
- **Brief storytelling:** cover at-a-glance tiles, results behind-pace spotlight, protect-first chips on money, watch-first chips on momentum, blocker ageing chart, ask stakes, close recap.
- **Docs:** DEMO_SCRIPT.md (10-minute demo walkthrough) and PILOT_PLAN.md (3-week pilot plan).

## v42 additions

- **Brief for everyone:** any signed-in person can open the Brief. Leaders (Executive), Admin, Sub Admin, PMO and the workspace "Everyone sees the whole portfolio" setting see the whole portfolio; everyone else gets a Brief scoped to initiatives they own, edit, follow or share a department/portfolio with. Scope dropdown and cover show the scoped count; a person with no matching initiatives sees an empty-state briefing. Admin controls this under Settings → General → Brief scope.

## v43 additions

- **Calmer My feed:** one header with a single scope switch (My feed/My work · Following · Everything), one compact type-filter row (zero-count chips hidden, saved views inline on the same row). The duplicate who-filter row and standalone composer are gone.
- **Needs you first:** waiting items (decisions, follow-throughs, blockers you can unblock, tags, routing) render as compact action rows inside one panel. Notifications (access changes) join that panel; exec "open blockers elsewhere in your area" is folded behind a details strip.
- **Slim Update round:** one strip that is collapsed when every owned initiative has an update in the last 7 days and opens automatically when something is stale. "Log what moved" remains the single way to post.
- **Scannable cards:** actor + verb + time + type on one line, initiative eyebrow, bold headline stating the change, optional why/note/metric pace bar, quiet footer (Applaud · comments · Share · Open initiative). Comments are hidden behind a "N comments"/"Add comment" toggle and open on click.
- **Leaders see the portfolio in My feed:** Exec/Admin/Sub Admin/PMO get the full portfolio in "My feed" without a duplicate Everything tab; everyone else keeps My work / Following / Everything scoped to their own work, follows and department.
- **Empty states** now distinguish an empty filter from an empty scope.

## v44 additions

- **Prioritized feed:** "For you" shows what is directly on you first: posts by you, your initiatives/domain and follows, posts you commented on, comments/@mentions by you, and decisions, blockers or plans you own. The rest is folded under **More in your realm** — a one-line preview list grouped Today / Earlier this week / Older (type pill, actor, change, initiative, time, New markers) that only opens when you ask. Clicking a row opens the initiative. Type chip filters switch to a plain filtered list.
- **Counts that add up:** new **Updates** chip for posts; Decisions = asking + answered, Wins = wins + goal hits, Risks = risks + blockers; visible chips sum to All.
- **Brief story order:** what's wrong → what we can do to help → what's working → recap → next steps: headline, results, money, where to look first, what's slipping, momentum, timeline, decision asks, recommendation, portfolio at a glance, goal hit, wins, That's the brief, Next steps.
- **Brief length presets:** choose **Quick read** (6 slides: headline, results, first ask, a win, recap, next steps), **Standard** (13: weekly exec review — wrong stuff, outcome bridge, both asks, recommendation, top wins, completed outcomes, recap, next steps) or **Full** (18: board/deep-dive). The selection is remembered, and the slide counter, dots, Share PDF (page count + note) and Print/PDF download all follow it.

## v45 additions

- **Decisions name who decides:** every ask shows **asked by** and **Decision from <name> · title**, or **"Needs a decision maker — route it"** when no decider is set — on Feed decision cards, realm preview rows, Brief ask slides, the ask PDF pages, the initiative page, the Decide sheet and Decisions.
- **Complete is its own colour:** Complete (violet) is now clearly different from Ahead of pace (green) and On pace (blue) across pills, results/momentum charts, treemap, risk map, portfolio filter chips, focus stats, timeline bars and the PDF palette. Momentum gained a separate **Complete** segment and stat; Portfolio has a **Complete** filter chip.
- **Post-implementation review (PIR):** completed initiatives now show *how it did as implemented* on their page — verdict, delivery vs planned finish, cost vs approved investment, adoption, benefit realised as % of the committed gain, "How it moved the results" bars (Before → After vs Target) with **Why it moved** notes, **What worked — copy this**, and **What to watch**.
- **New Brief slide "What's complete — did it deliver?"** in the What's working block (after the wins, before the recap): Completed / Benefit realised / On time / On budget / Adoption tiles plus a card per completed initiative with result impact bars, why the result moved, copy-this and watch. Lengths are now **Quick 6 / Standard 12 / Full 17**; Share PDF, Print/PDF download and slide counts follow, and the PDF draws the new slide in violet.
- **More motion:** bars grow and tiles/cards/stats rise in on each Brief slide change (skipped for reduced-motion preferences).

## v46 additions

- **"Did it deliver?" front door:** completed initiatives now lead with a violet-accented hero: verdict, the headline result (baseline → after vs target, % of committed gain), **Why it moved**, delivered / cost vs approved / adoption / benefit %, sign-off and evidence, benefit-check status, and one-click **+ Add Kudos** / Kudos wall. The generic focus stats and long generated narrative are hidden when a review exists, and the header collapses to one **Complete** pill (plus reported health in plain text).
- **Kudos — wins worth showing:** every initiative has a Kudos section (seeded with demo wins). **+ Add Kudos** captures win title, why it worked, impact, kind, project (or whole initiative), people credited and an evidence link. Kudos are stored in the workspace document (server-persisted, validated + permission `kudos.add` for every working role; viewers read-only).
- **Kudos wall** (`#/kudos`, linked from Portfolio and initiative pages): rollup tiles, search, portfolio/group filter, initiative filter (`#/kudos/i/<id>` or from an initiative), kudos cards showing why/impact/people/evidence, plus **What we learned** cards from completed post-implementation reviews (Copy this / Watch). `#/kudos/g/<group>` filters by portfolio.
- **Post-implementation review is the close gate:** setting an initiative's status to **Complete** (Edit initiative details) now opens the review form instead of saving: verdict, what it delivered, planned/actual finish, actual cost, adoption %, why the results moved, what worked, what to watch, evidence link and sign-off from the sponsor or PMO/executive/Admin. Saving stores `postReview` with sign-off, evidence, `reviewedOn` and logs the close. Existing reviews can be edited; missing fields are flagged.
- **30/60/90-day benefit checks:** PIRs track checks at 30, 60 and 90 days after the go-live anchor (due / done / upcoming, value in the headline result's unit, note) and eligible editors/PMO can record a check from the review block.
- **Outcome bridge slide** in the Brief (after Results vs targets; Standard and Full): baseline → completed work → in flight → gap to target for dollar results, with completed contributions and the largest in-flight movers. Lengths are now **Quick 6 / Standard 13 / Full 18**; Share PDF, Print/PDF download and counters follow.
- **Decisions follow-through tracker:** Decisions now shows ask → decided → owner → first update → benefit for every decided ask, median days to first update, stale follow-throughs (no update 7+ days after a decision) with **Chase** (records the nudge) and the latest benefit state.

## v47 additions

- **Clean synthetic vocabulary:** every inherited portfolio label, initiative name and source-specific term was replaced with invented equivalents. Business segments are now **Climate Systems, Home Services, Builder Solutions, Fluid Systems, Metalworks & Safety, Commercial Spaces, Industrial Works and Facility Essentials**; the segment lens and its data fields are named `segment` / `segments`. Cross-domain program is **Market Growth Program**.
- **Renamed initiatives** include North Region Market Expansion, Order Desk Standard Work, Customer Studio Refresh and Private Label Sourcing Expansion. The CSV template example role is Customer Service Lead (CSL).
- **Code, tests, docs and seed data** use only the new names; the public repo history was reset to one clean commit so the earlier terms are not in commit history.

## Re-seed / test


```
node scripts/seed.mjs
node --test tests/
```

The seed script is fully synthetic: it writes Halden Supply Group (fictional) to `data/seed.json` — 9 portfolios, 48 initiatives, 125 projects, 651 tasks, invented people with `.example` emails. No real company export is read. Results, investment figures, plans, asks, why-it's-working notes and feed times are illustrative demo data, labeled in the UI footer.
