// Helm prototype server: static files + JSON API (SQLite) + sessions + permission-based roles.
// Run: node server.mjs   ->  http://127.0.0.1:4186/  (health: /health, /api/health)
// The GitHub Pages build keeps working as a read-only local-mode demo (no /api -> falls back).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import tls from 'node:tls';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import * as L from './logic.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
// Local secrets/config live in secrets/helm.env (gitignored). Real environment variables win.
{
  try {
    const envPath = path.join(ROOT, 'secrets', 'helm.env');
    if (fs.existsSync(envPath)) {
      for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const t = line.trim(); if (!t || t.startsWith('#')) continue;
        const eq = t.indexOf('='); if (eq < 1) continue;
        const k = t.slice(0, eq).trim(); let v = t.slice(eq + 1).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
        if (process.env[k] === undefined) process.env[k] = v;
      }
    }
  } catch { /* ignore */ }
}
const PORT = Number(process.env.PORT || 4186);
const HOST = '127.0.0.1';
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const ALLOW = new Set(['index.html', 'styles.css', 'app.js', 'logic.js', 'data/seed.json', 'manifest.webmanifest', 'sw.js', 'robots.txt']);
const FONT_RE = /^assets\/fonts\/[a-z0-9._-]+\.woff2$/i;
const ICON_RE = /^assets\/icons\/[a-z0-9._-]+\.png$/i;
const isAllowedStatic = (p) => ALLOW.has(p) || p === 'assets/fonts.css' || FONT_RE.test(p) || ICON_RE.test(p);
const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=(), payment=(), usb=(), serial=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Origin-Agent-Cluster': '?1',
  'X-XSS-Protection': '0',
};
const MAX_URL = 512, MAX_BODY = 64 * 1024, SESSION_DAYS = 7;
/** Minimal SMTP client: implicit TLS (465) or STARTTLS (587) with AUTH LOGIN. Works with Microsoft 365, Gmail app passwords and standard relays. */
function smtpSend(cfg) {
  return new Promise((resolve, reject) => {
    let sock = cfg.secure ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host }) : net.connect({ host: cfg.host, port: cfg.port });
    let buf = ''; let lines = []; let waiter = null; let settled = false;
    const finish = (err) => { if (settled) return; settled = true; try { sock.end(); } catch { /* ignore */ } if (err) reject(err); else resolve(); };
    const feed = () => {
      let idx;
      while ((idx = buf.indexOf('\r\n')) >= 0) { lines.push(buf.slice(0, idx)); buf = buf.slice(idx + 2); }
      if (lines.length) { const last = lines[lines.length - 1]; if (last.length >= 4 && last[3] === ' ') { const resp = lines.slice(); lines = []; if (waiter) { const w = waiter; waiter = null; w(resp); } } }
    };
    const read = () => new Promise(res => { waiter = res; feed(); });
    const attach = (s) => {
      s.on('data', d => { buf += d.toString('utf8'); feed(); });
      s.on('error', e => finish(e));
      s.on('timeout', () => finish(new Error('SMTP timeout')));
      s.setTimeout(12000);
    };
    attach(sock);
    const send = (line) => sock.write(line + '\r\n');
    (async () => {
      const greet = await read(); if (!/^220/.test(greet[0])) throw new Error('SMTP greeting failed: ' + greet[0]);
      const cmd = async (line, expect) => { send(line); const r = await read(); if (!r.some(l => expect.test(l))) throw new Error('SMTP command failed: ' + r.join(' ')); return r; };
      let ehlo = await cmd('EHLO helm.local', /^250/);
      if (!cfg.secure && cfg.starttls !== false && ehlo.some(l => /STARTTLS/i.test(l))) {
        await cmd('STARTTLS', /^220/);
        sock.removeAllListeners('data'); sock.removeAllListeners('error'); sock.removeAllListeners('timeout');
        const plain = sock; buf = ''; lines = [];
        sock = tls.connect({ socket: plain, servername: cfg.host });
        await new Promise((res, rej) => { sock.once('secureConnect', res); sock.once('error', rej); });
        attach(sock);
        ehlo = await cmd('EHLO helm.local', /^250/);
      }
      if (cfg.user) { await cmd('AUTH LOGIN', /^334/); await cmd(Buffer.from(cfg.user).toString('base64'), /^334/); await cmd(Buffer.from(cfg.pass || '').toString('base64'), /^235/); }
      await cmd('MAIL FROM:<' + cfg.fromAddr + '>', /^250/);
      await cmd('RCPT TO:<' + cfg.to + '>', /^250|^251/);
      await cmd('DATA', /^354/);
      const body = String(cfg.text || '').replace(/\r?\n/g, '\r\n').replace(/(^|\r\n)\./g, '$1..');
      send(['From: ' + cfg.from, 'To: ' + cfg.to, 'Subject: ' + cfg.subject, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', '', body, '.'].join('\r\n'));
      const done = await read(); if (!done.some(l => /^250/.test(l))) throw new Error('SMTP send failed: ' + done.join(' '));
      send('QUIT'); finish();
    })().catch(e => finish(e));
  });
}

function writeEnvFileValue(filePath, key, value) {
  let lines = [];
  try { lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/); } catch { lines = []; }
  let found = false;
  const out = lines.map(l => { const m = l.match(/^\s*([A-Z0-9_]+)\s*=/); if (m && m[1] === key) { found = true; return key + '=' + value; } return l; });
  if (!found) out.push(key + '=' + value);
  while (out.length && out[out.length - 1] === '') out.pop();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, out.join('\n') + '\n');
  return true;
}

function loadSeed() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'seed.json'), 'utf8'));
  return { raw, people: L.directoryOf(raw), byName: new Map(L.directoryOf(raw).map(p => [p.name, p])), inits: new Map((raw.initiatives || []).map(i => [i.id, i])) };
}

