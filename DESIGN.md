# Helm — design record (prototype)

Direction name: **Morning Ledger** (Operate surface). Light chalk paper, ink rules, one dark pulse board. The world lends only type, palette, density and one signature move; navigation and controls stay standard product UI.

## Tokens (in `styles.css`)

- Ground: `--paper #F4F1E9`, alternate `--paper-2 #ECE7DA`, card `#FCFBF7`
- Ink: `--ink #0F1722`, secondary `#2F3B4A`, muted `#566270`
- Rules: `--rule #D8D1C0` (hairline), `--rule-ink #0F1722` (1.5px section rules)
- Data colors: cobalt `#1B44D6` (on pace, primary action, asks), jade `#0B7A57` (ahead / win), amber `#F0B03C` / text `#8F5600` (behind pace), vermilion `#C1362A` (critical), slate `#7E8A93` (no data)
- Pulse board ground: `--board #0C1420`, text `#F1F4F7`, muted `#97A6B6`
- Radii: 5–6px chips/tiles, 8px inputs, 10px pills, 14–16px panels/board
- Type: display **Archivo** 700–800 (`wdth 106–112%`, tracking −0.02 to −0.035em), UI/body **Public Sans** 400–700, tabular numerals on data. Fallback stack: Bahnschrift / Segoe UI.

## Signature move

**The Pulse Board** — a ruled treemap on an ink field. One tile per initiative; area = committed investment, color = pace against target (critical / behind / on pace / ahead / no results yet). Hover reveals the one-line story, click opens the initiative. Filtering by group re-renders board, headline, band and queue together. Tiles are real buttons with labels; tooltip mirrors focus.

## Rules of the look

- No gradient text, no glass, no decorative blur, no colored side-stripes, no emoji icons (icons are inline stroke SVG).
- Status color is reserved for state; cobalt is also used for actions, asks and selection.
- Every risk renders with its plan state: "Plan in place", "Plan missing owner/date", or "No plan" — never blank.
- Reported health is shown as reported; derived health sits beside it ("Reported: Green · We see: Critical").
- Copy is plain and names the action: "Save plan", "Load snapshot", "Follow this project".

## v4 additions (17 Dec 2026)

- **Live update bar**: dark ink strip above the deck bar with a pulsing amber dot, "LIVE UPDATE" micro-label, one-line change summary, white primary "Jump to the slide" and ghost "Dismiss".
- **Search overlay**: centerd card over a 42% ink scrim; magnifier, large input, Esc chip, result rows (title + group/tags/owner, state pill, ink inset on keyboard selection), footer hint row.
- **POC lines**: muted small line under win slide titles ("POC Name · Role · email" with cobalt underlined mailto); ask slides swap the right footer for POC contact; risk rows add "Ask <first name>" link under the plan tag.
- **Momentum stats** are buttons (hover = paper-2 rounded tint) linking to the filtered Portfolio; **Portfolio** has pace filter chips and a filtered title; **detail** adds PMO narrative, a "Who to ask" POC card, projects with percent bars and nested task tables, inline PMO result update forms.
- **Brand view** (`#/brand`): company presets as four cards with six-chip color strips, 8 color swatches (native picker hidden behind a color tile), wordmark input, font selects, live sample, reset button. Brand tokens are written as inline CSS custom properties on :root; derived tints use `color-mix`.
- **Top bar** gains a Search pill with `/` key hint and a palette icon button.

## v5 additions (17 Dec 2026)

- **Celebrate slide**: the only jade-ground slide — white "GOAL HIT · CELEBRATE" pill, white display title, huge metric, pace track inverted for the jade ground (white rail, white markers), right column with Why it worked + "Bottle the secret sauce" + white primary "Schedule post-mortem" and ghost "Open the initiative", footer with POC and as-of date. Same anatomy as the win slide so the deck stays one system; the color makes it the emotional peak.
- **Celebrate feed card**: jade card (same anatomy as win cards) with white text, "Goal hit" pill, Schedule post-mortem button; counted under the Wins filter chip.
- **Attainment pills** sit beside pace pills on every result card and on win-slide headers (e.g. "Ahead of pace" + "Below acceptable range"). Results band footers now read "X at or above goal · Y behind pace".
- **Labels**: At risk replaces Critical. Recovery plan replaces Plan in the panel, tags and hints.

## v7 additions (17 Dec 2026)

