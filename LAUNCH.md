# Helm — launch & pilot checklist

**Prototype vs production in one line:** the prototype is feature-complete with synthetic data and passwordless testing sign-in; production needs company SSO, a real mail transport and HTTPS — configured once by IT, not in the UI.

## Done for launch (prototype)
- Brief, Feed, Portfolio, Decisions, search filters, notifications, Saved views, shortcuts, print/PDF visual deck, snapshots, CSV import/export, roles (Creator/Admin/Sub Admin/PMO/Exec/Manager/Contributor/Viewer), change history/versions, profile photos, update round, mobile/PWA shell, tests (76 unit/API + 29 E2E).
- Account dropdown avatar menu; Settings inside avatar; testing sign-in moved to Settings → Testing sign-in (beta) and disappears when demo sign-in is off.

## Hosted preview privacy
- GitHub Pages is public. The hosted demo uses synthetic data and now sits behind a client-side passcode gate plus noindex/robots.txt. That keeps casual visitors and search engines out but is not real security (static files are public).
- For real data: do not use GitHub Pages. Host behind HTTPS with company SSO and demo sign-in off, or put Cloudflare Access / an authenticated proxy in front. Make the GitHub repo private if the code itself should be private (Pages access control then needs GitHub Enterprise Cloud, so plan on company hosting).

## Production gates (IT / owner)
- [ ] **Entra ID SSO:** app registration, ENTRA_TENANT_ID / CLIENT_ID / CLIENT_SECRET / HELM_BASE_URL, redirect URI; Admin → Security & email shows status; turn demo sign-in OFF when SSO works (roster and beta tab vanish).
- [ ] **Email transport:** Microsoft Graph Mail.Send on the same Entra app plus HELM_MSGRAPH_SENDER (recommended), or SMTP relay via the SMTP settings form/env (production mailbox, not a personal Gmail). Test email + digest once, then enable the digest schedule.
- [ ] **HTTPS:** terminate TLS at a reverse proxy in front of server.mjs; cookies are Secure automatically on HTTPS. HSTS at the proxy.
- [ ] **Hosting & backups:** run node server.mjs (or a service wrapper) on a company host; back up data/helm.db (SQLite WAL) and secrets/helm.env; monitor /api/health.
- [ ] **Data:** replace synthetic seed with real portfolio via CSV import (or connectors later); review the synthetic-demo labels; set snapshot expiry policy; confirm data retention.
- [ ] **Access review:** confirm who is Creator/Admin, Sub Admin (PMO), roles mapping; audit log retention.

## Suggested pilot (2–4 weeks, 5–10 people)
1. Load 8–15 real initiatives via CSV import (template in Settings → Data).
2. Weekly: owners post movement updates (update round); execs use the Brief + Decisions.
3. Measure: weekly brief opens, initiatives updated in the last 7 days, decisions closed, time to unblock.
4. Collect feedback on labels (e.g. "Benefits & value" naming) before rollout.

## Next deliverables

- 10-minute exec demo script: see `DEMO_SCRIPT.md`.
- Pilot invite, feedback note and post-pilot review template: see `PILOT_PLAN.md`.
- Owner quick links and beta steps: see `ONE-PAGER.md` and `TESTING.md`.
