# Helm — security & privacy (prototype, updated 2026-12-20)

Synthetic demo only: fictional Halden Supply Group, invented people with reserved .example emails, no real company data, no API keys, tokens or passwords in the repo. No telemetry; fonts are self-hosted (assets/fonts), so the demo makes zero third-party requests — only the host (local server or GitHub Pages) serves its own files.

## Current hardening (v20)

**Static server (server.mjs, 127.0.0.1:4186 only)**
- Methods: GET and HEAD only; anything else returns 405 with Allow.
- URL length cap (414), safe percent-decoding (400), allow-list of app files plus assets/fonts.css and assets/fonts/*.woff2 (regex, no traversal; font/woff2 MIME), path normalisation and traversal checks (404), resolved path must stay inside the project root.
- Headers on every response (including errors): Content-Security-Policy (scripts self only; styles self with inline style attributes; fonts self; images self + data:; connect self; object-src none; base-uri self; form-action self), X-Content-Type-Options nosniff, X-Frame-Options DENY, Referrer-Policy no-referrer, Permissions-Policy (geolocation/camera/microphone/payment/usb/serial disabled), Cross-Origin-Opener-Policy same-origin, Cross-Origin-Resource-Policy same-origin, X-Permitted-Cross-Domain-Policies none, Origin-Agent-Cluster, X-XSS-Protection 0, Cache-Control no-store.
- Limits: headersTimeout 10s, requestTimeout 15s, keepAliveTimeout 5s, maxHeadersCount 64; malformed requests are closed (clientError 400).

**Static hosting (GitHub Pages, https://jibberishballr.github.io/helm/)**
- Pages controls HTTP headers; the same protections travel in index.html: meta Content-Security-Policy (self only, no external origins), meta referrer no-referrer, color-scheme light. HTTPS enforced by Pages.

**Client data handling**
- All rendered text goes through esc() / textContent; SVG charts are built from numbers and escaped labels; no chart libraries, no external scripts.
- Everything read from localStorage is sanitised and bounded (logic.js sanitizers): plans (allow-listed fields, date formats, decision-choice enum, length caps), posts (max 500; id charset; change list max 12; narrative 4000 / note & summary caps; tags max 20; visibility enum), comments (max 2000, text 1000), seen/applause/result/replication maps (safe keys, finite numbers, booleans, list caps), __proto__ / constructor / prototype keys dropped; config enums/booleans/numbers clamped; preference enums/booleans only, max 400 people. Unit tests cover these.

## Not a security boundary in the prototype (must be server-side in production)

- The Exec/PMO/staff identity switcher is a demo convenience. Real SSO (Microsoft Entra ID / OIDC) must establish identity server-side; sessions, role claims and admin checks (PMO workspace admin) belong on the server.
- Post visibility (workspace / team / executives-only), private blockers, who can post or edit or delete (author / PMO / delegate), directory visibility (directoryWho), profile privacy (hide profile, hide email), applause/notifications and feed scope are enforced in the UI only.
- All portfolio data, plans, posts, comments, preferences and directory sit in browser localStorage; production needs a database with server-side authorisation, audit trail, and per-tenant isolation.
- CSV directory import and JSON data import are parsed client-side; production import endpoints need size limits, schema validation, rate limiting and audit logging.

## Production checklist (next)

1. SSO (Entra ID OIDC) with server sessions; replace the demo avatar switcher.
2. Authorization middleware on every route: role (exec / PMO admin / staff), resource ownership, post visibility, blocker privacy, directory + email privacy, write limits (same rules as the prototype, enforced server-side).
3. Rate limiting, CSRF protection on writes, audit log for edits/deletes/visibility changes; server-side validation of all inputs (lengths, enums, ids) mirroring the client sanitisers.
4. Secrets in a managed store; connectors read-only by default with per-tenant secrets; allow-listed outbound hosts.
5. Tighten CSP further once inline style attributes are removed (drop 'unsafe-inline'; nonce/hash for styles). Fonts are already self-hosted (v21).
6. Dependency/secret scanning in CI; backups and restore drills (git bundles + hosted repo now; database backups in production).


## v23–v24: server foundation & permission-based roles (implemented locally, 20 Dec 2026)

What is now enforced on the server (server.mjs, SQLite data/helm.db):
- **Identity & sessions:** dev sign-in (disabled with HELM_DEV_LOGIN=0) and Entra ID OIDC authorization-code + PKCE scaffold (returns 501 until ENTRA_TENANT_ID, ENTRA_CLIENT_ID, ENTRA_CLIENT_SECRET and HELM_BASE_URL are configured). Sessions are 256-bit random tokens; only their SHA-256 is stored; cookie is HttpOnly, SameSite=Lax, Path=/, 7-day Max-Age, Secure when served over https. Logout deletes the session row.
- **Permission-based roles:** roles (Admin (PMO), Executive, Manager / lead, Contributor, Viewer) map to a permission catalog in logic.js; the API checks permissions and authorship for every call (post create/edit/delete, comment create/delete, follows, audit view, role change, scope roll-ups). Role changes are admin-only and cannot demote the last admin.
- **Visibility:** GET /api/social filters posts server-side per viewer (workspace; team = works-on-initiative or follower or author/admin; exec = executive/author/admin). Comments are filtered to visible posts. Commenting requires the post to be visible to the commenter.
- **CSRF / abuse limits:** state-changing API calls require same-origin (Origin host = Host); JSON objects only; 64 KB body cap (413); URL length cap; static allow-list/traversal/404 unchanged; security headers on every response including errors; JSON no-store.
- **Audit log:** sign-ins, logouts (existing session), post create/edit/delete, comment create/delete, follow updates and role changes are appended to audit_log with user, action, entity and detail; readable only with audit.view (Admin).
- **What stays in the browser even in server mode:** portfolio data (initiatives, results, blockers, plans/decisions), preferences, brand and workspace settings remain in localStorage; the static GitHub Pages build has no API at all and runs exactly as the v22 local demo. Directory data is still served from data/seed.json (public synthetic demo); server-side directory gating/profile privacy is not enforced by an API yet.

Before real company data:
1. Configure Entra ID app registration + HTTPS (Secure cookies, HSTS at the proxy), disable dev sign-in (HELM_DEV_LOGIN=0), move the DB to a managed volume with backups.
2. Move portfolio data, plans/decisions, settings and directory privacy to authenticated API endpoints with the same permission checks; drop data/seed.json from production serving if real data replaces it.
3. Add rate limiting on auth and write endpoints (dev-login has none yet), session rotation/cleanup job, and structured request logging without PII.
4. Review the OIDC callback (state/nonce validation, token verification) and role assignment process (who may grant Admin).


## v25: ownership grants, PMO vs Admin, change history (20 Dec 2026)

- **Roles:** Admin is now a separate explicit system-administrator role (all permissions); PMO is the default for HR level pmo and is all-seeing, not all-editing (view/audit/ask.route/comment perms only). Permission checks use own-property lookups for role and permission names.
- **Server-enforced edit grants:** POST /api/initiatives/:id/editors requires same-origin, a signed-in viewer, an existing initiative/person, and canGrantEdit / canGrantProjectEdit for the scope (admin, initiative owner/pgm for initiative-level; plus project lead for project-level). Grants live in SQLite editors table and are loaded into server memory at boot. Server post creation checks Viewer read-only, admin, or worksOnInitiative (owner, pgm, delegate, POC, project leads/editors, blocker owner, granted initiative/project editors). canSeePost returns all visibility levels to PMO (all seeing) and admin. /api/auth/me returns role rows only to a signed-in viewer; /api/social returns the editors list.
- **Change history:** POST /api/changes requires signed-in viewer + same-origin, accepts only clamped action/entity/entityId/entityName/detail strings, always records the session user and server time (client-supplied names ignored). GET /api/changes requires portfolio.view. Role changes (PATCH /api/admin/users/:id) and editor grants write change_log with the acting user, and still write audit_log. Client history is sanitised via sanitizeChangeLog (bounded 500).
- **Still not server-enforced:** the portfolio content itself (initiatives, results, blockers, plans/decisions, settings, localStorage DATA_KEY) remains client-side in both modes; grants/roles now sync to the client and are enforced by the API for posts/comments/visibility, but a determined user could still edit their own browser copy of portfolio data. Moving portfolio data + plans + settings to the API is the next security step before real data.


## v26: Sub Admin boundary, notifications, edit grants (20 Dec 2026)

- **Sub Admin** holds every permission except IT-owned controls (`settings.admin`, `people.manage`, `data.manage`); role changes (PATCH /api/admin/users/:id) and directory sync/import remain Admin-only; Sub Admin can create/edit/archive initiatives and moderate posts via update.editAny / initiative.editAny / comment.deleteAny / blocker.resolveAny, and can grant/remove edit access on any initiative or project (canGrantEdit/canGrantProjectEdit include subadmin).
- **Notifications:** notifications rows belong to a user_name; GET /api/notifications only returns the session user's rows; POST /api/notifications/:id/read requires same-origin + sign-in + ownership (403 for someone else's id). POST /api/initiatives/:id/editors only creates a notification when notify === true; text is built server-side from the session user and the initiative/project names (client supplies only the target name and flag). Client notifications are sanitised (max 200; server numeric ids accepted).
- **Email is demo-only:** emailed=1 is recorded and labelled "email sent (demo)"; no real mail is sent. Wiring real email must use the digest/email channel with its own consent and opt-out.
- **Still client-side:** portfolio/plan data, settings changes and directory config remain in localStorage; Sub Admin/Admin gating of settings/Data/Sources import-reset is UI-only until data moves to the API. Notifications, edits grants, roles, audit and change log are server-side.


## v27–v28: people search, server portfolio authorization (20 Dec 2026)

- **Search people:** only signed-in users (not guests) get people results; profiles with directoryVisible false are excluded unless self; email text is only searchable when the viewer may see it. Opening a person profile from search is allowed for signed-in users but renderPerson still hides profiles set private; the full Directory listing gate is unchanged. No new endpoint.
- **PUT /api/portfolio:** requires signed-in session, same-origin Origin check, JSON object cap 2 MB (readJson max), shape validation (initiatives array ≤2000, each with string id/name, arrays results/projects). Plans pass through L.sanitizePlans; unknown plan keys dropped. Authorization is a server-side diff against the stored document (authorizePortfolio/authorizeInitiativeChange):
  * Sub Admin/Admin only: add/remove/reorder initiatives, archive/restore, meta/portfolios/decisionLog/demoPlans/groups.
  * Editor grant fields (initiative editors, project editors) require canGrantEdit / canGrantProjectEdit even from initiative editors/project leads.
  * Non-editors can only touch projects they lead/edit, or post-form fields (reportedHealth/results/milestones/blockers) if worksOnInitiative; blocker edits by non-editors limited to owner resolve/nudge fields.
  * Plans: editors any; others only askTo (ask.route) or decision (ask.answer or named decider via deciderFor on the current plan).
  * Denied requests return 403 and leave the document unchanged. Successful saves audit portfolio.save and rebuild seed.inits for post/team visibility checks.
- **Known limitation:** snapshot saves are last-writer-wins; a stale client can overwrite another user's intervening changes on initiatives they are both allowed to edit, or get 403 and reload (the client reloads on refusal). Granular per-action endpoints/optimistic version checks are the next hardening step. Workspace settings, brand, preferences and directory privacy remain browser-local.


## v29: workspace settings, preferences, conflict check, bell (20 Dec 2026)

- **PUT /api/workspace-settings:** signed in + same-origin + settings.manage (Admin/Sub Admin); config sanitized via L.sanitizeWorkspaceConfig (whitelist, enums, clamped numbers, bounded dirSync), brand via L.sanitizeBrandSettings (hex colors only, bounded strings); omitted side preserved; audited and logged to change history. GET requires sign-in.
- **Preferences:** /api/me/preferences only reads/writes the session user's own row; PUT requires same-origin; sanitized via L.sanitizeUserPrefs (enums + booleans). /api/directory/privacy returns only directoryVisible/showEmail flags for signed-in users (no other preference fields). Directory privacy is UI/search-level: data/seed.json is still publicly served in server mode and contains synthetic directory data; do not put real personal data in the seed while that is true.
- **Portfolio 409:** baseUpdatedAt mismatch rejects with 409 and no write; editors grant returns the new updatedAt. Not a merge: stale client edits are discarded on reload.
- **Bell:** uses existing notification endpoints; own notifications only; no new data exposure.


## v30: directory API, email, snapshots, security controls (20 Dec 2026)

- **Directory:** /data/seed.json served by server.mjs now strips directory and executives; GET /api/directory requires sign-in and blanks email addresses the viewer may not see (showEmail false unless self/Admin/Sub Admin/PMO), while names/titles/departments remain for org references (profile hiding is UI-level). GET /api/auth/demo-accounts is public only while demo sign-in is enabled and returns name/title/department/level/role only (no emails); it returns [] when dev login is off.
- **Security & email:** GET/PATCH /api/admin/security require settings.admin (Admin only); PATCH requires same-origin; disabling demo sign-in is refused (409) unless Entra SSO is configured or force:true is passed; toggles are persisted in security_settings and audited/logged. Email outbox endpoints require Admin; retry/test are same-origin. Emails contain only notification text, a relative link and the synthetic demo footer; no secrets. SMTP client supports plain or implicit TLS (no STARTTLS); prefer HELM_EMAIL_WEBHOOK or port 465. Without transport, emails stay queued (demo).
- **Notifications:** tag/comment/@mention notifications are created server-side from validated post/comment content; mentions only match directory names (@Full Name or unique first name). Email dispatch respects the recipient's emailNotifications preference.
- **Versions/snapshots:** workspace_versions readable with audit.view; restore requires settings.manage + same-origin, records a new version and portfolio.restore change/audit. Snapshots are created only with brief.view, ids are 128-bit random hex, and GET /api/snapshot/:id is public (unguessable capability link, frozen synthetic data, no PII beyond directory names in the snapshot); snapshots never expire yet — add expiry/revocation before real data. Snapshots table stores full doc+plans+config+brand per snapshot.
- **Client:** savedViews sanitized; combobox and overlay focus trap/aria-live; no new third-party requests.


## v31: email transports, digest, SSO token verification, rate limiting (20 Dec 2026)

- **Microsoft Graph mail:** client-credentials token to login.microsoftonline.com then POST /v1.0/users/{HELM_MSGRAPH_SENDER}/sendMail. Needs Entra application permission Mail.Send (application, admin-consented) scoped to the sender mailbox; sender value is validated only by Graph. No secrets are logged; token stays in memory per send.
- **SMTP STARTTLS:** smtpSend upgrades the plain socket with tls.connect after STARTTLS (certificate verified against the system CAs, SNI set to the host) and uses implicit TLS on 465. Credentials are sent only after the TLS upgrade. The client is minimal (no pipelining/MIME attachments).
- **Per-kind email prefs:** emailEnabledFor(user, kind) honours emailNotifications, digest, and emailKinds flags. Digest force-send to self ignores prefs (admin only).
- **Digest:** admin-only GET/PATCH/POST /api/admin/digest* with same-origin checks on mutations. Digest text includes only the recipient's own waiting decisions and portfolio summary (same data they can already see in Helm) and goes to the user's directory email. Run-now skips users with digest off or no email. Scheduler runs in-process every 5 minutes; last_sent_at prevents duplicates on the same day.
- **OIDC:** authorization code + PKCE, state/nonce stored server-side with 10-minute expiry, ID token RS256 signature verified against tenant JWKS (cached 12h), exp/nbf/aud/iss/nonce checked; tampered or expired tokens rejected 401. Group→role mapping from HELM_OIDC_GROUP_ROLES is audited and change-logged. Auto-provision is opt-in (HELM_OIDC_AUTO_PROVISION=1) and defaults to viewer.
- **Rate limiting / sessions:** per-IP fixed-window limits on dev-login (60/5m), OIDC start (30/5m), OIDC callback (60/5m); expired sessions and OIDC states deleted at boot and hourly. Cookies HttpOnly, SameSite=Lax, Secure when HTTPS. No CSRF token added; state-changing API calls remain same-origin checked.
- **Remaining gaps:** rate limiter is in-memory per process (not shared across replicas), no account lockout, no HTTPS termination in server.mjs (put behind a TLS proxy), no STARTTLS certificate pinning.


## v32: snapshot expiry/revocation, exports, service worker (20 Dec 2026)

- **Snapshots:** new links expire after 30 days by default (ttlDays 0-365, 0 = never with explicit warning in UI). Revocation is allowed for the creator or any role with settings.manage (Admin, Sub Admin); requires same-origin and is audited. Revoked or expired links return 410 with a generic message and no payload. Existing pre-v32 snapshots have empty expires_at and behave as never-expiring until revoked.
- **Exports:** CSV files are generated entirely in the browser from data the signed-in user can already see (no new endpoint, no extra data exposure). Formula-like cell content is quoted but not prefixed; treat exported files as data, not trusted formulas.
- **Service worker:** sw.js caches only same-origin static shell assets; requests to /api/*, /health and /whoami are never intercepted or cached, so server-mode data and sessions always hit the network. Network-first for app files avoids stale builds. Scope is the app root; no third-party origins.
- **Static allowlist:** server.mjs now serves manifest.webmanifest, sw.js and assets/icons/*.png.


## v33: CSV import, E2E harness (20 Dec 2026)

- **CSV import** runs in the browser for Admin / Sub Admin only (same gate as New initiative), with a 2 MB file and 500-row limit. Every field is parsed and clamped before it reaches state (owner must exist in the directory, numbers/dates validated, health mapped to Green/Yellow/Red/Pending). Imported text is rendered through the existing HTML escaping. Server-side PUT /api/portfolio still enforces the role check for adding initiatives, portfolios and plans, so a forged client cannot bypass it. The import report escapes file name and error strings.
- **E2E harness** runs only locally: it boots the server on 127.0.0.1 with an ephemeral port and a temporary SQLite file, uses a test email sender, and deletes the temp directory on exit. playwright-core is a devDependency and launches the system Edge executable; no browser is downloaded and no external network is used.


## v34: client-side PDF, share fallback, two-click danger (21 Dec 2026)

- **PDF generation** runs entirely in the browser from data the signed-in user can already see; no request is made and nothing is uploaded. Text is sanitized to Latin-1 with PDF string escaping before being written into content streams; only GET-like static assets are used. The generated file carries the synthetic demo footer.
- **Share PDF on mobile** uses the Web Share API with a File only when navigator.canShare reports files are supported; otherwise it downloads locally.
- **Jump sheet and Actions menu** operate on initiatives the user can already see in Portfolio/Brief; actions re-use the existing permission-gated buttons and handlers (edit, share, archive, who can edit, plan), so no new authorization path was added.
- **Two-click danger** is a UI affordance, not a security control: server-side authorization on delete/revoke/restore/role/digest endpoints is unchanged and still enforced. Static mode has no server.


## v35: Creator role, secret config file, avatars, client deck PDF (21 Dec 2026)

- **Creator role:** all Admin permissions; only a Creator can grant Creator or change an existing Creator's role. The server refuses to demote the last Creator and refuses to demote the last Admin-or-Creator. Role changes remain audited and change-logged.
- **secrets/helm.env:** gitignored config file loaded at boot for HELM_CREATOR_* and SMTP/Entra settings; real environment variables take precedence. secrets/helm.env.example is committed. Do not commit helm.env; keep file permissions local. The SMTP password is never logged; the security endpoint only reports whether a password is set.
- **Avatars:** GET /api/avatars is public (profile images chosen for display; keep them non-sensitive). PUT /api/me/avatar requires sign-in and same-origin, accepts only PNG/JPEG/WebP base64 data URLs up to 360 KB, and is audited; removal deletes the row. Directory and demo-account responses include avatars. Client images are resized to 128x128 JPEG before upload; SVG uploads are not accepted.
- **Visual deck PDF:** still generated entirely in the browser from data the user can see; all text go through Latin-1 sanitisation and PDF string escaping; no external assets or fonts. Output includes the synthetic-demo footer.
- **Quick update round:** uses the existing post creation path and permission checks (canPostFor on the client, canCreatePost on the server); no new endpoint.
- **Snapshot helper copy:** text-only snapshot remains unauthenticated capability link with expiry/revoke; Download PDF is built client-side from the snapshot payload the viewer already received.


## v36: Gmail OAuth, header changes, movement-only updates (21 Dec 2026)

- **Gmail OAuth:** /api/admin/gmail/connect and /callback require an Admin (or Creator) session; state is random, single-use and expires after 10 minutes; the callback checks state before exchanging the code. The refresh token and connected email are stored in SQLite table gmail_auth on the local server (protect the data/helm.db file); they are never returned by any endpoint. Disconnect deletes the row, requires same-origin and is audited. OAuth scope is limited to gmail.send plus openid email. Sending uses a short-lived access token; tokens are not logged.
- **SMTP config:** when HELM_SMTP_USER is set without HELM_SMTP_PASS, delivery stays queued with an explanatory message (no empty-password auth attempt). secrets/helm.env remains gitignored; a normal Gmail password fails Gmail SMTP by design — use a Google App Password or the Gmail OAuth connection.
- **Header / settings:** hiding tabs is presentation only; every view and settings pane still checks permissions on the client and the server continues to enforce roles on APIs. More menu actions reuse existing handlers.
- **Movement-only updates:** the free-text quick update client path was removed; updates go through the existing post form, and the server's post validation/permission checks are unchanged.


## v37: header simplification, Gmail client config endpoint, secondary views in Settings (21 Dec 2026)

- **Gmail config endpoint:** POST /api/admin/gmail/config requires Admin/Creator + same-origin, validates client ID/secret characters and length (max 200), writes only those two keys into the gitignored secrets/helm.env (preserving other lines) and updates process.env live; values are never returned or logged; audited. The file remains plaintext local config; protect the machine/secrets file.
- **Secondary views:** moving Value, Directory and Sources under Settings changes navigation only; their existing permission checks and route guards remain (Directory route still checks canViewDirectory; settings tab only appears when allowed). Search filter is a client view over the same search index; person visibility/privacy rules in searchPeople are unchanged.
- **Header:** removing More/Jump does not remove any server endpoint; Jump's client sheet is unused and its prior behavior (open an initiative) is covered by global search with the Initiatives filter.


## v38: ad hoc Gmail drafts and SMTP config endpoint (21 Dec 2026)

- **Open in Gmail / .eml** are client-side helpers over the signed-in Admin's own outbox: the Gmail compose URL uses standard Gmail compose parameters and opens in a new tab with rel=noopener noreferrer; the .eml file is generated locally from the outbox body. No extra server endpoint or external request is made by Helm itself.
- **SMTP config endpoint:** POST /api/admin/email/smtp-config requires Admin/Creator + same-origin, validates host syntax, port range, length limits and From shape, strips whitespace from the app password, writes only HELM_SMTP_HOST/PORT/SECURE/USER/PASS and HELM_EMAIL_FROM into the gitignored secrets/helm.env, updates process.env live, and audits 'email.smtp_config' (host/port/flags only, never the password). Leaving the password blank preserves the stored one. The outbox API returns passSet boolean only, never the password.