- **Not-yet-live results** render muted: neutral "Not yet live" pill, value at baseline, no pace track, a driver line ("Driven by <project> → <task> — planned <date>") and a one-line explanation. Live results get a **Driven by** line and a **Why it's behind** line (red micro-label) under the explanation.
- **Estimate & blockers** block on the initiative page: big forecast sentence, three stat cells (points done, points/week, points left), per-project rows (name · points · forecast/late), then blocker cards — amber "Open · +N days" and jade "Resolved" rows that spell out opened → decided by → removed → days open → "estimate moved N days earlier" (jade bold).
- **Answering an ask**: the dark decision slide gets an answer strip between the why/plan grid and the footer — "WHO MAKES IT HAPPEN" select (executive name — role) with "then works with <POC>, who raised the ask", then Approve (white primary), Decline and Need more info (ghost). Decided outcome surfaces as a jade decision note on the detail panel, a jade strip on the queue row and a green feed card.
- **Sources**: two-column layout — left: loaded source, upload card, "Connect an app" grid of 11 small chips + preview table (native field → Helm field); right: "What Helm reads from this file", a 10-field core list (field + plain description + source-column select + Auto-matched / Not in this file tag), optional fields and unused columns collapsed in details, Save mapping / Load snapshot.

## v8 additions (18 Dec 2026)

- **Decisions view**: IBM-Plex-free type as elsewhere; 4 stat cells (same ruled band as results); open asks as amber-soft inset cards (kind label in amber caps, ask quote in 1.02rem, meta, right-aligned Open); ledger as restrained ruled rows with pills + ask quote + assignee/POC line + muted outcome note.
- **Value view**: four-tile benefit band (goal = jade label, track = cobalt, risk = vermilion, waiting = neutral); two-column grid of ruled "val-row" lists (Forecast watch / Result ETAs / Blocker ageing / Playbooks copied) and a full-width Data trust list.
- **Search overlay**: chip row of filter pills under the input (ink fill when on), same result rows with quota snippets.
- **Present mode**: body.presenting hides top bar/footer, gives the stage ~84vh; deck-bar gets Present + Export buttons left of Contents.
- **Brand view**: "Suggest a look" textarea + button above the actions row.
- **Detail**: ETA line under result explanation (cobalt ETA label), Data trust line in the narrative block.

## v9 additions (18 Dec 2026)

- Estimate block gets a Pace line under the stat cells (recent vs earlier velocity with a plain "slower, so the forecast moved out" note) and softer wording for far-off forecasts ("past next year · off track this year").
- PMO-only "Decision log (PMO-tracked)" ruled list on the detail page above Estimate & blockers, with the escalation hint.
- Ask slide shows an amber-soft "You asked for more info on <date>" line above the answer form when a more-info request is open.
- Decisions view open cards gain a cobalt "More info requested <date> — still open" tag.
- Brand view block retitled "Match company colors" with plain guidance.

## v10 additions (18 Dec 2026)