export function createHelmServer(opts = {}) {
  const seed = opts.seed || loadSeed();
  const envFile = opts.envFile || path.join(ROOT, 'secrets', 'helm.env');
  let devLoginEnabled = opts.devLogin !== undefined ? !!opts.devLogin : process.env.HELM_DEV_LOGIN !== '0';
  const oidc = {
    tenant: process.env.ENTRA_TENANT_ID || '', clientId: process.env.ENTRA_CLIENT_ID || '', clientSecret: process.env.ENTRA_CLIENT_SECRET || '',
    baseUrl: (process.env.HELM_BASE_URL || '').replace(/\/$/, ''),
  };
  const oidcConfigured = !!(oidc.tenant && oidc.clientId && oidc.clientSecret && oidc.baseUrl);
  const graphMail = {
    tenant: process.env.HELM_MSGRAPH_TENANT_ID || process.env.ENTRA_TENANT_ID || '',
    clientId: process.env.HELM_MSGRAPH_CLIENT_ID || process.env.ENTRA_CLIENT_ID || '',
    clientSecret: process.env.HELM_MSGRAPH_CLIENT_SECRET || process.env.ENTRA_CLIENT_SECRET || '',
    sender: process.env.HELM_MSGRAPH_SENDER || '',
  };
  const graphConfigured = !!(graphMail.tenant && graphMail.clientId && graphMail.clientSecret && graphMail.sender);
  const fetchFn = opts.fetchImpl || fetch;
  const dbPath = opts.dbPath ?? process.env.HELM_DB ?? path.join(ROOT, 'data', 'helm.db');
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') { try { db.exec('PRAGMA journal_mode = WAL'); } catch { /* ignore */ } }
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, title TEXT, email TEXT, level TEXT, department TEXT, manager_id TEXT, role TEXT, created_at TEXT);
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER, expires_at INTEGER);
    CREATE TABLE IF NOT EXISTS follows (user_id TEXT NOT NULL, init_id TEXT NOT NULL, PRIMARY KEY (user_id, init_id));
    CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, init_id TEXT, project_id TEXT, level TEXT, kind TEXT, type TEXT, scope_name TEXT, changes TEXT, narrative TEXT, summary TEXT, note TEXT, text TEXT, actor TEXT, actor_role TEXT, actor_level TEXT, at TEXT, visibility TEXT, tags TEXT, rolls TEXT, edited_at TEXT, created_real TEXT);
    CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, post_id TEXT NOT NULL, actor TEXT, actor_role TEXT, text TEXT, at TEXT, created_real TEXT);
    CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, user_id TEXT, user_name TEXT, action TEXT, entity TEXT, entity_id TEXT, detail TEXT);
    CREATE TABLE IF NOT EXISTS oidc_states (state TEXT PRIMARY KEY, verifier TEXT, nonce TEXT, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS change_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, user_id TEXT, user_name TEXT, action TEXT, entity TEXT, entity_id TEXT, entity_name TEXT, detail TEXT);
    CREATE TABLE IF NOT EXISTS editors (init_id TEXT NOT NULL, project_id TEXT NOT NULL DEFAULT '', user_name TEXT NOT NULL, granted_by TEXT, granted_at TEXT, PRIMARY KEY (init_id, project_id, user_name));
    CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, user_name TEXT NOT NULL, at TEXT, kind TEXT, init_id TEXT, project_id TEXT, by_name TEXT, text TEXT, emailed INTEGER DEFAULT 0, read_at TEXT, post_id TEXT DEFAULT '', comment_id TEXT DEFAULT '');
    CREATE TABLE IF NOT EXISTS workspace_doc (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL, plans TEXT NOT NULL, updated_at TEXT, updated_by TEXT);
    CREATE TABLE IF NOT EXISTS workspace_settings (id INTEGER PRIMARY KEY CHECK (id = 1), config TEXT, brand TEXT, updated_at TEXT, updated_by TEXT);
    CREATE TABLE IF NOT EXISTS user_prefs (user_name TEXT PRIMARY KEY, prefs TEXT, updated_at TEXT);
    CREATE TABLE IF NOT EXISTS avatars (user_name TEXT PRIMARY KEY, data_url TEXT, updated_at TEXT);
    CREATE TABLE IF NOT EXISTS gmail_auth (id INTEGER PRIMARY KEY CHECK (id = 1), refresh_token TEXT, email TEXT, connected_at TEXT);
    CREATE TABLE IF NOT EXISTS gmail_states (state TEXT PRIMARY KEY, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS email_outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, to_name TEXT, to_email TEXT, subject TEXT, body TEXT, kind TEXT, status TEXT, error TEXT, created_at TEXT, sent_at TEXT);
    CREATE TABLE IF NOT EXISTS security_settings (id INTEGER PRIMARY KEY CHECK (id = 1), dev_login INTEGER);
    CREATE TABLE IF NOT EXISTS snapshots (id TEXT PRIMARY KEY, at TEXT, created_by TEXT, title TEXT, payload TEXT);
    CREATE TABLE IF NOT EXISTS workspace_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, user_name TEXT, summary TEXT, data TEXT, plans TEXT);
    CREATE TABLE IF NOT EXISTS digest_settings (id INTEGER PRIMARY KEY CHECK (id = 1), enabled INTEGER DEFAULT 0, cadence TEXT DEFAULT 'weekly', day INTEGER DEFAULT 1, hour INTEGER DEFAULT 8, last_sent_at TEXT);
  `);

  {
    const ncols = db.prepare('PRAGMA table_info(notifications)').all().map(c => c.name);
    if (!ncols.includes('post_id')) db.exec("ALTER TABLE notifications ADD COLUMN post_id TEXT DEFAULT ''");
    if (!ncols.includes('comment_id')) db.exec("ALTER TABLE notifications ADD COLUMN comment_id TEXT DEFAULT ''");
  }
  {
    const scols = db.prepare('PRAGMA table_info(snapshots)').all().map(c => c.name);
    if (!scols.includes('expires_at')) db.exec("ALTER TABLE snapshots ADD COLUMN expires_at TEXT DEFAULT ''");
    if (!scols.includes('revoked_at')) db.exec("ALTER TABLE snapshots ADD COLUMN revoked_at TEXT DEFAULT ''");
  }
  const sweepExpired = () => { try { const now = Date.now(); db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now); db.prepare('DELETE FROM oidc_states WHERE created_at < ?').run(now - 10 * 60000); db.prepare('DELETE FROM gmail_states WHERE created_at < ?').run(now - 10 * 60000); } catch { /* ignore */ } };
  sweepExpired();
  const cleanupTimer = setInterval(sweepExpired, 60 * 60 * 1000); if (cleanupTimer.unref) cleanupTimer.unref();
  {
    const row = db.prepare('SELECT dev_login FROM security_settings WHERE id = 1').get();
    if (row && opts.devLogin === undefined) devLoginEnabled = !!row.dev_login;
  }

  // ---- seed users (from the directory) and demo social data (only when tables are empty) ----
  const insUser = db.prepare('INSERT OR IGNORE INTO users (id, name, title, email, level, department, manager_id, role, created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  for (const p of seed.people) insUser.run(p.id, p.name, p.title || '', p.email || '', p.level || 'employee', p.department || '', p.managerId || null, L.roleOf(p), new Date().toISOString());
  {
    const cEmail = String(process.env.HELM_CREATOR_EMAIL || '').trim().toLowerCase();
    const cName = String(process.env.HELM_CREATOR_NAME || '').trim();
    if (opts.creator !== false && (cEmail || cName)) {
      let row = cEmail ? db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(cEmail) : null;
      if (!row && cName) row = db.prepare('SELECT * FROM users WHERE lower(name) = ?').get(cName.toLowerCase());
      if (row) {
        if (row.role !== 'creator' || (cEmail && String(row.email || '').toLowerCase() !== cEmail)) db.prepare('UPDATE users SET role = ?, email = ? WHERE id = ?').run('creator', cEmail || row.email || '', row.id);
      } else {
        const nm = cName || 'Creator';
        let id = 'p-creator';
        if (db.prepare('SELECT 1 AS x FROM users WHERE id = ?').get(id)) id = 'p-creator-' + crypto.randomBytes(4).toString('hex');
        db.prepare('INSERT OR IGNORE INTO users (id, name, title, email, level, department, manager_id, role, created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(id, nm, 'Creator / Workspace Owner', cEmail, 'exec', '', null, 'creator', new Date().toISOString());
      }
    }
  }

  const POST_COLS = 'id, init_id, project_id, level, kind, type, scope_name, changes, narrative, summary, note, text, actor, actor_role, actor_level, at, visibility, tags, rolls, edited_at, created_real';
  const insPost = db.prepare(`INSERT OR IGNORE INTO posts (${POST_COLS}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insComment = db.prepare('INSERT OR IGNORE INTO comments (id, post_id, actor, actor_role, text, at, created_real) VALUES (?,?,?,?,?,?,?)');
  const nowReal = () => new Date().toISOString();
  if (!db.prepare('SELECT COUNT(*) AS n FROM posts').get().n) {
    let n = 0;
    for (const p of (seed.raw.demoPosts || [])) {
      const person = seed.byName.get(p.actor) || {};
      const lvl = p.actorLevel || person.level || 'manager';
      insPost.run(p.id, p.initId || null, p.projectId || null, p.level || 'initiative', p.kind || '', p.type || 'update', p.scopeName || '', JSON.stringify(p.changes || []), p.narrative || '', p.summary || '', p.note || '', p.text || '', p.actor || 'Helm', p.actorRole || person.title || '', lvl, p.at || seed.raw.meta.asOf, p.visibility || 'workspace', JSON.stringify(p.tags || []), JSON.stringify(p.rolls || []), p.editedAt || null, new Date(Date.now() + (n++)).toISOString());
    }
  }
  if (!db.prepare('SELECT COUNT(*) AS n FROM comments').get().n) {
    let n = 0;
    for (const c of (seed.raw.demoComments || [])) {
      insComment.run(c.id, c.postId, c.actor, c.actorRole || '', c.text || '', c.at || seed.raw.meta.asOf, new Date(Date.now() + (n++)).toISOString());
    }
  }

  // ---- workspace portfolio document (initiatives, results, blockers, projects, plans/decisions) ----
  const seedPortfolio = () => ({ initiatives: seed.raw.initiatives || [], archived: seed.raw.archived || [], portfolios: seed.raw.portfolios || [], meta: seed.raw.meta || {}, decisionLog: seed.raw.decisionLog || [], demoPlans: seed.raw.demoPlans || {}, groups: seed.raw.groups || [], kudos: seed.raw.kudos || [] });
  function summarizeDocChange(prev, nextData, nextPlans) {
    const bits = []; const prevInits = prev.data.initiatives || [], nextInits = nextData.initiatives || [];
    if (prevInits.length !== nextInits.length) bits.push(nextInits.length > prevInits.length ? 'Added ' + (nextInits.length - prevInits.length) + ' initiative(s)' : 'Removed ' + (prevInits.length - nextInits.length) + ' initiative(s)');
    const prevById = new Map(prevInits.map(i => [i.id, i])); const changed = [];
    for (const ni of nextInits) { const pi = prevById.get(ni.id); if (!pi || stable(pi) !== stable(ni)) changed.push(ni.shortName || ni.name || ni.id); }
    if (changed.length) bits.push('Updated ' + changed.slice(0, 3).join(', ') + (changed.length > 3 ? ' +' + (changed.length - 3) + ' more' : ''));
    const prevPlans = prev.plans || {}, np = nextPlans || {}; const keys = new Set([...Object.keys(prevPlans), ...Object.keys(np)]); let pc = 0;
    for (const k of keys) if (stable(prevPlans[k]) !== stable(np[k])) pc++;
    if (pc) bits.push('plans/decisions: ' + pc);
    if (stable(prev.data.archived || []) !== stable(nextData.archived || [])) bits.push('archive changed');
    if (stable(prev.data.meta) !== stable(nextData.meta)) bits.push('meta changed');
    return bits.length ? bits.join(' · ').slice(0, 200) : 'Portfolio saved';
  }
  function recordVersion(summary) {
    try {
      db.prepare('INSERT INTO workspace_versions (at, user_name, summary, data, plans) VALUES (?,?,?,?,?)').run(doc.updatedAt || new Date().toISOString(), doc.updatedBy || '', L.clampStr(summary || '', 200), JSON.stringify(doc.data), JSON.stringify(doc.plans));
      db.prepare('DELETE FROM workspace_versions WHERE id NOT IN (SELECT id FROM workspace_versions ORDER BY id DESC LIMIT 25)').run();
    } catch { /* ignore */ }
  }
  let doc;
  {
    const row = db.prepare('SELECT * FROM workspace_doc WHERE id = 1').get();
    if (row) {
      try { doc = { data: JSON.parse(row.data), plans: JSON.parse(row.plans), updatedAt: row.updated_at || '', updatedBy: row.updated_by || '' }; } catch { doc = null; }
    }
    if (!doc || !Array.isArray(doc.data.initiatives)) {
      doc = { data: JSON.parse(JSON.stringify(seedPortfolio())), plans: L.sanitizePlans(seed.raw.demoPlans || {}), updatedAt: nowReal(), updatedBy: 'seed' };
      db.prepare('INSERT OR REPLACE INTO workspace_doc (id, data, plans, updated_at, updated_by) VALUES (1,?,?,?,?)').run(JSON.stringify(doc.data), JSON.stringify(doc.plans), doc.updatedAt, doc.updatedBy);
    }
    seed.inits = new Map(doc.data.initiatives.map(i => [i.id, i]));
    if (!db.prepare('SELECT 1 AS x FROM workspace_versions LIMIT 1').get()) {
      try { db.prepare('INSERT INTO workspace_versions (at, user_name, summary, data, plans) VALUES (?,?,?,?,?)').run(doc.updatedAt, doc.updatedBy || 'seed', 'Initial portfolio', JSON.stringify(doc.data), JSON.stringify(doc.plans)); } catch { /* ignore */ }
    }
  }
  const saveDoc = (by) => {
    doc.updatedAt = nowReal(); if (by) doc.updatedBy = by;
    db.prepare('UPDATE workspace_doc SET data = ?, plans = ?, updated_at = ?, updated_by = ? WHERE id = 1').run(JSON.stringify(doc.data), JSON.stringify(doc.plans), doc.updatedAt, doc.updatedBy || '');
  };

  // ---- edit grants saved on the server (initiative-level and project-level editors) ----
  for (const r of db.prepare('SELECT init_id, project_id, user_name FROM editors').all()) {
    const init = seed.inits.get(r.init_id); if (!init) continue;
    if (r.project_id) {
      const pr = (init.projects || []).find(x => x.id === r.project_id); if (!pr) continue;
      pr.editors = Array.isArray(pr.editors) ? pr.editors : []; if (!pr.editors.includes(r.user_name)) pr.editors.push(r.user_name);
    } else {
      init.editors = Array.isArray(init.editors) ? init.editors : []; if (!init.editors.includes(r.user_name)) init.editors.push(r.user_name);
    }
  }
  db.prepare('UPDATE workspace_doc SET data = ? WHERE id = 1').run(JSON.stringify(doc.data));

  // ---- helpers ----
  const cookieName = 'helm_sid';
  const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
  function parseCookies(req) { const out = {}; const h = req.headers.cookie || ''; for (const part of h.split(';')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } return out; }
  function userBySession(req) {
    const tok = parseCookies(req)[cookieName]; if (!tok || !/^[a-f0-9]{64}$/.test(tok)) return null;
    const row = db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?').get(sha256(tok), Date.now());
    if (!row) return null;
    return { ...row };
  }
  const followsFor = (userId) => db.prepare('SELECT init_id FROM follows WHERE user_id = ?').all(userId).map(r => r.init_id);
  const permsUser = (u) => (u ? { ...u, accessRole: u.role || L.derivedRole(u) } : null);
  const can = (u, perm) => !!u && L.hasPerm(permsUser(u), perm);
  function publicUser(u) {
    if (!u) return null;
    const p = permsUser(u);
    return { id: u.id, name: u.name, title: u.title || '', email: u.email || '', level: u.level || 'employee', department: u.department || '', role: L.roleOf(p), permissions: L.permissionsList(p), follows: followsFor(u.id) };
  }
  function audit(user, action, entity, entityId, detail) {
    try { db.prepare('INSERT INTO audit_log (at, user_id, user_name, action, entity, entity_id, detail) VALUES (?,?,?,?,?,?,?)').run(nowReal(), user ? user.id : null, user ? user.name : '', action, entity, entityId || '', JSON.stringify(detail || {})); } catch { /* ignore */ }
  }
  const rowToChange = (r) => ({ id: r.id, at: r.at, user: r.user_name, action: r.action, entity: r.entity, entityId: r.entity_id || '', entityName: r.entity_name || '', detail: r.detail || '' });
  const rowToNote = (r) => ({ id: r.id, at: r.at, user: r.user_name, by: r.by_name || '', kind: r.kind || 'edit.grant', initId: r.init_id || '', projectId: r.project_id || '', postId: r.post_id || '', commentId: r.comment_id || '', text: r.text || '', read: !!r.read_at, emailed: !!r.emailed });
  function gmailClient() { return { clientId: process.env.HELM_GMAIL_CLIENT_ID || '', clientSecret: process.env.HELM_GMAIL_CLIENT_SECRET || '', sender: process.env.HELM_GMAIL_SENDER || '' }; }
  function gmailAuthRow() { try { return db.prepare('SELECT * FROM gmail_auth WHERE id = 1').get() || null; } catch { return null; } }
  function gmailOAuthConfigured() { const g = gmailClient(); return !!(g.clientId && g.clientSecret); }
  function gmailRedirectUri(req) { return ((process.env.HELM_BASE_URL || '').replace(/\/$/, '') || ('http://' + ((req && req.headers && req.headers.host) || (HOST + ':' + PORT)))) + '/api/admin/gmail/callback'; }
  async function gmailAccessToken() {
    const row = gmailAuthRow(); const g = gmailClient();
    if (!row || !row.refresh_token) throw new Error('Gmail is not connected');
    if (!g.clientId || !g.clientSecret) throw new Error('Gmail OAuth client is not configured');
    const res = await fetchFn('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: g.clientId, client_secret: g.clientSecret, refresh_token: row.refresh_token, grant_type: 'refresh_token' }) });
    const tok = await res.json().catch(() => ({}));
    if (!res.ok || !tok.access_token) throw new Error('Gmail token refresh failed: HTTP ' + res.status);
    return tok.access_token;
  }
  async function gmailApiSend(msg) {
    const token = await gmailAccessToken(); const row = gmailAuthRow(); const g = gmailClient();
    const fromEmail = g.sender || (row && row.email) || '';
    const toHeader = msg.toName ? '"' + String(msg.toName).replace(/"/g, '') + '" <' + msg.toEmail + '>' : String(msg.toEmail || '');
    const lines = ['From: Helm <' + fromEmail + '>', 'To: ' + toHeader, 'Subject: =?UTF-8?B?' + Buffer.from(String(msg.subject || ''), 'utf8').toString('base64') + '?=', 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit', '', String(msg.text || '')];
    const raw = Buffer.from(lines.join('\r\n'), 'utf8').toString('base64url');
    const res = await fetchFn('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }) });
    if (!res.ok) throw new Error('Gmail send failed: HTTP ' + res.status);
  }
  function emailTransportName() { const gr = gmailAuthRow(); return opts.emailSender ? 'custom' : process.env.HELM_EMAIL_WEBHOOK ? 'webhook' : graphConfigured ? 'msgraph' : (gmailOAuthConfigured() && gr && gr.refresh_token) ? 'gmail' : process.env.HELM_SMTP_HOST ? 'smtp' : 'none'; }
  async function graphSendMail(msg) {
    const tokenRes = await fetchFn(`https://login.microsoftonline.com/${encodeURIComponent(graphMail.tenant)}/oauth2/v2.0/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: graphMail.clientId, client_secret: graphMail.clientSecret, grant_type: 'client_credentials', scope: 'https://graph.microsoft.com/.default' }) });
    const tok = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tok.access_token) throw new Error('Graph token failed: HTTP ' + tokenRes.status);
    const r = await fetchFn(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(graphMail.sender)}/sendMail`, { method: 'POST', headers: { Authorization: 'Bearer ' + tok.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: { subject: msg.subject, body: { contentType: 'Text', content: msg.text }, toRecipients: [{ emailAddress: { address: msg.toEmail, name: msg.toName || '' } }] }, saveToSentItems: false }) });
    if (!r.ok) throw new Error('Graph sendMail HTTP ' + r.status);
  }
  async function deliverEmail(msg) {
    if (opts.emailSender) { try { await opts.emailSender(msg); return { ok: true, status: 'sent' }; } catch (e) { return { ok: false, status: 'failed', error: String(e && e.message || e) }; } }
    if (process.env.HELM_EMAIL_WEBHOOK) {
      try { const r = await fetchFn(process.env.HELM_EMAIL_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(msg) }); return r.ok ? { ok: true, status: 'sent' } : { ok: false, status: 'failed', error: 'Webhook HTTP ' + r.status }; } catch (e) { return { ok: false, status: 'failed', error: String(e && e.message || e) }; }
    }
    if (graphConfigured) {
      try { await graphSendMail(msg); return { ok: true, status: 'sent' }; } catch (e) { return { ok: false, status: 'failed', error: String(e && e.message || e) }; }
    }
    if (gmailOAuthConfigured() && gmailAuthRow() && gmailAuthRow().refresh_token) {
      try { await gmailApiSend(msg); return { ok: true, status: 'sent' }; } catch (e) { return { ok: false, status: 'failed', error: String(e && e.message || e) }; }
    }
    if (process.env.HELM_SMTP_HOST) {
      if (process.env.HELM_SMTP_USER && !process.env.HELM_SMTP_PASS) return { ok: false, status: 'queued', error: 'SMTP password not set — paste a Google App password in HELM_SMTP_PASS (secrets/helm.env) or connect Gmail with OAuth' };
      try {
        const from = process.env.HELM_EMAIL_FROM || 'Helm <helm@localhost>'; const m = from.match(/<([^>]+)>/); const fromAddr = m ? m[1] : from;
        const port = Number(process.env.HELM_SMTP_PORT || 587);
        await smtpSend({ host: process.env.HELM_SMTP_HOST, port, secure: process.env.HELM_SMTP_SECURE === '1' || port === 465, user: process.env.HELM_SMTP_USER || '', pass: process.env.HELM_SMTP_PASS || '', from, fromAddr, to: msg.toEmail, subject: msg.subject, text: msg.text });
        return { ok: true, status: 'sent' };
      } catch (e) { return { ok: false, status: 'failed', error: String(e && e.message || e) }; }
    }
    return { ok: false, status: 'queued', error: 'No email transport configured (set HELM_MSGRAPH_SENDER with Entra app credentials and Mail.Send, HELM_SMTP_HOST, or HELM_EMAIL_WEBHOOK)' };
  }
  async function sendEmail({ toName, toEmail, subject, text, kind }) {
    const at = nowReal();
    const ins = db.prepare('INSERT INTO email_outbox (to_name, to_email, subject, body, kind, status, error, created_at) VALUES (?,?,?,?,?,?,?,?)').run(toName || '', toEmail || '', L.clampStr(subject, 200), L.clampStr(text, 4000), kind || '', 'sending', '', at);
    const id = ins.lastInsertRowid;
    const res = await deliverEmail({ toName, toEmail, subject, text, kind });
    db.prepare('UPDATE email_outbox SET status = ?, error = ?, sent_at = ? WHERE id = ?').run(res.status, L.clampStr(res.error || '', 300), res.ok ? nowReal() : null, id);
    return { id, status: res.status, error: res.error || '' };
  }
  function emailEnabledFor(userName, kind) {
    try {
      const row = db.prepare('SELECT prefs FROM user_prefs WHERE user_name = ?').get(userName);
      if (row && row.prefs) {
        const pr = L.sanitizeUserPrefs(JSON.parse(row.prefs));
        if (pr.emailNotifications === false) return false;
        if (kind === 'digest' && pr.digest === false) return false;
        const key = kind === 'edit.grant' || kind === 'edit.revoke' ? 'access' : kind === 'test' ? '' : kind;
        if (key && pr.emailKinds && pr.emailKinds[key] === false) return false;
      }
    } catch { /* ignore */ }
    return true;
  }
  async function notifyUser(userName, kind, initId, projectId, byName, text, optsN = {}) {
    const at = nowReal();
    const r = db.prepare('INSERT INTO notifications (user_name, at, kind, init_id, project_id, by_name, text, emailed, post_id, comment_id) VALUES (?,?,?,?,?,?,?,0,?,?)').run(userName, at, kind, initId || '', projectId || '', byName, L.clampStr(text, 300), L.clampStr(optsN.postId || '', 64), L.clampStr(optsN.commentId || '', 64));
    let emailed = 0; let emailStatus = '';
    const u = db.prepare('SELECT id, name, email FROM users WHERE name = ?').get(userName);
    if (optsN.email !== false && emailEnabledFor(userName, kind) && u && u.email) {
      const subject = kind === 'edit.grant' ? 'Helm: you were given edit access' : kind === 'edit.revoke' ? 'Helm: your edit access was removed' : kind === 'mention' ? 'Helm: you were mentioned' : kind === 'comment' ? 'Helm: new comment on your update' : kind === 'tag' ? 'Helm: you were tagged in an update' : 'Helm notification';
      const body = text + '\n\nOpen Helm: ' + (optsN.link || (initId ? '/#/initiative/' + initId : '/#/feed')) + '\n\nHelm (synthetic demo). You can turn notification emails off in My preferences.';
      const er = await sendEmail({ toName: userName, toEmail: u.email, subject, text: body, kind });
      emailStatus = er.status; emailed = 1;
    }
    db.prepare('UPDATE notifications SET emailed = ? WHERE id = ?').run(emailed, r.lastInsertRowid);
    const note = rowToNote(db.prepare('SELECT * FROM notifications WHERE id = ?').get(r.lastInsertRowid));
    note.emailStatus = emailStatus;
    return note;
  }
  function digestSettings() {
    const row = db.prepare('SELECT * FROM digest_settings WHERE id = 1').get();
    return row ? { enabled: !!row.enabled, cadence: row.cadence === 'daily' ? 'daily' : 'weekly', day: Number.isInteger(row.day) ? row.day : 1, hour: Number.isInteger(row.hour) ? row.hour : 8, lastSentAt: row.last_sent_at || '' } : { enabled: false, cadence: 'weekly', day: 1, hour: 8, lastSentAt: '' };
  }
  function buildDigestFor(userRow) {
    let data = seed.raw; let plans = {};
    try { const docRow = db.prepare('SELECT data, plans FROM workspace_doc WHERE id = 1').get(); if (docRow) { data = JSON.parse(docRow.data); plans = JSON.parse(docRow.plans) || {}; } } catch { /* fall back to seed */ }
    const asOf = (data.meta && data.meta.asOf) || new Date().toISOString().slice(0, 10);
    let s; try { s = L.summarize(data, asOf, plans, 'all'); } catch { s = { escalations: [], queue: [] }; }
    const inits = (data.initiatives || []).filter(i => !i.archived);
    const behind = inits.filter(i => ['critical', 'behind'].includes(L.tileState(i, asOf)));
    const mine = [];
    for (const init of inits) {
      const plan = plans[init.id] || {};
      if (!(plan.escalate && (plan.ask || '').trim())) continue;
      const dec = plan.decision;
      if (dec && dec.choice && dec.choice !== 'more_info') continue;
      let rt; try { rt = L.deciderFor(data, init, plan); } catch { rt = { known: false }; }
      if (rt && rt.known && rt.name === userRow.name) mine.push({ init, ask: plan.ask });
    }
    const unread = db.prepare('SELECT text FROM notifications WHERE user_name = ? AND read_at IS NULL ORDER BY id DESC LIMIT 5').all(userRow.name).map(r => r.text);
    const lines = [];
    lines.push(`Helm brief for ${userRow.name} — ${asOf}`);
    lines.push('');
    if (s) { try { lines.push(L.headline(s)); lines.push(L.lede(s)); } catch { /* ignore */ } }
    lines.push('');
    lines.push(`Decisions waiting on you (${mine.length}):`);
    if (mine.length) for (const x of mine.slice(0, 6)) lines.push(`  - ${x.init.shortName || x.init.name} — ${x.ask}`); else lines.push('  None right now.');
    lines.push('');
    lines.push(`Behind pace or at risk (${behind.length}):`);
    if (behind.length) for (const i of behind.slice(0, 8)) lines.push(`  - ${i.shortName || i.name} — ${i.group || ''}`); else lines.push('  None.');
    if (unread.length) { lines.push(''); lines.push('Recent notifications:'); for (const t of unread) lines.push('  - ' + t); }
    lines.push('');
    lines.push('Open Helm: ' + (oidc.baseUrl || 'http://127.0.0.1:4186') + '/');
    lines.push('');
    lines.push('Change digest and email preferences in Helm > Settings > My preferences.');
    return { subject: `Helm brief — ${mine.length} decision${mine.length === 1 ? '' : 's'} waiting, ${behind.length} behind pace`, text: lines.join('\n') };
  }
  async function sendDigestTo(userRow, optsD = {}) {
    if (!userRow || !userRow.email) return { ok: false, skipped: 'no email' };
    if (!optsD.force && !emailEnabledFor(userRow.name, 'digest')) return { ok: false, skipped: 'preference off' };
    const d = buildDigestFor(userRow);
    const r = await sendEmail({ toName: userRow.name, toEmail: userRow.email, subject: d.subject, text: d.text, kind: 'digest' });
    return { ok: r.status === 'sent', status: r.status, error: r.error || '', to: userRow.name };
  }
  async function runDigestForAll(optsD = {}) {
    const users = db.prepare("SELECT * FROM users WHERE email IS NOT NULL AND email != ''").all();
    const results = { sent: 0, queued: 0, failed: 0, skipped: 0, total: users.length };
    for (const u of users) {
      const r = await sendDigestTo(u, optsD);
      if (r.skipped) results.skipped++; else if (r.status === 'sent') results.sent++; else if (r.status === 'queued') results.queued++; else results.failed++;
    }
    db.prepare("INSERT INTO digest_settings (id, enabled, cadence, day, hour, last_sent_at) VALUES (1, 0, 'weekly', 1, 8, ?) ON CONFLICT(id) DO UPDATE SET last_sent_at = excluded.last_sent_at").run(nowReal());
    return results;
  }
  function digestDue(now) {
    const st = digestSettings(); if (!st.enabled) return false;
    const d = new Date(now); if (d.getHours() < st.hour) return false;
    const dayKey = d.toISOString().slice(0, 10);
    if (st.lastSentAt && String(st.lastSentAt).slice(0, 10) === dayKey) return false;
    if (st.cadence === 'daily') return true;
    return d.getDay() === st.day;
  }
  let digestTimer = null;
  if (opts.scheduler !== false) {
    digestTimer = setInterval(() => { try { if (digestDue(Date.now())) runDigestForAll().catch(() => {}); } catch { /* ignore */ } }, 5 * 60 * 1000);
    if (digestTimer.unref) digestTimer.unref();
  }
  function insertChange(user, action, entity, entityId, entityName, detail) {
    const at = nowReal();
    const vals = [at, user ? user.id : null, user ? user.name : '', L.clampStr(action, 60), L.clampStr(entity, 40), L.clampStr(entityId, 64), L.clampStr(entityName, 160), L.clampStr(typeof detail === 'string' ? detail : JSON.stringify(detail || ''), 600)];
    const r = db.prepare('INSERT INTO change_log (at, user_id, user_name, action, entity, entity_id, entity_name, detail) VALUES (?,?,?,?,?,?,?,?)').run(...vals);
    return rowToChange(db.prepare('SELECT * FROM change_log WHERE id = ?').get(r.lastInsertRowid));
  }
  const rateBuckets = new Map();
  function rateLimit(req, key, max, windowMs) {
    const ip = (req.socket && req.socket.remoteAddress) || 'unknown';
    const k = ip + ':' + key; const now = Date.now();
    let b = rateBuckets.get(k); if (!b || now >= b.reset) { b = { count: 0, reset: now + windowMs }; rateBuckets.set(k, b); }
    b.count++;
    if (rateBuckets.size > 5000) { for (const [kk, vv] of rateBuckets) if (now >= vv.reset) rateBuckets.delete(kk); }
    return b.count <= max;
  }
  const jwksCache = { keys: null, at: 0 };
  async function oidcKeys() {
    if (jwksCache.keys && Date.now() - jwksCache.at < 12 * 3600 * 1000) return jwksCache.keys;
    const r = await fetchFn(`https://login.microsoftonline.com/${encodeURIComponent(oidc.tenant)}/discovery/v2.0/keys`);
    if (!r.ok) throw new Error('JWKS HTTP ' + r.status);
    const j = await r.json(); jwksCache.keys = Array.isArray(j.keys) ? j.keys : []; jwksCache.at = Date.now();
    return jwksCache.keys;
  }
  async function verifyIdToken(idToken, nonce) {
    const parts = String(idToken || '').split('.'); if (parts.length !== 3) throw new Error('Malformed ID token');
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (header.alg !== 'RS256') throw new Error('Unexpected ID token algorithm');
    const keys = await oidcKeys(); const jwk = keys.find(k => k.kid === header.kid) || keys[0];
    if (!jwk || jwk.kty !== 'RSA') throw new Error('No matching signing key');
    const pub = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const ok = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), pub, Buffer.from(parts[2], 'base64url'));
    if (!ok) throw new Error('Bad ID token signature');
    const now = Math.floor(Date.now() / 1000);
    if (claims.exp && claims.exp < now - 60) throw new Error('ID token expired');
    if (claims.nbf && claims.nbf > now + 60) throw new Error('ID token not yet valid');
    if (claims.aud !== oidc.clientId) throw new Error('ID token audience mismatch');
    const iss = String(claims.iss || '');
    const guidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (guidRe.test(oidc.tenant)) { if (iss !== `https://login.microsoftonline.com/${oidc.tenant}/v2.0`) throw new Error('ID token issuer mismatch'); }
    else if (!/^https:\/\/login\.microsoftonline\.com\/[0-9a-f-]{36}\/v2\.0$/i.test(iss)) throw new Error('ID token issuer mismatch');
    if (nonce && claims.nonce !== nonce) throw new Error('ID token nonce mismatch');
    return claims;
  }
  function oidcGroupRole(groups) {
    const map = new Map(String(process.env.HELM_OIDC_GROUP_ROLES || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf('='); return i > 0 ? [x.slice(0, i).trim(), x.slice(i + 1).trim()] : null; }).filter(Boolean));
    if (!map.size || !Array.isArray(groups)) return '';
    for (const g of groups) { const r = map.get(String(g)); if (r && L.ROLE_DEFS[r]) return r; }
    return '';
  }
  function createSession(req, res, user) {
    const token = crypto.randomBytes(32).toString('hex'); const now = Date.now();
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)').run(sha256(token), user.id, now, now + SESSION_DAYS * 86400000);
    const secure = /^https:/i.test(oidc.baseUrl || '') || req.headers['x-forwarded-proto'] === 'https';
    res.setHeader('Set-Cookie', `${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure ? '; Secure' : ''}`);
  }
  function endSession(req, res) {
    const tok = parseCookies(req)[cookieName]; if (tok) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(tok));
    res.setHeader('Set-Cookie', `${cookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
  }
  function cleanAvatar(v) {
    if (typeof v !== 'string') return '';
    if (v.length > 360000 || !/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return '';
    return v;
  }
  function avatarMap() {
    const out = {};
    try { for (const r of db.prepare('SELECT user_name, data_url FROM avatars').all()) { const v = cleanAvatar(r.data_url); if (v) out[r.user_name] = v; } } catch { /* ignore */ }
    return out;
  }
  function json(res, status, obj, extra) {
    const body = JSON.stringify(obj);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...(extra || {}) });
    res.end(body);
  }
  const fail = (res, status, error) => json(res, status, { error });
  function readJson(req, max = MAX_BODY) {
    return new Promise((resolve, reject) => {
      const chunks = []; let size = 0; let done = false;
      req.on('data', c => { size += c.length; if (size > max) { if (!done) { done = true; reject(Object.assign(new Error('Payload too large'), { status: 413 })); req.resume(); } return; } if (!done) chunks.push(c); });
      req.on('end', () => { if (done) return; try { const txt = Buffer.concat(chunks).toString('utf8').trim(); const obj = txt ? JSON.parse(txt) : {}; if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return reject(Object.assign(new Error('Invalid JSON object'), { status: 400 })); done = true; resolve(obj); } catch { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } });
      req.on('error', () => { if (!done) { done = true; reject(Object.assign(new Error('Bad request'), { status: 400 })); } });
    });
  }
  function sameOrigin(req) {
    const origin = req.headers.origin; if (!origin) return true;
    try { return new URL(origin).host === (req.headers.host || ''); } catch { return false; }
  }
  function rowToPost(r) {
    let changes = [], tags = [], rolls = [];
    try { changes = JSON.parse(r.changes || '[]'); } catch { /* ignore */ } try { tags = JSON.parse(r.tags || '[]'); } catch { /* ignore */ } try { rolls = JSON.parse(r.rolls || '[]'); } catch { /* ignore */ }
    const p = { id: r.id, initId: r.init_id || null, projectId: r.project_id || null, level: r.level || 'initiative', kind: r.kind || '', type: r.type || 'update', scopeName: r.scope_name || '', changes, narrative: r.narrative || '', summary: r.summary || '', note: r.note || '', actor: r.actor || 'Helm', actorRole: r.actor_role || '', actorLevel: r.actor_level || '', at: r.at || '', visibility: r.visibility || 'workspace', tags, rolls };
    if (r.text) p.text = r.text;
    if (r.edited_at) p.editedAt = r.edited_at;
    return p;
  }
  const rowToComment = (r) => ({ id: r.id, postId: r.post_id, actor: r.actor, actorRole: r.actor_role || '', text: r.text, at: r.at });
  const worksOnInit = (init, u) => {
    if (!init || !u) return false;
    const pu = permsUser(u);
    if (L.worksOnInitiative(init, pu)) return true;
    if (init.sponsor === u.name) return true;
    if (L.roleOf(pu) === 'executive' && u.department && (init.domains || [init.group]).includes(u.department)) return true;
    return false;
  };
  function canSeePost(viewer, p, viewerFollows) {
    const vis = p.visibility || 'workspace';
    if (vis === 'workspace') return true;
    if (!viewer) return false;
    if (viewer.name === p.actor) return true;
    if (can(viewer, 'update.editAny')) return true;
    const role = L.roleOf(permsUser(viewer));
    if (role === 'pmo') return true;
    if (vis === 'exec') return role === 'executive';
    if (vis === 'team') { const init = seed.inits.get(p.initId); if (!init) return false; return worksOnInit(init, viewer) || (viewerFollows || []).includes(init.id); }
    return false;
  }
  function stable(v) {
    if (v === undefined) return 'null';
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v);
  }
  function diffKeys(a, b) { const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]); return [...keys].filter(k => stable(a ? a[k] : undefined) !== stable(b ? b[k] : undefined)); }
  function authorizeInitiativeChange(prevI, nextI, user) {
    const keys = diffKeys(prevI, nextI);
    if (!keys.length) return null;
    if (L.canEditInitiative(prevI, user)) {
      if (keys.includes('editors') && !L.canGrantEdit(prevI, user)) return { status: 403, error: 'Only the initiative owner, program manager, Sub Admin or Admin can change edit access' };
      const prevPrs = prevI.projects || [], nextPrs = nextI.projects || [];
      for (const pr of nextPrs) {
        const pp = prevPrs.find(x => x.id === pr.id); if (!pp) continue;
        if (stable(pp.editors || []) !== stable(pr.editors || []) && !L.canGrantProjectEdit(prevI, pp, user)) return { status: 403, error: 'Only the project lead, initiative owner, Sub Admin or Admin can change edit access on ' + (pp.name || 'this project') };
      }
      return null;
    }
    const works = L.worksOnInitiative(prevI, user);
    const allowedTop = new Set(['projects', 'blockers']);
    if (works) { allowedTop.add('reportedHealth'); allowedTop.add('results'); allowedTop.add('milestones'); }
    const disallowed = keys.filter(k => !allowedTop.has(k));
    if (disallowed.length) return { status: 403, error: 'Only the initiative owner, program manager, a granted editor, Sub Admin or Admin can change ' + disallowed.join(', ') };
    if (keys.includes('projects')) {
      const prevPrs = prevI.projects || [], nextPrs = nextI.projects || [];
      if (prevPrs.length !== nextPrs.length || prevPrs.some((x, i) => !nextPrs[i] || x.id !== nextPrs[i].id)) return { status: 403, error: 'Only the initiative owner, program manager, Sub Admin or Admin can add or remove projects' };
      for (let i = 0; i < prevPrs.length; i++) {
        if (stable(prevPrs[i]) === stable(nextPrs[i])) continue;
        if (!L.canEditProject(prevI, prevPrs[i], user)) return { status: 403, error: 'Only the project lead, a granted editor, Sub Admin or Admin can edit project ' + (prevPrs[i].name || '') };
        if (stable(prevPrs[i].editors || []) !== stable(nextPrs[i].editors || []) && !L.canGrantProjectEdit(prevI, prevPrs[i], user)) return { status: 403, error: 'Only the project lead, initiative owner, Sub Admin or Admin can change edit access on ' + (prevPrs[i].name || 'this project') };
      }
    }
    if (keys.includes('blockers')) {
      if (!works) return { status: 403, error: 'Only the initiative owner, a granted editor, blocker owner, POC, delegate, Sub Admin or Admin can change blockers' };
      const prevB = prevI.blockers || [], nextB = nextI.blockers || [];
      if (nextB.length < prevB.length || prevB.some(pb => !nextB.some(nb => nb.id === pb.id))) return { status: 403, error: 'Only the initiative owner, Sub Admin or Admin can remove a blocker' };
      for (const nb of nextB) {
        const pb = prevB.find(b => b.id === nb.id);
        if (pb && stable(pb) === stable(nb)) continue;
        const owner = L.blockerOwner(seed.raw, prevI, pb || nb);
        const isOwner = !!(owner && owner.name === user.name);
        if (!isOwner) {
          const changed = pb ? diffKeys(pb, nb) : ['*'];
          if (!(pb && changed.every(k => k === 'nudgedBy' || k === 'nudgedOn') && nb.nudgedBy === user.name)) return { status: 403, error: 'Only the blocker owner, initiative owner, Sub Admin or Admin can change this blocker' };
        } else if (pb) {
          const changed = diffKeys(pb, nb); const okB = new Set(['resolvedOn', 'decidedOn', 'decidedBy', 'movedEstimateDays', 'nudgedBy', 'nudgedOn']);
          if (!changed.every(k => okB.has(k))) return { status: 403, error: 'A blocker owner can only mark their blocker unblocked' };
        }
      }
    }
    return null;
  }
  function authorizePortfolio(viewer, prev, next) {
    if (!viewer) return { status: 401, error: 'Sign in first' };
    const pu = permsUser(viewer);
    const superUser = L.hasPerm(pu, 'update.editAny') && L.hasPerm(pu, 'initiative.editAny');
    if (superUser) return null;
    const prevData = prev.data, nextData = next.data;
    const prevInits = prevData.initiatives || [], nextInits = nextData.initiatives || [];
    if (prevInits.length !== nextInits.length || prevInits.some((it, i) => !nextInits[i] || it.id !== nextInits[i].id)) return { status: 403, error: 'Only a Sub Admin or Admin can add, remove or reorder initiatives' };
    if (stable(prevData.archived || []) !== stable(nextData.archived || [])) return { status: 403, error: 'Only a Sub Admin or Admin can archive or restore initiatives' };
    if (stable(prevData.kudos || []) !== stable(nextData.kudos || [])) { if (!L.hasPerm(pu, 'kudos.add') || pu.guest) return { status: 403, error: 'Your role cannot add Kudos' }; }
    for (const k of ['meta', 'portfolios', 'decisionLog', 'demoPlans', 'groups']) if (stable(prevData[k]) !== stable(nextData[k])) return { status: 403, error: 'Only a Sub Admin or Admin can change workspace data (' + k + ')' };
    for (let i = 0; i < prevInits.length; i++) {
      if (stable(prevInits[i]) === stable(nextInits[i])) continue;
      const err = authorizeInitiativeChange(prevInits[i], nextInits[i], pu);
      if (err) return err;
    }
    const prevPlans = prev.plans || {}, nextPlans = next.plans || {};
    const prevById = new Map(prevInits.map(it => [it.id, it]));
    const planKeys = new Set([...Object.keys(prevPlans), ...Object.keys(nextPlans)]);
    for (const id of planKeys) {
      const prevP = prevPlans[id], nextP = nextPlans[id];
      if (stable(prevP) === stable(nextP)) continue;
      const prevI = prevById.get(id); if (!prevI) return { status: 403, error: 'Plans can only be saved for existing initiatives' };
      if (L.canEditInitiative(prevI, pu)) continue;
      const keys = diffKeys(prevP || {}, nextP || {});
      if (keys.length && keys.every(k => k === 'askTo') && L.hasPerm(pu, 'ask.route')) continue;
      if (keys.length && keys.every(k => k === 'decision')) {
        const dec = L.deciderFor(prevData, prevI, prevP || {});
        if (L.hasPerm(pu, 'ask.answer') || (dec && dec.known && dec.name === viewer.name)) continue;
      }
      return { status: 403, error: 'Only the initiative owner, an editor, the named decider, Sub Admin or Admin can change this plan' };
    }
    return null;
  }
  function canCreatePost(user, body) {
    if (!user) return { ok: false, status: 401, error: 'Sign in first' };
    const level = body.level === 'scope' ? 'scope' : body.level === 'project' ? 'project' : 'initiative';
    if (level === 'scope') return can(user, 'update.postScope') ? { ok: true, level } : { ok: false, status: 403, error: 'Your role cannot compose portfolio updates' };
    const init = seed.inits.get(String(body.initId || ''));
    if (!init) return { ok: false, status: 400, error: 'Unknown initiative' };
    if (can(user, 'update.editAny')) return { ok: true, level, init };
    if (L.roleOf(permsUser(user)) === 'viewer') return { ok: false, status: 403, error: 'Your role is read-only' };
    if (worksOnInit(init, user)) return { ok: true, level, init };
    if (can(user, 'update.post')) return { ok: false, status: 403, error: 'Only the initiative owner, project leads, delegates, granted editors or an admin post updates here' };
    return { ok: false, status: 403, error: 'Your role can post only on initiatives you own, manage or are granted edit on' };
  }
  function canManagePost(user, p) { return (p.actor === user.name && can(user, 'update.editOwn')) || can(user, 'update.editAny'); }
  function cleanChanges(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 12).map(c => c && typeof c === 'object' ? { type: L.clampStr(c.type, 20) || 'status', summary: L.clampStr(c.summary, 600) } : null).filter(c => c && c.summary);
  }
  const cleanTags = (t) => Array.isArray(t) ? [...new Set(t.filter(x => typeof x === 'string' && x.length && x.length <= 80))].slice(0, 20) : [];
  const cleanId = (id) => (typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)) ? id : null;

  // ---- API ----
  async function handleApi(req, res, url, method, viewer) {
    const p = url.pathname;
    let m;
    if (p === '/api/health' && method === 'GET') return json(res, 200, { server: 'helm-api', ok: true, db: dbPath === ':memory:' ? 'memory' : 'sqlite', devLogin: devLoginEnabled, oidc: oidcConfigured });
    if (p === '/api/auth/demo-accounts' && method === 'GET') {
      if (!devLoginEnabled) return json(res, 200, { accounts: [] });
      const rows = db.prepare('SELECT name, title, department, level, role FROM users ORDER BY name').all(); const am = avatarMap();
      return json(res, 200, { accounts: rows.map(r => ({ id: 'p-' + r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: r.name, title: r.title || '', department: r.department || '', level: r.level || 'employee', accessRole: r.role || '', avatar: am[r.name] || '' })) });
    }
    if (p === '/api/auth/me' && method === 'GET') return json(res, 200, { server: true, devLogin: devLoginEnabled, oidc: oidcConfigured, user: viewer ? publicUser(viewer) : null, roles: viewer ? db.prepare('SELECT id, role FROM users').all() : [] });
    if (p === '/api/auth/dev-login' && method === 'POST') {
      if (!rateLimit(req, 'dev-login', 60, 5 * 60 * 1000)) return fail(res, 429, 'Too many sign-in attempts — wait a few minutes and try again');
      if (!devLoginEnabled) return fail(res, 403, 'Demo sign-in is disabled on this server');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const b = await readJson(req); const name = L.clampStr(b.name, 120);
      const row = db.prepare('SELECT * FROM users WHERE name = ?').get(name);
      if (!row) return fail(res, 404, 'No such account in the directory');
      createSession(req, res, row); audit(row, 'login.dev', 'user', row.id, {});
      return json(res, 200, { user: publicUser({ ...row }) });
    }
    if (p === '/api/auth/logout' && method === 'POST') {
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (viewer) audit(viewer, 'logout', 'user', viewer.id, {});
      endSession(req, res); return json(res, 200, { ok: true });
    }
    if (p === '/api/auth/oidc/start' && method === 'GET') {
      if (!rateLimit(req, 'oidc-start', 30, 5 * 60 * 1000)) return fail(res, 429, 'Too many sign-in attempts — wait a few minutes and try again');
      if (!oidcConfigured) return fail(res, 501, 'Entra ID SSO is not configured. Set ENTRA_TENANT_ID, ENTRA_CLIENT_ID, ENTRA_CLIENT_SECRET and HELM_BASE_URL, then restart.');
      const state = crypto.randomBytes(16).toString('hex'); const verifier = crypto.randomBytes(48).toString('base64url'); const nonce = crypto.randomBytes(16).toString('hex');
      db.prepare('INSERT INTO oidc_states (state, verifier, nonce, created_at) VALUES (?,?,?,?)').run(state, verifier, nonce, Date.now());
      const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
      const redirect = `${oidc.baseUrl}/api/auth/oidc/callback`;
      const q = new URLSearchParams({ client_id: oidc.clientId, response_type: 'code', redirect_uri: redirect, response_mode: 'query', scope: 'openid profile email User.Read', state, nonce, code_challenge: challenge, code_challenge_method: 'S256' });
      res.writeHead(302, { Location: `https://login.microsoftonline.com/${encodeURIComponent(oidc.tenant)}/oauth2/v2.0/authorize?${q}`, 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      return res.end();
    }
    if (p === '/api/auth/oidc/callback' && method === 'GET') {
      if (!rateLimit(req, 'oidc-cb', 60, 5 * 60 * 1000)) return fail(res, 429, 'Too many sign-in attempts — wait a few minutes and try again');
      if (!oidcConfigured) return fail(res, 501, 'Entra ID SSO is not configured');
      const state = url.searchParams.get('state') || ''; const code = url.searchParams.get('code') || '';
      const st = state ? db.prepare('SELECT * FROM oidc_states WHERE state = ?').get(state) : null;
      if (!st || Date.now() - st.created_at > 10 * 60000) return fail(res, 400, 'Sign-in state expired — start again');
      db.prepare('DELETE FROM oidc_states WHERE state = ?').run(state);
      if (!code) return fail(res, 400, 'Missing authorization code');
      try {
        const tokenRes = await fetchFn(`https://login.microsoftonline.com/${encodeURIComponent(oidc.tenant)}/oauth2/v2.0/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: oidc.clientId, client_secret: oidc.clientSecret, grant_type: 'authorization_code', code, redirect_uri: `${oidc.baseUrl}/api/auth/oidc/callback`, code_verifier: st.verifier }) });
        const token = await tokenRes.json();
        if (!tokenRes.ok || !token.access_token) return fail(res, 502, 'Token exchange failed');
        let claims = null;
        if (token.id_token) {
          try { claims = await verifyIdToken(token.id_token, st.nonce); } catch (e) { return fail(res, 401, 'Microsoft sign-in token was not valid — start again'); }
        } else {
          const meRes = await fetchFn('https://graph.microsoft.com/oidc/userinfo', { headers: { Authorization: `Bearer ${token.access_token}` } });
          claims = await meRes.json(); if (!meRes.ok) return fail(res, 502, 'Could not read the Microsoft profile');
        }
        const email = String(claims.email || claims.preferred_username || claims.upn || '').toLowerCase(); const nm = String(claims.name || '').toLowerCase();
        const mappedRole = oidcGroupRole(claims.groups);
        let row = email ? db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(email) : null;
        if (!row && nm) row = db.prepare('SELECT * FROM users WHERE lower(name) = ?').get(nm);
        if (!row && process.env.HELM_OIDC_AUTO_PROVISION === '1' && email) {
          const defRole = L.ROLE_DEFS[process.env.HELM_OIDC_DEFAULT_ROLE || ''] ? process.env.HELM_OIDC_DEFAULT_ROLE : 'viewer';
          let nm2 = L.clampStr(String(claims.name || email.split('@')[0]).trim() || email, 120);
          if (db.prepare('SELECT 1 AS x FROM users WHERE name = ?').get(nm2)) nm2 = L.clampStr(nm2 + ' (' + email + ')', 120);
          const id = 'p-oidc-' + sha256(email).slice(0, 12);
          db.prepare('INSERT INTO users (id, name, title, email, level, department, manager_id, role, created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(id, nm2, L.clampStr(String(claims.jobTitle || ''), 120), L.clampStr(email, 160), 'employee', L.clampStr(String(claims.department || ''), 80), null, mappedRole || defRole, nowReal());
          row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
          if (row) audit(row, 'user.provision', 'user', row.id, { via: 'oidc' });
        }
        if (!row) return fail(res, 403, 'No matching Helm account for this Microsoft identity — ask the PMO to add you');
        if (mappedRole && row.role !== mappedRole) {
          const prev = row.role; db.prepare('UPDATE users SET role = ? WHERE id = ?').run(mappedRole, row.id);
          audit(row, 'role.oidc', 'user', row.id, { from: prev, to: mappedRole });
          insertChange(row, 'role.oidc', 'user', row.id, row.name, JSON.stringify({ from: prev, to: mappedRole }));
          row.role = mappedRole;
        }
        createSession(req, res, row); audit(row, 'login.oidc', 'user', row.id, {});
        res.writeHead(302, { Location: '/', 'Cache-Control': 'no-store', ...SECURITY_HEADERS }); return res.end();
      } catch (e) { return fail(res, 502, 'Microsoft sign-in failed'); }
    }
    // everything below is the social API
    if (p === '/api/social' && method === 'GET') {
      const follows = viewer ? followsFor(viewer.id) : [];
      const allPosts = db.prepare('SELECT * FROM posts ORDER BY rowid DESC').all().map(rowToPost).filter(x => canSeePost(viewer, x, follows));
      const ids = new Set(allPosts.map(x => x.id));
      const comments = db.prepare('SELECT * FROM comments ORDER BY rowid ASC').all().map(rowToComment).filter(c => ids.has(c.postId));
      const editors = db.prepare('SELECT init_id, project_id, user_name FROM editors').all().map(r => ({ initId: r.init_id, projectId: r.project_id || '', name: r.user_name }));
      return json(res, 200, { posts: allPosts, comments, viewer: viewer ? viewer.name : null, editors });
    }
    if (p === '/api/posts' && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const body = await readJson(req);
      const gate = canCreatePost(viewer, body); if (!gate.ok) return fail(res, gate.status, gate.error);
      const id = cleanId(body.id) || ('post-' + crypto.randomBytes(8).toString('hex'));
      if (db.prepare('SELECT 1 AS x FROM posts WHERE id = ?').get(id)) return fail(res, 409, 'Post id already exists');
      const visibility = ['workspace', 'team', 'exec'].includes(body.visibility) ? body.visibility : 'workspace';
      const changes = cleanChanges(body.changes); const narrative = L.clampStr(body.narrative, 4000);
      if (!changes.length && !narrative) return fail(res, 400, 'A post needs a change or a narrative');
      const level = gate.level; const scopeName = level === 'scope' ? L.clampStr(body.scopeName, 80) : '';
      if (level === 'scope' && !scopeName) return fail(res, 400, 'A portfolio update needs a scope');
      const post = { id, initId: level === 'scope' ? null : gate.init.id, projectId: level === 'project' ? L.clampStr(body.projectId, 64) || null : null, level, kind: ['rollup', 'update'].includes(body.kind) ? body.kind : '', type: L.clampStr(body.type, 20) || 'update', scopeName, changes, narrative, summary: L.clampStr(body.summary, 600), note: L.clampStr(body.note, 600), text: L.clampStr(body.text, 600), actor: viewer.name, actorRole: viewer.title || '', actorLevel: viewer.level || '', at: L.clampStr(body.at, 30) || new Date().toISOString().slice(0, 10), visibility, tags: cleanTags(body.tags), rolls: Array.isArray(body.rolls) ? body.rolls.filter(x => typeof x === 'string' && x.length <= 64).slice(0, 30) : [] };
      insPost.run(post.id, post.initId, post.projectId, post.level, post.kind, post.type, post.scopeName, JSON.stringify(post.changes), post.narrative, post.summary, post.note, post.text, post.actor, post.actorRole, post.actorLevel, post.at, post.visibility, JSON.stringify(post.tags), JSON.stringify(post.rolls), null, nowReal());
      audit(viewer, 'post.create', 'post', id, { initId: post.initId, level, visibility });
      if (Array.isArray(post.tags)) {
        const initObj = post.initId ? seed.inits.get(post.initId) : null; const where = initObj ? ' on ' + (initObj.shortName || initObj.name) : '';
        const head = (post.narrative ? post.narrative.split(/\n/).map(x => x.trim()).filter(Boolean)[0] : '') || post.summary || (post.changes && post.changes[0] && post.changes[0].summary) || 'an update';
        for (const tagName of post.tags) {
          if (tagName === viewer.name) continue; if (!db.prepare('SELECT 1 AS x FROM users WHERE name = ?').get(tagName)) continue;
          await notifyUser(tagName, 'tag', post.initId, post.projectId, viewer.name, viewer.name + ' tagged you in an update' + where + ': ' + L.clampStr(head, 120), { postId: post.id });
        }
      }
      return json(res, 201, { post: rowToPost(db.prepare('SELECT * FROM posts WHERE id = ?').get(id)) });
    }
    m = p.match(/^\/api\/posts\/([A-Za-z0-9_-]{1,64})$/);
    if (m && method === 'PATCH') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(m[1]); if (!row) return fail(res, 404, 'Post not found');
      const post = rowToPost(row);
      if (!canManagePost(viewer, post)) return fail(res, 403, 'Only the author or an admin can edit this post');
      const body = await readJson(req);
      const changes = body.changes !== undefined ? cleanChanges(body.changes) : post.changes;
      const narrative = body.narrative !== undefined ? L.clampStr(body.narrative, 4000) : (post.narrative || '');
      const summary = body.summary !== undefined ? L.clampStr(body.summary, 600) : (post.summary || '');
      const note = body.note !== undefined ? L.clampStr(body.note, 600) : (post.note || '');
      const visibility = ['workspace', 'team', 'exec'].includes(body.visibility) ? body.visibility : post.visibility;
      const tags = body.tags !== undefined ? cleanTags(body.tags) : post.tags;
      const editedAt = L.clampStr(body.editedAt, 30) || new Date().toISOString().slice(0, 10);
      db.prepare('UPDATE posts SET changes = ?, narrative = ?, summary = ?, note = ?, visibility = ?, tags = ?, edited_at = ? WHERE id = ?').run(JSON.stringify(changes), narrative, summary, note, visibility, JSON.stringify(tags), editedAt, post.id);
      audit(viewer, 'post.edit', 'post', post.id, { visibility, tags: tags.length });
      return json(res, 200, { post: rowToPost(db.prepare('SELECT * FROM posts WHERE id = ?').get(post.id)) });
    }
    if (m && method === 'DELETE') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(m[1]); if (!row) return fail(res, 404, 'Post not found');
      if (!canManagePost(viewer, rowToPost(row))) return fail(res, 403, 'Only the author or an admin can delete this post');
      db.prepare('DELETE FROM posts WHERE id = ?').run(m[1]); db.prepare('DELETE FROM comments WHERE post_id = ?').run(m[1]);
      audit(viewer, 'post.delete', 'post', m[1], {});
      return json(res, 200, { ok: true });
    }
    m = p.match(/^\/api\/posts\/([A-Za-z0-9_-]{1,64})\/comments$/);
    if (m && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'comment.create')) return fail(res, 403, 'Your role cannot comment');
      const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(m[1]); if (!row) return fail(res, 404, 'Post not found');
      const post = rowToPost(row); if (!canSeePost(viewer, post, followsFor(viewer.id))) return fail(res, 403, 'You cannot see this post');
      const body = await readJson(req); const text = L.clampStr(body.text, 1000).trim(); if (!text) return fail(res, 400, 'Comment text is required');
      const id = cleanId(body.id) || ('c-' + crypto.randomBytes(8).toString('hex'));
      if (db.prepare('SELECT 1 AS x FROM comments WHERE id = ?').get(id)) return fail(res, 409, 'Comment id already exists');
      insComment.run(id, post.id, viewer.name, viewer.title || '', text, L.clampStr(body.at, 30) || new Date().toISOString().slice(0, 10), nowReal());
      audit(viewer, 'comment.create', 'comment', id, { postId: post.id });
      const initObj = post.initId ? seed.inits.get(post.initId) : null; const where = initObj ? ' on ' + (initObj.shortName || initObj.name) : '';
      const targets = new Map();
      if (post.actor && post.actor !== viewer.name) targets.set(post.actor, { kind: 'comment', text: viewer.name + ' commented on your update' + where + ': “' + L.clampStr(text, 120) + '”' });
      for (const nm of L.mentionedNames(text, seed.people)) { if (nm === viewer.name) continue; targets.set(nm, { kind: 'mention', text: viewer.name + ' mentioned you in a comment' + where + ': “' + L.clampStr(text, 120) + '”' }); }
      for (const [nm, t] of targets) { if (!db.prepare('SELECT 1 AS x FROM users WHERE name = ?').get(nm)) continue; await notifyUser(nm, t.kind, post.initId, post.projectId, viewer.name, t.text, { postId: post.id, commentId: id }); }
      return json(res, 201, { comment: rowToComment(db.prepare('SELECT * FROM comments WHERE id = ?').get(id)) });
    }
    m = p.match(/^\/api\/comments\/([A-Za-z0-9_-]{1,64})$/);
    if (m && method === 'DELETE') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const row = db.prepare('SELECT * FROM comments WHERE id = ?').get(m[1]); if (!row) return fail(res, 404, 'Comment not found');
      const allowed = (row.actor === viewer.name && can(viewer, 'comment.deleteOwn')) || can(viewer, 'comment.deleteAny');
      if (!allowed) return fail(res, 403, 'Only the author or an admin can delete this comment');
      db.prepare('DELETE FROM comments WHERE id = ?').run(m[1]);
      audit(viewer, 'comment.delete', 'comment', m[1], { postId: row.post_id });
      return json(res, 200, { ok: true });
    }
    if (p === '/api/me/follows' && method === 'PUT') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const body = await readJson(req);
      const ids = Array.isArray(body.initIds) ? [...new Set(body.initIds.filter(x => typeof x === 'string' && seed.inits.has(x)))].slice(0, 200) : [];
      db.exec('BEGIN'); try { db.prepare('DELETE FROM follows WHERE user_id = ?').run(viewer.id); const ins = db.prepare('INSERT OR IGNORE INTO follows (user_id, init_id) VALUES (?,?)'); for (const id of ids) ins.run(viewer.id, id); db.exec('COMMIT'); } catch (e) { try { db.exec('ROLLBACK'); } catch { /* ignore */ } return fail(res, 500, 'Could not save follows'); }
      audit(viewer, 'follows.update', 'user', viewer.id, { count: ids.length });
      return json(res, 200, { follows: ids });
    }
    if (p === '/api/audit' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'audit.view')) return fail(res, 403, 'Your role cannot view the audit log');
      const rows = db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 50').all();
      return json(res, 200, { entries: rows.map(r => ({ id: r.id, at: r.at, user: r.user_name, action: r.action, entity: r.entity, entityId: r.entity_id, detail: r.detail })) });
    }
    if (p === '/api/admin/email/smtp-config' && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can configure SMTP');
      const body = await readJson(req);
      const host = String(body.host || '').trim(); const port = Number(body.port || 587); const user = String(body.user || '').trim();
      const pass = String(body.pass || '').trim(); const from = String(body.from || '').trim(); const secure = !!body.secure;
      if (!host || host.length > 200 || !/^[A-Za-z0-9.-]+$/.test(host)) return fail(res, 400, 'Enter a valid SMTP host (for Gmail: smtp.gmail.com)');
      if (!Number.isInteger(port) || port < 1 || port > 65535) return fail(res, 400, 'Port must be between 1 and 65535');
      if (user.length > 200 || from.length > 240) return fail(res, 400, 'User or From is too long');
      if (pass && pass.length > 200) return fail(res, 400, 'Password is too long');
      if (from && /[\r\n<>]/.test(from.replace(/^.*</, '').replace(/>.*$/, ''))) return fail(res, 400, 'From must be a plain address or Name <address>');
      try {
        writeEnvFileValue(envFile, 'HELM_SMTP_HOST', host); writeEnvFileValue(envFile, 'HELM_SMTP_PORT', String(port));
        writeEnvFileValue(envFile, 'HELM_SMTP_SECURE', secure || port === 465 ? '1' : '0');
        writeEnvFileValue(envFile, 'HELM_SMTP_USER', user);
        if (pass) writeEnvFileValue(envFile, 'HELM_SMTP_PASS', pass.replace(/\s+/g, ''));
        if (from) writeEnvFileValue(envFile, 'HELM_EMAIL_FROM', from);
      } catch { return fail(res, 500, 'Could not save SMTP settings to secrets/helm.env'); }
      process.env.HELM_SMTP_HOST = host; process.env.HELM_SMTP_PORT = String(port);
      process.env.HELM_SMTP_SECURE = secure || port === 465 ? '1' : '0'; process.env.HELM_SMTP_USER = user;
      if (pass) process.env.HELM_SMTP_PASS = pass.replace(/\s+/g, '');
      if (from) process.env.HELM_EMAIL_FROM = from;
      audit(viewer, 'email.smtp_config', 'settings', 'smtp', { host, port, userSet: !!user, passSet: !!(process.env.HELM_SMTP_PASS) });
      return json(res, 200, { ok: true, transport: emailTransportName(), passSet: !!process.env.HELM_SMTP_PASS });
    }
    if (p === '/api/email-outbox' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can view email delivery');
      const rows = db.prepare('SELECT * FROM email_outbox ORDER BY id DESC LIMIT 50').all().map(r => ({ id: r.id, toName: r.to_name, toEmail: r.to_email, subject: r.subject, body: r.body, kind: r.kind, status: r.status, error: r.error, createdAt: r.created_at, sentAt: r.sent_at }));
      return json(res, 200, { entries: rows, transport: emailTransportName(), smtp: { host: process.env.HELM_SMTP_HOST || '', port: process.env.HELM_SMTP_PORT || '587', secure: process.env.HELM_SMTP_SECURE === '1', user: process.env.HELM_SMTP_USER || '', passSet: !!process.env.HELM_SMTP_PASS, from: process.env.HELM_EMAIL_FROM || '' } });
    }
    m = p.match(/^\/api\/email-outbox\/(\d{1,12})\/retry$/);
    if (m && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can retry email');
      const row = db.prepare('SELECT * FROM email_outbox WHERE id = ?').get(Number(m[1])); if (!row) return fail(res, 404, 'Email not found');
      const eres = await deliverEmail({ toName: row.to_name, toEmail: row.to_email, subject: row.subject, text: row.body, kind: row.kind });
      db.prepare('UPDATE email_outbox SET status = ?, error = ?, sent_at = ? WHERE id = ?').run(eres.status, L.clampStr(eres.error || '', 300), eres.ok ? nowReal() : null, row.id);
      return json(res, 200, { ok: eres.ok, status: eres.status, error: eres.error || '' });
    }
    if (p === '/api/admin/email-test' && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can send test email');
      if (!viewer.email) return fail(res, 400, 'Your account has no email address');
      const er = await sendEmail({ toName: viewer.name, toEmail: viewer.email, subject: 'Helm test email', text: 'This is a test email from Helm for ' + viewer.name + '. If you received it, email delivery is configured.', kind: 'test' });
      return json(res, 200, { ok: er.status === 'sent', status: er.status, error: er.error || '' });
    }
    if (p === '/api/admin/digest' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can view digest settings');
      return json(res, 200, { settings: digestSettings(), transport: emailTransportName() });
    }
    if (p === '/api/admin/digest' && method === 'PATCH') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can change digest settings');
      const body = await readJson(req); const cur = digestSettings();
      const enabled = typeof body.enabled === 'boolean' ? body.enabled : cur.enabled;
      const cadence = body.cadence === 'daily' || body.cadence === 'weekly' ? body.cadence : cur.cadence;
      const day = Number.isInteger(body.day) && body.day >= 0 && body.day <= 6 ? body.day : cur.day;
      const hour = Number.isInteger(body.hour) && body.hour >= 0 && body.hour <= 23 ? body.hour : cur.hour;
      db.prepare("INSERT INTO digest_settings (id, enabled, cadence, day, hour, last_sent_at) VALUES (1, ?, ?, ?, ?, '') ON CONFLICT(id) DO UPDATE SET enabled = excluded.enabled, cadence = excluded.cadence, day = excluded.day, hour = excluded.hour").run(enabled ? 1 : 0, cadence, day, hour);
      audit(viewer, 'digest.settings', 'settings', 'digest', { enabled, cadence, day, hour });
      return json(res, 200, { settings: digestSettings(), transport: emailTransportName() });
    }
    if (p === '/api/admin/digest/test' && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can send a digest');
      if (!viewer.email) return fail(res, 400, 'Your account has no email address');
      const r = await sendDigestTo(viewer, { force: true });
      return json(res, 200, { ok: r.status === 'sent', status: r.status || '', error: r.error || '' });
    }
    if (p === '/api/admin/digest/run' && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can send the digest');
      const results = await runDigestForAll();
      audit(viewer, 'digest.run', 'settings', 'digest', results);
      return json(res, 200, { ok: true, results });
    }    if (p === '/api/admin/gmail/config' && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can configure Gmail');
      const body = await readJson(req); const cid = String(body.clientId || '').trim(); const csec = String(body.clientSecret || '').trim();
      if (!cid || !csec) return fail(res, 400, 'Client ID and Client Secret are both required');
      if (cid.length > 200 || csec.length > 200 || !/^[A-Za-z0-9._-]+$/.test(cid) || !/^[A-Za-z0-9._-]+$/.test(csec)) return fail(res, 400, 'That does not look like a Google client ID and secret');
      try { writeEnvFileValue(envFile, 'HELM_GMAIL_CLIENT_ID', cid); writeEnvFileValue(envFile, 'HELM_GMAIL_CLIENT_SECRET', csec); } catch { return fail(res, 500, 'Could not save the Gmail connection to secrets/helm.env'); }
      process.env.HELM_GMAIL_CLIENT_ID = cid; process.env.HELM_GMAIL_CLIENT_SECRET = csec;
      audit(viewer, 'gmail.config', 'settings', 'gmail', { clientIdSet: true });
      return json(res, 200, { ok: true, configured: true });
    }
    if (p === '/api/admin/gmail/status' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can view Gmail settings');
      const row = gmailAuthRow(); const g = gmailClient();
      return json(res, 200, { configured: gmailOAuthConfigured(), connected: !!(row && row.refresh_token), email: (row && row.email) || '', sender: g.sender || (row && row.email) || '', redirectUri: gmailRedirectUri(req), clientIdSet: !!g.clientId, clientSecretSet: !!g.clientSecret });
    }
    if (p === '/api/admin/gmail/connect' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can connect Gmail');
      if (!gmailOAuthConfigured()) return fail(res, 501, 'Gmail OAuth is not configured. Set HELM_GMAIL_CLIENT_ID and HELM_GMAIL_CLIENT_SECRET in secrets/helm.env, restart, then try again.');
      if (!rateLimit(req, 'gmail-connect', 20, 5 * 60 * 1000)) return fail(res, 429, 'Too many attempts — wait a few minutes');
      const state = crypto.randomBytes(16).toString('hex');
      db.prepare('DELETE FROM gmail_states WHERE created_at < ?').run(Date.now() - 10 * 60000);
      db.prepare('INSERT INTO gmail_states (state, created_at) VALUES (?,?)').run(state, Date.now());
      const g = gmailClient();
      const q = new URLSearchParams({ client_id: g.clientId, redirect_uri: gmailRedirectUri(req), response_type: 'code', scope: 'https://www.googleapis.com/auth/gmail.send openid email', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state });
      res.writeHead(302, { Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q.toString(), 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      return res.end();
    }
    if (p === '/api/admin/gmail/callback' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can connect Gmail');
      if (!gmailOAuthConfigured()) return fail(res, 501, 'Gmail OAuth is not configured');
      const state = url.searchParams.get('state') || ''; const code = url.searchParams.get('code') || '';
      const st = state ? db.prepare('SELECT * FROM gmail_states WHERE state = ?').get(state) : null;
      if (!st || Date.now() - st.created_at > 10 * 60000) return fail(res, 400, 'Gmail sign-in state expired — start again');
      db.prepare('DELETE FROM gmail_states WHERE state = ?').run(state);
      if (url.searchParams.get('error')) return fail(res, 400, 'Google sign-in was cancelled or refused');
      if (!code) return fail(res, 400, 'Missing Google authorization code');
      try {
        const g = gmailClient();
        const tokenRes = await fetchFn('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: g.clientId, client_secret: g.clientSecret, code, redirect_uri: gmailRedirectUri(req), grant_type: 'authorization_code' }) });
        const tok = await tokenRes.json().catch(() => ({}));
        if (!tokenRes.ok || !tok.refresh_token) return fail(res, 502, 'Google did not return a refresh token — try Connect Gmail again and approve access');
        let email = '';
        try { const ui = await fetchFn('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + tok.access_token } }); const uj = await ui.json().catch(() => ({})); email = String(uj.email || '').toLowerCase(); } catch { /* ignore */ }
        db.prepare('INSERT INTO gmail_auth (id, refresh_token, email, connected_at) VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET refresh_token = excluded.refresh_token, email = excluded.email, connected_at = excluded.connected_at').run(tok.refresh_token, email, nowReal());
        audit(viewer, 'gmail.connect', 'settings', 'gmail', { email });
        res.writeHead(302, { Location: '/#/settings/security?gmail=connected', 'Cache-Control': 'no-store', ...SECURITY_HEADERS }); return res.end();
      } catch (e) { return fail(res, 502, 'Gmail sign-in failed'); }
    }
    if (p === '/api/admin/gmail/disconnect' && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can disconnect Gmail');
      db.prepare('DELETE FROM gmail_auth WHERE id = 1').run();
      audit(viewer, 'gmail.disconnect', 'settings', 'gmail', {});
      return json(res, 200, { ok: true });
    }
    if (p === '/api/admin/security' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can view security settings');
      const host = req.headers.host || (HOST + ':' + PORT);
      const base = oidc.baseUrl || ('http://' + host);
      return json(res, 200, {
        oidcConfigured, devLoginEnabled, tenantSet: !!oidc.tenant, clientIdSet: !!oidc.clientId, clientSecretSet: !!oidc.clientSecret, baseUrlSet: !!oidc.baseUrl,
        redirectUri: base + '/api/auth/oidc/callback',
        env: ['ENTRA_TENANT_ID', 'ENTRA_CLIENT_ID', 'ENTRA_CLIENT_SECRET', 'HELM_BASE_URL', 'HELM_DEV_LOGIN', 'HELM_OIDC_GROUP_ROLES', 'HELM_OIDC_AUTO_PROVISION', 'HELM_OIDC_DEFAULT_ROLE'],
        oidcGroupMap: !!process.env.HELM_OIDC_GROUP_ROLES, oidcAutoProvision: process.env.HELM_OIDC_AUTO_PROVISION === '1', smtpUserSet: !!process.env.HELM_SMTP_USER, smtpPassSet: !!process.env.HELM_SMTP_PASS, smtpHost: process.env.HELM_SMTP_HOST || '', gmailOAuthConfigured: gmailOAuthConfigured(), gmailConnected: !!(gmailAuthRow() && gmailAuthRow().refresh_token), gmailEmail: (gmailAuthRow() && gmailAuthRow().email) || '',
        emailTransport: emailTransportName(), graphConfigured, graphSenderSet: !!graphMail.sender, smtpStartTls: true,
        emailEnv: ['HELM_MSGRAPH_SENDER (Entra app with Mail.Send)', 'HELM_SMTP_HOST', 'HELM_SMTP_PORT', 'HELM_SMTP_SECURE', 'HELM_SMTP_USER', 'HELM_SMTP_PASS', 'HELM_EMAIL_FROM', 'HELM_EMAIL_WEBHOOK'],
        sessionDays: SESSION_DAYS, rateLimit: 'auth endpoints limited per IP',
      });
    }
    if (p === '/api/admin/security' && method === 'PATCH') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.admin')) return fail(res, 403, 'Only an Admin can change security settings');
      const body = await readJson(req);
      if (typeof body.devLogin === 'boolean') {
        if (!body.devLogin && !oidcConfigured && !body.force) return fail(res, 409, 'Microsoft SSO is not configured yet — turning off demo sign-in would lock everyone out. Configure ENTRA_* first or pass force.');
        devLoginEnabled = body.devLogin;
        db.prepare('INSERT INTO security_settings (id, dev_login) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET dev_login = excluded.dev_login').run(devLoginEnabled ? 1 : 0);
        audit(viewer, 'security.devlogin', 'workspace', 'security', { devLoginEnabled });
        insertChange(viewer, 'security.devlogin', 'workspace', 'security', 'Security', 'Demo sign-in ' + (devLoginEnabled ? 'enabled' : 'disabled'));
      }
      return json(res, 200, { ok: true, devLoginEnabled });
    }
    if (p === '/api/workspace-settings' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      const row = db.prepare('SELECT * FROM workspace_settings WHERE id = 1').get();
      return json(res, 200, { config: row && row.config ? JSON.parse(row.config) : null, brand: row && row.brand ? JSON.parse(row.brand) : null, updatedAt: row ? row.updated_at || '' : '', updatedBy: row ? row.updated_by || '' : '' });
    }
    if (p === '/api/workspace-settings' && method === 'PUT') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.manage')) return fail(res, 403, 'Only an Admin or Sub Admin can change workspace settings');
      const body = await readJson(req);
      const row = db.prepare('SELECT * FROM workspace_settings WHERE id = 1').get();
      const prevCfg = row && row.config ? JSON.parse(row.config) : null; const prevBrand = row && row.brand ? JSON.parse(row.brand) : null;
      const config = body.config !== undefined ? L.sanitizeWorkspaceConfig(body.config) : prevCfg;
      const brand = body.brand !== undefined ? L.sanitizeBrandSettings(body.brand) : prevBrand;
      const at = nowReal();
      db.prepare('INSERT INTO workspace_settings (id, config, brand, updated_at, updated_by) VALUES (1,?,?,?,?) ON CONFLICT(id) DO UPDATE SET config = excluded.config, brand = excluded.brand, updated_at = excluded.updated_at, updated_by = excluded.updated_by').run(config ? JSON.stringify(config) : null, brand ? JSON.stringify(brand) : null, at, viewer.name);
      audit(viewer, 'workspace.settings', 'workspace', 'settings', { config: body.config !== undefined, brand: body.brand !== undefined });
      insertChange(viewer, 'settings.save', 'workspace', 'settings', 'Workspace settings', (body.config !== undefined ? 'config' : '') + (body.config !== undefined && body.brand !== undefined ? ' + ' : '') + (body.brand !== undefined ? 'brand' : '') + ' updated');
      return json(res, 200, { ok: true, config, brand, updatedAt: at, updatedBy: viewer.name });
    }
    if (p === '/api/me/preferences' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      const row = db.prepare('SELECT * FROM user_prefs WHERE user_name = ?').get(viewer.name);
      return json(res, 200, { prefs: row && row.prefs ? JSON.parse(row.prefs) : null });
    }
    if (p === '/api/me/preferences' && method === 'PUT') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const body = await readJson(req);
      const prefs = L.sanitizeUserPrefs(body.prefs);
      db.prepare('INSERT INTO user_prefs (user_name, prefs, updated_at) VALUES (?,?,?) ON CONFLICT(user_name) DO UPDATE SET prefs = excluded.prefs, updated_at = excluded.updated_at').run(viewer.name, JSON.stringify(prefs), nowReal());
      return json(res, 200, { ok: true, prefs });
    }
    if (p === '/api/directory/privacy' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      const out = {};
      for (const r of db.prepare('SELECT user_name, prefs FROM user_prefs').all()) { try { const p = L.sanitizeUserPrefs(JSON.parse(r.prefs)); out[r.user_name] = { directoryVisible: p.directoryVisible, showEmail: p.showEmail }; } catch { /* ignore */ } }
      return json(res, 200, { privacy: out });
    }
    if (p === '/api/avatars' && method === 'GET') return json(res, 200, { avatars: avatarMap() });
    if (p === '/api/me/avatar' && method === 'PUT') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const body = await readJson(req); const raw = body && body.dataUrl;
      if (raw) {
        const v = cleanAvatar(raw); if (!v) return fail(res, 400, 'Use a small PNG, JPEG or WebP image');
        db.prepare('INSERT INTO avatars (user_name, data_url, updated_at) VALUES (?,?,?) ON CONFLICT(user_name) DO UPDATE SET data_url = excluded.data_url, updated_at = excluded.updated_at').run(viewer.name, v, nowReal());
        audit(viewer, 'avatar.update', 'user', viewer.id, { size: v.length });
        return json(res, 200, { ok: true, avatar: v });
      }
      db.prepare('DELETE FROM avatars WHERE user_name = ?').run(viewer.name);
      audit(viewer, 'avatar.remove', 'user', viewer.id, {});
      return json(res, 200, { ok: true, avatar: '' });
    }
    if (p === '/api/directory' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      const pu = permsUser(viewer); const rl = L.roleOf(pu);
      const canSeePrivate = rl === 'admin' || rl === 'subadmin' || rl === 'pmo';
      const prefMap = new Map();
      for (const r of db.prepare('SELECT user_name, prefs FROM user_prefs').all()) { try { prefMap.set(r.user_name, L.sanitizeUserPrefs(JSON.parse(r.prefs))); } catch { /* ignore */ } }
      const roleMap = new Map(db.prepare('SELECT id, role FROM users').all().map(r => [r.id, r.role])); const am = avatarMap();
      const people = seed.people.map(pp => {
        const pref = prefMap.get(pp.name) || L.DEFAULT_USER_PREFS;
        const emailVisible = pp.name === viewer.name || canSeePrivate || pref.showEmail !== false;
        const copy = { ...pp, email: emailVisible ? (pp.email || '') : '', emailHidden: !emailVisible, avatar: am[pp.name] || '' };
        const rv = roleMap.get(pp.id); if (rv) copy.accessRole = rv;
        return copy;
      });
      const seedNames = new Set(seed.people.map(p => p.name));
      for (const u of db.prepare('SELECT * FROM users').all()) { if (seedNames.has(u.name)) continue; people.push({ id: u.id, name: u.name, title: u.title || '', email: canSeePrivate || u.name === viewer.name ? (u.email || '') : '', level: u.level || 'employee', department: u.department || '', managerId: u.manager_id || null, accessRole: u.role || '', avatar: am[u.name] || '', custom: true }); }
      return json(res, 200, { people });
    }
    if (p === '/api/portfolio/versions' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'audit.view')) return fail(res, 403, 'Your role cannot view portfolio versions');
      const rows = db.prepare('SELECT id, at, user_name, summary FROM workspace_versions ORDER BY id DESC LIMIT 30').all();
      return json(res, 200, { versions: rows.map(r => ({ id: r.id, at: r.at, user: r.user_name || '', summary: r.summary || '' })) });
    }
    m = p.match(/^\/api\/portfolio\/versions\/(\d{1,12})$/);
    if (m && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'audit.view')) return fail(res, 403, 'Your role cannot view portfolio versions');
      const row = db.prepare('SELECT * FROM workspace_versions WHERE id = ?').get(Number(m[1])); if (!row) return fail(res, 404, 'Version not found');
      let data = null, plans = null; try { data = JSON.parse(row.data); plans = JSON.parse(row.plans); } catch { /* ignore */ }
      return json(res, 200, { version: { id: row.id, at: row.at, user: row.user_name || '', summary: row.summary || '', data, plans } });
    }
    m = p.match(/^\/api\/portfolio\/versions\/(\d{1,12})\/restore$/);
    if (m && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'settings.manage')) return fail(res, 403, 'Only an Admin or Sub Admin can restore a portfolio version');
      const row = db.prepare('SELECT * FROM workspace_versions WHERE id = ?').get(Number(m[1])); if (!row) return fail(res, 404, 'Version not found');
      let data = null, plans = null; try { data = JSON.parse(row.data); plans = L.sanitizePlans(JSON.parse(row.plans)); } catch { /* ignore */ }
      if (!data || !Array.isArray(data.initiatives)) return fail(res, 400, 'That version cannot be restored');
      doc.data = data; doc.plans = plans;
      saveDoc(viewer.name);
      recordVersion('Restored version #' + row.id + (row.summary ? ' — ' + row.summary : ''));
      seed.inits = new Map(doc.data.initiatives.map(i => [i.id, i]));
      audit(viewer, 'portfolio.restore', 'workspace', 'workspace', { version: row.id });
      insertChange(viewer, 'portfolio.restore', 'workspace', 'workspace', 'Portfolio', 'Restored version #' + row.id + (row.summary ? ' — ' + row.summary : ''));
      return json(res, 200, { ok: true, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy || '' });
    }
        if (p === '/api/snapshots' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'brief.view')) return fail(res, 403, 'Your role cannot view snapshot links');
      const rows = db.prepare('SELECT id, at, created_by, title, expires_at, revoked_at, payload FROM snapshots ORDER BY at DESC LIMIT 50').all();
      const now = Date.now();
      return json(res, 200, { snapshots: rows.map(r => {
        let group = 'all', asOf = '';
        try { const p = JSON.parse(r.payload || '{}'); group = p.group || 'all'; asOf = p.asOf || ''; } catch { /* ignore */ }
        const expired = !!(r.expires_at && Date.parse(r.expires_at) < now);
        return { id: r.id, at: r.at, createdBy: r.created_by || '', title: r.title || '', group, asOf, expiresAt: r.expires_at || '', revokedAt: r.revoked_at || '', active: !r.revoked_at && !expired, url: '/#/snapshot/' + r.id };
      }) });
    }
    if (p === '/api/snapshots' && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'brief.view')) return fail(res, 403, 'Your role cannot create a brief snapshot');
      const body = await readJson(req);
      const ws = db.prepare('SELECT * FROM workspace_settings WHERE id = 1').get();
      let config = L.DEFAULT_WORKSPACE_CONFIG, brand = L.DEFAULT_BRAND_SETTINGS;
      try { if (ws && ws.config) config = L.sanitizeWorkspaceConfig(JSON.parse(ws.config)); if (ws && ws.brand) brand = L.sanitizeBrandSettings(JSON.parse(ws.brand)); } catch { /* ignore */ }
      const payload = { data: doc.data, plans: doc.plans, config, brand, group: L.clampStr(body.group, 60) || 'all', asOf: doc.data.meta && doc.data.meta.asOf };
      const id = crypto.randomBytes(8).toString('hex'); const at = nowReal();
      const ttlDays = body.ttlDays === 0 ? 0 : (Number.isInteger(body.ttlDays) && body.ttlDays >= 1 && body.ttlDays <= 365) ? body.ttlDays : 30;
      const expiresAt = ttlDays ? new Date(Date.now() + ttlDays * 86400000).toISOString() : '';
      const title = 'Brief snapshot · ' + (doc.data.meta && doc.data.meta.company || 'Helm');
      db.prepare('INSERT INTO snapshots (id, at, created_by, title, payload, expires_at, revoked_at) VALUES (?,?,?,?,?,?,?)').run(id, at, viewer.name, title, JSON.stringify(payload), expiresAt, '');
      audit(viewer, 'snapshot.create', 'snapshot', id, { group: payload.group, ttlDays });
      return json(res, 201, { id, at, createdBy: viewer.name, expiresAt, ttlDays, url: '/#/snapshot/' + id });
    }
    m = p.match(/^\/api\/snapshots\/([a-f0-9]{8,32})\/revoke$/);
    if (m && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const row = db.prepare('SELECT * FROM snapshots WHERE id = ?').get(m[1]); if (!row) return fail(res, 404, 'Snapshot not found');
      if (row.created_by !== viewer.name && !can(viewer, 'settings.manage')) return fail(res, 403, 'Only the person who created this link or an Admin can revoke it');
      if (!row.revoked_at) { db.prepare('UPDATE snapshots SET revoked_at = ? WHERE id = ?').run(nowReal(), row.id); audit(viewer, 'snapshot.revoke', 'snapshot', row.id, {}); }
      return json(res, 200, { ok: true, id: row.id, revokedAt: db.prepare('SELECT revoked_at FROM snapshots WHERE id = ?').get(row.id).revoked_at });
    }
    m = p.match(/^\/api\/snapshot\/([a-f0-9]{8,32})$/);
    if (m && method === 'GET') {
      const row = db.prepare('SELECT * FROM snapshots WHERE id = ?').get(m[1]); if (!row) return fail(res, 404, 'Snapshot not found');
      if (row.revoked_at) return fail(res, 410, 'This snapshot link was revoked');
      if (row.expires_at && Date.parse(row.expires_at) < Date.now()) return fail(res, 410, 'This snapshot link has expired');
      let payload = null; try { payload = JSON.parse(row.payload); } catch { /* ignore */ }
      return json(res, 200, { id: row.id, at: row.at, createdBy: row.created_by || '', title: row.title || 'Brief snapshot', expiresAt: row.expires_at || '', payload });
    }
    if (p === '/api/portfolio' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'portfolio.view')) return fail(res, 403, 'Your role cannot view the portfolio');
      return json(res, 200, { data: doc.data, plans: doc.plans, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy || '' });
    }
    if (p === '/api/portfolio' && method === 'PUT') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const body = await readJson(req, 2 * 1024 * 1024);
      const raw = body && body.data;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Array.isArray(raw.initiatives) || raw.initiatives.length > 2000) return fail(res, 400, 'Invalid portfolio payload');
      if (!raw.initiatives.every(i => i && typeof i === 'object' && typeof i.id === 'string' && typeof i.name === 'string' && Array.isArray(i.results) && Array.isArray(i.projects))) return fail(res, 400, 'Invalid initiative in portfolio payload');
      const data = {
        initiatives: raw.initiatives,
        archived: Array.isArray(raw.archived) ? raw.archived.slice(0, 2000) : [],
        portfolios: Array.isArray(raw.portfolios) ? raw.portfolios.slice(0, 200) : [],
        meta: raw.meta && typeof raw.meta === 'object' && !Array.isArray(raw.meta) ? raw.meta : {},
        decisionLog: Array.isArray(raw.decisionLog) ? raw.decisionLog.slice(0, 500) : [],
        demoPlans: raw.demoPlans && typeof raw.demoPlans === 'object' && !Array.isArray(raw.demoPlans) ? raw.demoPlans : {},
        groups: Array.isArray(raw.groups) ? raw.groups : [],
        kudos: Array.isArray(raw.kudos) ? raw.kudos.slice(0, 1000).filter(k => k && typeof k === 'object' && typeof k.id === 'string' && typeof k.title === 'string').map(k => ({
          id: k.id.slice(0, 40), initId: typeof k.initId === 'string' ? k.initId.slice(0, 40) : '', projectId: typeof k.projectId === 'string' ? k.projectId.slice(0, 60) : '',
          kind: typeof k.kind === 'string' ? k.kind.slice(0, 30) : '', date: typeof k.date === 'string' ? k.date.slice(0, 10) : '',
          title: k.title.slice(0, 140), why: typeof k.why === 'string' ? k.why.slice(0, 900) : '', impact: typeof k.impact === 'string' ? k.impact.slice(0, 240) : '',
          people: Array.isArray(k.people) ? k.people.filter(x => typeof x === 'string').slice(0, 12).map(x => x.slice(0, 80)) : [],
          evidenceUrl: typeof k.evidenceUrl === 'string' && /^https?:\/\//i.test(k.evidenceUrl) ? k.evidenceUrl.slice(0, 400) : '',
          createdBy: typeof k.createdBy === 'string' ? k.createdBy.slice(0, 80) : '',
        })) : [],
      };
      if (body.baseUpdatedAt && doc.updatedAt && body.baseUpdatedAt !== doc.updatedAt) return fail(res, 409, 'The portfolio changed since you loaded it. Reloading the latest version.');
      const plans = L.sanitizePlans(body.plans || {});
      const next = { data, plans };
      const denied = authorizePortfolio(viewer, doc, next);
      if (denied) return fail(res, denied.status, denied.error);
      const prevDocRef = { data: doc.data, plans: doc.plans };
      if (stable(prevDocRef.data) === stable(data) && stable(prevDocRef.plans) === stable(plans)) return json(res, 200, { ok: true, unchanged: true, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy || '' });
      const changeSummary = summarizeDocChange(prevDocRef, data, plans);
      doc.data = data; doc.plans = plans;
      saveDoc(viewer.name);
      recordVersion(changeSummary);
      seed.inits = new Map(doc.data.initiatives.map(i => [i.id, i]));
      audit(viewer, 'portfolio.save', 'workspace', 'workspace', { initiatives: data.initiatives.length, plans: Object.keys(plans).length });
      insertChange(viewer, 'portfolio.save', 'workspace', 'workspace', 'Portfolio', changeSummary);
      return json(res, 200, { ok: true, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy || '' });
    }
    if (p === '/api/notifications' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      const rows = db.prepare('SELECT * FROM notifications WHERE user_name = ? ORDER BY id DESC LIMIT 100').all(viewer.name);
      return json(res, 200, { notifications: rows.map(rowToNote) });
    }
    m = p.match(/^\/api\/notifications\/(\d{1,12})\/read$/);
    if (m && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const row = db.prepare('SELECT * FROM notifications WHERE id = ?').get(Number(m[1]));
      if (!row) return fail(res, 404, 'Notification not found');
      if (row.user_name !== viewer.name) return fail(res, 403, 'You can only mark your own notifications read');
      if (!row.read_at) db.prepare('UPDATE notifications SET read_at = ? WHERE id = ?').run(nowReal(), row.id);
      return json(res, 200, { ok: true, notification: rowToNote(db.prepare('SELECT * FROM notifications WHERE id = ?').get(row.id)) });
    }
    if (p === '/api/changes' && method === 'GET') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!can(viewer, 'portfolio.view')) return fail(res, 403, 'Your role cannot view change history');
      const entityId = url.searchParams.get('entityId') || '';
      const rows = entityId ? db.prepare('SELECT * FROM change_log WHERE entity_id = ? ORDER BY id DESC LIMIT 500').all(L.clampStr(entityId, 64)) : db.prepare('SELECT * FROM change_log ORDER BY id DESC LIMIT 500').all();
      return json(res, 200, { entries: rows.map(rowToChange) });
    }
    if (p === '/api/changes' && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const body = await readJson(req);
      const action = L.clampStr(body.action, 60); if (!action) return fail(res, 400, 'A change needs an action');
      const entry = insertChange(viewer, action, L.clampStr(body.entity, 40), L.clampStr(body.entityId, 64), L.clampStr(body.entityName, 160), typeof body.detail === 'string' ? L.clampStr(body.detail, 600) : '');
      return json(res, 201, { entry });
    }
    m = p.match(/^\/api\/initiatives\/([A-Za-z0-9_-]{1,64})\/editors$/);
    if (m && method === 'POST') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      const init = seed.inits.get(m[1]); if (!init) return fail(res, 404, 'Initiative not found');
      const body = await readJson(req);
      const name = L.clampStr(body.name, 120); if (!name) return fail(res, 400, 'Name a person to grant edit access');
      const projectId = L.clampStr(body.projectId, 64) || '';
      const target = db.prepare('SELECT id, name FROM users WHERE name = ?').get(name); if (!target) return fail(res, 404, 'No such person in the directory');
      const pu = permsUser(viewer);
      const pr = projectId ? (init.projects || []).find(x => x.id === projectId) : null;
      if (projectId && !pr) return fail(res, 400, 'Unknown project');
      const allowed = pr ? L.canGrantProjectEdit(init, pr, pu) : L.canGrantEdit(init, pu);
      if (!allowed) return fail(res, 403, 'Only the owner, project lead or an admin can change edit access');
      const grant = body.grant === true;
      if (grant) db.prepare('INSERT OR IGNORE INTO editors (init_id, project_id, user_name, granted_by, granted_at) VALUES (?,?,?,?,?)').run(init.id, projectId, name, viewer.name, nowReal());
      else db.prepare('DELETE FROM editors WHERE init_id = ? AND project_id = ? AND user_name = ?').run(init.id, projectId, name);
      if (pr) { pr.editors = Array.isArray(pr.editors) ? pr.editors : []; if (grant) { if (!pr.editors.includes(name)) pr.editors.push(name); } else pr.editors = pr.editors.filter(n => n !== name); }
      else { init.editors = Array.isArray(init.editors) ? init.editors : []; if (grant) { if (!init.editors.includes(name)) init.editors.push(name); } else init.editors = init.editors.filter(n => n !== name); }
      saveDoc(viewer.name);
      insertChange(viewer, grant ? 'edit.grant' : 'edit.revoke', 'access', init.id, init.shortName || init.name || init.id, (grant ? 'Gave' : 'Removed') + ' edit access ' + (pr ? 'on project ' + pr.name : 'on the initiative') + ': ' + name);
      audit(viewer, grant ? 'editors.grant' : 'editors.revoke', 'initiative', init.id, { name, projectId });
      let notification = null;
      if (body.notify === true) {
        const where = (pr ? 'on project “' + pr.name + '” in ' : 'on ') + (init.name || init.shortName || 'an initiative');
        const txt = grant ? viewer.name + ' gave you edit access ' + where : viewer.name + ' removed your edit access ' + where;
        notification = await notifyUser(name, grant ? 'edit.grant' : 'edit.revoke', init.id, projectId, viewer.name, txt);
        audit(viewer, 'notify.access', 'user', target.id, { kind: grant ? 'edit.grant' : 'edit.revoke', emailed: true });
      }
      return json(res, 200, { ok: true, initId: init.id, projectId, name, grant, notification, updatedAt: doc.updatedAt });
    }
    m = p.match(/^\/api\/admin\/users\/([A-Za-z0-9_-]{1,64})$/);
    if (m && method === 'PATCH') {
      if (!viewer) return fail(res, 401, 'Sign in first');
      if (!sameOrigin(req)) return fail(res, 403, 'Cross-origin request refused');
      if (!can(viewer, 'people.manage')) return fail(res, 403, 'Only admins can change roles');
      const target = db.prepare('SELECT * FROM users WHERE id = ?').get(m[1]); if (!target) return fail(res, 404, 'Person not found');
      const body = await readJson(req); const role = body.role;
      if (!L.ROLE_LIST.some(r => r.key === role)) return fail(res, 400, 'Unknown role');
      const fromRole = L.roleOf(permsUser(target));
      if ((role === 'creator' || fromRole === 'creator') && L.roleOf(permsUser(viewer)) !== 'creator') return fail(res, 403, 'Only a Creator can grant or change the Creator role');
      if (fromRole === 'creator' && role !== 'creator') {
        const creators = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'creator'").get().n;
        if (creators <= 1) return fail(res, 409, 'Keep at least one Creator account');
      }
      if ((fromRole === 'admin' || fromRole === 'creator') && role !== 'admin' && role !== 'creator') {
        const admins = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('admin', 'creator')").get().n;
        if (admins <= 1) return fail(res, 409, 'Keep at least one Admin or Creator account');
      }
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, target.id);
      audit(viewer, 'user.role', 'user', target.id, { from: fromRole, to: role });
      insertChange(viewer, 'role.change', 'user', target.id, target.name, JSON.stringify({ from: fromRole, to: role }));
      return json(res, 200, { user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(target.id)) });
    }
    return fail(res, 404, 'Unknown API endpoint');
  }

  // ---- HTTP handler: API first, then allow-listed static files ----
  const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD' && method !== 'POST' && method !== 'PATCH' && method !== 'PUT' && method !== 'DELETE') { res.writeHead(405, { 'Content-Type': 'text/plain', Allow: 'GET, HEAD, POST, PATCH, PUT, DELETE', ...SECURITY_HEADERS }); res.end('Method not allowed'); return; }
    const rawUrl = req.url || '/';
    if (rawUrl.length > MAX_URL) { res.writeHead(414, { 'Content-Type': 'text/plain', ...SECURITY_HEADERS }); res.end('URI too long'); return; }
    let url; try { url = new URL(rawUrl, `http://${HOST}:${PORT}`); } catch { res.writeHead(400, { 'Content-Type': 'text/plain', ...SECURITY_HEADERS }); res.end('Bad request'); return; }
    if (url.pathname === '/health' || url.pathname === '/whoami') {
      const body = JSON.stringify({ app: 'helm-prototype', port: PORT, ok: true });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', ...SECURITY_HEADERS }); res.end(body); return;
    }
    if (url.pathname.startsWith('/api/')) {
      const apiMethods = ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'];
      if (!apiMethods.includes(method)) { fail(res, 405, 'Method not allowed'); return; }
      try {
        const viewer = userBySession(req);
        await handleApi(req, res, url, method === 'HEAD' ? 'GET' : method, viewer);
      } catch (e) {
        if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : 'Server error');
        else { try { res.end(); } catch { /* ignore */ } }
      }
      return;
    }
    if (method !== 'GET' && method !== 'HEAD') { res.writeHead(405, { 'Content-Type': 'text/plain', Allow: 'GET, HEAD', ...SECURITY_HEADERS }); res.end('Method not allowed'); return; }
    let rel; try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400, { 'Content-Type': 'text/plain', ...SECURITY_HEADERS }); res.end('Bad request'); return; }
    if (rel === '/' || rel === '') rel = '/index.html';
    if (rel.includes('\0') || rel.includes('\\')) { res.writeHead(404, { 'Content-Type': 'text/plain', ...SECURITY_HEADERS }); res.end('Not found'); return; }
    const segments = rel.split('/').filter(Boolean);
    if (segments.some(s => s === '..' || s === '.')) { res.writeHead(404, { 'Content-Type': 'text/plain', ...SECURITY_HEADERS }); res.end('Not found'); return; }
    const relPath = segments.join('/');
    if (!isAllowedStatic(relPath)) { res.writeHead(404, { 'Content-Type': 'text/plain', ...SECURITY_HEADERS }); res.end('Not found'); return; }
    const file = path.resolve(ROOT, relPath);
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(404, { 'Content-Type': 'text/plain', ...SECURITY_HEADERS }); res.end('Not found'); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain', ...SECURITY_HEADERS }); res.end('Not found'); return; }
      if (relPath === 'data/seed.json') {
        try { const raw = JSON.parse(buf.toString('utf8')); delete raw.directory; delete raw.executives; buf = Buffer.from(JSON.stringify(raw)); } catch { /* ignore */ }
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Content-Length': buf.length, 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      if (method === 'HEAD') res.end(); else res.end(buf);
    });
  });
  server.headersTimeout = 10000; server.requestTimeout = 15000; server.keepAliveTimeout = 5000; server.maxHeadersCount = 64;
  server.on('clientError', (err, socket) => { if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); });
  server.on('close', () => { try { clearInterval(cleanupTimer); if (digestTimer) clearInterval(digestTimer); } catch { /* ignore */ } try { db.close(); } catch { /* ignore */ } });
  return { server, db };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { server } = createHelmServer();
  server.listen(PORT, HOST, () => console.log(`Helm server on http://${HOST}:${PORT}/  (API /api/health, cookies sessions, SQLite data/helm.db)`));
}