- Navy masthead (#0D1A2B) with amber (#F2A93B) brand mark, active underline and role switch; sand paper (#F3EFE6) with 22px dot grid; cobalt primary buttons (#2749F5); board in a navy diagonal gradient.
- Cover slide becomes a navy card (negative bleed to the slide edge, amber radial glow top-right, cream display type, amber CTA).
- Results flavor labels uppercase and color-coded; section heads 2px ink rules.
- PMO editing chrome: collapsible "Edit initiative details" card (3-column form on sand), inline task-status selects, compact add-task / add-project / add-result / add-blocker / resolve rows in the ruled system.
- Sources data-io row (Export JSON/CSV/Import/Reset).

## v11 additions (18 Dec 2026)

- Project accordion: chevron rotates on open; summary row = name, status pill, points/task count (pushed right), percent; body indented 22px; task names click-to-edit ("edit" hint on hover) expanding a small sand edit card; table still ruled.
- Share sheet: centred card over 42% ink scrim, title, preview excerpt, action row (Copy link primary, Copy summary, Email, Slack/Teams ghost).
- Spacing: 42px between detail blocks, 56px column gaps, 36px page-head top padding; section rules down to 1.5px.
- Preset grid auto-fits 190px columns so seven identity lifts display in two rows.

## v12 additions (18 Dec 2026)

- Share sheet: recipient row (For + select + last-sent note), highlight list with tone-colored dots (jade good, vermilion bad, amber warn, cobalt ask/pace, slate neutral), message preview, then action row with Copy message primary.

## Layout

- Sticky 62px top bar: wordmark, tabs (Brief, Feed, Portfolio, Sources), role switch (Exec / PMO), avatar initials.
- Brief v3 (17 Dec 2026, after owner feedback that even the one-page summary was too much and should be "individual PPT slides"): an auto-generated slide deck, one idea per slide, rendered on the paper ground as a single large card (radius 20px, hairline border, soft deep shadow, min-height `min(72vh, 640px)`). Deck bar above the card: dateline + scope select, "← → keys" hint, Contents button. Slide nav below: `01 / 11` counter, clickable pill dots (active = ink, 38px), Prev / Next. Contents popover overlays the slide from the right. Light slides carry one focus each (cover headline, results band enlarged with numbers over captions, momentum bar + five big numbers, win metric + pace plot + why-it's-working, risks rows, recommendation rows with big colored tags, next steps rows, close links). The two decision slides are the only dark cards (ink ground, white ask in display type, cobalt "Decision needed" pill, white primary button) so they read as "act here". Nothing on a slide competes with anything else.
- Brief v2 (superseded) was a single long one-page summary with masthead + recommendations card + band + momentum + three columns.
- Feed: page head + filter chips → centerd stream of cards (avatar, actor, type pill, body; cobalt border for asks; pace plot on wins/progress; applause toggle; footer with time and Open) with PMO composer at top; right rail: Following, Play of the week.
- Portfolio: page head + scope select → dark Pulse Board (treemap, moved here from the brief) → full Help-needed queue with show-more.
- Detail: back link → header (crumb, h1, meta, pills, Follow) → results + milestones left, sticky Plan panel right.
- Sources: page head → role notice for Exec → loaded source + drop zone + mapping table left, explainer panel right.
- Breakpoints: 1080px (columns collapse), 880px (masthead and band reflow), 620px (single column, compact top bar).
- Motion: 150–250ms state transitions; one staged rise on view enter and 5ms-staggered tile fade on paint; all motion disabled under `prefers-reduced-motion`.

## Known limits of the prototype

- Fonts load from Google Fonts; offline falls back to Bahnschrift / Segoe UI.
- State lives in `localStorage`; no server persistence, no real auth yet.
- The mapping screen is interactive but operates on the seeded workbook; real CSV/XLSX parsing lands with the production build.
- Demo results, investments, plans, asks, notes and follow list are synthetic and labeled in the footer.


## v15 design notes (18 Dec 2026)

- Top bar keeps three right-hand controls only: Search, Settings (recognisable cog SVG), and the avatar button (initials) that opens the Account dialog. Brand studio lives inside Settings → Brand. The old sun-like icon and separate palette button are gone.
- Account dialog groups people by Executives / PMO / Initiative owners & leads, tags Executive and Workspace admin, and explains the demo SSO mapping in one line.
- Feed header: name-of-person feed title, scope pills (My feed / Following / Everything) with a one-line note, then type chips. “Waiting on you” band (cobalt hairline, count badge, cards with kind tag) sits above the stream in My feed. Feed cards are pointer-cursor whole-click targets with hover lift; foot actions (Applaud, Share, Open) stay visually separate.
- Structured posts reuse the feed card grammar: type label pill (Status change / Result update / Blocker / Milestone / Decision needed), bold summary, muted note, visibility tag (dark pill for Executives only, outlined for Team & followers).
- Settings page: sticky left section nav (dark selected pill) + pane on the right; preferences grouped in a two-column field grid; admin panes reuse fieldset/checkbox styling; directory table is plain and dense.
- Detail page adds “Post an update” block above Results: radio-chip row (hidden native radios with focus-visible ring), context fields, optional note, visibility select, primary Post button + ghost “Nothing changed” button.
- Motion: all new animation respects the reduce-motion preference and the existing slide/fade vocabulary.

## v16 design notes (18 Dec 2026)

- Waiting bands: “Waiting on you” (cobalt hairline, only things you own/decide; blocker cards carry Mark unblocked + Open) and read-only “Blockers in your area” (neutral card, owner named, only Open) so visibility never implies action.
- Post form is now a guided builder: level selector row → “What changed? Tick one or more” → checkbox chips (not radios) → paper-tinted pf-box groups appear per ticked type (two-column fields where natural) → optional note + visibility → Post update / Nothing changed.
- Posts render a vertical list of change lines with compact uppercase type chips (status amber, result cobalt, blocker red, milestone jade, decision ink); roll-ups show a summary line above the list. Comments sit below in a dashed-top block with pill inputs. Portfolio scope posts use the same card without an initiative title (plain heading, no click-through).
- Directory: department groups of compact person cards (avatar, name, title, involvement counts); profile page with large avatar header, role rows with pace pills, two-column detail grid, reporting-line card, waiting card.
- Detail additions: project rows now read “Plan date → Projected date +Nw vs plan”; what-if is a paper block with inline selects and a small 5-column table (donor/receiver rows); conflict bar is sticky under the top bar in warm amber; presence line is a soft cobalt strip above the post form.
- Avatar badge: small red count pill on the top-right avatar; Undo appears as an outlined pill button inside the toast.


## v17 design notes (18 Dec 2026)

- Detail page hierarchy: one column (max ~980px) — header → Latest update card (cobalt left rule, kicker, changes/narrative, note, footer link) → three paper stat cards → short narrative note → Results → Forecast & blockers → Recovery plan (conditional) → Updates & comments → Projects & tasks → trust line. Secondary controls live in quiet disclosures (small summary, ink-2) and sheets (centered card, max 760px, scroll within 88vh). Primary actions are the only filled buttons in the header.
- Roll-up composer is a two-column workbench: left column sectioned list (Wins jade, Progress cobalt, Challenges red-ish headings, Select all per section), right column the drafted narrative textarea with Re-draft. Narrative cards style first line bold, headings as small uppercase labels, bullets with dot markers.
- Sheets reuse slideIn animation; backdrop matches the other overlays.


## v18 design notes (19 Dec 2026)

- Post controls follow social conventions: author/PMO-only Edit and Delete as quiet underlined text in the card footer (feed) or beside the meta line (initiative Updates); "(edited)" sits next to time; keyboard/scroll jumps land on a cobalt-ringed card. Tag picker is a dashed disclosure box with a filter field and a two-column scrollable checkbox list. Tagged line is a small semibold caption under the note.
- Briefing charts: rings use `conic-gradient(var(--ring) var(--p), #E7E3D8 0)` with a card-colored inner disc; treemap tiles are 5px-rounded rects with white labels on saturated fills and ink labels on amber/neutral; timeline rows use a two-bar stack in an 18px track (pale plan bar top, colored projected bar bottom) with a 2px today marker; trajectory chart is a light card with grey dashed expected line, cobalt actual line, dotted cobalt projection, and green goal dot. All charts carry aria-labels and work when printed.
- Motion: none added beyond existing slide transitions; respects reduced-motion preference.


## v19 design notes (19 Dec 2026)

- New markers use a cobalt pill ("New") in card headers, a soft cobalt bar with Mark as seen at the top of the stream, and a subtle cobalt hairline around new cards. "Your latest update" is a low-profile card with an amber left rule, kicker, one-line text and quiet actions; it sits under the composer so it never competes with Waiting on you.
- Who-filter chips sit between feed scope and type chips; the selected one fills cobalt to separate it from the ink-filled type chips.
- Applaud: small floating "👏 +1" rises 34px and fades over 0.88s while the button pops (scale 1.14) — disabled under reduced motion.
- Timeline right column is wider (136px) with a muted "needs X× recent pace" subline; legend reads Approved plan / Projected finish / Today.


## v20 design notes (20 Dec 2026)

- Results band: each flavor column is now ring (short % inside, 72px) above the big value; totals never crowd because the ring label is a percent and the value gets full column width. Numeric type clamps 1.55-2rem so $19.5M fits comfortably.
- Mobile: two-row navy top bar (brand + icon actions, scrollable tab strip with the active amber underline), 14px page gutter, cards full width, chips wrap, feed rail hidden, results columns stacked 1-up, timeline rows as labelled rows, modal sheets full-width with 14px padding, 16px form fields to prevent zoom, larger hit areas on tabs/chips/buttons.
- "Your latest update" headline is a button with hover underline and focus ring (opens the post) — consistent with clickable card titles elsewhere.


## v22 design notes (20 Dec 2026)

- Value slide: one full-width stacked bar (46px, 2px gaps, status palette jade/cobalt/brick/sand) with scale line below, four paper cards (dot, uppercase label, big $, caption) and an amber-ruled insight line. Money is rounded to $M so the story stays readable at a glance.
- Risk map: light grid, tinted behind-pace zone with small caps label, dashed 90% line; bubbles 82% opacity with white stroke and 7 ink labels placed right/left by room; hover raises opacity and adds ink ring; clickable dots (cursor + title); legend row with colour dots and right-aligned money sentence.
- Risk rows: small 6px gradient bar (amber -> brick) capped at 150px next to the blocker age text; missing blockers shown as an italic sentence so the gap reads as a finding.
- Ask slide: glass card on navy; two 10px tracks — solid amber for "Decide now", amber ghost + red-striped wait segment for "Wait 2 weeks"; dates right-aligned in white.
- Mobile: value cards 2-up then 1-up, risk map scrolls horizontally at min 640px so labels stay legible, cost-of-waiting rows stack the date under the track.

## v23 design notes (20 Dec 2026)

- Account sheet: role tags (Executive, Admin (PMO), Manager / lead, Viewer only when explicit; Contributor untagged), role groups, server-mode note (HttpOnly cookie session, server-enforced permissions, audit; Entra SSO button when configured), Sign out; guest state shows "Not signed in" with Sign in to post/comment/follow and a guest Feed of workspace posts.
- Access & roles settings pane: role table (role + pill showing default, description, permission codes as small sandbox chips), searchable people table (Name with override tag, Title, Department, Effective role, Set role select), audit log panel with timestamp, user, action, entity, JSON detail.
- Person profile (admin): inline "Access role" select in the header actions; role-inline wraps full-width on phones.

## v24 design notes (20 Dec 2026)

- Decisions view splits open asks into Needs routing (amber uppercase label, tinted route box with full-width select and helper line) and Waiting on a decision owner (executive vs not-exec-level label; "Change who decides" in a details disclosure; Decide now primary + Open ghost).
- Decide sheet reuses the sheet overlay: display-font ask quote, meta line, assignee select, three buttons (Approve primary, Decline, Need more info ghost), small print naming the recorder.
- Initiative read-only ask block shows decider line and Decide now / Route this decision buttons; plan editor keeps the switch + ask field, adds a labelled "Who decides?" select and a two-sentence helper explaining unknown routing.
- Waiting cards for unowned asks use the amber routing label and a "Route this decision →" primary button that jumps to Decisions.

## v25 design notes (20 Dec 2026)

- Initiative page "Who can edit" block: plain sentence naming the owner and program manager, then an "Initiative editors" row with cobalt pill chips (small × to revoke for those who can grant) and an inline "Give edit" select + ghost button. Each project gets a compact "Can edit" line (lead bolded, editor chips, lead/owner grant form) above the project bar.
- "Change history" on the initiative page: standard d-block section below Projects & tasks, one bordered row per change with muted timestamp, user name + role, bold action label, linked entity and a full-width detail line; empty state explains what will be recorded.
- Settings → Change history (Admin + PMO): same list, searchable across person/action/entity/detail, with a "Refresh from server" ghost button in server mode. Settings → Access & roles becomes read-only for PMO (fixed role labels instead of selects, no admin hint copy) and remains editable for Admin.
- Sign-in sheet: "PMO & workspace admins" group holds the PMO row (tag "PMO") and the Admin row (tag "Admin"); Admin (system administrator) is a separate role from PMO (all seeing, not all editing).

## v26 design notes (20 Dec 2026)

- Plan panel: no longer sticky; scrolls with the initiative page.
- Searchable selects: a compact .select-filter search input sits directly above the select (same width/rounded field styling, 180px inside grant rows, full width on phones). It filters options live and keeps the current selection visible.
- Sign-in sheet: search field above the groups; rows and empty groups filter live; "No one matches" helper.
- "Who can edit": adds an inline checkbox "Notify them — Helm notification + email (demo) when I give or remove edit access. Uncheck to grant or remove silently; they still see the access on the initiative, project and in Edit access you've been given."
- Feed Notifications band: cards with cobalt left border (amber for removed access), uppercase kind label, timestamp, message, "From X · email sent (demo)", Open primary and Mark as read ghost buttons. Feed right rail gets "Edit access you've been given" listed like Following rows with a "Can edit" tag.

## v29 design notes (20 Dec 2026)

- Top-bar bell: icon button with a small red count badge on the corner, hidden for guests; bell overlay reuses the signin overlay feel (centered card, Close button) with a compact notification list: unread items white with a cobalt left border and a New marker, read items slightly faded; actions Open (primary) and Mark as read (ghost); "Mark all as read" in the header row.
- On a stale portfolio save the user gets a toast explaining the portfolio changed elsewhere and the view reloads the latest server version.

## v30 design notes (20 Dec 2026)

- People pickers are now true comboboxes: the input shows the current choice, focusing selects it and opens a scrollable suggestion list (max 250px) under the field, with hover/active highlight and a "No matches" state. Hidden native select keeps form semantics.
- Security & email pane: status rows with pills (Configured / Not configured), monospace redirect URI and env variable chips, outbox table with status pills and Retry buttons.
- History pane: compact filter row (search, person datalist, from/to dates, Export CSV, Refresh) and a portfolio versions list with summary/time/user and View diff / Restore actions; diff sheet lists changed fields old → new.
- Print view is a clean white sheet overlay with a sticky toolbar; print media hides everything else and avoids page breaks inside sections. Snapshot view uses a cobalt banner "Read-only snapshot · frozen … · this copy never changes" above the same summary.
- Shortcuts overlay and saved-view chips follow existing pill/chip styling; bulk role bar is a bordered paper strip above the people table.
