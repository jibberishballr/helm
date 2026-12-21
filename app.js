import * as L from './logic.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STORE_KEY = 'helm.proto.v1';
const DATA_KEY = 'helm.data.v1';
function exportCsvText(d) {
  const rows = [['Initiative', 'Project', 'Task', 'Due', 'Status', 'Points', 'Owner', 'Domain', 'segment']];
  for (const init of d.initiatives) for (const p of init.projects || []) for (const t of p.tasks || []) rows.push([init.name, p.name, t.name, t.end || '', t.state || '', t.points || '', init.owner || '', (init.domains || [init.group]).join(' / '), (init.segments || [init.segment]).join(' / ')]);
  return rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
}
function downloadFile(name, text, type) { const blob = new Blob([text], { type }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500); }
const COLORS = { critical: '#D9432E', behind: '#F0B03C', onpace: '#3F66F2', ahead: '#1F9A72', hit: '#6B3FA0', none: '#182433' };
const STATE_META = {
  critical: { label: 'At risk', tone: 'bad' }, behind: { label: 'Behind pace', tone: 'warn' },
  onpace: { label: 'On pace', tone: 'pace' }, ahead: { label: 'Ahead of pace', tone: 'good' },
  hit: { label: 'Complete', tone: 'done' }, none: { label: 'No live results yet', tone: 'neutral' },
};
const ATTAIN_META = {
  above: { label: 'Above goal', tone: 'good' }, at_goal: { label: 'At goal', tone: 'good' },
  within: { label: 'Within acceptable range', tone: 'pace' }, below: { label: 'Below acceptable range', tone: 'warn' }, none: { label: 'No result yet', tone: 'neutral' }, pending: { label: 'Not yet live', tone: 'neutral' },
};
const EXEC_DOMAIN = { 'Chief Operating Officer': 'Operations', 'Chief Technology Officer': 'Technology', 'VP Sales': 'Sales', 'VP Supply Chain': 'Supply Chain', 'Chief People Officer': 'People & Safety', 'Chief Financial Officer': 'Finance & Legal' };
const EXEC_FOR_DOMAIN = { Technology: 'Chief Technology Officer', Sales: 'VP Sales', 'Supply Chain': 'VP Supply Chain', 'People & Safety': 'Chief People Officer', 'Finance & Legal': 'Chief Financial Officer', Operations: 'Chief Operating Officer' };
const FEED_TAXONOMY = { all: 'All', updates: 'Updates', decision: 'Decisions', win: 'Wins', progress: 'Progress', plan: 'Plans', risk: 'Risks' };

const SEED_COLUMNS = [
  ['Milestone:', 'Pilot complete - Captured and finalized data', 'Milestone'],
  ['Group', 'Home Services', 'Group'],
  ['Initiative', '(C-02) Customer Service Lead (CSL)', 'Initiative'],
  ['Initiative Health', 'Green', 'Reported health (initiative)'],
  ['Progress State', 'Completed', 'Milestone status'],
  ['Health (Milestone)', 'Green', 'Milestone health'],
  ['Start Date', '8/10/2023', 'Start date'],
  ['End Date', '8/10/2023', 'End date'],
  ['Duration', '1', 'Ignore'],
  ['Strat Funded', 'TRUE', 'Strat funded'],
  ['ExCom Sponsor', 'Avery Bennett', 'ExCom sponsor'],
  ['Owner', 'Jordan Mercer', 'Owner'],
  ['Business POC', 'Riley Chen', 'Business POC'],
  ['Acting Project Manager (PM)', 'Morgan Ellis', 'Acting PM'],
  ['ExCom Approval Status', 'Approved', 'ExCom approval'],
  ['Initiative Status', 'In Execution', 'Initiative status'],
  ['IDEA_DEMAND_PROJECT # (Service Now)', '—', 'Demand # (ServiceNow)'],
  ["I'm the Parent (interdependency)", '(empty)', 'Interdependency (parent)'],
  ["I'm the Child (interdependency)", '(empty)', 'Interdependency (child)'],
  ['Program Manager (PgM)', 'Casey Nolan', 'PgM'],
  ['Project', '(empty)', 'Ignore'],
  ['Mitigation Plan', '(empty)', 'Mitigation plan'],
];
const CANONICAL = ['Ignore', 'Group', 'Initiative', 'Milestone', 'Reported health (initiative)', 'Milestone status', 'Milestone health', 'Start date', 'End date', 'Strat funded', 'ExCom sponsor', 'Owner', 'Business POC', 'Acting PM', 'PgM', 'ExCom approval', 'Initiative status', 'Demand # (ServiceNow)', 'Interdependency (parent)', 'Interdependency (child)', 'Mitigation plan', 'Investment ($M)'];

const CONFIG_KEY = 'helm.config.v1';
const DEFAULT_CONFIG = { completed: false, workspace: 'Halden Supply Group', flavors: { OKR: true, KPI: true, '$': true, tasks: true }, lenses: { segment: true, region: true, theme: true, program: true }, rules: { R1: true, R2: true, R3: true, R4: true, R5: true }, pace: { ahead: 1.06, behind: 0.90, critical: 0.75 }, execViewWho: 'pmo', everythingFeed: 'all', applauseWho: 'all', whoCanPost: 'owners', directoryWho: 'pmo', dirSync: null, useTitles: true };
function loadConfig() {
  let s = {}; try { const raw = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}'); if (raw && typeof raw === 'object' && !Array.isArray(raw)) s = raw; } catch { s = {}; }
  const bool = (v, d) => typeof v === 'boolean' ? v : d;
  const num = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const str = (v, d, max) => typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : d;
  const oneOf = (v, list, d) => list.includes(v) ? v : d;
  const fl = s.flavors && typeof s.flavors === 'object' && !Array.isArray(s.flavors) ? s.flavors : {};
  const ln = s.lenses && typeof s.lenses === 'object' && !Array.isArray(s.lenses) ? s.lenses : {};
  const rl = s.rules && typeof s.rules === 'object' && !Array.isArray(s.rules) ? s.rules : {};
  const pc = s.pace && typeof s.pace === 'object' && !Array.isArray(s.pace) ? s.pace : {};
  const behind = num(pc.behind, 0.90, 0.5, 0.995);
  state.config = {
    ...DEFAULT_CONFIG, completed: s.completed === true, workspace: str(s.workspace, DEFAULT_CONFIG.workspace, 60),
    flavors: { OKR: bool(fl.OKR, true), KPI: bool(fl.KPI, true), '$': bool(fl['$'], true), tasks: bool(fl.tasks, true) },
    lenses: { segment: bool(ln.segment, true), region: bool(ln.region, true), theme: bool(ln.theme, true), program: bool(ln.program, true) },
    rules: { R1: bool(rl.R1, true), R2: bool(rl.R2, true), R3: bool(rl.R3, true), R4: bool(rl.R4, true), R5: bool(rl.R5, true) },
    pace: { ahead: num(pc.ahead, 1.06, 1.001, 1.5), behind, critical: Math.min(num(pc.critical, 0.75, 0.2, 0.98), behind - 0.01) },
    execViewWho: oneOf(s.execViewWho, ['pmo', 'exec', 'all'], 'pmo'), everythingFeed: oneOf(s.everythingFeed, ['all', 'leaders'], 'all'),
    applauseWho: oneOf(s.applauseWho, ['all', 'exec'], 'all'), whoCanPost: oneOf(s.whoCanPost, ['owners', 'team', 'all'], 'owners'),
    directoryWho: oneOf(s.directoryWho, ['pmo', 'all'], 'pmo'), useTitles: bool(s.useTitles, true),
    dirSync: s.dirSync && typeof s.dirSync === 'object' && !Array.isArray(s.dirSync) ? { source: str(s.dirSync.source, 'Directory', 60), at: str(s.dirSync.at, '', 60), count: Math.max(0, Math.floor(num(s.dirSync.count, 0, 0, 100000))) } : null,
  };
  applyConfig();
}
function saveConfig() { try { localStorage.setItem(CONFIG_KEY, JSON.stringify(state.config)); } catch { /* ignore */ } applyConfig(); if (SERVER.on && SERVER.user && can('settings.manage')) apiReq('PUT', './api/workspace-settings', { config: state.config }).then(r => { if (!r.ok) { serverError(r, 'Workspace settings were not saved'); serverRefreshWorkspace().then(() => { updateWhoUI(); if (state.view === 'settings') renderSettings(); else refreshCurrentView(); }); } }); }
function applyConfig() { if (!state.config) return; L.setActiveRules(state.config.rules); L.setPaceRules(state.config.pace); }
function flavorOn(f) { const fl = (state.config && state.config.flavors) || {}; return fl[f] !== false; }
function lensOn(k) { const l = (state.config && state.config.lenses) || {}; return l[k] !== false; }

// ---------- per-person preferences (My preferences) ----------
const PREFS_KEY = 'helm.prefs.v1';
const DEFAULT_PREFS = { feedDefault: 'mine', landing: 'auto', density: 'comfortable', motion: 'full', digest: true, notifyWaiting: true, weekStart: 'mon', showApplauds: true, directoryVisible: true, showEmail: true, emailNotifications: true, emailKinds: { mention: true, comment: true, tag: true, access: true, digest: true } };
const PREF_ENUMS = { feedDefault: ['mine', 'following', 'all'], landing: ['auto', 'feed', 'brief', 'portfolio', 'value'], density: ['comfortable', 'compact'], motion: ['full', 'reduced'], weekStart: ['mon', 'sun'] };
const PREF_BOOLS = ['digest', 'notifyWaiting', 'showApplauds', 'directoryVisible', 'showEmail', 'emailNotifications'];
function sanitizePrefsAll(raw) {
  const out = {}; if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for (const name of Object.keys(raw)) {
    if (n++ >= 400) break; if (!name || name.length > 120 || name === '__proto__' || name === 'constructor') continue;
    const p = raw[name] && typeof raw[name] === 'object' && !Array.isArray(raw[name]) ? raw[name] : {};
    const q = { ...DEFAULT_PREFS };
    for (const k of Object.keys(PREF_ENUMS)) if (PREF_ENUMS[k].includes(p[k])) q[k] = p[k];
    for (const k of PREF_BOOLS) if (typeof p[k] === 'boolean') q[k] = p[k];
    q.emailKinds = { mention: true, comment: true, tag: true, access: true, digest: true };
    if (p.emailKinds && typeof p.emailKinds === 'object' && !Array.isArray(p.emailKinds)) for (const k of Object.keys(q.emailKinds)) if (typeof p.emailKinds[k] === 'boolean') q.emailKinds[k] = p.emailKinds[k];
    out[name] = q;
  }
  return out;
}
function loadPrefs() { try { state.prefsAll = sanitizePrefsAll(JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); } catch { state.prefsAll = {}; } applyPrefs(); }
function currentPrefs() { const p = state.prefsAll || {}; const u = (typeof currentUser === 'function' && state.data) ? currentUser() : null; return { ...DEFAULT_PREFS, ...((u && p[u.name]) || {}) }; }
function savePref(key, value) {
  const u = currentUser(); const all = { ...(state.prefsAll || {}) };
  all[u.name] = { ...currentPrefs(), [key]: value };
  state.prefsAll = all;
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(all)); } catch { /* ignore */ }
  applyPrefs();
  if (SERVER.on && SERVER.user) apiReq('PUT', './api/me/preferences', { prefs: all[u.name] }).then(r => { if (!r.ok) serverError(r, 'Your preference was not saved'); });
}
function applyPrefs() {
  const b = document.body; if (!b) return;
  const p = currentPrefs();
  b.classList.toggle('compact', p.density === 'compact');
  b.classList.toggle('reduce-motion', p.motion === 'reduced');
}

const state = {
  data: null, role: 'exec', view: 'brief', group: 'all', id: null,
  queueLimit: 6, plans: {}, follows: [], map: null, posts: [], applause: {}, chases: {},
  feedFilter: 'all', feedLimit: 8, slide: 0, contentsOpen: false, briefLength: 'full', realmOpen: null, kudosInit: 'all', kudosGroup: 'all', kudosQuery: '',
  feedLoadedAt: '30 Jun 2026 · 07:40', mappingSavedAt: null,
  paceFilter: 'all', resultOverrides: {}, liveNotes: [], liveJump: null, fieldMap: null, connector: null,
  searchFilter: 'all', presenting: false, replications: {}, shareSnapshots: {}, shareSheet: null, persona: null, feedScope: 'mine',
  config: null, prefsAll: {}, settingsTab: 'preferences', newInitOpen: false, postFocus: false, signinOpen: false,
  comments: [], editors: {}, activeForm: null, editConflict: null, directoryQuery: '', rollupScope: null, rollupScopeOpen: false, personId: null,
  focusPost: null, highlightPost: null, focusComment: null, tagSeen: {}, feedSeen: {}, feedWho: 'all',
  wizard: { open: false, step: 0, draft: null, dirChoice: 'workday' }, history: [], notifications: [], savedViews: {}, importReport: null, avatars: {},
  tabId: Math.random().toString(36).slice(2, 9),
};

// ---------- optional server mode: JSON API + SQLite + sessions + server-enforced permissions ----------
// When the site is served by server.mjs, /api/health answers and every social action is checked on the
// server (permissions, visibility, authorship). On static GitHub Pages there is no /api, so the app
// runs exactly as before against this browser's localStorage.
const SERVER = { on: false, user: null, devLogin: false, oidc: false };
async function apiReq(method, url, body) {
  try {
    const r = await fetch(url, { method, credentials: 'same-origin', cache: 'no-store', headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined });
    let data = null; try { data = await r.json(); } catch { /* ignore */ }
    return { ok: r.ok, status: r.status, data: data || {} };
  } catch { return { ok: false, status: 0, data: { error: 'Server unreachable' } }; }
}
function serverError(res, fallback) { toast((res && res.data && res.data.error) || fallback || 'The server refused that change'); }
function applyServerRoles(roles) {
  if (!Array.isArray(roles) || !state.data) return;
  const dir = directory(); if (!Array.isArray(dir)) return;
  const byId = new Map(dir.map(p => [p.id, p]));
  for (const r of roles) { const p = byId.get(r.id); if (p && r.role && L.ROLE_LIST.some(x => x.key === r.role)) p.accessRole = r.role; }
}
function applyServerEditors(editors) {
  if (!Array.isArray(editors) || !state.data) return;
  for (const init of state.data.initiatives) {
    delete init.editors;
    for (const pr of (init.projects || [])) delete pr.editors;
  }
  for (const e of editors) {
    const init = initById(e.initId); if (!init) continue;
    if (e.projectId) { const pr = (init.projects || []).find(x => x.id === e.projectId); if (pr) { pr.editors = Array.isArray(pr.editors) ? pr.editors : []; if (!pr.editors.includes(e.name)) pr.editors.push(e.name); } }
    else { init.editors = Array.isArray(init.editors) ? init.editors : []; if (!init.editors.includes(e.name)) init.editors.push(e.name); }
  }
}
function applyServerUser(user) {
  SERVER.user = user || null;
  if (!user) return;
  state.persona = user.name; state.role = user.role === 'admin' ? 'pmo' : user.role === 'executive' ? 'exec' : 'staff';
  const p = directory().find(x => x.name === user.name || x.id === user.id);
  if (p) p.accessRole = user.role;
  if (Array.isArray(user.follows)) state.follows = user.follows.slice();
}
async function serverRefreshSocial() {
  if (!SERVER.on) return;
  const r = await apiReq('GET', './api/social');
  if (!r.ok) return;
  if (Array.isArray(r.data.posts)) state.posts = r.data.posts;
  if (Array.isArray(r.data.comments)) state.comments = r.data.comments;
  if (Array.isArray(r.data.editors)) applyServerEditors(r.data.editors);
  await serverRefreshNotifications();
}
async function serverInit() {
  const h = await apiReq('GET', './api/health');
  if (!h.ok || !h.data || h.data.server !== 'helm-api') return false;
  SERVER.on = true; SERVER.devLogin = !!h.data.devLogin; SERVER.oidc = !!h.data.oidc;
  const me = await apiReq('GET', './api/auth/me');
  if (me.ok && me.data) {
    SERVER.devLogin = !!me.data.devLogin; SERVER.oidc = !!me.data.oidc;
    applyServerRoles(me.data.roles);
    if (me.data.user) { portfolioReady = false; lastPortfolioSig = null; await serverRefreshDirectory(); applyServerUser(me.data.user); await serverRefreshSocial(); await serverRefreshHistory(); await serverRefreshPortfolio(); await serverRefreshWorkspace(); await serverRefreshPreferences(); maybeAutoTour(); return true; }
  }
  state.follows = []; state.history = []; state.notifications = [];
  await serverRefreshDirectory();
  await serverRefreshSocial();
  return true;
}
function syncFollowsToServer() {
  if (!SERVER.on || !SERVER.user) return;
  apiReq('PUT', './api/me/follows', { initIds: state.follows }).then(r => { if (!r.ok) serverError(r, 'Could not save your follows'); });
}
function postPayload(p) {
  return { id: p.id, initId: p.initId || null, projectId: p.projectId || null, level: p.level || 'initiative', kind: p.kind || '', type: p.type || 'update', scopeName: p.scopeName || '', changes: postChanges(p), narrative: p.narrative, summary: p.summary || '', note: p.note || '', text: p.text || '', at: p.at, visibility: p.visibility || 'workspace', tags: p.tags || [], rolls: p.rolls || [] };
}
async function syncPostCreate(post, rerender) {
  if (!SERVER.on) return true;
  if (!SERVER.user) { state.posts = (state.posts || []).filter(x => x.id !== post.id); toast('Sign in to post an update'); if (rerender) rerender(); return false; }
  const r = await apiReq('POST', './api/posts', postPayload(post));
  if (!r.ok) { state.posts = (state.posts || []).filter(x => x.id !== post.id); serverError(r, 'Could not post that update'); if (rerender) rerender(); return false; }
  if (r.data.post) { const i = (state.posts || []).findIndex(x => x.id === post.id); if (i >= 0) state.posts[i] = { ...state.posts[i], ...r.data.post }; }
  return true;
}
function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { saved = {}; }
  if (saved.role === 'pmo' || saved.role === 'exec') state.role = saved.role;
  state.plans = { ...state.data.demoPlans, ...L.sanitizePlans(saved.plans) };
  state.follows = Array.isArray(saved.follows) ? saved.follows.filter(x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(x)).slice(0, 100) : [];
  if (!state.follows.length) state.follows = defaultFollows();
  state.map = Array.isArray(saved.map) ? saved.map.filter(x => typeof x === 'string').slice(0, 60) : SEED_COLUMNS.map(c => c[2]);
  state.fieldMap = saved.fieldMap && typeof saved.fieldMap === 'object' ? { ...defaultFieldMap(), ...saved.fieldMap } : defaultFieldMap();
  state.posts = Array.isArray(saved.posts) ? L.sanitizePosts(saved.posts) : (state.data.demoPosts || []);
  state.history = Array.isArray(saved.history) ? L.sanitizeChangeLog(saved.history) : [];
  state.notifications = Array.isArray(saved.notifications) ? L.sanitizeNotifications(saved.notifications) : [];
  state.savedViews = sanitizeSavedViews(saved.savedViews);
  state.comments = Array.isArray(saved.comments) ? L.sanitizeComments(saved.comments) : (state.data.demoComments || []);
  state.tagSeen = L.sanitizeSeenMap(saved.tagSeen);
  state.feedSeen = L.sanitizeSeenMap(saved.feedSeen);
  if (['all', 'mine', 'projects', 'mentions'].includes(saved.feedWho)) state.feedWho = saved.feedWho;
  state.applause = L.sanitizeBoolMap(saved.applause);
  state.chases = (saved.chases && typeof saved.chases === 'object' && !Array.isArray(saved.chases)) ? Object.fromEntries(Object.entries(saved.chases).slice(0, 200).filter(([k, v]) => /^[A-Za-z0-9_-]{1,40}$/.test(k) && v && typeof v === 'object')) : {};
  state.resultOverrides = L.sanitizeNumMap(saved.results);
  state.replications = L.sanitizeSeenMap(saved.replications);
  state.shareSnapshots = saved.shareSnapshots && typeof saved.shareSnapshots === 'object' ? saved.shareSnapshots : {};
  if (typeof saved.persona === 'string' && saved.persona.length <= 120) state.persona = saved.persona;
  if (saved.feedScope === 'all' || saved.feedScope === 'mine' || saved.feedScope === 'following') state.feedScope = saved.feedScope;
  if (saved.feedLoadedAt) state.feedLoadedAt = saved.feedLoadedAt;
  state.briefLength = L.normalizeDeckPreset(saved.briefLength);
  if (saved.mappingSavedAt) state.mappingSavedAt = saved.mappingSavedAt;
}
function defaultFollows() {
  const top = state.data.initiatives.slice().sort((a, b) => b.investment - a.investment);
  const win = top.find(i => ['ahead', 'hit'].includes(L.tileState(i, state.data.meta.asOf)));
  const crit = top.find(i => L.tileState(i, state.data.meta.asOf) === 'critical');
  const mid = top.find(i => i.group === 'Technology' && !['ahead', 'hit', 'critical'].includes(L.tileState(i, state.data.meta.asOf)));
  return [win, crit, mid].filter(Boolean).slice(0, 3).map(i => i.id);
}
function persist() {
  const diff = {};
  for (const [k, v] of Object.entries(state.plans)) if (JSON.stringify(v) !== JSON.stringify(state.data.demoPlans[k])) diff[k] = v;
  const body = { role: state.role, plans: diff, follows: state.follows, map: state.map, posts: state.posts, comments: state.comments, history: state.history, notifications: state.notifications, savedViews: state.savedViews, tagSeen: state.tagSeen, feedSeen: state.feedSeen, feedWho: state.feedWho, applause: state.applause, chases: state.chases, results: state.resultOverrides, fieldMap: state.fieldMap, replications: state.replications, shareSnapshots: state.shareSnapshots, persona: state.persona, feedScope: state.feedScope, briefLength: state.briefLength, feedLoadedAt: state.feedLoadedAt, mappingSavedAt: state.mappingSavedAt };
  try { localStorage.setItem(STORE_KEY, JSON.stringify(body)); } catch { /* ignore */ }
  queueServerPortfolioSync();
}

const asOf = () => state.data.meta.asOf;
const initById = (id) => state.data.initiatives.find(i => i.id === id);
const shortOf = (init) => init.shortName.length > 36 ? init.shortName.slice(0, 34).trimEnd() + '…' : init.shortName;
const shorten = (s, n) => (s && s.length > n) ? s.slice(0, n - 1).trimEnd() + '…' : (s || '');
const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
function pill(tone, label, cls = '') { return `<span class="pill ${tone} ${cls}">${esc(label)}</span>`; }
function groupOptions() {
  const ps = state.data.portfolios || [];
  const by = (k) => ps.filter(p => p.kind === k);
  const opt = (p) => `<option value="${esc(p.name)}" ${state.group === p.name ? 'selected' : ''}>${esc(p.name)}</option>`;
  const lens = { segment: lensOn('segment'), region: lensOn('region'), theme: lensOn('theme'), program: lensOn('program') };
  return `<option value="all">All portfolios (${ps.length})</option><optgroup label="By domain">${by('domain').map(opt).join('')}</optgroup>${lens.segment ? `<optgroup label="By segment">${by('segment').map(opt).join('')}</optgroup>` : ''}${lens.region ? `<optgroup label="By region">${by('region').map(opt).join('')}</optgroup>` : ''}${lens.theme ? `<optgroup label="By strategic theme">${by('theme').map(opt).join('')}</optgroup>` : ''}${lens.program ? `<optgroup label="Cross-domain programs">${by('program').map(opt).join('')}</optgroup>` : ''}`;
}

// ---------- shared chart pieces ----------
function paceTrack(r, p) {
  const W = 300, H = 40, y = 16, h = 9;
  const px = Math.max(0, Math.min(1, p.progress)) * W;
  const ex = Math.max(0, Math.min(1, p.expected)) * W;
  const col = COLORS[p.state] === '#F0B03C' ? '#D99A16' : COLORS[p.state];
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Progress ${L.fmtPct(p.progress)} against ${L.fmtPct(p.expected)} expected">
    <rect x="0" y="${y}" width="${W}" height="${h}" rx="4" fill="#E3DFD3"/>
    <rect x="0" y="${y}" width="${px}" height="${h}" rx="4" fill="${col}"/>
    <line x1="${px}" y1="${y - 9}" x2="${px}" y2="${y + h + 8}" stroke="#0F1722" stroke-width="1.5"/>
    <line x1="${ex}" y1="${y - 5}" x2="${ex}" y2="${y + h + 5}" stroke="#566270" stroke-width="1.5" stroke-dasharray="2 3"/>
    <circle cx="${px}" cy="${y + h / 2}" r="6" fill="${col}" stroke="#fff" stroke-width="2"/>
  </svg>`;
}
function paceLegend(r, p) {
  return `<div class="pace-legend"><span>Start · ${esc(L.fmtValue(r, r.baseline))}</span><span>Expected today · ${esc(L.fmtValue(r, p.expectedValue))}</span><span>Target · ${esc(L.fmtValue(r, r.target))}</span></div>`;
}
function bestResult(init) { return init.results.slice().sort((a, b) => L.paceInfo(b, asOf()).ratio - L.paceInfo(a, asOf()).ratio)[0]; }
function worstResult(init) { return init.results.slice().sort((a, b) => L.paceInfo(a, asOf()).ratio - L.paceInfo(b, asOf()).ratio)[0]; }

// ============================================================
// BRIEF — one-page executive summary
// ============================================================
function ringGauge(pct, big, small, tone, label) {
  const p = Math.max(0, Math.min(100, Math.round(pct || 0)));
  const plain = String(big).replace(/<[^>]+>/g, '');
  const cls = plain.length >= 7 ? 'ring-xlong' : plain.length >= 5 ? 'ring-long' : '';
  return `<div class="ring ${cls}" style="--p:${p}%;--ring:${tone || 'var(--jade, #2F7D5B)'}" role="img" aria-label="${esc(label || p + '%')}"><div class="ring-in"><b>${big}</b><span>${small || ''}</span></div></div>`;
}
function trajShortDate(iso) {
  try { return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }); } catch { return iso || ''; }
}
function trajectorySVG(r, A) {
  const p = L.paceInfo(r, A);
  const W = 460, H = 196, L0 = 46, R0 = 16, T0 = 18, B0 = 30; const iw = W - L0 - R0, ih = H - T0 - B0;
  const D = 86400000; const parse = (x) => Date.parse(x + 'T00:00:00Z');
  const today = parse(A);
  let start = r.periodStart ? parse(r.periodStart) : today - 90 * D; if (!(start < today)) start = today - 45 * D;
  let end = r.periodEnd ? parse(r.periodEnd) : today + 180 * D; if (!(end > today)) end = today + 120 * D;
  const prog = Math.max(0, Math.min(1.06, Number(p.progress) || 0));
  const expectedToday = Math.max(0, Math.min(1, Number(p.expected) || 0));
  const elapsed = Math.max(D, today - start);
  let forecast = null;
  if (prog >= 1) forecast = today;
  else if (prog > 0.03) forecast = today + elapsed * (1 - prog) / prog;
  const maxF = 365 * 2.5 * D;
  const validForecast = forecast && (forecast - today) <= maxF ? forecast : null;
  let domEnd = Math.max(end, today + 0.12 * elapsed);
  if (validForecast) domEnd = Math.max(domEnd, validForecast + 0.05 * elapsed);
  const span = Math.max(D, domEnd - start);
  const X = (t) => L0 + Math.max(0, Math.min(1, (t - start) / span)) * iw;
  const Y = (f) => T0 + (1 - Math.max(-0.02, Math.min(1.04, f))) * ih;
  const xS = L0, y0 = Y(0), y1 = Y(1), xToday = X(today), yToday = Y(prog);
  const xEnd = X(end);
  const expTodayY = Y(Math.max(0, Math.min(1, (today - start) / Math.max(D, end - start))));
  let projLine = '';
  if (validForecast) {
    const px = X(validForecast);
    projLine = `<line x1="${xToday.toFixed(1)}" y1="${yToday.toFixed(1)}" x2="${px.toFixed(1)}" y2="${y1.toFixed(1)}" class="traj-proj" stroke="#2749F5" stroke-width="2" stroke-dasharray="3 5" opacity=".7"/><circle cx="${px.toFixed(1)}" cy="${y1.toFixed(1)}" r="3.4" class="traj-goal-dot" fill="#2F7D5B"/>`;
  }
  const area = `M ${xS} ${y0.toFixed(1)} L ${xToday.toFixed(1)} ${yToday.toFixed(1)} L ${xToday.toFixed(1)} ${y0.toFixed(1)} Z`;
  const goalX = Math.min(W - R0, xEnd);
  return `<svg class="traj" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(r.label)}: ${L.fmtPct(prog)} of goal today, ${L.fmtPct(expectedToday)} expected">
    <rect x="${L0}" y="${T0}" width="${iw}" height="${ih}" rx="8" class="traj-bg" fill="rgba(13,26,43,.035)"/>
    <line x1="${L0}" y1="${y1.toFixed(1)}" x2="${W - R0}" y2="${y1.toFixed(1)}" class="traj-grid traj-goal-line" stroke="rgba(13,26,43,.28)" stroke-width="1" stroke-dasharray="4 4"/>
    <line x1="${L0}" y1="${(T0 + ih / 2).toFixed(1)}" x2="${W - R0}" y2="${(T0 + ih / 2).toFixed(1)}" class="traj-grid" stroke="rgba(13,26,43,.08)" stroke-width="1"/>
    <line x1="${L0}" y1="${y0.toFixed(1)}" x2="${W - R0}" y2="${y0.toFixed(1)}" class="traj-grid" stroke="rgba(13,26,43,.08)" stroke-width="1"/>
    <line x1="${L0}" y1="${y0.toFixed(1)}" x2="${goalX.toFixed(1)}" y2="${y1.toFixed(1)}" class="traj-expected" stroke="#7B8794" stroke-width="1.8" stroke-dasharray="5 5" fill="none"/>
    <path d="${area}" class="traj-area" fill="rgba(39,73,245,.10)"/>
    <line x1="${L0}" y1="${y0.toFixed(1)}" x2="${xToday.toFixed(1)}" y2="${yToday.toFixed(1)}" class="traj-actual" stroke="#2749F5" stroke-width="3" stroke-linecap="round"/>
    <circle cx="${xToday.toFixed(1)}" cy="${expTodayY.toFixed(1)}" r="3.2" class="traj-exp-dot" fill="#fff" stroke="#7B8794" stroke-width="1.8"/>
    <circle cx="${xToday.toFixed(1)}" cy="${yToday.toFixed(1)}" r="5.2" class="traj-dot" fill="#2749F5" stroke="#fff" stroke-width="2"/>
    ${projLine}
    <text x="${L0 - 8}" y="${(y1 + 4).toFixed(1)}" text-anchor="end" class="traj-lab" font-size="10" fill="#6B7280" font-family="sans-serif">Goal</text>
    <text x="${L0 - 8}" y="${(y0 + 4).toFixed(1)}" text-anchor="end" class="traj-lab" font-size="10" fill="#6B7280" font-family="sans-serif">Base</text>
    <text x="${xToday.toFixed(1)}" y="${H - 8}" text-anchor="middle" class="traj-lab traj-lab-strong" font-size="10" font-weight="700" fill="#0D1A2B" font-family="sans-serif">Today ${esc(L.fmtPct(prog))}</text>
    <text x="${goalX.toFixed(1)}" y="${H - 8}" text-anchor="middle" class="traj-lab" font-size="10" fill="#6B7280" font-family="sans-serif">Target ${esc(trajShortDate(r.periodEnd || A))}</text>
  </svg>`;
}
function landscapeHTML(d, s, group, A) {
  const inits = d.initiatives.filter(i => !i.archived && L.inScope(i, group));
  const items = inits.map(i => ({ id: i.id, label: i.shortName, value: Math.max(0.2, i.investment || 0.2), st: L.tileState(i, A), ratio: (L.worstPace(i.results, A) || {}).ratio }));
  if (!items.length) return '<p class="q-meta">No initiatives in this scope.</p>';
  const W = 1000, H = 430;
  const rects = L.squarify(items, 0, 0, W, H);
  const fill = { critical: '#B3261E', behind: '#DFA23B', onpace: '#3E6C97', ahead: '#2F7D5B', hit: '#6B3FA0', none: '#BDB6A5' };
  const dark = { critical: true, behind: false, onpace: true, ahead: true, hit: true, none: false };
  const cells = rects.map(r => {
    const st = r.st; const pad = 2;
    const maxCh = Math.max(4, Math.floor((r.w - 18) / 7.1));
    const label = (r.w > 74 && r.h > 30) ? (r.label.length > maxCh ? r.label.slice(0, maxCh - 1).trimEnd() + '…' : r.label) : '';
    const sub = (r.w > 66 && r.h > 52) ? (r.ratio != null ? L.fmtPct(r.ratio) + ' of pace' : 'no live result') : '';
    return `<g class="tm-tile tm-${st}" data-open="${esc(r.id)}" role="button" tabindex="0" aria-label="${esc(r.label + ' — ' + (STATE_META[st] ? STATE_META[st].label : st))}">
      <rect x="${(r.x + pad).toFixed(1)}" y="${(r.y + pad).toFixed(1)}" width="${Math.max(1, r.w - pad * 2).toFixed(1)}" height="${Math.max(1, r.h - pad * 2).toFixed(1)}" rx="5" fill="${fill[st] || fill.none}"/>
      ${label ? `<text x="${(r.x + 9).toFixed(1)}" y="${(r.y + 20).toFixed(1)}" class="tm-label ${dark[st] ? 'tm-light' : 'tm-dark'}">${esc(label)}</text>` : ''}
      ${sub ? `<text x="${(r.x + 9).toFixed(1)}" y="${(r.y + 36).toFixed(1)}" class="tm-sub ${dark[st] ? 'tm-light' : 'tm-dark'}">${esc(sub)}</text>` : ''}
    </g>`;
  }).join('');
  const counts = ['critical', 'behind', 'onpace', 'ahead', 'hit', 'none'].map(k => [k, inits.filter(i => L.tileState(i, A) === k).length]).filter(([, n]) => n > 0);
  return `<div class="slide-head">
      <h2 class="slide-title">Portfolio at a glance</h2>
      <p class="slide-sub">Each tile is one initiative — area is committed investment (demo $), color is pace against target.${group !== 'all' ? ' Scope: ' + esc(group) + '.' : ''}</p>
    </div>
    <div class="slide-body">
      <div class="tm-legend">${counts.map(([k, n]) => `<span><i class="tm-sw tm-sw-${k}"></i>${esc((STATE_META[k] || { label: k }).label)} <b>${n}</b></span>`).join('')}<span class="tm-hint">Hover a tile, click to open the initiative.</span></div>
      <div class="tm-wrap"><svg class="treemap" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Portfolio treemap of ${inits.length} initiatives by investment and pace">${cells}</svg></div>
      <p class="slide-footnote">${inits.length} initiatives · ${esc(L.fmtMoney(s.investment))} committed (demo). <a class="linkish" href="#/portfolio">Open the Portfolio board →</a></p>
    </div>`;
}
function timelineHTML(d, s, group, A) {
  const D = 86400000; const today = Date.parse(A + 'T00:00:00Z');
  const all = d.initiatives.filter(i => !i.archived && L.inScope(i, group)).map(i => { const est = L.estimateInitiative(i, A); return { i, est, st: L.tileState(i, A) }; })
    .filter(x => x.est.plannedFinish && x.est.remaining > 0);
  const rank = { critical: 0, behind: 1, onpace: 2, none: 3, ahead: 4, hit: 5 };
  const rows = all.slice().sort((a, b) => (rank[a.st] ?? 9) - (rank[b.st] ?? 9) || (a.est.varianceDays || 0) - (b.est.varianceDays || 0)).slice(0, 9);
  if (!rows.length) return '<p class="q-meta">No open initiatives with dated tasks to place on a timeline.</p>';
  const dayDiff = (iso) => Math.round((Date.parse(iso + 'T00:00:00Z') - today) / D);
  const maxDaysRaw = Math.max(30, ...rows.map(x => Math.max(0, dayDiff(x.est.plannedFinish), x.est.forecastWithBlockers ? Math.max(0, dayDiff(x.est.forecastWithBlockers)) : 0)));
  const domain = Math.min(540, Math.max(60, Math.ceil(maxDaysRaw * 1.05 / 30) * 30));
  const w = (days) => Math.max(0, Math.min(100, days / domain * 100));
  const rowsHTML = rows.map(({ i, est, st }) => {
    const planDays = Math.max(0, dayDiff(est.plannedFinish));
    const projDays = est.forecastWithBlockers ? dayDiff(est.forecastWithBlockers) : null;
    const lateW = est.varianceDays != null && est.forecastWithBlockers ? Math.round(est.varianceDays / 7) : null;
    const projLabel = est.forecastWithBlockers ? (projDays > 540 ? 'beyond 18 months' : L.fmtDate(est.forecastWithBlockers)) : 'no forecast yet';
    return `<div class="tl-row">
      <div class="tl-name"><button type="button" class="tl-title" data-open="${esc(i.id)}">${esc(shorten(i.shortName, 30))}</button><span class="tl-sub">${esc(i.group)}${est.openBlockerDays ? ' · +' + est.openBlockerDays + 'd blockers' : ''}${est.slowed ? ' · pace slowing' : est.spedUp ? ' · pace faster' : ''}</span></div>
      <div class="tl-track" role="img" aria-label="Plan ${esc(L.fmtDate(est.plannedFinish))}, projected ${esc(projLabel)}">
        <span class="tl-plan" style="width:${w(planDays).toFixed(1)}%" title="Plan ${esc(L.fmtDate(est.plannedFinish))}"></span>
        ${projDays != null ? `<span class="tl-proj tl-${st}" style="width:${w(projDays).toFixed(1)}%"></span>` : ''}
        <i class="tl-today"></i>
      </div>
      ${(() => { const need = lateW != null && lateW > 0 && est.velocity > 0 && planDays > 7 ? (est.remaining / Math.max(1, planDays / 7)) / est.velocity : null; return ''; })()}<div class="tl-right"><b class="tl-due">${esc(projLabel)}</b><span class="tl-var ${lateW == null ? '' : lateW > 0 ? 'late' : 'ok'}">${lateW == null ? (est.plannedFinish ? 'plan ' + esc(L.fmtDate(est.plannedFinish)) : '') : lateW > 0 ? '+' + lateW + 'w vs plan' : lateW < 0 ? Math.abs(lateW) + 'w early' : 'on plan'}</span>${lateW != null && lateW > 0 && est.velocity > 0 && planDays > 7 ? `<span class="tl-need">needs ${((est.remaining / Math.max(1, planDays / 7)) / est.velocity).toFixed(1)}× recent pace</span>` : ''}</div>
    </div>`;
  }).join('');
  const tick = (frac) => { const dt = new Date(today + frac * domain * D).toISOString().slice(0, 10); return `<span style="left:${(frac * 100).toFixed(1)}%">${esc(trajShortDate(dt))}</span>`; };
  return `<div class="slide-head">
      <h2 class="slide-title">When it lands — plan vs projected</h2>
      <p class="slide-sub">Bars start today. The pale bar is the original plan; the colored bar is the projected finish at recent pace, including open blockers.</p>
    </div>
    <div class="slide-body tl-slide">
      <div class="tl-row tl-axis-row"><span></span><div class="tl-axis">${[0, 0.25, 0.5, 0.75, 1].map(tick).join('')}</div><span></span></div>
      ${rowsHTML}
      <div class="tl-legend"><span><i class="tl-sw tl-sw-plan"></i>Approved plan</span><span><i class="tl-sw tl-sw-proj"></i>Projected finish</span><span><i class="tl-sw tl-sw-today"></i>Today</span><span class="tl-hint">${rows.length} initiatives, most at risk first${group !== 'all' ? ' · ' + esc(group) : ''}</span></div>
      <p class="slide-footnote">Projected finish = story points left ÷ recent 8-week pace, plus open blocker days. “Needs” = pace required to still hit the approved plan; the plan is a promise, not a forecast. <a class="linkish" href="#/portfolio">Open the Portfolio →</a></p>
    </div>`;
}
function valueHTML(d, s, group, A) {
  const inits = d.initiatives.filter(i => !i.archived && L.inScope(i, group));
  const B = {
    delivered: { label: 'Delivered at goal', n: 0, sum: 0 },
    ontrack: { label: 'On track', n: 0, sum: 0 },
    atrisk: { label: 'Behind or at risk', n: 0, sum: 0 },
    waiting: { label: 'Waiting on go-live', n: 0, sum: 0 },
  };
  for (const i of inits) { const st = L.tileState(i, A); const k = (st === 'hit' || L.isAchieved(i, A)) ? 'delivered' : (st === 'critical' || st === 'behind') ? 'atrisk' : st === 'none' ? 'waiting' : 'ontrack'; B[k].n++; B[k].sum += i.investment || 0; }
  const total = inits.reduce((a, i) => a + (i.investment || 0), 0) || 1;
  const order = ['delivered', 'ontrack', 'atrisk', 'waiting'];
  const money = (n) => n === 0 ? '$0M' : n < 10 ? '$' + n.toFixed(1) + 'M' : '$' + Math.round(n) + 'M';
  const pct = (n) => Math.round(n / total * 100);
  const bar = order.map(k => `<i class="vb-seg vb-${k}" style="width:${(B[k].sum / total * 100).toFixed(2)}%" title="${esc(B[k].label)}: ${money(B[k].sum)}"></i>`).join('');
  const cards = order.map(k => `<div class="vcard"><span class="vcard-dot vb-${k}"></span><span class="vcard-label">${esc(B[k].label)}</span><b class="vcard-num">${money(B[k].sum)}</b><span class="vcard-sub">${B[k].n} initiative${B[k].n === 1 ? '' : 's'} · ${pct(B[k].sum)}% of committed</span></div>`).join('');
  const good = B.delivered.sum + B.ontrack.sum;
  return `<div class="slide-head">
      <h2 class="slide-title">Where the committed money sits</h2>
      <p class="slide-sub">Every initiative in this view, grouped by the pace its live results support. The bar is committed investment (demo $).${group !== 'all' ? ' Scope: ' + esc(group) + '.' : ''}</p>
    </div>
    <div class="slide-body value-slide">
      <div class="val-bar" role="img" aria-label="${esc(order.map(k => B[k].label + ': ' + money(B[k].sum)).join(', '))}">${bar}</div>
      <div class="val-scale"><span>$0</span><span>${money(total)} committed · ${inits.length} initiatives</span></div>
      <div class="val-cards">${cards}</div>
      <p class="val-story"><b>What it tells us:</b> ${money(B.atrisk.sum)} (${pct(B.atrisk.sum)}%) is behind or at risk — that is where decisions and unblockers protect the most spend. ${money(good)} (${pct(good)}%) is on track or already delivered at goal.${B.waiting.sum ? ` ${money(B.waiting.sum)} (${pct(B.waiting.sum)}%) waits on its go-live gate before it counts.` : ''}</p>
      ${(() => { const riskInits = inits.filter(i => ['critical', 'behind'].includes(L.tileState(i, A))).sort((a, b) => (b.investment || 0) - (a.investment || 0)).slice(0, 4); return riskInits.length ? `<div class="val-act"><b>Protect first</b>${riskInits.map(i => `<button type="button" class="act-chip" data-open="${esc(i.id)}">${esc(shorten(i.shortName, 24))} <b>${esc(L.fmtMoney(i.investment))}</b></button>`).join('')}</div>` : ''; })()}
    </div>`;
}
function riskMapHTML(d, s, group, A) {
  const inits = d.initiatives.filter(i => !i.archived && L.inScope(i, group));
  const rows = [];
  for (const i of inits) { const st = L.tileState(i, A); const w = L.worstPace(i.results, A); if (st === 'none' || !w) continue; rows.push({ i, st, ratio: w.ratio, inv: Math.max(0.2, i.investment || 0) }); }
  if (!rows.length) return '<div class="slide-head"><h2 class="slide-title">Where to look first</h2><p class="slide-sub">No initiative in this view has a live result measured yet.</p></div>';
  const W = 1000, H = 452, L0 = 64, R0 = 28, T0 = 26, B0 = 58; const iw = W - L0 - R0, ih = H - T0 - B0;
  const maxInv = Math.max(5, Math.ceil(Math.max(...rows.map(r => r.inv)) / 5) * 5);
  const xVal = (pctv) => L0 + Math.max(0, Math.min(1, (pctv - 20) / (125 - 20))) * iw;
  const yVal = (inv) => T0 + ih - Math.max(0, Math.min(1, inv / maxInv)) * ih;
  const col = { critical: '#B3261E', behind: '#DFA23B', onpace: '#3E6C97', ahead: '#2F7D5B', hit: '#6B3FA0' };
  const riskRows = rows.filter(r => r.st === 'critical' || r.st === 'behind');
  const riskMoney = riskRows.reduce((a, r) => a + r.inv, 0);
  const attn = (r) => Math.max(0, 1 - Math.min(1, r.ratio)) * r.inv + (r.st === 'critical' ? 4 : r.st === 'behind' ? 2 : 0);
  const labelIds = new Set(rows.slice().sort((a, b) => attn(b) - attn(a)).slice(0, 7).map(r => r.i.id));
  const dots = rows.map(r => { const x = xVal(Math.max(20, Math.min(125, r.ratio * 100))); const y = yVal(r.inv); const rad = 6 + Math.sqrt(r.inv) * 2.2; return { ...r, x, y, rad }; }).sort((a, b) => b.rad - a.rad);
  const gridY = [0, 0.25, 0.5, 0.75, 1].map(f => { const v = maxInv * f; const yy = yVal(v).toFixed(1); return `<line x1="${L0}" y1="${yy}" x2="${W - R0}" y2="${yy}" class="rm-grid" stroke="rgba(13,26,43,.08)" stroke-width="1"/><text x="${L0 - 10}" y="${(Number(yy) + 4).toFixed(1)}" text-anchor="end" class="rm-axis" fill="#6B7280" font-size="10.5" font-family="sans-serif">${v === 0 ? '$0' : (v < 10 ? '$' + v.toFixed(1) + 'M' : '$' + Math.round(v) + 'M')}</text>`; }).join('');
  const gridX = [20, 50, 75, 90, 100, 125].map(p => `<line x1="${xVal(p).toFixed(1)}" y1="${T0}" x2="${xVal(p).toFixed(1)}" y2="${T0 + ih}" class="${p === 90 ? 'rm-line90' : 'rm-grid'}" stroke="${p === 90 ? 'rgba(13,26,43,.4)' : 'rgba(13,26,43,.08)'}" stroke-width="${p === 90 ? '1.4' : '1'}" ${p === 90 ? 'stroke-dasharray="5 5"' : ''}/><text x="${xVal(p).toFixed(1)}" y="${H - B0 + 24}" text-anchor="middle" class="rm-axis" fill="#6B7280" font-size="10.5" font-family="sans-serif">${p}%</text>`).join('');
  const shade = `<rect x="${L0}" y="${T0}" width="${(xVal(90) - L0).toFixed(1)}" height="${ih}" class="rm-behind" rx="6" fill="rgba(179,38,30,.045)"/><text x="${L0 + 10}" y="${T0 + 20}" class="rm-zone" fill="rgba(179,38,30,.55)" font-size="10" font-weight="800" font-family="sans-serif" letter-spacing="1.2">BEHIND PACE</text>`;
  const bubbles = dots.map(r => {
    const lab = labelIds.has(r.i.id); const short = shorten(r.i.shortName, 26); const right = r.x + r.rad + 7; const anchor = right + short.length * 6.2 > W - R0 ? 'end' : 'start'; const lx = anchor === 'end' ? r.x - r.rad - 7 : right;
    return `<g class="rm-dot" data-open="${esc(r.i.id)}" role="button" tabindex="0" aria-label="${esc(r.i.shortName + ': ' + Math.round(r.ratio * 100) + '% of pace, $' + r.inv + 'M committed')}"><title>${esc(r.i.name + ' — ' + Math.round(r.ratio * 100) + '% of pace · $' + r.inv + 'M committed')}</title><circle cx="${r.x.toFixed(1)}" cy="${r.y.toFixed(1)}" r="${r.rad.toFixed(1)}" fill="${col[r.st] || '#8B8577'}" fill-opacity=".84" stroke="#fff" stroke-width="1.6"/></g>${lab ? `<text x="${lx.toFixed(1)}" y="${(r.y + 4).toFixed(1)}" text-anchor="${anchor}" class="rm-label" fill="#0D1A2B" font-size="10.5" font-weight="700" font-family="sans-serif">${esc(short)}</text>` : ''}`;
  }).join('');
  return `<div class="slide-head">
      <h2 class="slide-title">Where to look first</h2>
      <p class="slide-sub">Each dot is an initiative with a live result: left to right is pace against target, bottom to top is committed investment (demo $) and the dot grows with the same money. The big dots on the left are where attention protects the most spend.</p>
    </div>
    <div class="slide-body rm-slide">
      <svg class="riskmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bubble chart: initiatives by pace and investment; ${Math.round(riskMoney)} million dollars committed is behind pace or at risk">
        ${shade}${gridY}${gridX}${bubbles}
        <text x="${W - R0}" y="${H - 8}" text-anchor="end" class="rm-axis" fill="#6B7280" font-size="10.5" font-family="sans-serif">Pace vs expected today →</text>
      </svg>
      <div class="rm-legend"><span><i class="rm-sw" style="background:#B3261E"></i>At risk</span><span><i class="rm-sw" style="background:#DFA23B"></i>Behind pace</span><span><i class="rm-sw" style="background:#3E6C97"></i>On pace</span><span><i class="rm-sw" style="background:#2F7D5B"></i>Ahead / goal hit</span><span class="rm-legend-note"><b>$${Math.round(riskMoney)}M</b> committed is behind pace or at risk across ${riskRows.length} initiatives. Click any dot to open it.</span></div>
    </div>`;
}
function askCostHTML(init, A) {
  const est = L.estimateInitiative(init, A);
  if (!est.forecastWithBlockers) return '';
  const D = 86400000; const today = Date.parse(A + 'T00:00:00Z'); const now = Date.parse(est.forecastWithBlockers + 'T00:00:00Z');
  const waitIso = new Date(now + 14 * D).toISOString().slice(0, 10);
  const span = Math.max(30 * D, now - today + 14 * D, 7 * D);
  const wNow = Math.max(4, Math.min(92, (now - today) / span * 100));
  const wWait = Math.max(wNow + 5, Math.min(100, (now + 14 * D - today) / span * 100));
  const lateWeeks = Math.max(0, Math.round((now - today) / (7 * D)));
  return `<div class="ask-cost">
    <div class="ask-cost-head"><b>Cost of waiting</b><span>a week without a decision moves the projected finish about a week</span></div>
    <div class="ac-row"><span class="ac-lab">Decide now</span><div class="ac-track"><i class="ac-now" style="width:${wNow.toFixed(1)}%"></i></div><b class="ac-date">${esc(L.fmtDate(est.forecastWithBlockers))}</b></div>
    <div class="ac-row"><span class="ac-lab">Wait 2 weeks</span><div class="ac-track"><i class="ac-ghost" style="width:${wNow.toFixed(1)}%"></i><i class="ac-wait" style="width:${(wWait - wNow).toFixed(1)}%"></i></div><b class="ac-date">${esc(L.fmtDate(waitIso))}</b></div>
    <span class="ac-note">Projected finish from recent pace${lateWeeks ? ' — already ' + lateWeeks + 'w out' : ''} · includes open blocker days</span>
  </div>`;
}

// ---------- decision routing: who can actually decide (person, director/manager, or unknown → PMO routes) ----------
function deciderSelectHTML(id, init, current, legacySuggested) {
  const sug = L.suggestedDeciders(state.data, init);
  const has = typeof current === 'string' && current !== '';
  const legacyExec = L.answererForInitiative(state.data, init) || {};
  const want = has ? current : (legacySuggested ? (legacyExec.name || 'unknown') : 'unknown');
  const seen = new Set(sug.map(x => x.name));
  const execs = directory().filter(p => L.roleOf(p) === 'executive' && !seen.has(p.name)).sort((a, b) => a.name.localeCompare(b.name));
  const mgrs = directory().filter(p => L.roleOf(p) === 'manager' && !seen.has(p.name)).sort((a, b) => a.name.localeCompare(b.name));
  const mgrNames = new Set(mgrs.map(p => p.name)); const execNames = new Set(execs.map(p => p.name));
  const others = directory().filter(p => !seen.has(p.name) && !mgrNames.has(p.name) && !execNames.has(p.name)).sort((a, b) => a.name.localeCompare(b.name));
  const opt = (name, label) => `<option value="${esc(name)}" ${name === want ? 'selected' : ''}>${esc(label)}</option>`;
  let html = opt('unknown', 'Not sure yet — mark as unknown (PMO routes it)');
  const sugAll = sug.slice();
  if (legacySuggested && want !== 'unknown' && !sugAll.some(s => s.name === want)) { const p = directory().find(x => x.name === want) || legacyExec; if (p && p.name) sugAll.unshift({ name: p.name, title: p.title || '', why: 'Executive in the reporting line' }); }
  html += `<optgroup label="Suggested — close to this work">${sugAll.map(p => opt(p.name, p.name + (p.title ? ' — ' + p.title : '') + (p.why ? ' (' + p.why + ')' : ''))).join('')}</optgroup>`;
  if (execs.length) html += `<optgroup label="Executives">${execs.map(p => opt(p.name, p.name + (p.title ? ' — ' + p.title : ''))).join('')}</optgroup>`;
  if (mgrs.length) html += `<optgroup label="Managers & directors">${mgrs.map(p => opt(p.name, p.name + (p.title ? ' — ' + p.title : ''))).join('')}</optgroup>`;
  if (others.length) html += `<optgroup label="Everyone else">${others.map(p => opt(p.name, p.name + (p.title ? ' — ' + p.title : ''))).join('')}</optgroup>`;
  if (want !== 'unknown' && !sugAll.some(s => s.name === want) && !execNames.has(want) && !mgrNames.has(want) && !others.some(p => p.name === want)) html += opt(want, want);
  return `<select id="${esc(id)}" data-searchable data-search-placeholder="Search people…" aria-label="Who decides?">${html}</select>`;
}
function isDeciderFor(init, plan, u) {
  const me = u || currentUser();
  if (!me || me.guest) return false;
  const d = L.deciderFor(state.data, init, plan || {});
  return !!(d && d.known && d.name === me.name);
}
function openDecideSheet(initId) {
  const init = initById(initId); if (!init) return;
  const plan = state.plans[initId] || {};
  const dec = plan.decision;
  const route = L.deciderFor(state.data, init, plan);
  const poc = init.poc || {};
  const me = currentUser();
  const people = directory().filter(p => ['executive', 'admin', 'manager'].includes(L.roleOf(p))).sort((a, b) => {
    const rank = { executive: 0, admin: 1, manager: 2 };
    return (rank[L.roleOf(a)] - rank[L.roleOf(b)]) || a.name.localeCompare(b.name);
  });
  const defAsg = dec && dec.assignee ? dec.assignee : (route.known && (route.roleKey === 'executive' || route.roleKey === 'manager') ? route.name : ((L.answererForInitiative(state.data, init) || {}).name || ''));
  const html = `<div class="decide-sheet">
    <div class="dec-top"><span class="dec-kind">${route.known ? 'Waiting on ' + esc(route.name) : 'Needs a decision maker — route it'}</span><span class="dec-when">${plan.when ? 'wanted by ' + esc(L.fmtDate(plan.when)) : ''}</span></div>
    <p class="dec-ask">“${esc(plan.ask || 'Decision needed.')}”</p>
    <p class="dec-meta">${esc(init.name)} · raised by <b>${esc(poc.name || 'POC')}</b> (${esc(poc.role || '')}) · ${esc(init.group)}</p>
    <form id="decideForm">
      <div class="field"><label for="decAssignee">Who makes it happen after the decision</label><select id="decAssignee" data-searchable data-search-placeholder="Search people…">${people.map(p => `<option value="${esc(p.name)}" data-role="${esc(p.title || L.roleOf(p))}" data-email="${esc(p.email || '')}" ${p.name === defAsg ? 'selected' : ''}>${esc(p.name)} — ${esc(p.title || L.roleOf(p))}</option>`).join('')}</select></div>
      <div class="aa-btns decide-btns"><button type="button" class="btn primary" data-choice="approve">Approve</button><button type="button" class="btn" data-choice="decline">Decline</button><button type="button" class="btn ghost" data-choice="more_info">Need more info</button></div>
    </form>
    <p class="plan-hint">Decisions can sit with a director or manager, not only an executive. Recorded as ${esc(me.name)}${me.title ? ' (' + esc(me.title) + ')' : ''}.</p>
  </div>`;
  openSheet('Decide', html);
  const f = $('#decideForm'); if (!f) return;
  f.querySelectorAll('[data-choice]').forEach(btn => btn.addEventListener('click', () => {
    const choice = btn.dataset.choice; const sel = $('#decAssignee'); const opt = sel.options[sel.selectedIndex];
    const labels = { approve: 'Approved', decline: 'Declined', more_info: 'More info requested' };
    const prev = state.plans[initId] || {};
    state.plans[initId] = { ...prev, decision: { choice, label: labels[choice] || choice, assignee: opt.value, assigneeRole: opt.dataset.role, assigneeEmail: opt.dataset.email, decidedBy: me.name, decidedAt: asOf(), ask: prev.ask || '' } };
    persist(); logChange('decision.record', 'decision', initId, init.shortName, (labels[choice] || choice) + ' — ' + opt.value + ' (' + (opt.dataset.role || '') + ') makes it happen with ' + (poc.name || 'the POC')); broadcast('decision'); closeSheet(); refreshCurrentView();
    toast(`Decision recorded: ${labels[choice]} — ${opt.value} (${opt.dataset.role}) will make it happen with ${poc.name || 'the POC'}`);
  }));
}
function setAskRoute(initId, value) {
  const init = initById(initId); if (!init || !value) return;
  if (!can('ask.route')) { toast('Your role cannot route decisions'); return; }
  const prev = state.plans[initId] || {};
  const prevTo = prev.askTo === undefined ? 'executive (default)' : (prev.askTo === 'unknown' ? 'unknown — needs a decision maker' : prev.askTo);
  state.plans[initId] = { ...prev, askTo: value };
  persist(); logChange('decision.route', 'decision', initId, init.shortName, 'Who decides: ' + prevTo + ' → ' + (value === 'unknown' ? 'unknown — needs a decision maker' : value)); broadcast('plan'); refreshCurrentView();
  if (value === 'unknown') { toast('Marked unknown — PMO will route this decision'); return; }
  const d = L.deciderFor(state.data, init, state.plans[initId]);
  toast('Routed to ' + d.name + (d.title ? ' — ' + d.title : '') + (L.isExecDecider(d) ? ' (executive — now on the brief)' : ' (decision owner — not exec level, stays off the exec brief)'));
}
// ---------- change history: who changed what, when (browser localStorage + server change_log) ----------
const CHANGE_ACTION_LABELS = {
  'initiative.create': 'Initiative created', 'initiative.edit': 'Initiative edited', 'initiative.archive': 'Initiative archived', 'initiative.restore': 'Initiative restored',
  'plan.save': 'Recovery plan saved', 'decision.record': 'Decision recorded', 'decision.route': 'Decision routed',
  'result.update': 'Result updated', 'result.details': 'Result target edited', 'result.add': 'Result added', 'result.live': 'Result marked live',
  'blocker.add': 'Blocker added', 'blocker.resolve': 'Blocker unblocked', 'blocker.nudge': 'Blocker nudged',
  'project.add': 'Project added', 'project.edit': 'Project edited', 'task.add': 'Task added', 'task.edit': 'Task edited', 'task.delete': 'Task deleted', 'task.status': 'Task status changed',
  'role.change': 'Role changed', 'edit.grant': 'Edit access granted', 'edit.revoke': 'Edit access revoked',
};
function changeActionLabel(a) { return CHANGE_ACTION_LABELS[a] || String(a || 'Change'); }
function fmtChangeWhen(iso) {
  const d = new Date(iso); if (isNaN(d.getTime())) return String(iso || '').slice(0, 16).replace('T', ' ');
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return mon + ' ' + d.getDate() + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function changeListHTML(entries, opts) {
  const o = opts || {}; const es = (entries || []).slice(0, o.limit || 50);
  if (!es.length) return `<p class="q-meta change-empty">${esc(o.empty || 'No changes recorded yet.')}</p>`;
  return `<ul class="change-list">${es.map(e => {
    const isInit = e.entity !== 'user' && e.entityId && initById(e.entityId);
    const ent = e.entityName ? (isInit ? `<button type="button" class="linkish" data-open="${esc(e.entityId)}">${esc(e.entityName)}</button>` : `<span>${esc(e.entityName)}</span>`) : '';
    return `<li><time datetime="${esc(e.at || '')}">${esc(fmtChangeWhen(e.at))}</time><span class="ch-who"><b>${esc(e.user || 'Someone')}</b>${e.userRole ? ' <em>' + esc(e.userRole) + '</em>' : ''}</span><span class="ch-act">${esc(changeActionLabel(e.action))}</span>${ent ? `<span class="ch-ent">${ent}</span>` : ''}${e.detail ? `<span class="ch-det">${esc(e.detail)}</span>` : ''}</li>`;
  }).join('')}</ul>`;
}
function logChange(action, entity, entityId, entityName, detail) {
  const u = currentUser();
  const entry = { id: 'ch-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), at: new Date().toISOString(), user: u.guest ? 'Guest' : u.name, userRole: u.guest ? '' : roleLabelOf(u), action, entity: entity || '', entityId: entityId || '', entityName: entityName || '', detail: detail || '' };
  state.history = [entry, ...(state.history || [])].slice(0, 500);
  if (SERVER.on && SERVER.user) {
    apiReq('POST', './api/changes', { action, entity: entity || '', entityId: entityId || '', entityName: entityName || '', detail: detail || '' }).then(r => {
      if (r.ok && r.data && r.data.entry) { const cur = (state.history || []).find(x => x.id === entry.id); if (cur) { cur.id = r.data.entry.id; cur.at = r.data.entry.at; cur.user = r.data.entry.user; cur.userRole = ''; } }
    });
  }
  persist();
  return entry;
}
async function serverRefreshHistory() {
  if (!SERVER.on) return;
  if (!SERVER.user) { state.history = []; return; }
  const r = await apiReq('GET', './api/changes');
  if (r.ok && Array.isArray(r.data.entries)) { state.history = L.sanitizeChangeLog(r.data.entries); persist(); }
}
function diffFields(before, after, labels) {
  const out = [];
  for (const k of Object.keys(labels)) {
    const b = before[k] == null ? '' : String(before[k]); const a = after[k] == null ? '' : String(after[k]);
    if (b !== a) out.push(labels[k] + ': ' + (b === '' ? '—' : b) + ' → ' + (a === '' ? '—' : a));
  }
  return out;
}
function planChangeDetail(prev, next) {
  const p = prev || {}; const bits = [];
  if ((p.what || '') !== (next.what || '')) bits.push('plan text');
  if ((p.owner || '') !== (next.owner || '')) bits.push('owner ' + (p.owner || 'none') + ' → ' + (next.owner || 'none'));
  if ((p.when || '') !== (next.when || '')) bits.push('by ' + (p.when || 'none') + ' → ' + (next.when || 'none'));
  if (!!p.escalate !== !!next.escalate) bits.push(next.escalate ? 'decision needed switched on' : 'decision needed switched off');
  if ((p.ask || '') !== (next.ask || '')) bits.push('ask: ' + (next.ask || 'cleared'));
  const pTo = p.askTo === undefined ? 'executive (default)' : (p.askTo === 'unknown' ? 'unknown' : p.askTo);
  const nTo = next.askTo === undefined ? 'executive (default)' : (next.askTo === 'unknown' ? 'unknown' : next.askTo);
  if (pTo !== nTo) bits.push('who decides: ' + pTo + ' → ' + nTo);
  return bits.length ? 'Saved: ' + bits.join('; ') : 'Saved with no field changes';
}
/** Grant or revoke edit rights on an initiative or one of its projects. The owner / project lead / admin controls it; the server enforces the same rule. */
async function setEditGrant(init, project, name, grant, notify) {
  if (!init || !name) return;
  const cu = currentUser();
  const allowed = project ? L.canGrantProjectEdit(init, project, cu) : L.canGrantEdit(init, cu);
  if (!allowed) { toast('Only the owner, project lead, a Sub Admin or an Admin can change edit access'); return; }
  if (L.roleOf(cu) === 'viewer') { toast('Viewer is read-only'); return; }
  const wantNotify = notify === true; let notified = false;
  if (SERVER.on) {
    if (!SERVER.user) { toast('Sign in to change edit access'); return; }
    const r = await apiReq('POST', './api/initiatives/' + encodeURIComponent(init.id) + '/editors', { name, projectId: project ? project.id : '', grant: !!grant, notify: wantNotify });
    if (!r.ok) { serverError(r, 'Could not save edit access'); return; }
    if (r.data && r.data.updatedAt) serverDocUpdatedAt = r.data.updatedAt;
    notified = !!(r.data && r.data.notification);
  }
  if (project) {
    project.editors = Array.isArray(project.editors) ? project.editors : [];
    if (grant) { if (!project.editors.includes(name)) project.editors.push(name); } else project.editors = project.editors.filter(n => n !== name);
  } else {
    init.editors = Array.isArray(init.editors) ? init.editors : [];
    if (grant) { if (!init.editors.includes(name)) init.editors.push(name); } else init.editors = init.editors.filter(n => n !== name);
  }
  if (SERVER.on) await serverRefreshHistory();
  else {
    logChange(grant ? 'edit.grant' : 'edit.revoke', 'access', init.id, init.shortName, (grant ? 'Gave' : 'Removed') + ' edit access ' + (project ? 'on project ' + project.name : 'on the initiative') + ': ' + name);
    if (wantNotify) {
      const where = (project ? 'on project “' + project.name + '” in ' : 'on ') + init.name;
      const text = grant ? cu.name + ' gave you edit access ' + where : cu.name + ' removed your edit access ' + where;
      state.notifications = [{ id: 'n-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), at: new Date().toISOString(), user: name, by: cu.name, kind: grant ? 'edit.grant' : 'edit.revoke', initId: init.id, projectId: project ? project.id : '', text, read: false, emailed: true }, ...(state.notifications || [])].slice(0, 200);
      notified = true; persist();
    }
  }
  savePortfolioData(); renderDetail();
  const scope = project ? project.name : 'this initiative';
  if (grant) toast(name + ' can now edit ' + scope + (notified ? ' — notified in Helm + email (demo)' : ' — no alert sent'));
  else toast('Edit access removed for ' + name + (notified ? ' — notified in Helm + email (demo)' : ''));
}

function historyPaneHTML() {
  const es = state.history || [];
  const people = [...new Set(es.map(e => e.user).filter(Boolean))].sort();
  return `<section class="d-block">
    <div class="sec-head"><h2>Change history</h2><span class="count">${es.length} recent change${es.length === 1 ? '' : 's'} · newest first</span></div>
    <p>Who changed what, and when: initiative edits, recovery plans, decisions, results, blockers, projects and tasks, edit access, settings and role changes.${SERVER.on ? ' Saved on the server (SQLite) and shared with everyone.' : ' Saved in this browser for the prototype.'}</p>
    <div class="hist-filters">
      <label class="scope-inline"><span class="sr">Search change history</span><input type="search" id="histSearch" class="dir-search" placeholder="Search person, initiative, action or detail…" aria-label="Search change history"></label>
      <label class="scope-inline"><span class="sr">Filter by person</span><input type="search" id="histPerson" class="dir-search hist-person" list="histPeople" placeholder="Person" aria-label="Filter by person"><datalist id="histPeople">${people.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist></label>
      <label class="scope-inline"><span class="sr">From date</span><input type="date" id="histFrom" class="hist-date" aria-label="From date"></label>
      <label class="scope-inline"><span class="sr">To date</span><input type="date" id="histTo" class="hist-date" aria-label="To date"></label>
      <button type="button" class="btn small" id="histExport">Export CSV</button>
      ${SERVER.on ? '<button type="button" class="btn small" id="histRefresh">Refresh from server</button>' : ''}
    </div>
    <div id="histOut">${changeListHTML(es, { limit: 200, empty: 'No changes recorded yet. Edit an initiative, save a plan, record a decision or change a blocker and it will show up here.' })}</div>
    ${SERVER.on && can('audit.view') ? `<h3 class="sub-h">Portfolio versions <span class="count">server snapshots · inspect or restore</span></h3><div id="versionsOut"><p class="q-meta">Loading versions…</p></div>` : ''}
  </section>`;
}
function historyCsvCell(v) { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function historyCsv(entries) {
  const rows = [['When', 'User', 'Role', 'Action', 'Entity', 'EntityId', 'Initiative / item', 'Detail']];
  for (const e of entries) rows.push([e.at || '', e.user || '', e.userRole || '', changeActionLabel(e.action) + ' (' + (e.action || '') + ')', e.entity || '', e.entityId || '', e.entityName || '', e.detail || '']);
  return rows.map(r => r.map(historyCsvCell).join(',')).join('\r\n');
}
function histBriefVal(v, n = 60) {
  if (v === undefined || v === null || v === '') return '—';
  if (typeof v === 'object') { const s = JSON.stringify(v); return s.length > n ? s.slice(0, n) + '…' : s; }
  const s = String(v); return s.length > n ? s.slice(0, n) + '…' : s;
}
function diffPortfolioDocs(cur, old) {
  const out = [];
  const oldInits = new Map(((old.data && old.data.initiatives) || []).map(i => [i.id, i])); const curInits = new Map(((cur.data && cur.data.initiatives) || []).map(i => [i.id, i]));
  for (const [id, oi] of oldInits) if (!curInits.has(id)) out.push({ name: oi.shortName || oi.name || id, lines: ['Removed from the current portfolio'] });
  for (const [id, ci] of curInits) {
    const oi = oldInits.get(id); const nm = ci.shortName || ci.name || id;
    if (!oi) { out.push({ name: nm, lines: ['Added since this version'] }); continue; }
    const lines = [];
    for (const k of ['name', 'status', 'reportedHealth', 'approval', 'owner', 'sponsor', 'pgm', 'investment', 'narrative', 'why', 'updateDelegate']) if (JSON.stringify(oi[k] ?? '') !== JSON.stringify(ci[k] ?? '')) lines.push(k + ': ' + histBriefVal(oi[k]) + ' → ' + histBriefVal(ci[k]));
    if (JSON.stringify(oi.editors || []) !== JSON.stringify(ci.editors || [])) lines.push('editors: ' + histBriefVal(oi.editors || []) + ' → ' + histBriefVal(ci.editors || []));
    if (JSON.stringify(oi.results || []) !== JSON.stringify(ci.results || [])) lines.push('results changed (' + (oi.results || []).length + ' → ' + (ci.results || []).length + ' results)');
    if (JSON.stringify(oi.blockers || []) !== JSON.stringify(ci.blockers || [])) lines.push('blockers changed (' + (oi.blockers || []).filter(b => !b.resolvedOn).length + ' → ' + (ci.blockers || []).filter(b => !b.resolvedOn).length + ' open)');
    if (JSON.stringify(oi.projects || []) !== JSON.stringify(ci.projects || [])) lines.push('projects / tasks changed');
    if (JSON.stringify(oi.milestones || []) !== JSON.stringify(ci.milestones || [])) lines.push('milestones changed');
    if (lines.length) out.push({ name: nm, lines });
  }
  const oldPlans = old.plans || {}, curPlans = cur.plans || {};
  for (const id of new Set([...Object.keys(oldPlans), ...Object.keys(curPlans)])) {
    if (JSON.stringify(oldPlans[id] ?? null) === JSON.stringify(curPlans[id] ?? null)) continue;
    const op = oldPlans[id] || {}, cp = curPlans[id] || {}; const nm = (curInits.get(id) || oldInits.get(id) || {}).shortName || id; const lines = [];
    for (const k of ['what', 'owner', 'when', 'escalate', 'ask', 'askTo', 'decision']) if (JSON.stringify(op[k] ?? '') !== JSON.stringify(cp[k] ?? '')) lines.push('plan ' + k + ': ' + histBriefVal(op[k]) + ' → ' + histBriefVal(cp[k]));
    if (lines.length) out.push({ name: nm + ' (plan)', lines });
  }
  for (const k of ['archived', 'portfolios', 'meta', 'decisionLog']) if (JSON.stringify((old.data && old.data[k]) || []) !== JSON.stringify((cur.data && cur.data[k]) || [])) out.push({ name: 'Workspace ' + k, lines: ['Changed'] });
  return out;
}
async function openVersionDiff(id, meta) {
  const [vr, cr] = await Promise.all([apiReq('GET', './api/portfolio/versions/' + encodeURIComponent(id)), apiReq('GET', './api/portfolio')]);
  if (!vr.ok || !vr.data.version) { serverError(vr, 'Could not load that version'); return; }
  if (!cr.ok) { serverError(cr, 'Could not load the current portfolio'); return; }
  const diffs = diffPortfolioDocs(cr.data, vr.data.version);
  const html = `<div class="diff-box"><p class="plan-hint">Changes from version #${esc(id)} (${esc(fmtChangeWhen(vr.data.version.at))}, ${esc(vr.data.version.user || 'system')}) to now.</p>${diffs.length ? `<ul class="diff-list">${diffs.map(d => `<li><b>${esc(d.name)}</b><ul>${d.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></li>`).join('')}</ul>` : '<p class="q-meta">No differences from the current portfolio.</p>'}${can('settings.manage') ? '<div class="people-actions"><button type="button" class="btn small primary" id="diffRestore">Restore this version</button></div>' : ''}</div>`;
  openSheet('Portfolio version #' + id, html);
  const rb = $('#diffRestore'); if (rb) rb.addEventListener('click', () => { if (!dangerArmed(rb, 'Click again to restore')) return; closeSheet(); restoreVersion(id); });
}
async function restoreVersion(id) {
  const r = await apiReq('POST', './api/portfolio/versions/' + encodeURIComponent(id) + '/restore');
  if (!r.ok) { serverError(r, 'Could not restore that version'); return; }
  await serverRefreshPortfolio(); await serverRefreshHistory();
  if (state.view === 'settings') renderSettings(); else refreshCurrentView();
  toast('Portfolio restored to version #' + id);
}
function wireHistoryPane(pane) {
  const inp = pane.querySelector('#histSearch'); const out = pane.querySelector('#histOut');
  const per = pane.querySelector('#histPerson'); const from = pane.querySelector('#histFrom'); const to = pane.querySelector('#histTo');
  let lastFiltered = state.history || [];
  const draw = () => {
    const q = (inp ? inp.value : '').trim().toLowerCase(); const p = (per ? per.value : '').trim().toLowerCase();
    const f = from && from.value ? from.value : ''; const t = to && to.value ? to.value : '';
    const es = (state.history || []).filter(e => {
      const day = String(e.at || '').slice(0, 10);
      if (q && ![e.user, e.userRole, e.action, changeActionLabel(e.action), e.entityName, e.detail].join(' ').toLowerCase().includes(q)) return false;
      if (p && !String(e.user || '').toLowerCase().includes(p)) return false;
      if (f && day && day < f) return false;
      if (t && day && day > t) return false;
      return true;
    });
    lastFiltered = es;
    if (out) out.innerHTML = changeListHTML(es, { limit: 200, empty: (q || p || f || t) ? 'No changes match those filters.' : 'No changes recorded yet.' });
  };
  if (inp) inp.addEventListener('input', draw);
  if (per) per.addEventListener('input', draw);
  if (from) from.addEventListener('change', draw);
  if (to) to.addEventListener('change', draw);
  const ex = pane.querySelector('#histExport'); if (ex) ex.addEventListener('click', () => { if (!lastFiltered.length) { toast('Nothing to export in this filter'); return; } downloadFile('helm-change-history.csv', historyCsv(lastFiltered), 'text/csv'); toast('Exported ' + lastFiltered.length + ' change' + (lastFiltered.length === 1 ? '' : 's') + ' as CSV'); });
  const rb = pane.querySelector('#histRefresh');
  if (rb) rb.addEventListener('click', async () => { rb.disabled = true; await serverRefreshHistory(); rb.disabled = false; renderSettings(); toast('Change history refreshed'); });
  const vbox = pane.querySelector('#versionsOut');
  if (vbox) {
    const loadVersions = async () => {
      const r = await apiReq('GET', './api/portfolio/versions');
      if (!r.ok) { vbox.innerHTML = `<p class="q-meta">${esc((r.data && r.data.error) || 'Could not load versions')}</p>`; return; }
      const vs = r.data.versions || [];
      vbox.innerHTML = vs.length ? `<div class="version-list">${vs.map(v => `<div class="version-row"><div class="version-main"><b>#${v.id}</b><span>${esc(v.summary || 'Saved portfolio')}</span><small>${esc(fmtChangeWhen(v.at))} · ${esc(v.user || 'system')}</small></div><div class="version-actions"><button type="button" class="btn small ghost" data-version-diff="${v.id}">View diff</button>${can('settings.manage') ? `<button type="button" class="btn small ghost" data-version-restore="${v.id}">Restore</button>` : ''}</div></div>`).join('')}</div>` : '<p class="q-meta">No versions recorded yet.</p>';
      vbox.querySelectorAll('[data-version-diff]').forEach(b => b.addEventListener('click', () => openVersionDiff(b.dataset.versionDiff)));
      vbox.querySelectorAll('[data-version-restore]').forEach(b => b.addEventListener('click', () => { if (!dangerArmed(b, 'Click again to restore')) return; restoreVersion(b.dataset.versionRestore); }));
    };
    loadVersions();
  }
}

// ---------- v26: searchable selects, access notifications, sub-admin helpers ----------
/** Adds a search box above every <select data-searchable>: typing filters options live, keeping the current value visible. */
function wireSearchableSelects(root) {
  (root || document).querySelectorAll('select[data-searchable]').forEach(sel => {
    if (sel.dataset.searchWired) return; sel.dataset.searchWired = '1';
    const wrap = document.createElement('div'); wrap.className = 'combo';
    sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel);
    sel.classList.add('select-hidden'); sel.setAttribute('tabindex', '-1'); sel.setAttribute('aria-hidden', 'true');
    const input = document.createElement('input');
    input.type = 'text'; input.className = 'combo-input'; input.autocomplete = 'off'; input.spellcheck = false;
    input.placeholder = sel.dataset.searchPlaceholder || 'Search…';
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-autocomplete', 'list');
    const list = document.createElement('div'); list.className = 'combo-list'; list.hidden = true; list.setAttribute('role', 'listbox');
    wrap.appendChild(input); wrap.appendChild(list);
    const allOpts = () => [...sel.options].map(o => ({ value: o.value, text: o.textContent }));
    const labelOf = (v) => { const o = allOpts().find(x => x.value === v); return o ? o.text : ''; };
    let active = -1; let shown = [];
    input.value = labelOf(sel.value);
    const restore = () => { input.value = labelOf(sel.value); };
    const close = () => { list.hidden = true; list.innerHTML = ''; input.setAttribute('aria-expanded', 'false'); active = -1; if (document.activeElement !== input) restore(); };
    const choose = (val) => {
      sel.value = val;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      close(); restore();
    };
    const draw = (q) => {
      const ql = (q || '').trim().toLowerCase();
      shown = allOpts().filter(o => !ql || o.text.toLowerCase().includes(ql));
      active = shown.length ? 0 : -1;
      if (!shown.length) list.innerHTML = '<div class="combo-empty">No matches' + (ql ? ' for “' + esc(q.trim()) + '”' : '') + '</div>';
      else {
        const max = 80;
        list.innerHTML = shown.slice(0, max).map((o, i) => '<button type="button" class="combo-opt ' + (i === active ? 'is-active' : '') + '" role="option" data-val="' + esc(o.value) + '">' + esc(o.text) + '</button>').join('') + (shown.length > max ? '<div class="combo-more">Showing first ' + max + ' of ' + shown.length + ' — keep typing to narrow</div>' : '');
      }
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
      list.querySelectorAll('.combo-opt').forEach(b => {
        b.addEventListener('mousedown', ev => ev.preventDefault());
        b.addEventListener('click', () => choose(b.dataset.val));
      });
    };
    const move = (d) => {
      const els = [...list.querySelectorAll('.combo-opt')]; if (!els.length) return;
      active = (active + d + els.length) % els.length;
      els.forEach((b, i) => b.classList.toggle('is-active', i === active));
      els[active].scrollIntoView({ block: 'nearest' });
    };
    input.addEventListener('focus', () => { if (input.value === labelOf(sel.value)) { try { input.select(); } catch { /* ignore */ } draw(''); } else draw(input.value); });
    input.addEventListener('input', () => draw(input.value));
    input.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); if (list.hidden) draw(input.value); else move(1); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); move(-1); }
      else if (ev.key === 'Enter') { ev.preventDefault(); if (!list.hidden && shown[active]) choose(shown[active].value); }
      else if (ev.key === 'Escape') { ev.preventDefault(); close(); restore(); input.blur(); }
      else if (ev.key === 'Tab') { close(); restore(); }
    });
    input.addEventListener('blur', () => { setTimeout(() => { if (!wrap.contains(document.activeElement)) { close(); restore(); } }, 120); });
    sel.addEventListener('change', () => { if (document.activeElement !== input) input.value = labelOf(sel.value); });
  });
}

async function serverRefreshNotifications() {
  if (!SERVER.on) return;
  if (!SERVER.user) { state.notifications = []; return; }
  const r = await apiReq('GET', './api/notifications');
  if (r.ok && Array.isArray(r.data.notifications)) { state.notifications = L.sanitizeNotifications(r.data.notifications); persist(); }
}
function noteKindLabel(kind) { if (kind === 'edit.revoke') return 'Edit access removed'; if (kind === 'comment') return 'Comment'; if (kind === 'mention') return 'Mention'; if (kind === 'tag') return 'Tagged'; return 'Edit access'; }
async function markNoteRead(id) {
  const n = (state.notifications || []).find(x => String(x.id) === String(id)); if (!n || n.read) return;
  n.read = true; persist();
  if (SERVER.on && SERVER.user) { const r = await apiReq('POST', './api/notifications/' + encodeURIComponent(String(n.id)) + '/read'); if (!r.ok) serverError(r, 'Could not update the notification'); }
  updateWhoUI(); const ov = $('#bellOverlay'); if (ov && !ov.hidden) renderBell();
}
function openNote(id) {
  const n = (state.notifications || []).find(x => String(x.id) === String(id)); if (!n) return;
  closeBell(); markNoteRead(id);
  if (n.postId) {
    state.focusPost = n.postId; state.highlightPost = n.postId; state.focusComment = n.commentId || null;
    const target = n.initId ? '#/initiative/' + n.initId : '#/feed';
    if ((location.hash || '#/') === target) { if (n.initId) renderDetail(); else renderFeed(); }
    else location.hash = target;
    return;
  }
  if (n.initId) location.hash = '#/initiative/' + n.initId;
}
// ---------- v28: server-side portfolio + plans persistence (server mode only; static demo stays local) ----------
let lastPortfolioSig = null; let portfolioSaveTimer = null; let portfolioSaving = false; let portfolioReady = false; let serverDocUpdatedAt = null;
function portfolioSig() {
  return JSON.stringify({ i: state.data && state.data.initiatives, a: (state.data && state.data.archived) || [], p: (state.data && state.data.portfolios) || [], m: state.data && state.data.meta, l: (state.data && state.data.decisionLog) || [], k: (state.data && state.data.kudos) || [], pl: state.plans || {} });
}
function applyServerPortfolio(doc) {
  if (!doc || !doc.data || !Array.isArray(doc.data.initiatives)) return false;
  const prev = state.data || {};
  const data = doc.data;
  state.data = { ...data, directory: prev.directory, executives: prev.executives, demoPosts: prev.demoPosts, demoComments: prev.demoComments, groups: data.groups && data.groups.length ? data.groups : (prev.groups || []) };
  state.plans = L.sanitizePlans(doc.plans || {});
  state.resultOverrides = {};
  buildSearchIndex();
  serverDocUpdatedAt = doc.updatedAt || null;
  lastPortfolioSig = portfolioSig(); portfolioReady = true;
  return true;
}
function queueServerPortfolioSync() {
  if (!SERVER.on || !SERVER.user || !portfolioReady) return;
  if (portfolioSaveTimer) clearTimeout(portfolioSaveTimer);
  portfolioSaveTimer = setTimeout(() => { portfolioSaveTimer = null; flushServerPortfolio(); }, 180);
}
async function flushServerPortfolio() {
  if (!SERVER.on || !SERVER.user || !portfolioReady || portfolioSaving) return;
  const sig = portfolioSig(); if (sig === lastPortfolioSig) return;
  portfolioSaving = true;
  const cur = state.data;
  const body = { data: { initiatives: cur.initiatives, archived: cur.archived || [], portfolios: cur.portfolios || [], meta: cur.meta, decisionLog: cur.decisionLog || [], demoPlans: cur.demoPlans || {}, groups: cur.groups || [], kudos: cur.kudos || [] }, plans: state.plans, baseUpdatedAt: serverDocUpdatedAt || undefined };
  const r = await apiReq('PUT', './api/portfolio', body);
  portfolioSaving = false;
  if (r.ok) { if (r.data && r.data.updatedAt) serverDocUpdatedAt = r.data.updatedAt; lastPortfolioSig = sig; if (portfolioSig() !== sig) queueServerPortfolioSync(); }
  else if (r.status === 409) { toast((r.data && r.data.error) || 'The portfolio changed elsewhere — reloaded the latest version'); await serverRefreshPortfolio(); refreshCurrentView(); }
  else if (r.status === 401 || r.status === 403 || r.status === 400 || r.status === 413) { serverError(r, 'That change was not saved'); await serverRefreshPortfolio(); refreshCurrentView(); }
}
async function serverRefreshPortfolio() {
  if (!SERVER.on || !SERVER.user) return false;
  const r = await apiReq('GET', './api/portfolio');
  if (!r.ok || !r.data || !r.data.data) return false;
  return applyServerPortfolio(r.data);
}
async function resetPortfolioToSeed() {
  try {
    const res = await fetch('./data/seed.json', { cache: 'no-store' }); const seed = await res.json();
    state.data = seed; state.plans = { ...(seed.demoPlans || {}) }; state.resultOverrides = {}; lastPortfolioSig = null; portfolioReady = false; serverDocUpdatedAt = null; buildSearchIndex();
  } catch { /* ignore */ }
}
// ---------- v29: workspace settings, brand & preferences server sync; notification bell ----------
async function serverRefreshWorkspace() {
  if (!SERVER.on || !SERVER.user) return;
  const r = await apiReq('GET', './api/workspace-settings');
  if (!r.ok || !r.data) return;
  if (r.data.config) { try { localStorage.setItem(CONFIG_KEY, JSON.stringify(r.data.config)); } catch { /* ignore */ } loadConfig(); }
  if (r.data.brand) { try { localStorage.setItem(BRAND_KEY, JSON.stringify(r.data.brand)); } catch { /* ignore */ } brand = { ...DEFAULT_BRAND, ...r.data.brand }; applyBrand(); }
}
async function serverRefreshPreferences() {
  if (!SERVER.on || !SERVER.user) return;
  const u = currentUser(); if (!u || u.guest) return;
  const r = await apiReq('GET', './api/me/preferences');
  if (r.ok && r.data && r.data.prefs) { state.prefsAll = state.prefsAll || {}; state.prefsAll[u.name] = L.sanitizeUserPrefs(r.data.prefs); }
  const d = await apiReq('GET', './api/directory/privacy');
  if (d.ok && d.data && d.data.privacy) {
    state.prefsAll = state.prefsAll || {};
    for (const [name, flags] of Object.entries(d.data.privacy)) { if (name === u.name) continue; state.prefsAll[name] = { ...(state.prefsAll[name] || {}), directoryVisible: flags.directoryVisible !== false, showEmail: flags.showEmail !== false }; }
  }
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefsAll)); } catch { /* ignore */ }
  applyPrefs();
}
function createLocalNotification(userName, kind, initId, projectId, text, byName, extra) {
  if (SERVER.on) return null;
  const note = { id: 'n-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), at: new Date().toISOString(), user: userName, by: byName || currentUser().name, kind, initId: initId || '', projectId: projectId || '', postId: (extra && extra.postId) || '', commentId: (extra && extra.commentId) || '', text, read: false, emailed: true };
  state.notifications = [note, ...(state.notifications || [])].slice(0, 200); persist(); return note;
}
async function serverRefreshDirectory() {
  if (!SERVER.on) return;
  if (!SERVER.user) {
    const da = await apiReq('GET', './api/auth/demo-accounts');
    const accounts = (da.ok && da.data && Array.isArray(da.data.accounts)) ? da.data.accounts : [];
    if (state.data) state.data.directory = accounts;
    state.avatars = state.avatars || {}; for (const a of accounts) if (a.avatar) state.avatars[a.name] = a.avatar;
    return;
  }
  const r = await apiReq('GET', './api/directory');
  if (r.ok && r.data && Array.isArray(r.data.people)) { state.data.directory = r.data.people; state.avatars = state.avatars || {}; for (const p of r.data.people) if (p.avatar) state.avatars[p.name] = p.avatar; }
  await serverRefreshAvatars();
}
function bellNotes() {
  const u = currentUser(); if (!u || u.guest) return [];
  return (state.notifications || []).filter(n => n.user === u.name).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}
function renderBell() {
  const body = $('#bellBody'); if (!body) return;
  const notes = bellNotes(); const unread = notes.filter(n => !n.read).length;
  const head = '<div class="bell-head-row"><span class="plan-hint">' + (unread ? unread + ' unread' : 'All caught up') + (SERVER.on ? ' · saved on the server' : '') + '</span>' + (unread ? '<button type="button" class="btn small ghost" id="bellReadAll">Mark all as read</button>' : '') + '</div>';
  const list = notes.length ? '<ul class="bell-list">' + notes.slice(0, 40).map(n => '<li class="bell-item ' + (n.read ? 'is-read' : 'is-unread') + '">' +
    '<div class="bell-top"><span class="note-kind">' + esc(noteKindLabel(n.kind)) + '</span><span class="note-when">' + esc(fmtChangeWhen(n.at)) + (n.read ? '' : ' · <b>New</b>') + '</span></div>' +
    '<p class="note-text">' + esc(n.text) + '</p>' +
    '<p class="note-meta">From <b>' + esc(n.by || 'Someone') + '</b>' + (n.emailed ? ' · email sent (demo)' : ' · in Helm only') + '</p>' +
    '<div class="note-actions">' + ((n.initId || n.postId) ? '<button type="button" class="btn small primary" data-bell-open="' + esc(n.id) + '">Open</button>' : '') + (n.read ? '' : '<button type="button" class="btn small ghost" data-bell-read="' + esc(n.id) + '">Mark as read</button>') + '</div>' +
    '</li>').join('') + '</ul>' : '<p class="q-meta" style="padding:14px 0">No notifications yet. When someone gives or removes your edit access, it will appear here.</p>';
  body.innerHTML = head + list;
  const ra = $('#bellReadAll');
  if (ra) ra.addEventListener('click', async () => {
    const ids = bellNotes().filter(n => !n.read).map(n => n.id);
    for (const id of ids) await markNoteRead(id);
    renderBell(); if (state.view === 'feed') renderFeed(); toast('All notifications marked as read');
  });
}
async function openBell() {
  const u = currentUser(); if (!u || u.guest) { openSignin(); return; }
  rememberOverlayFocus();
  if (SERVER.on && SERVER.user) await serverRefreshNotifications();
  renderBell(); const ov = $('#bellOverlay'); if (ov) { ov.hidden = false; const bc = $('#bellClose'); if (bc) { try { bc.focus(); } catch { /* ignore */ } } }
}
function closeBell() { const ov = $('#bellOverlay'); if (ov) { const wasOpen = !ov.hidden; ov.hidden = true; if (wasOpen) restoreOverlayFocus(); } }
function briefSummaryHTML(data, plans, config, group, opts) {
  const o = opts || {}; const asOf = data.meta && data.meta.asOf ? data.meta.asOf : new Date().toISOString().slice(0, 10);
  const inits = (data.initiatives || []).filter(i => !i.archived && (group === 'all' || !group || L.inScope(i, group)));
  const s = L.summarize(data, asOf, plans || {}, group || 'all');
  const money = (n) => n === 0 ? '$0M' : n < 10 ? '$' + n.toFixed(1) + 'M' : '$' + Math.round(n) + 'M';
  const B = { delivered: 0, ontrack: 0, atrisk: 0, waiting: 0 }; let totalInv = 0;
  for (const i of inits) { const st = L.tileState(i, asOf); const k = (st === 'hit' || L.isAchieved(i, asOf)) ? 'delivered' : (st === 'critical' || st === 'behind') ? 'atrisk' : st === 'none' ? 'waiting' : 'ontrack'; B[k] += i.investment || 0; totalInv += i.investment || 0; }
  const pct = n => totalInv ? Math.round(n / totalInv * 100) : 0;
  const results = [];
  for (const i of inits) for (const r of (i.results || [])) { const p = L.paceInfo(r, asOf); if (p.state === 'pending') continue; results.push({ init: i, r, p }); }
  const paceName = { critical: 'At risk', behind: 'Behind pace', onpace: 'On pace', ahead: 'Ahead of pace', hit: 'Complete' };
  const groups = {};
  for (const i of inits) { const st = L.tileState(i, asOf); (groups[i.group] = groups[i.group] || { critical: 0, behind: 0, onpace: 0, ahead: 0, hit: 0, none: 0 })[st]++; }
  const asks = (s.escalations || []).map(q => { const rt = L.deciderFor(data, q.init, q.plan || {}); return { init: q.init, ask: (q.plan && q.plan.ask) || 'Decision needed', who: rt.known ? rt.name + (rt.title ? ' · ' + rt.title : '') : 'Needs a decision maker — route it', plan: q.plan || {} }; });
  const risks = (s.queue || []).filter(q => !q.escalated).slice(0, 8).map(q => { const ex = (q.ex || []).slice().sort((a, b) => b.weight - a.weight)[0]; const openB = (q.init.blockers || []).filter(b => !b.resolvedOn); return { init: q.init, why: (ex && ex.text) || q.init.why || '', blockers: openB.length }; });
  const atRisk = inits.filter(i => ['critical', 'behind'].includes(L.tileState(i, asOf))).slice(0, 10).map(i => ({ init: i, est: L.estimateInitiative(i, asOf) }));
  const fmtDate = (d) => d ? L.fmtDate(d) : '—';
  return `<article class="print-brief">
    <header class="pb-head"><div class="pb-kicker">${esc((config && config.workspace) || (data.meta && data.meta.company) || 'Helm')} · ${o.snapshot ? 'Read-only snapshot' : 'Monday brief'} · ${esc(L.fmtLongDate(asOf))}${group && group !== 'all' ? ' · Scope: ' + esc(group) : ''}</div>
      <h1>${esc(L.headline(s))}</h1><p class="pb-lede">${esc(L.lede(s))}</p></header>
    <section class="pb-sec"><h2>Results vs targets</h2>${results.length ? `<table class="pb-table"><thead><tr><th>Initiative</th><th>Result</th><th>Current</th><th>Target</th><th>Pace</th><th>Status</th></tr></thead><tbody>${results.slice(0, 24).map(x => `<tr><td>${esc(x.init.shortName || x.init.name)}</td><td>${esc(x.r.label)}</td><td>${esc(L.fmtValue(x.r))}</td><td>${esc(L.fmtValue(x.r, x.r.target))}</td><td>${L.fmtPct(x.p.ratio)}</td><td>${esc(paceName[x.p.state] || x.p.state)}</td></tr>`).join('')}</tbody></table>` : '<p>No live results in scope.</p>'}</section>
    <section class="pb-sec"><h2>Where the committed money sits</h2><p><b>${money(B.atrisk)} (${pct(B.atrisk)}%)</b> behind or at risk · ${money(B.delivered + B.ontrack)} (${pct(B.delivered + B.ontrack)}%) delivered or on track · ${money(B.waiting)} (${pct(B.waiting)}%) waiting on go-live · total ${money(totalInv)} across ${inits.length} initiatives.</p></section>
    <section class="pb-sec"><h2>Portfolio momentum</h2><table class="pb-table"><thead><tr><th>Portfolio</th><th>At risk</th><th>Behind</th><th>On pace</th><th>Ahead</th><th>Complete</th></tr></thead><tbody>${Object.entries(groups).sort((a, b) => (b[1].critical + b[1].behind) - (a[1].critical + a[1].behind)).map(([g, c]) => `<tr><td>${esc(g)}</td><td>${c.critical}</td><td>${c.behind}</td><td>${c.onpace}</td><td>${c.ahead}</td><td>${c.hit}</td></tr>`).join('')}</tbody></table></section>
    <section class="pb-sec"><h2>Decisions needed</h2>${asks.length ? `<ul class="pb-list">${asks.map(a => `<li><b>${esc(a.init.shortName || a.init.name)}</b> — ${esc(a.ask)}<br><small>Decides: ${esc(a.who)}${a.plan.when ? ' · wanted by ' + esc(fmtDate(a.plan.when)) : ''}</small></li>`).join('')}</ul>` : '<p>No open decision asks in scope.</p>'}</section>
    <section class="pb-sec"><h2>What's slipping</h2>${risks.length ? `<ul class="pb-list">${risks.map(r => `<li><b>${esc(r.init.shortName || r.init.name)}</b> — ${esc(r.why)}${r.blockers ? ' · ' + r.blockers + ' open blocker' + (r.blockers === 1 ? '' : 's') : ''}</li>`).join('')}</ul>` : '<p>No other exceptions in scope.</p>'}</section>
    <section class="pb-sec"><h2>When it lands</h2>${atRisk.length ? `<table class="pb-table"><thead><tr><th>Initiative</th><th>Plan finish</th><th>Projected finish</th><th>Variance</th></tr></thead><tbody>${atRisk.map(x => `<tr><td>${esc(x.init.shortName || x.init.name)}</td><td>${esc(fmtDate(x.est.plannedFinish))}</td><td>${esc(x.est.remaining === 0 ? 'Complete' : x.est.beyondHorizon ? 'Not on course this year' : fmtDate(x.est.forecastWithBlockers))}</td><td>${x.est.varianceDays == null ? '—' : x.est.varianceDays > 0 ? '+' + Math.round(x.est.varianceDays / 7) + 'w' : x.est.varianceDays < 0 ? Math.round(x.est.varianceDays / 7) + 'w' : 'on plan'}</td></tr>`).join('')}</tbody></table>` : '<p>No at-risk or behind initiatives in scope.</p>'}</section>
    ${(() => { const rv = L.completedReviews(data, asOf, group || 'all'); if (!rv.length) return ''; return `<section class="pb-sec"><h2>What's complete — did it deliver?</h2><ul class="pb-list">${rv.map(r => { const d = r.daysVariance; const t = d == null ? '' : d === 0 ? 'on time' : Math.abs(d) + 'd ' + (d < 0 ? 'early' : 'late'); const c = r.costVariance == null ? '' : r.costVariance === 0 ? 'on budget' : L.fmtMoney(Math.abs(r.costVariance)) + (r.costVariance < 0 ? ' under' : ' over'); return `<li><b>${esc(r.init.shortName || r.init.name)}</b> — ${esc(r.verdict)}${t ? ' · ' + esc(t) : ''}${c ? ' · ' + esc(c) : ''}${r.adoptionPct != null ? ' · ' + r.adoptionPct + '% adoption' : ''}${r.primaryRealizationPct != null ? ' · ' + r.primaryRealizationPct + '% of the committed gain' : ''}.${r.primary ? ' ' + esc(r.primary.r.label) + ': ' + esc(L.fmtValue(r.primary.r, r.primary.before)) + ' → ' + esc(L.fmtValue(r.primary.r)) + ' (target ' + esc(L.fmtValue(r.primary.r, r.primary.r.target)) + ')' : ''}${r.primary && r.primary.note ? ' — ' + esc(r.primary.note) : ''}</li>`; }).join('')}</ul></section>`; })()}
    <footer class="pb-foot">${esc((config && config.workspace) || 'Helm')} · synthetic demo data · generated ${esc(o.generatedAt || new Date().toISOString().slice(0, 16).replace('T', ' '))} · ${o.snapshot ? 'frozen snapshot' : 'live portfolio'}</footer>
  </article>`;
}
function openPrintBrief() {
  const old = $('#printBrief'); if (old) old.remove();
  const wrap = document.createElement('div'); wrap.id = 'printBrief'; wrap.className = 'print-shell';
  wrap.innerHTML = `<div class="print-toolbar"><b>Print summary · full text</b><button type="button" class="btn small" id="printDownloadPdf">Download visual deck PDF</button><button type="button" class="btn small primary" id="printGo">Print / Save as PDF</button><button type="button" class="btn small ghost" id="printClose">Close</button></div>${briefSummaryHTML(state.data, state.plans, state.config, state.group)}`;
  document.body.appendChild(wrap);
  const go = $('#printGo'); if (go) go.addEventListener('click', () => { try { window.print(); } catch { /* ignore */ } });
  const pdl = $('#printDownloadPdf'); if (pdl) pdl.addEventListener('click', () => { downloadBriefPdf(); toast('Brief PDF downloaded — helm-brief-' + asOf() + '.pdf'); });
  const cl = $('#printClose'); if (cl) cl.addEventListener('click', () => wrap.remove());
}
async function renderSnapshot(id) {
  const main = $('#main'); if (!main) return;
  main.innerHTML = '<div class="view view-enter snapshot-view"><p class="q-meta" style="padding:20px 0">Loading snapshot…</p></div>';
  const r = await apiReq('GET', './api/snapshot/' + encodeURIComponent(id));
  if (!r.ok || !r.data || !r.data.payload) { main.innerHTML = `<div class="view view-enter snapshot-view"><p class="q-meta" style="padding:20px 0">${esc((r.data && r.data.error) || 'That snapshot link is not valid or has expired.')}</p><a class="linkish" href="#/">Open Helm →</a></div>`; return; }
  const d = r.data; const p = d.payload || {};
  main.innerHTML = `<div class="view view-enter snapshot-view">
    <div class="snapshot-banner"><span class="pill neutral">Read-only snapshot · text only</span> Frozen <b>${esc(fmtChangeWhen(d.at))}</b> by <b>${esc(d.createdBy || 'Helm')}</b>${p.asOf ? ' · data as of ' + esc(L.fmtLongDate(p.asOf)) : ''} · this copy never changes. <span class="snap-note">Lightweight text-only version — charts and slides stay in the app. Download the visual deck PDF for the slide version.</span><button type="button" class="btn small primary" id="snapDownloadPdf">Download PDF (visual deck)</button><a class="linkish" href="#/">Open live Helm →</a></div>
    ${briefSummaryHTML(p.data || { initiatives: [], meta: {} }, p.plans || {}, p.config || state.config, p.group || 'all', { snapshot: true, generatedAt: fmtChangeWhen(d.at) })}
  </div>`;
  const sdl = $('#snapDownloadPdf'); if (sdl) sdl.addEventListener('click', () => { try { const built = buildDeckPdfBytes(p.data || { initiatives: [] }, p.plans || {}, p.config || state.config, p.group || 'all', { asOf: p.asOf, snapshotLabel: 'Read-only snapshot · frozen ' + fmtChangeWhen(d.at) }); const fn = 'helm-brief-snapshot-' + (p.asOf || 'frozen') + '.pdf'; downloadPdfBytes(built.bytes, fn); toast('Snapshot PDF downloaded — ' + built.pages + ' slides · ' + fn); } catch (e) { toast('Could not build the snapshot PDF'); } });
  window.scrollTo(0, 0);
}

function sanitizeSavedViews(raw) {
  const out = {}; if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for (const name of Object.keys(raw)) {
    if (n++ >= 200 || !name || name.length > 120 || name === '__proto__' || name === 'constructor') continue;
    const v = raw[name]; if (!v || typeof v !== 'object') continue;
    const clean = { portfolio: [], feed: [] };
    for (const kind of ['portfolio', 'feed']) {
      const list = Array.isArray(v[kind]) ? v[kind] : [];
      clean[kind] = list.slice(0, 20).filter(x => x && typeof x === 'object' && typeof x.id === 'string' && typeof x.name === 'string').map(x => kind === 'portfolio'
        ? { id: x.id.slice(0, 40), name: x.name.slice(0, 40), paceFilter: typeof x.paceFilter === 'string' ? x.paceFilter.slice(0, 20) : 'all', group: typeof x.group === 'string' ? x.group.slice(0, 60) : 'all' }
        : { id: x.id.slice(0, 40), name: x.name.slice(0, 40), feedScope: typeof x.feedScope === 'string' ? x.feedScope.slice(0, 20) : 'mine', feedFilter: typeof x.feedFilter === 'string' ? x.feedFilter.slice(0, 20) : 'all', feedWho: typeof x.feedWho === 'string' ? x.feedWho.slice(0, 20) : 'all' });
    }
    out[name] = clean;
  }
  return out;
}
function userSavedViews() { const u = currentUser(); const all = state.savedViews || {}; const mine = all[u.name] || {}; return { portfolio: Array.isArray(mine.portfolio) ? mine.portfolio : [], feed: Array.isArray(mine.feed) ? mine.feed : [] }; }
function savedViewsHTML(kind) {
  const v = userSavedViews()[kind] || [];
  return `<div class="saved-views fx-saved" data-sv-kind="${kind}"><span class="sv-lab">Saved views</span>${v.map(x => `<span class="sv-chip"><button type="button" class="linkish" data-kind="${kind}" data-apply-view="${esc(x.id)}">${esc(x.name)}</button><button type="button" class="sv-x" data-kind="${kind}" data-del-view="${esc(x.id)}" aria-label="Delete view ${esc(x.name)}">×</button></span>`).join('')}<button type="button" class="fx-saveview" data-save-view="${kind}">+ Save view</button></div>`;
}

function saveCurrentView(kind) {
  const u = currentUser(); if (!u || u.guest) { toast('Sign in to save views'); return; }
  const defName = kind === 'portfolio' ? (state.paceFilter === 'all' ? 'All initiatives' : state.paceFilter + ' initiatives') : (state.feedScope + ' · ' + state.feedFilter);
  const name = prompt('Name this view', defName); if (!name || !name.trim()) return;
  const all = { ...(state.savedViews || {}) }; const mine = all[u.name] || { portfolio: [], feed: [] };
  const view = kind === 'portfolio'
    ? { id: 'v-' + Date.now().toString(36), name: name.trim().slice(0, 40), paceFilter: state.paceFilter, group: state.group }
    : { id: 'v-' + Date.now().toString(36), name: name.trim().slice(0, 40), feedScope: state.feedScope, feedFilter: state.feedFilter, feedWho: state.feedWho };
  const list = (mine[kind] || []).slice(-19); list.push(view); mine[kind] = list; all[u.name] = mine; state.savedViews = all; persist();
  refreshCurrentView(); toast('Saved view “' + view.name + '”');
}
function applySavedView(kind, id) {
  const v = (userSavedViews()[kind] || []).find(x => x.id === id); if (!v) return;
  if (kind === 'portfolio') { state.paceFilter = ['critical', 'behind', 'onpace', 'ahead', 'hit', 'none'].includes(v.paceFilter) ? v.paceFilter : 'all'; state.group = v.group || 'all'; renderPortfolio(); toast('Applied view “' + v.name + '”'); }
  else { state.feedScope = ['mine', 'following', 'all'].includes(v.feedScope) ? v.feedScope : 'mine'; state.feedFilter = FEED_TAXONOMY[v.feedFilter] ? v.feedFilter : 'all'; state.feedWho = ['all', 'mine', 'projects', 'mentions'].includes(v.feedWho) ? v.feedWho : 'all'; persist(); renderFeed(); toast('Applied view “' + v.name + '”'); }
}
function deleteSavedView(kind, id) {
  const u = currentUser(); const all = { ...(state.savedViews || {}) }; const mine = all[u.name] || { portfolio: [], feed: [] };
  mine[kind] = (mine[kind] || []).filter(x => x.id !== id); all[u.name] = mine; state.savedViews = all; persist(); refreshCurrentView(); toast('View removed');
}
let overlayReturnFocus = null;
function rememberOverlayFocus() { const el = document.activeElement; if (el && el !== document.body) overlayReturnFocus = el; }
function restoreOverlayFocus() { const el = overlayReturnFocus; overlayReturnFocus = null; if (el && document.body.contains(el) && typeof el.focus === 'function') { try { el.focus(); } catch { /* ignore */ } } }
const TOUR_STEPS = [
  { view: null, title: 'Welcome to Helm', text: 'Helm is the executive project view: what changed, what needs a decision, and whether the committed money is on track. This 60-second tour shows the five places you will use most.' },
  { view: '#/brief', title: 'The Brief', text: 'The Monday brief for executives. One idea per slide: results vs targets, where the money sits, decisions needed and what is slipping. Arrow keys move between slides.' },
  { view: '#/feed', title: 'My feed', text: 'Your own view: updates on work you own or follow, plus anything waiting on you. Tag people with @ and reply in comments; mentions and replies land in the bell.' },
  { view: '#/portfolio', title: 'Portfolio', text: 'Every initiative with its pace and owner. Filter by portfolio or pace, save views you check often, and open any card for the full story, blockers and plan.' },
  { view: '#/decisions', title: 'Decisions and Value', text: 'Decisions lists every ask with the person who can actually decide it. Value shows what the portfolio has delivered against plan.' },
  { view: null, title: 'Search, bell and shortcuts', text: 'Press / to search initiatives and people. The bell holds mentions, comments and access changes. Press ? any time for keyboard shortcuts. That is the tour.' },
];
let tourIndex = 0;
function tourKey() { const u = currentUser(); return 'helm.tour.v1.' + (u && u.name ? u.name : 'guest'); }
function tourSeen() { try { return localStorage.getItem(tourKey()) === '1'; } catch { return true; } }
function markTourSeen() { try { localStorage.setItem(tourKey(), '1'); } catch { /* ignore */ } }
function startTour() {
  const ov = $('#tourOverlay'); if (!ov) return;
  closeShortcuts(); rememberOverlayFocus(); tourIndex = 0; ov.hidden = false; renderTour();
}
function closeTour() { const ov = $('#tourOverlay'); if (!ov) return; const was = !ov.hidden; ov.hidden = true; markTourSeen(); if (was) restoreOverlayFocus(); }
function tourNext() { if (tourIndex >= TOUR_STEPS.length - 1) { closeTour(); toast('Tour finished — press ? any time for shortcuts'); return; } tourIndex++; renderTour(); }
function tourBack() { if (tourIndex > 0) { tourIndex--; renderTour(); } }
function renderTour() {
  const st = TOUR_STEPS[tourIndex]; if (!st) return;
  const stepEl = $('#tourStep'), body = $('#tourBody'), dots = $('#tourDots'), back = $('#tourBack'), next = $('#tourNext');
  if (stepEl) stepEl.textContent = 'Step ' + (tourIndex + 1) + ' of ' + TOUR_STEPS.length;
  if (body) body.innerHTML = `<h3>${esc(st.title)}</h3><p>${esc(st.text)}</p>`;
  if (dots) dots.innerHTML = TOUR_STEPS.map((_, i) => `<button type="button" class="tour-dot${i === tourIndex ? ' is-on' : ''}" data-tour-go="${i}" aria-label="Go to step ${i + 1}"></button>`).join('');
  if (back) back.disabled = tourIndex === 0;
  if (next) next.textContent = tourIndex === TOUR_STEPS.length - 1 ? 'Finish' : 'Next';
  let dest = st.view;
  if (dest === '#/brief' && !canViewExecBrief()) dest = '#/feed';
  if (dest && (location.hash || '#/') !== dest) location.hash = dest;
  const nx = $('#tourNext'); if (nx) { try { nx.focus(); } catch { /* ignore */ } }
}
function maybeAutoTour() {
  if (tourSeen()) return;
  const u = currentUser(); if (!u || u.guest) return;
  setTimeout(() => {
    if (tourSeen()) return;
    const ov = $('#tourOverlay'); if (!ov || !ov.hidden) return;
    if (state.signinOpen || state.presenting) return;
    startTour();
  }, 1100);
}

function openShortcuts() { rememberOverlayFocus(); const ov = $('#shortcutsOverlay'); if (ov) { ov.hidden = false; const c = $('#shortcutsClose'); if (c) c.focus(); } }
function closeShortcuts() { const ov = $('#shortcutsOverlay'); if (ov) ov.hidden = true; restoreOverlayFocus(); }

function csvCell(v) { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function downloadCSV(filename, rows) {
  const text = '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); const url = URL.createObjectURL(blob);
  a.href = url; a.download = filename; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch { /* ignore */ } }, 1500);
}
function exportPortfolioCSV() {
  const d = state.data, A = asOf(), pf = state.paceFilter || 'all';
  const inits = d.initiatives.filter(i => L.inScope(i, state.group) && paceMatch(L.tileState(i, A), pf));
  const rows = [['Initiative', 'Code', 'Portfolio', 'Owner', 'Pace', 'Derived health', 'Reported health', 'Investment ($M)', 'Plan finish', 'Projected finish', 'Variance (weeks)', 'Open blockers', 'Why']];
  for (const i of inits) {
    const plan = state.plans[i.id] || {}; const est = L.estimateInitiative(i, A); const dh = L.derivedHealth(i, A);
    let ex = []; try { ex = L.deriveExceptions(i, A).sort((a, b) => b.weight - a.weight); } catch { /* ignore */ }
    const openB = (i.blockers || []).filter(b => !b.resolvedOn).length;
    const forecast = est.remaining === 0 ? 'Complete' : est.beyondHorizon ? 'Not on course this year' : (est.forecastWithBlockers || '');
    const varW = est.varianceDays == null ? '' : Math.round(est.varianceDays / 7);
    rows.push([i.name, i.code || '', i.group || '', i.owner || '', L.tileState(i, A), (dh && dh.label) || '', i.reportedHealth || '', i.investment == null ? '' : i.investment, plan.when || '', forecast, varW, openB, (ex[0] && ex[0].text) || i.why || '']);
  }
  downloadCSV('helm-portfolio-' + A + '.csv', rows);
  toast('Portfolio CSV exported — ' + inits.length + ' initiative' + (inits.length === 1 ? '' : 's'));
}
function exportDecisionsCSV() {
  const d = state.data, A = asOf(); const led = L.decisionLedger(d, A, state.plans, state.group);
  const rows = [['Status', 'Initiative', 'Ask', 'Decider', 'Decider title', 'Decider known', 'Exec ask', 'Wanted by', 'Decided on', 'Decision', 'Decided by', 'Assignee', 'Follow-through', 'Note']];
  for (const o of led.open) {
    const rt = o.decider || {}; const plan = o.plan || {};
    rows.push(['Open', o.init ? o.init.name : '', o.ask || '', rt.known ? rt.name : 'Needs a decision maker', rt.known ? (rt.title || '') : '', rt.known ? 'yes' : 'no', o.execAsk ? 'yes' : 'no', plan.when || '', '', '', '', '', '', (plan.decision && plan.decision.note) || '']);
  }
  for (const x of led.decided) {
    rows.push(['Decided', x.init ? x.init.name : (x.initCode || ''), x.ask || '', '', '', '', '', '', x.decidedOn || '', x.decision || '', x.decidedBy || '', x.assignee || '', x.followThrough || '', x.note || '']);
  }
  downloadCSV('helm-decisions-' + A + '.csv', rows);
  toast('Decisions CSV exported — ' + (led.open.length + led.decided.length) + ' rows');
}
function snapshotStatus(s) { if (s.revokedAt) return 'revoked'; if (s.expiresAt && Date.parse(s.expiresAt) < Date.now()) return 'expired'; return 'active'; }
function snapshotRowsHTML(list) {
  if (!list.length) return '<p class="q-meta">No snapshot links yet. Create one above and share it with anyone who needs a frozen read-only copy.</p>';
  const u = currentUser();
  return '<div class="dir-wrap"><table class="dir-table snap-table"><thead><tr><th>Created</th><th>By</th><th>Expires</th><th>Status</th><th></th></tr></thead><tbody>' + list.map(s => {
    const st = snapshotStatus(s); const canRevoke = st === 'active' && (s.createdBy === u.name || can('settings.manage'));
    return `<tr><td>${esc(fmtChangeWhen(s.at))}</td><td>${esc(s.createdBy || '')}</td><td>${s.expiresAt ? esc(fmtChangeWhen(s.expiresAt)) : 'Never'}</td><td><span class="pill ${st === 'active' ? 'good' : st === 'expired' ? 'warn' : 'bad'}">${esc(st)}</span></td><td>${st === 'active' ? `<button type="button" class="btn small ghost" data-snap-copy="${esc(s.id)}">Copy link</button>` : ''}${canRevoke ? `<button type="button" class="btn small ghost" data-snap-revoke="${esc(s.id)}">Revoke</button>` : ''}</td></tr>`;
  }).join('') + '</tbody></table></div>';
}
async function openSnapshotsSheet() {
  if (!SERVER.on || !SERVER.user) {
    openSheet('Share this brief', '<p class="plan-hint">Read-only snapshot links (lightweight text-only frozen copies, no charts) need the Helm server (run node server.mjs). On this hosted demo you can share the brief as a visual PDF slide deck or as lightweight text — both work right here.</p><div class="people-actions"><button type="button" class="btn small primary" id="staticSharePdf">Share visual PDF deck (default)</button><button type="button" class="btn small" id="staticShareText">Share as text only</button><button type="button" class="btn small ghost" id="staticPrint">Print / PDF view</button></div>');
    const scard = $('#sheetCard'); if (scard) {
      const a = scard.querySelector('#staticSharePdf'); if (a) a.addEventListener('click', () => { closeSheet(); openShare(briefShareCtx()); });
      const b = scard.querySelector('#staticShareText'); if (b) b.addEventListener('click', () => { closeSheet(); openShare({ ...briefShareCtx(), defaultFormat: 'text' }); });
      const c = scard.querySelector('#staticPrint'); if (c) c.addEventListener('click', () => { closeSheet(); openPrintBrief(); });
    }
    return;
  }
  openSheet('Read-only snapshot links', `<p class="plan-hint">A snapshot is a lightweight text-only frozen copy of the brief — no charts or slides — at a read-only link that expires and can be revoked. For the visual slide version use Share → PDF summary instead.</p>
    <div class="snap-create"><label class="field-inline"><span>Link expires</span><select id="snapTtl" aria-label="Snapshot expiry"><option value="7">After 7 days</option><option value="30" selected>After 30 days</option><option value="90">After 90 days</option><option value="0">Never (not recommended)</option></select></label><button type="button" class="btn small primary" id="snapCreate">Create snapshot link</button></div>
    <div id="snapList"><p class="q-meta">Loading links…</p></div>`);
  const card = $('#sheetCard'); if (!card) return;
  const listBox = card.querySelector('#snapList');
  const load = async () => {
    const r = await apiReq('GET', './api/snapshots');
    if (!r.ok) { if (listBox) listBox.innerHTML = `<p class="q-meta">${esc((r.data && r.data.error) || 'Could not load snapshot links')}</p>`; return; }
    const list = r.data.snapshots || [];
    if (listBox) listBox.innerHTML = snapshotRowsHTML(list);
    if (listBox) listBox.querySelectorAll('[data-snap-copy]').forEach(b => b.addEventListener('click', () => { const url = location.origin + location.pathname + '#/snapshot/' + b.dataset.snapCopy; const ok = copyToClipboard(url); toast(ok ? 'Snapshot link copied' : 'Snapshot link: ' + url); }));
    if (listBox) listBox.querySelectorAll('[data-snap-revoke]').forEach(b => b.addEventListener('click', async () => {
      if (!dangerArmed(b, 'Click again to revoke')) return;
      const rv = await apiReq('POST', './api/snapshots/' + encodeURIComponent(b.dataset.snapRevoke) + '/revoke');
      if (!rv.ok) { serverError(rv, 'Could not revoke the link'); return; }
      toast('Snapshot link revoked'); load();
    }));
  };
  const create = card.querySelector('#snapCreate');
  if (create) create.addEventListener('click', async () => {
    const ttlDays = Number(card.querySelector('#snapTtl').value) || 0;
    const r = await apiReq('POST', './api/snapshots', { group: state.group, ttlDays });
    if (!r.ok) { serverError(r, 'Could not create the snapshot'); return; }
    const url = location.origin + location.pathname + '#/snapshot/' + r.data.id;
    const ok = copyToClipboard(url);
    toast(ok ? 'Read-only snapshot link copied — ' + (r.data.expiresAt ? 'expires ' + fmtChangeWhen(r.data.expiresAt) : 'never expires') : 'Snapshot link: ' + url);
    load();
  });
  load();
}

function parseCSVText(text) {
  const rows = []; let row = [], cur = '', inQ = false;
  const s = String(text || '').replace(/^\ufeff/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQ) {
      if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (ch === '\r') { /* handled by \n */ }
    else cur += ch;
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}
const IMPORT_COL_ALIASES = {
  code: ['code', 'initiativecode', 'initiativeid', 'id'],
  name: ['name', 'initiative', 'initiativename', 'title'],
  short: ['shortname', 'short', 'shorttitle'],
  group: ['portfolio', 'domain', 'group', 'area', 'portfolioarea'],
  owner: ['owner', 'initiativeowner', 'lead', 'accountable'],
  investment: ['investmentm', 'investment', 'investmentusd', 'investmentmm', 'funding', 'investmentmillion'],
  why: ['why', 'rationale', 'outcome', 'benefit'],
  health: ['reportedhealth', 'health', 'rag', 'statusrag'],
  planWhat: ['planwhat', 'plan', 'what', 'plansummary'],
  planWhen: ['planfinish', 'planwhen', 'when', 'finish', 'finishdate', 'plandate', 'targetdate'],
  resultLabel: ['resultlabel', 'result', 'kpi', 'keyresult', 'measure', 'resultname'],
  resultCurrent: ['resultcurrent', 'current', 'currentvalue'],
  resultTarget: ['resulttarget', 'target', 'targetvalue'],
  resultUnit: ['resultunit', 'unit'],
  resultBaseline: ['resultbaseline', 'baseline'],
  resultDeadline: ['resultdeadline', 'deadline', 'resultdate', 'duedate', 'periodend'],
  lowerBetter: ['resultlowerisbetter', 'lowerisbetter', 'lowerbetter'],
};
function importNormHeader(h) { return String(h || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function parseImportNumber(v) {
  if (v == null) return NaN; const s = String(v).trim().replace(/[$€£,%\s]/g, ''); if (!s) return NaN; const n = Number(s); return Number.isFinite(n) ? n : NaN;
}
function parseImportDate(v) {
  const s = String(v || '').trim(); if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0');
  const d = new Date(s); if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return '';
}
function importSlug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'imported'; }
function initiativesTemplateCSV() {
  const head = ['Code', 'Name', 'Short name', 'Portfolio', 'Owner', 'Investment ($M)', 'Why', 'Reported health', 'Plan what', 'Plan finish', 'Result label', 'Result current', 'Result target', 'Result unit', 'Result baseline', 'Result deadline', 'Result lower is better'];
  const rows = [
    ['EX-01', 'EXAMPLE — Supplier Portal Refresh', 'Supplier Portal Refresh', 'Technology', 'Reese Dalton', '4.5', 'Cut supplier onboarding time in half', 'Green', 'Replace the supplier intake form with a guided portal', '2026-10-31', 'Onboarding time', '12', '5', 'days', '12', '2026-11-30', 'yes'],
    ['EX-02', 'EXAMPLE — Field Safety Reporting', 'Field Safety Reporting', 'Operations', 'Rowan Bennett', '2.0', 'Every field incident reported the same day', 'Pending', 'Pilot on tablets in two regions', '2026-09-15', 'Incidents reported same day', '40', '95', '%', '40', '2026-12-31', 'no'],
  ];
  return [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
function importReportHTML(rep) {
  if (!rep) return '';
  const errs = rep.errors || [];
  return `<div class="import-report" id="importReport"><p><b>${esc(rep.fileName || 'CSV')}</b>: ${rep.added} added, ${rep.updated} updated, ${rep.skipped} skipped.</p>${errs.length ? `<details${errs.length <= 6 ? ' open' : ''}><summary>Rows skipped (${errs.length})</summary><ul>${errs.slice(0, 30).map(e => `<li>${esc(e)}</li>`).join('')}</ul></details>` : ''}</div>`;
}
function importInitiativesCSV(text, fileName) {
  const rows = parseCSVText(text);
  if (rows.length < 2) throw new Error('The CSV needs a header row and at least one initiative row');
  if (rows.length > 501) throw new Error('Too many rows — import at most 500 initiatives at a time');
  const headers = rows[0].map(importNormHeader);
  const col = {};
  for (const [key, aliases] of Object.entries(IMPORT_COL_ALIASES)) { const idx = headers.findIndex(h => aliases.includes(h)); if (idx >= 0) col[key] = idx; }
  if (col.name == null) throw new Error('The CSV needs a Name column (download the template to see the expected headers)');
  const u = currentUser(); if (!canAdminAny()) throw new Error('Only an Admin or Sub Admin can import initiatives');
  const d = state.data; const dir = directory(); const A = asOf();
  const byName = new Map(dir.map(p => [p.name.toLowerCase(), p]));
  d.portfolios = Array.isArray(d.portfolios) ? d.portfolios : [];
  const report = { fileName: fileName || 'import.csv', added: 0, updated: 0, skipped: 0, errors: [] };
  let rowNo = 1; let seq = 1;
  for (const r of rows.slice(1)) {
    rowNo++;
    const cell = (k) => col[k] == null ? '' : String(r[col[k]] == null ? '' : r[col[k]]).trim();
    try {
      const name = cell('name'); if (!name) throw new Error('Name is required');
      const codeRaw = cell('code');
      const group = cell('group') || 'General';
      let owner = cell('owner'); let ownerP = owner ? byName.get(owner.toLowerCase()) : null;
      if (!owner) { owner = u.name; ownerP = byName.get(owner.toLowerCase()) || null; }
      if (!ownerP) throw new Error('Owner "' + owner + '" is not in the directory');
      owner = ownerP.name;
      const inv = cell('investment') === '' ? 0 : parseImportNumber(cell('investment')); if (!Number.isFinite(inv) || inv < 0 || inv > 100000) throw new Error('Investment must be a number between 0 and 100000 ($M)');
      const healthRaw = cell('health').toLowerCase(); const health = /green|good|on track/.test(healthRaw) ? 'Green' : /yellow|amber|watch/.test(healthRaw) ? 'Yellow' : /red|bad|off/.test(healthRaw) ? 'Red' : 'Pending';
      const planWhat = cell('planWhat'); const planWhenRaw = cell('planWhen'); const planWhen = parseImportDate(planWhenRaw);
      if (planWhenRaw && !planWhen) throw new Error('Plan finish "' + planWhenRaw + '" is not a date (use YYYY-MM-DD)');
      const rLabel = cell('resultLabel'); let result = null;
      if (rLabel) {
        const target = parseImportNumber(cell('resultTarget')); const current = cell('resultCurrent') === '' ? 0 : parseImportNumber(cell('resultCurrent')); const baseline = cell('resultBaseline') === '' ? 0 : parseImportNumber(cell('resultBaseline'));
        if (!Number.isFinite(target)) throw new Error('Result target must be a number');
        if (!Number.isFinite(current) || !Number.isFinite(baseline)) throw new Error('Result current and baseline must be numbers');
        const dlRaw = cell('resultDeadline'); const dl = parseImportDate(dlRaw); if (dlRaw && !dl) throw new Error('Result deadline "' + dlRaw + '" is not a date (use YYYY-MM-DD)');
        const unit = cell('resultUnit') || '#'; const lb = /^(yes|true|1|y)$/i.test(cell('lowerBetter'));
        result = { label: rLabel, unit, target, current, baseline, lowerIsBetter: lb, periodEnd: dl || planWhen || (d.meta && d.meta.fyEnd) || A };
      }
      let init = codeRaw ? d.initiatives.find(i => String(i.code || '').toLowerCase() === codeRaw.toLowerCase()) : null;
      if (!init) init = d.initiatives.find(i => String(i.name || '').toLowerCase() === name.toLowerCase());
      let isNew = false;
      if (!init) {
        isNew = true;
        let code = codeRaw; if (!code) { let n = 1; do { code = 'IMP-' + String(n).padStart(2, '0'); n++; } while (d.initiatives.some(i => String(i.code || '').toLowerCase() === code.toLowerCase())); }
        let id; do { id = 'init-imp-' + Date.now().toString(36) + '-' + (seq++); } while (d.initiatives.some(i => i.id === id));
        init = { id, code, name, shortName: cell('short') || name.replace(/^\([^)]*\)\s*/, '').slice(0, 60), group, area: group, domains: [group], segments: [], regions: [], themes: [], programs: [], portfolios: [group], tags: [], owner, sponsor: '', poc: { name: owner, role: ownerP.title || 'Initiative Owner', email: ownerP.email || '' }, pgm: owner, pm: owner, funded: true, approval: 'Approved', status: 'In Execution', reportedHealth: health, approvedBy: 'CSV import', approvedOn: A, hasDependencyFlag: false, investment: inv, projects: [], milestones: [], results: [], narrative: '', blockers: [], why: cell('why'), pmoDecisions: [] };
        d.initiatives.push(init); report.added++;
      } else {
        init.name = name; if (codeRaw) init.code = codeRaw; if (cell('short')) init.shortName = cell('short'); init.group = group; init.portfolios = [group]; init.domains = [group]; init.area = group; init.owner = owner; init.investment = inv; init.reportedHealth = health; if (cell('why')) init.why = cell('why'); init.poc = { name: owner, role: ownerP.title || 'Initiative Owner', email: ownerP.email || '' }; report.updated++;
      }
      if (!d.portfolios.some(p => p.name === group)) d.portfolios.push({ id: 'pf-imp-' + importSlug(group), name: group, kind: 'domain', description: 'Added by CSV import' });
      init.results = Array.isArray(init.results) ? init.results : [];
      if (result) {
        const ex = init.results.find(x => String(x.label || '').toLowerCase() === result.label.toLowerCase());
        if (ex) Object.assign(ex, { unit: result.unit, target: result.target, baseline: result.baseline, current: result.current, lowerIsBetter: result.lowerIsBetter, periodEnd: result.periodEnd });
        else init.results.push({ id: 'res-imp-' + Date.now().toString(36) + '-' + (seq++), flavor: (result.unit === '$M' || result.unit === '$') ? '$' : 'KPI', label: result.label, unit: result.unit, target: result.target, baseline: result.baseline, current: result.current, lowerIsBetter: result.lowerIsBetter, periodStart: A, periodEnd: result.periodEnd, driver: { projectId: '', project: '', task: '', liveOn: A, live: true }, why: '' });
      }
      if (planWhat || planWhen) {
        const cur = state.plans[init.id] || { what: '', owner: '', when: '', escalate: false, ask: '' };
        state.plans[init.id] = { ...cur, what: planWhat || cur.what || '', when: planWhen || cur.when || '', owner: cur.owner || owner };
      }
      logChange(isNew ? 'initiative.import' : 'initiative.importUpdate', 'initiative', init.id, init.shortName, (isNew ? 'Added' : 'Updated') + ' from CSV' + (fileName ? ' (' + fileName + ')' : ''));
    } catch (e) { report.skipped++; report.errors.push('Row ' + rowNo + ': ' + String(e && e.message || e)); }
  }
  if (report.added || report.updated) {
    savePortfolioData();
    try { buildSearchIndex(); } catch { /* ignore */ }
  }
  return report;
}

function pdfSafe(s) {
  return String(s == null ? '' : s)
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/\u2192/g, '->').replace(/\u2190/g, '<-')
    .replace(/\u2022/g, '-').replace(/\u00A0/g, ' ').replace(/\u2265/g, '>=').replace(/\u2264/g, '<=').replace(/\u00D7/g, 'x')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '');
}
function pdfEsc(s) { return pdfSafe(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
function pdfWidth(str, size, bold) { return String(str).length * size * (bold ? 0.55 : 0.5); }
function pdfWrap(text, size, bold, maxWidth) {
  const out = [];
  for (const para of String(text == null ? '' : text).split(/\r?\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); continue; }
    let cur = '';
    for (const w of words) {
      const trial = cur ? cur + ' ' + w : w;
      if (pdfWidth(trial, size, bold) > maxWidth && cur) { out.push(cur); cur = w; } else cur = trial;
    }
    if (cur) out.push(cur);
  }
  return out;
}
function buildPdfFromBlocks(blocks, footerText) {
  const PW = 595.28, PH = 841.89, M = 48, CW = PW - M * 2;
  const pages = []; let ops = []; let y = PH - M;
  const newPage = () => { if (ops.length) pages.push(ops); ops = []; y = PH - M; };
  const ensure = (h) => { if (y - h < M + 26) newPage(); };
  const INK = '0.05 0.1 0.17', COBALT = '0.15 0.29 0.96', MUTED = '0.34 0.4 0.48';
  const addText = (x, text, size, bold, color, alignRight) => {
    const w = pdfWidth(text, size, bold); const px = alignRight ? Math.max(M, PW - M - w) : x;
    ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg ${px.toFixed(2)} ${y.toFixed(2)} Td (${pdfEsc(text)}) Tj ET`);
  };
  for (const b of blocks) {
    if (!b) continue;
    if (b.t === 'page') { newPage(); continue; }
    if (b.t === 'space') { y -= b.h || 8; continue; }
    if (b.t === 'rule') { ensure(10); ops.push(`0.84 0.8 0.73 rg ${M} ${(y - 4).toFixed(2)} ${CW} 0.8 re f`); y -= 12; continue; }
    if (b.t === 'h1') {
      const size = b.size || 22; const lines = pdfWrap(b.text, size, true, CW); ensure(lines.length * size * 1.2 + 6);
      for (const ln of lines) { addText(M, ln, size, true, INK); y -= size * 1.16; }
      y -= 4; continue;
    }
    if (b.t === 'h2') {
      const size = b.size || 12; ensure(size + 22); y -= 6;
      addText(M, String(b.text).toUpperCase(), size, true, COBALT); y -= size + 4;
      ops.push(`0.15 0.29 0.96 rg ${M} ${(y + 2).toFixed(2)} ${CW} 0.7 re f`); y -= 8; continue;
    }
    if (b.t === 'kicker') { const size = b.size || 8.5; ensure(size + 6); addText(M, pdfSafe(b.text).toUpperCase(), size, true, MUTED); y -= size + 8; continue; }
    if (b.t === 'p' || b.t === 'small' || b.t === 'note') {
      const size = b.t === 'p' ? (b.size || 10) : (b.t === 'small' ? (b.size || 8.5) : 8);
      const bold = !!b.bold; const col = (b.t === 'note' || b.t === 'small') ? MUTED : INK;
      const lines = pdfWrap(b.text, size, bold, CW - (b.indent || 0));
      for (const ln of lines) { if (!ln) { y -= size * 0.7; continue; } ensure(size * 1.35); addText(M + (b.indent || 0), ln, size, bold, col); y -= size * 1.38; }
      y -= b.gap == null ? 4 : b.gap; continue;
    }
    if (b.t === 'bullet') {
      const size = b.size || 9.5; const lines = pdfWrap(b.text, size, false, CW - 14);
      lines.forEach((ln, i) => { ensure(size * 1.35); if (i === 0) addText(M + 2, '-', size, false, INK); addText(M + 14, ln, size, false, INK); y -= size * 1.38; });
      y -= 2.5; continue;
    }
    if (b.t === 'kv') {
      const size = b.size || 9.5; ensure(size * 1.4);
      addText(M, b.left, size, !!b.bold, INK); addText(M, b.right, size, false, MUTED, true);
      y -= size * 1.45; continue;
    }
  }
  if (ops.length) pages.push(ops);
  if (!pages.length) pages.push([]);
  const total = pages.length;
  const footer = pdfSafe(footerText || 'Helm · synthetic demo data');
  const streams = pages.map((pg, i) => {
    const c = pg.slice(); const fy = 28;
    c.push(`BT /F1 8 Tf 0.5 0.55 0.62 rg ${M} ${fy} Td (${pdfEsc(footer)}) Tj ET`);
    const label = 'Page ' + (i + 1) + ' of ' + total;
    c.push(`BT /F1 8 Tf 0.5 0.55 0.62 rg ${(PW - M - pdfWidth(label, 8, false)).toFixed(2)} ${fy} Td (${pdfEsc(label)}) Tj ET`);
    return c.join('\n');
  });
  const objs = [];
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push('<< /Type /Pages /Kids [' + streams.map((_, i) => (5 + i * 2) + ' 0 R').join(' ') + '] /Count ' + streams.length + ' >>');
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  streams.forEach((st, i) => {
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${(6 + i * 2)} 0 R >>`);
    objs.push('<< /Length ' + st.length + ' >>\nstream\n' + st + '\nendstream');
  });
  let out = '%PDF-1.4\n'; const offsets = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const xrefPos = out.length;
  out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
  for (const off of offsets) out += String(off).padStart(10, '0') + ' 00000 n \n';
  out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xFF;
  return bytes;
}
function pdfBytesToBase64(bytes) {
  let s = ''; const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(s);
}
function briefPdfBlocks(data, plans, config, group, opts) {
  const o = opts || {}; const asOfD = (data.meta && data.meta.asOf) || new Date().toISOString().slice(0, 10);
  const inits = (data.initiatives || []).filter(i => !i.archived && (!group || group === 'all' || L.inScope(i, group)));
  const s = L.summarize(data, asOfD, plans || {}, group || 'all');
  const money = (n) => n === 0 ? '$0M' : n < 10 ? '$' + n.toFixed(1) + 'M' : '$' + Math.round(n) + 'M';
  const ws = (config && config.workspace) || (data.meta && data.meta.company) || 'Helm';
  const blocks = [];
  blocks.push({ t: 'kicker', text: ws + '  ·  ' + (o.label || 'Monday brief') + '  ·  ' + L.fmtLongDate(asOfD) + (group && group !== 'all' ? '  ·  Scope: ' + group : '') });
  blocks.push({ t: 'h1', text: L.headline(s) });
  blocks.push({ t: 'p', text: L.lede(s), size: 10.5, gap: 8 });
  blocks.push({ t: 'rule' });
  const paceName = { critical: 'At risk', behind: 'Behind pace', onpace: 'On pace', ahead: 'Ahead of pace', hit: 'Complete' };
  const results = [];
  for (const i of inits) for (const r of (i.results || [])) { let p; try { p = L.paceInfo(r, asOfD); } catch { continue; } if (!p || p.state === 'pending') continue; results.push({ init: i, r, p }); }
  blocks.push({ t: 'h2', text: 'Results vs targets' });
  if (results.length) { for (const x of results.slice(0, 14)) blocks.push({ t: 'kv', left: (x.init.shortName || x.init.name) + ' — ' + x.r.label, right: L.fmtValue(x.r) + ' / ' + L.fmtValue(x.r, x.r.target) + '  ·  ' + L.fmtPct(x.p.ratio) + '  ·  ' + (paceName[x.p.state] || x.p.state) }); if (results.length > 14) blocks.push({ t: 'small', text: '+ ' + (results.length - 14) + ' more results in Helm.' }); }
  else blocks.push({ t: 'p', text: 'No live results in scope.', size: 9.5 });
  const B = { delivered: 0, ontrack: 0, atrisk: 0, waiting: 0 }; let totalInv = 0;
  for (const i of inits) { const st = L.tileState(i, asOfD); const k = (st === 'hit' || L.isAchieved(i, asOfD)) ? 'delivered' : (st === 'critical' || st === 'behind') ? 'atrisk' : st === 'none' ? 'waiting' : 'ontrack'; B[k] += i.investment || 0; totalInv += i.investment || 0; }
  const pct = (n) => totalInv ? Math.round(n / totalInv * 100) : 0;
  blocks.push({ t: 'h2', text: 'Where the committed money sits' });
  blocks.push({ t: 'p', text: money(B.atrisk) + ' (' + pct(B.atrisk) + '%) behind or at risk · ' + money(B.delivered + B.ontrack) + ' (' + pct(B.delivered + B.ontrack) + '%) delivered or on track · ' + money(B.waiting) + ' (' + pct(B.waiting) + '%) waiting on go-live · total ' + money(totalInv) + ' across ' + inits.length + ' initiatives.' });
  const groups = {};
  for (const i of inits) { const st = L.tileState(i, asOfD); (groups[i.group] = groups[i.group] || { critical: 0, behind: 0, onpace: 0, ahead: 0, hit: 0, none: 0 })[st]++; }
  blocks.push({ t: 'h2', text: 'Portfolio momentum' });
  for (const [g, c] of Object.entries(groups).sort((a, b) => (b[1].critical + b[1].behind) - (a[1].critical + a[1].behind))) blocks.push({ t: 'kv', left: g, right: c.critical + ' at risk  ·  ' + c.behind + ' behind  ·  ' + c.onpace + ' on pace  ·  ' + c.ahead + ' ahead  ·  ' + c.hit + ' goal hit' });
  const asks = (s.escalations || []).map(q => { const rt = L.deciderFor(data, q.init, q.plan || {}); return { init: q.init, ask: (q.plan && q.plan.ask) || 'Decision needed', who: rt.known ? rt.name + (rt.title ? ' · ' + rt.title : '') : 'Needs a decision maker — route it', plan: q.plan || {} }; });
  blocks.push({ t: 'h2', text: 'Decisions needed' });
  if (asks.length) for (const a of asks.slice(0, 8)) blocks.push({ t: 'bullet', text: (a.init.shortName || a.init.name) + ' — ' + a.ask + '  (Decides: ' + a.who + (a.plan.when ? ' · wanted by ' + L.fmtDate(a.plan.when) : '') + ')' });
  else blocks.push({ t: 'p', text: 'No open decision asks in scope.' });
  const risks = (s.queue || []).filter(q => !q.escalated).slice(0, 8).map(q => { const ex = (q.ex || []).slice().sort((a, b) => b.weight - a.weight)[0]; const openB = (q.init.blockers || []).filter(b => !b.resolvedOn).length; return { init: q.init, why: (ex && ex.text) || q.init.why || '', blockers: openB }; });
  blocks.push({ t: 'h2', text: "What's slipping" });
  if (risks.length) for (const r of risks) blocks.push({ t: 'bullet', text: (r.init.shortName || r.init.name) + ' — ' + r.why + (r.blockers ? ' · ' + r.blockers + ' open blocker' + (r.blockers === 1 ? '' : 's') : '') });
  else blocks.push({ t: 'p', text: 'No other exceptions in scope.' });
  const atRisk = inits.filter(i => ['critical', 'behind'].includes(L.tileState(i, asOfD))).slice(0, 10).map(i => ({ init: i, est: L.estimateInitiative(i, asOfD) }));
  blocks.push({ t: 'h2', text: 'When it lands' });
  if (atRisk.length) for (const x of atRisk) { const plan = (plans || {})[x.init.id] || {}; const varTxt = x.est.varianceDays == null ? 'variance unknown' : x.est.varianceDays > 0 ? '+' + Math.round(x.est.varianceDays / 7) + 'w late' : x.est.varianceDays < 0 ? Math.round(x.est.varianceDays / 7) + 'w early' : 'on plan'; blocks.push({ t: 'kv', left: x.init.shortName || x.init.name, right: 'plan ' + (plan.when ? L.fmtDate(plan.when) : '—') + '  ·  projected ' + (x.est.remaining === 0 ? 'complete' : x.est.beyondHorizon ? 'not on course this year' : L.fmtDate(x.est.forecastWithBlockers)) + '  ·  ' + varTxt }); }
  else blocks.push({ t: 'p', text: 'No at-risk or behind initiatives in scope.' });
  blocks.push({ t: 'rule' });
  blocks.push({ t: 'note', text: ws + ' · synthetic demo data · generated ' + (o.generatedAt || new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC') + ' · ' + (o.label ? 'frozen snapshot' : 'live portfolio') });
  return blocks;
}
function initiativePdfBlocks(ctx) {
  const init = initById(ctx.initId); const A = asOf();
  if (!init) return briefPdfBlocks(state.data, state.plans, state.config, state.group, {});
  const derived = L.derivedHealth(init, A); const plan = state.plans[init.id] || {}; const ps = L.planState(init, plan, A); const est = L.estimateInitiative(init, A);
  const blocks = [];
  blocks.push({ t: 'kicker', text: 'Helm  ·  initiative brief  ·  ' + L.fmtLongDate(A) });
  blocks.push({ t: 'h1', text: init.name });
  blocks.push({ t: 'kv', left: 'Portfolio / owner / committed', right: (init.group || '') + '  ·  ' + (init.owner || 'No owner') + '  ·  ' + L.fmtMoney(init.investment) + ' (demo)' });
  blocks.push({ t: 'kv', left: 'Status', right: (derived.label || '') + (init.reportedHealth ? '  ·  reported ' + init.reportedHealth : '') });
  blocks.push({ t: 'rule' });
  if (init.why) { blocks.push({ t: 'h2', text: 'Why it matters' }); blocks.push({ t: 'p', text: init.why }); }
  if (init.narrative) { blocks.push({ t: 'h2', text: 'Narrative' }); blocks.push({ t: 'p', text: String(init.narrative).slice(0, 2200) }); }
  blocks.push({ t: 'h2', text: 'Where things stand' });
  blocks.push({ t: 'p', text: ctx.text || derived.label || '' });
  if (plan.what || plan.ask || plan.when) {
    blocks.push({ t: 'h2', text: 'Recovery plan' });
    if (plan.what) blocks.push({ t: 'p', text: 'Plan: ' + plan.what });
    if (plan.when) blocks.push({ t: 'p', text: 'By when: ' + L.fmtDate(plan.when) });
    if (plan.escalate && plan.ask) blocks.push({ t: 'p', text: 'Decision needed: ' + plan.ask });
    blocks.push({ t: 'small', text: 'Plan state: ' + ps.label });
  }
  if (est) {
    blocks.push({ t: 'h2', text: 'Timing' });
    blocks.push({ t: 'kv', left: 'Plan finish', right: plan.when ? L.fmtDate(plan.when) : '—' });
    blocks.push({ t: 'kv', left: 'Projected finish', right: est.remaining === 0 ? 'Complete' : est.beyondHorizon ? 'Not on course this year' : L.fmtDate(est.forecastWithBlockers) });
    blocks.push({ t: 'kv', left: 'Variance', right: est.varianceDays == null ? '—' : est.varianceDays > 0 ? '+' + Math.round(est.varianceDays / 7) + 'w late' : est.varianceDays < 0 ? Math.round(est.varianceDays / 7) + 'w early' : 'on plan' });
  }
  blocks.push({ t: 'rule' });
  blocks.push({ t: 'note', text: 'Open in Helm: ' + ctx.url + '  ·  synthetic demo data' });
  return blocks;
}
function briefShareCtx() { const s = L.summarize(state.data, asOf(), state.plans, state.group); return { scope: 'brief', defaultFormat: 'pdf', title: 'Monday brief · ' + L.fmtLongDate(asOf()), text: L.headline(s) + ' ' + L.lede(s), url: location.origin + location.pathname }; }
function briefPdfBytesFor(extra) {
  const o = extra || {};
  return buildDeckPdfBytes(state.data, state.plans, state.config, state.group, { asOf: o.asOf, snapshotLabel: o.snapshotLabel, length: o.length || state.briefLength }).bytes;
}
function sharePdfBytes() {
  if (shareCtx && shareCtx.scope === 'initiative') return buildPdfFromBlocks(initiativePdfBlocks(shareCtx), 'Helm · synthetic demo data · ' + L.fmtLongDate(asOf()));
  return briefPdfBytesFor({});
}
function sharePdfFilename() { if (shareCtx && shareCtx.scope === 'initiative') { const init = initById(shareCtx.initId); return 'helm-initiative-' + importSlug(init ? init.shortName : 'brief') + '-' + asOf() + '.pdf'; } return 'helm-brief-' + asOf() + '.pdf'; }
function downloadPdfBytes(bytes, filename) {
  const blob = new Blob([bytes], { type: 'application/pdf' }); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch { /* ignore */ } }, 2000);
}
function downloadBriefPdf() { downloadPdfBytes(briefPdfBytesFor({}), 'helm-brief-' + asOf() + '.pdf'); }
function applyShareMode() {
  const mode = state.shareFormat === 'text' ? 'text' : 'pdf';
  const pdfB = $('#shareModePdf'), textB = $('#shareModeText'), pdfPane = $('#sharePdfPane'), textPane = $('#shareTextPane');
  if (pdfB) { pdfB.classList.toggle('is-on', mode === 'pdf'); pdfB.setAttribute('aria-selected', mode === 'pdf' ? 'true' : 'false'); }
  if (textB) { textB.classList.toggle('is-on', mode === 'text'); textB.setAttribute('aria-selected', mode === 'text' ? 'true' : 'false'); }
  if (pdfPane) pdfPane.hidden = mode !== 'pdf';
  if (textPane) textPane.hidden = mode !== 'text';
  const note = $('#sharePdfNote');
  if (note) { const lk = L.normalizeDeckPreset(state.briefLength); const pr = L.deckPreset(lk); let n = 16; try { n = L.buildDeck(state.data, asOf(), state.plans, state.group, lk).slides.length; } catch { /* ignore */ } note.textContent = shareCtx && shareCtx.scope === 'initiative' ? 'A styled one-page PDF of this initiative brief: status, why it matters, narrative, plan, timing and a link. No link needed to read it.' : 'Visual deck PDF — ' + n + ' slides (' + pr.label + ' brief' + (lk === 'full' ? '' : ' · ' + pr.use) + '), charts and all. Ready to attach or print; no link needed to read it.'; }
  const nativeBtn = $('#sharePdfNative');
  if (nativeBtn) nativeBtn.hidden = !(navigator.share && navigator.canShare && window.File);
  const dl = $('#sharePdfDownload'); if (dl) dl.textContent = shareCtx && shareCtx.scope === 'initiative' ? 'Download initiative PDF' : 'Download brief PDF';
}
async function sharePdfOut(native) {
  if (!shareCtx) return;
  const bytes = sharePdfBytes(); const filename = sharePdfFilename(); const title = shareCtx.title || 'Helm';
  recordShare();
  if (native && navigator.share && window.File) {
    try { const file = new File([new Blob([bytes], { type: 'application/pdf' })], filename, { type: 'application/pdf' }); if (!navigator.canShare || navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title, text: title }); closeShare(); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  downloadPdfBytes(bytes, filename); toast('PDF downloaded — ' + filename); closeShare();
}
function disarmDanger(btn) {
  if (!btn) return;
  clearTimeout(Number(btn.dataset.armTimer) || 0);
  btn.dataset.armed = ''; btn.classList.remove('is-armed');
  if (btn.dataset.origHtml != null) { btn.innerHTML = btn.dataset.origHtml; delete btn.dataset.origHtml; }
  if (btn.dataset.origTitle != null) { btn.title = btn.dataset.origTitle; delete btn.dataset.origTitle; }
}
function dangerArmed(btn, label) {
  if (!btn) return true;
  const text = label || 'Click again to delete';
  if (btn.dataset.armed === '1') { disarmDanger(btn); return true; }
  disarmDanger(btn);
  btn.dataset.origHtml = btn.innerHTML; btn.dataset.origTitle = btn.title || '';
  btn.dataset.armed = '1'; btn.classList.add('is-armed'); btn.textContent = text; btn.title = 'Click again to confirm';
  clearTimeout(Number(btn.dataset.armTimer) || 0);
  btn.dataset.armTimer = String(setTimeout(() => { disarmDanger(btn); }, 4000));
  toast('Click again to confirm — ' + text.replace(/^Click again to /i, ''));
  return false;
}
function openJumpSheet() {
  const inits = (state.data.initiatives || []).filter(i => !i.archived).slice().sort((a, b) => String(a.group || '').localeCompare(String(b.group || '')) || String(a.name || '').localeCompare(String(b.name || '')));
  openSheet('Jump to an initiative', `<div class="jump-wrap"><input type="search" id="jumpSearch" class="dir-search" placeholder="Search by name, code, owner or portfolio…" aria-label="Search initiatives to jump to" autocomplete="off"><div id="jumpList" class="jump-list"></div></div>`);
  const card = $('#sheetCard'); if (!card) return;
  const inp = card.querySelector('#jumpSearch'); const list = card.querySelector('#jumpList'); if (!inp || !list) return;
  const draw = () => {
    const q = (inp.value || '').trim().toLowerCase(); const words = q.split(/\s+/).filter(Boolean);
    const hits = inits.filter(i => { const hay = [i.name, i.code, i.owner, i.group, i.shortName].join(' ').toLowerCase(); return words.every(w => hay.includes(w)); }).slice(0, 80);
    list.innerHTML = hits.length ? hits.map(i => { const st = L.tileState(i, asOf()); const meta = STATE_META[st] || { label: st, tone: 'neutral' }; return `<button type="button" class="jump-hit" data-jump-init="${esc(i.id)}"><b>${esc(i.name)}</b><span>${esc(i.group || '')}${i.code ? ' · ' + esc(i.code) : ''} · ${esc(i.owner || 'No owner')}</span><i class="pill ${esc(meta.tone)}">${esc(meta.label)}</i></button>`; }).join('') : '<p class="q-meta" style="padding:12px 0">No initiatives match that search.</p>';
    list.querySelectorAll('[data-jump-init]').forEach(b => b.addEventListener('click', () => { const id = b.dataset.jumpInit; closeSheet(); location.hash = '#/initiative/' + id; }));
  };
  inp.addEventListener('input', draw);
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); const first = list.querySelector('[data-jump-init]'); if (first) first.click(); } });
  draw(); inp.focus();
}

function buildDeckPdfBytes(data, plans, config, group, opts) {
  const o = opts || {}; const A = o.asOf || (data && data.meta && data.meta.asOf) || new Date().toISOString().slice(0, 10);
  const grp = group || 'all'; const pl = plans || {}; const cfg = config || {};
  const ws = (cfg.workspace || (data && data.meta && data.meta.company) || 'Helm');
  const length = L.normalizeDeckPreset(o.length); const preset = L.deckPreset(length);
  const deck = L.buildDeck(data, A, pl, grp, length); const s = deck.summary; const slides = deck.slides;
  const W = 960, H = 540; const pages = []; let ops = [];
  const C = { paper: '0.953 0.937 0.902', card: '0.988 0.98 0.961', ink: '0.051 0.102 0.169', muted: '0.337 0.396 0.478', rule: '0.835 0.8 0.725', cobalt: '0.153 0.286 0.961', cobaltSoft: '0.89 0.91 0.996', jade: '0.047 0.478 0.357', jadeSoft: '0.863 0.937 0.91', violet: '0.42 0.247 0.627', violetSoft: '0.925 0.895 0.969', amber: '0.949 0.663 0.231', amberText: '0.541 0.325 0', amberSoft: '0.976 0.91 0.8', red: '0.788 0.227 0.169', redSoft: '0.972 0.878 0.859', blue: '0.243 0.424 0.592', board: '0.039 0.086 0.149', light: '0.98 0.965 0.918', white: '1 1 1', grey: '0.741 0.714 0.647', greySoft: '0.925 0.906 0.875', soft: '0.93 0.915 0.88' };
  const Y = (y) => H - y;
  const rect = (x, y, w, h, color) => ops.push(`${color} rg ${x.toFixed(1)} ${Y(y + h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  const frame = (x, y, w, h, color, lw) => ops.push(`${color} RG ${lw || 1} w ${x.toFixed(1)} ${Y(y + h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`);
  const line = (x1, y1, x2, y2, color, lw) => ops.push(`${color} RG ${lw || 1} w ${x1.toFixed(1)} ${Y(y1).toFixed(1)} m ${x2.toFixed(1)} ${Y(y2).toFixed(1)} l S`);
  const circle = (cx, cy, r, color) => { const k = 0.5523 * r; ops.push(`${color} rg ${(cx + r).toFixed(2)} ${Y(cy).toFixed(2)} m ${(cx + r).toFixed(2)} ${(Y(cy) - k).toFixed(2)} ${(cx + k).toFixed(2)} ${Y(cy - r).toFixed(2)} ${cx.toFixed(2)} ${Y(cy - r).toFixed(2)} c ${(cx - k).toFixed(2)} ${Y(cy - r).toFixed(2)} ${(cx - r).toFixed(2)} ${(Y(cy) - k).toFixed(2)} ${(cx - r).toFixed(2)} ${Y(cy).toFixed(2)} c ${(cx - r).toFixed(2)} ${(Y(cy) + k).toFixed(2)} ${(cx - k).toFixed(2)} ${Y(cy + r).toFixed(2)} ${cx.toFixed(2)} ${Y(cy + r).toFixed(2)} c ${(cx + k).toFixed(2)} ${Y(cy + r).toFixed(2)} ${(cx + r).toFixed(2)} ${(Y(cy) + k).toFixed(2)} ${(cx + r).toFixed(2)} ${Y(cy).toFixed(2)} c f`); };
  const ellipse = (cx, cy, rx, ry, color) => { const kx = 0.5523 * rx, ky = 0.5523 * ry; ops.push(`${color} rg ${(cx + rx).toFixed(2)} ${Y(cy).toFixed(2)} m ${(cx + rx).toFixed(2)} ${(Y(cy) - ky).toFixed(2)} ${(cx + kx).toFixed(2)} ${Y(cy - ry).toFixed(2)} ${cx.toFixed(2)} ${Y(cy - ry).toFixed(2)} c ${(cx - kx).toFixed(2)} ${Y(cy - ry).toFixed(2)} ${(cx - rx).toFixed(2)} ${(Y(cy) - ky).toFixed(2)} ${(cx - rx).toFixed(2)} ${Y(cy).toFixed(2)} c ${(cx - rx).toFixed(2)} ${(Y(cy) + ky).toFixed(2)} ${(cx - kx).toFixed(2)} ${Y(cy + ry).toFixed(2)} ${cx.toFixed(2)} ${Y(cy + ry).toFixed(2)} c ${(cx + kx).toFixed(2)} ${Y(cy + ry).toFixed(2)} ${(cx + rx).toFixed(2)} ${(Y(cy) + ky).toFixed(2)} ${(cx + rx).toFixed(2)} ${Y(cy).toFixed(2)} c f`); };
  const txt = (x, baseline, str, size, bold, color, align) => { const t = pdfSafe(str); if (!t) return; const w = pdfWidth(t, size, bold); let px = x; if (align === 'right') px = x - w; else if (align === 'center') px = x - w / 2; ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg ${px.toFixed(2)} ${Y(baseline).toFixed(2)} Td (${pdfEsc(t)}) Tj ET`); };
  const wrap = (x, y, text, size, bold, color, maxW, lh, align) => { const lines = pdfWrap(text, size, bold, maxW); let yy = y; for (const ln of lines) { if (ln) txt(x, yy, ln, size, bold, color, align); yy += lh; } return yy; };
  const pill = (x, y, label, size, bg, fg) => { const t = pdfSafe(label); const w = pdfWidth(t, size || 8, true) + 16; rect(x, y - 11, w, 16, bg); txt(x + 8, y + (size || 8) * 0.32, t, size || 8, true, fg); return x + w + 6; };
  const short = (str, n) => { const t = String(str || ''); return t.length > n ? t.slice(0, n - 1).trimEnd() + '...' : t; };
  const money = (n) => n === 0 ? '$0M' : n < 10 ? '$' + n.toFixed(1) + 'M' : '$' + Math.round(n) + 'M';
  const inits = (data.initiatives || []).filter(i => !i.archived && L.inScope(i, grp));
  const stCol = { critical: { bg: C.red, fg: C.white }, behind: { bg: C.amber, fg: C.ink }, onpace: { bg: C.blue, fg: C.white }, ahead: { bg: C.jade, fg: C.white }, hit: { bg: C.violet, fg: C.white }, none: { bg: C.grey, fg: C.ink } };
  const stLabel = { critical: 'At risk', behind: 'Behind pace', onpace: 'On pace', ahead: 'Ahead of pace', hit: 'Complete', none: 'No live results yet' };
  const total = slides.length;
  const newPage = (bg) => { ops = []; pages.push(ops); rect(0, 0, W, H, bg || C.paper); };
  let slideNo = 0;
  const head = (kicker, title, sub) => {
    newPage(C.paper); rect(0, 0, W, 6, C.cobalt);
    txt(44, 36, String(kicker || '').toUpperCase(), 8.5, true, C.muted); txt(W - 44, 36, String(slideNo).padStart(2, '0') + ' / ' + String(total).padStart(2, '0'), 8.5, false, C.muted, 'right');
    let y = 76; txt(44, y, title, 23, true, C.ink);
    if (sub) y = wrap(44, y + 20, sub, 10, false, C.muted, W - 88, 14) - 14;
    return Math.max(y + 18, 124);
  };
  const foot = (text) => txt(44, 526, text || (ws + '  ·  Monday brief' + (length === 'full' ? '' : '  ·  ' + preset.label) + '  ·  ' + L.fmtLongDate(A) + '  ·  synthetic demo data'), 7.5, false, C.muted);
  // recommendations + steps (same logic as the on-screen brief)
  const noPlanCrit = s.queue.filter(q => q.ex.some(e => e.kind === 'result-critical') && L.planState(q.init, q.plan, A).key !== 'ready');
  const firstDue = s.escalations.map(q => q.plan && q.plan.when).filter(Boolean).sort()[0];
  const wins = s.wins.slice(0, 2); const decidedQ = s.queue.filter(q => q.plan && q.plan.decision && q.plan.decision.choice);
  const recs = [];
  if (s.escalations.length) recs.push({ tag: 'Decide', tone: 'cobalt', text: `${s.escalations.length === 1 ? 'One ask is' : 'Two asks are'} waiting on you — both costed, both time-bound.${firstDue ? ' The first is due ' + L.fmtDate(firstDue, false) + '.' : ''}` });
  if (noPlanCrit.length) { const g = {}; for (const q of noPlanCrit) g[q.init.group] = (g[q.init.group] || 0) + 1; const tg = Object.entries(g).sort((a, b) => b[1] - a[1])[0]; recs.push({ tag: 'Chase', tone: 'red', text: `${noPlanCrit.length} initiatives at risk of failure still have no recovery plan${tg ? ` — ${tg[0]} has ${tg[1]}` : ''}. Owners should post one before Friday.` }); }
  if (wins.length) recs.push({ tag: 'Copy', tone: 'jade', text: `Copy the ${wins[0].init.group} playbook from "${short(wins[0].init.shortName, 32)}" to its behind-pace peers before the next review.` });
  for (const q of decidedQ.slice(0, 1)) { const dd = q.plan.decision; recs.push({ tag: 'Follow', tone: 'cobalt', text: `${dd.assignee} (${dd.assigneeRole}) and ${q.init.poc ? q.init.poc.name : 'the POC'} are starting "${short(q.init.shortName, 32)}" — first update at the next brief.` }); }
  if (s.achieved && s.achieved.length) { const ai = s.achieved[0].init; recs.push({ tag: 'Celebrate', tone: 'jade', text: `"${short(ai.shortName, 34)}" hit its goal — recognize the team and schedule a post-mortem to bottle what worked.` }); }
  const REC_ORDER = { Decide: 0, Follow: 1, Chase: 2, Celebrate: 3, Copy: 4 }; recs.sort((a, b) => (REC_ORDER[a.tag] ?? 9) - (REC_ORDER[b.tag] ?? 9));
  const steps = [];
  if (s.escalations.length) steps.push({ who: 'You', text: `Answer the ${s.escalations.length === 1 ? 'ask' : s.escalations.length + ' asks'} in the decisions slides`, due: firstDue ? 'by ' + L.fmtDate(firstDue, false) : 'this week' });
  for (const q of decidedQ.slice(0, 1)) { const dd = q.plan.decision; steps.push({ who: 'Assignee', text: `Start "${short(q.init.shortName, 26)}" with ${q.init.poc ? q.init.poc.name : 'the POC'} — ${dd.assignee} leads`, due: 'this week' }); }
  if (noPlanCrit.length) steps.push({ who: 'PMO', text: `Get recovery plans written for ${noPlanCrit.length} initiatives at risk of failure`, due: 'by Fri 3 Jul' });
  if (wins.length) { const w = wins[0]; const peer = data.initiatives.find(i => i.id !== w.init.id && i.group === w.init.group && ['critical', 'behind'].includes(L.tileState(i, A))); if (peer) steps.push({ who: 'Owners', text: `Share the "${short(w.init.shortName, 28)}" playbook with ${short(peer.shortName, 26)}`, due: 'next review' }); }
  if (s.achieved && s.achieved.length) steps.push({ who: 'Sponsor', text: `Celebrate "${short(s.achieved[0].init.shortName, 28)}" and run its post-mortem`, due: 'this week' });
  if (s.behindOrCritical) steps.push({ who: 'ExCom', text: `Review the ${s.behindOrCritical} behind-pace initiatives`, due: 'next review' });

  let winIdx = 0; const winTotal = slides.filter(x => x.kind === 'win').length;
  for (let si = 0; si < slides.length; si++) {
    const slide = slides[si]; slideNo = si + 1; const kind = slide.kind;
    if (kind === 'cover') {
      newPage(C.ink); ellipse(800, 90, 210, 210, '0.17 0.14 0.12'); ellipse(860, 40, 120, 120, '0.25 0.19 0.11');
      txt(44, 52, (ws + '  ·  Monday brief  ·  ' + L.fmtLongDate(A)).toUpperCase(), 9, true, C.amber);
      let y = wrap(44, 180, L.headline(s), 30, true, C.light, W - 300, 36);
      wrap(44, y + 8, L.lede(s), 13, false, '0.8 0.82 0.84', W - 320, 19);
      line(44, 430, W - 44, 430, '0.24 0.27 0.32', 1);
      txt(44, 454, 'EXEC VIEW', 8, true, C.amber);
      txt(44, 476, `${s.initiativeCount} initiatives  ·  ${L.fmtMoney(s.investment)} committed (demo)  ·  ${s.groupCount} portfolios${grp !== 'all' ? '  ·  ' + grp : ''}`, 11, false, C.light);
      txt(W - 44, 476, o.snapshotLabel || 'Monday brief  ·  synthetic demo data', 8.5, false, '0.62 0.66 0.72', 'right');
      continue;
    }
    if (kind === 'results') {
      const bodyY = head('Results', 'Results vs targets', `${s.totalResults || 0} tracked results across OKRs, KPIs and dollars — and the milestones behind them.${grp !== 'all' ? ' Scope: ' + grp + '.' : ''}`);
      const okr = s.byFlavor.OKR || { on: 0, total: 0 }; const kpi = s.byFlavor.KPI || { on: 0, total: 0 }; const dol = s.byFlavor.$ || { cur: 0, tgt: 0 };
      const okrF = okr.on / Math.max(1, okr.total), kpiF = kpi.on / Math.max(1, kpi.total), dolF = Math.max(0, Math.min(1, (dol.cur || 0) / Math.max(1, dol.tgt || 1))), msF = s.msTotal ? (s.msDone || 0) / s.msTotal : 0;
      const col = (f) => f >= 0.6 ? C.jade : f >= 0.4 ? C.amber : C.red;
      const cards = [{ l: 'OKRs on pace', v: `${okr.on} of ${okr.total}`, f: okrF }, { l: 'KPIs on pace', v: `${kpi.on} of ${kpi.total}`, f: kpiF }, { l: 'Dollar results', v: `${L.fmtValue({ unit: '$M' }, dol.cur || 0)} of ${L.fmtValue({ unit: '$M' }, dol.tgt || 0)}`, f: dolF }, { l: 'Milestones recorded', v: `${s.msRecorded || 0} of ${s.msTotal || 0}`, f: msF }];
      const cw = (W - 88 - 3 * 12) / 4;
      cards.forEach((c, i) => { const x = 44 + i * (cw + 12), y = bodyY + 2; rect(x, y, cw, 86, C.card); frame(x, y, cw, 86, C.rule, 0.8); rect(x, y, cw, 4, col(c.f)); txt(x + 12, y + 24, c.l.toUpperCase(), 7.5, true, C.muted); txt(x + 12, y + 54, c.v, 16, true, C.ink); rect(x + 12, y + 66, cw - 24, 6, C.soft); rect(x + 12, y + 66, (cw - 24) * Math.max(0, Math.min(1, c.f)), 6, col(c.f)); });
      const list = [];
      for (const i of inits) for (const r of (i.results || [])) { let p; try { p = L.paceInfo(r, A); } catch { continue; } if (!p || p.state === 'pending') continue; list.push({ i, r, p }); }
      list.sort((a, b) => a.p.ratio - b.p.ratio);
      const ry = bodyY + 108; let y = ry + 12;
      if (!list.length) txt(44, y, 'No live results in this scope yet.', 10, false, C.muted);
      for (const x of list.slice(0, 7)) {
        if (y > 500) break;
        const st = x.p.state === 'hit' ? 'hit' : x.p.state; const sc = stCol[st] || stCol.none;
        rect(44, y - 11, W - 88, 34, C.card); frame(44, y - 11, W - 88, 34, C.rule, 0.6);
        txt(54, y + 4, short(x.i.shortName || x.i.name, 34), 9.2, true, C.ink);
        txt(54, y + 16, short(x.r.label, 54), 8, false, C.muted);
        const bx = 330, bw = 330; rect(bx, y - 1, bw, 9, C.soft); rect(bx, y - 1, bw * Math.max(0, Math.min(1, x.p.ratio)), 9, sc.bg);
        txt(bx + bw + 10, y + 6, `${L.fmtPct(x.p.ratio)}  ·  ${L.fmtValue(x.r)} / ${L.fmtValue(x.r, x.r.target)}`, 8.5, false, C.muted);
        pill(W - 160, y + 4, stLabel[st] || x.p.state, 8, sc.bg, sc.fg);
        y += 39;
      }
      foot(); continue;
    }
    if (kind === 'bridge') {
      const b = L.outcomeBridge(data, A, pl, grp);
      const bodyY = head('Bridge', 'How results move — outcome bridge', 'Dollar results from baseline to target: what completed work delivered, what is still in flight, and the gap left to close.');
      if (!b.target) { txt(44, bodyY + 20, 'No dollar results in this scope yet.', 10, false, C.muted); foot(); continue; }
      const W2 = b.total || 1; const bx = 44, bw = W - 88, by = bodyY + 4, bh = 40;
      let x = bx;
      const parts = [];
      if (b.baseline > 0) parts.push({ v: b.baseline, col: C.grey, label: 'Baseline ' + money(b.baseline), light: false });
      if (b.delivered > 0) parts.push({ v: b.delivered, col: C.violet, label: 'Completed work +' + money(b.delivered), light: true });
      if (b.inflight > 0) parts.push({ v: b.inflight, col: C.blue, label: 'In flight +' + money(b.inflight), light: true });
      if (b.over > 0) parts.push({ v: b.over, col: C.jade, label: 'Above target +' + money(b.over), light: true });
      if (b.gap > 0) parts.push({ v: b.gap, col: C.soft, label: 'Gap ' + money(b.gap), light: false });
      for (const p of parts) { const w = bw * (p.v / W2); if (w > 0) { rect(x, by, Math.max(1, w), bh, p.col); if (p.label && w > 70) txt(x + 6, by + 25, short(p.label, Math.floor(w / 5.4)), 8.2, true, p.light ? C.white : C.ink); x += w; } }
      const ly = by + bh + 22;
      txt(bx, ly, 'Completed work +' + money(b.delivered), 9, true, C.violet); txt(bx + 190, ly, 'In flight +' + money(b.inflight), 9, true, C.blue); txt(bx + 360, ly, 'Gap ' + money(b.gap), 9, true, C.muted); txt(bx + bw, ly, 'Today ' + money(b.current) + ' of ' + money(b.target) + ' (' + Math.round(b.current / b.target * 100) + '%)', 9, false, C.muted, 'right');
      const colW = (W - 88 - 24) / 2; const cy = by + bh + 40;
      rect(44, cy, colW, 170, C.card); frame(44, cy, colW, 170, C.rule, 0.8); rect(44, cy, colW, 4, C.violet);
      txt(60, cy + 24, 'DELIVERED BY COMPLETED WORK', 8, true, C.violet); let yy = cy + 44;
      for (const it of b.deliveredItems.slice(0, 3)) { txt(60, yy, short(it.init.shortName, 34), 9.2, true, C.ink); txt(60 + colW - 32, yy, '+' + money(it.delta), 9.2, true, C.violet, 'right'); txt(60, yy + 12, short(it.r.label, 52), 7.8, false, C.muted); yy += 34; }
      if (!b.deliveredItems.length) txt(60, cy + 48, 'No completed dollar results yet.', 8.5, false, C.muted);
      txt(60, cy + 156, b.deliveredShare + '% of today’s dollar progress came from finished work.', 8, false, C.muted);
      const rx = 44 + colW + 24; rect(rx, cy, colW, 170, C.card); frame(rx, cy, colW, 170, C.rule, 0.8); rect(rx, cy, colW, 4, C.blue);
      txt(rx + 16, cy + 24, 'LARGEST IN-FLIGHT MOVERS', 8, true, C.blue); let y2 = cy + 44;
      for (const it of b.inflightItems.slice(0, 3)) { txt(rx + 16, y2, short(it.init.shortName, 32), 9.2, true, C.ink); txt(rx + colW - 16, y2, '+' + money(it.delta), 9.2, true, C.blue, 'right'); txt(rx + 16, y2 + 12, short(it.r.label, 52), 7.8, false, C.muted); y2 += 34; }
      if (!b.inflightItems.length) txt(rx + 16, cy + 48, 'Nothing in flight in this scope.', 8.5, false, C.muted);
      txt(rx + 16, cy + 156, money(b.inflight) + ' of today’s gain still depends on work in flight.', 8, false, C.muted);
      foot('Dollar results only · Completed = status Complete · In flight = every other live dollar result'); continue;
    }
    if (kind === 'value') {
      const bodyY = head('Money', 'Where the committed money sits', `Every initiative in this view, grouped by the pace its live results support. The bar is committed investment (demo $).${grp !== 'all' ? ' Scope: ' + grp + '.' : ''}`);
      const B = { delivered: { label: 'Delivered at goal', n: 0, sum: 0 }, ontrack: { label: 'On track', n: 0, sum: 0 }, atrisk: { label: 'Behind or at risk', n: 0, sum: 0 }, waiting: { label: 'Waiting on go-live', n: 0, sum: 0 } };
      for (const i of inits) { const st = L.tileState(i, A); const k = (st === 'hit' || L.isAchieved(i, A)) ? 'delivered' : (st === 'critical' || st === 'behind') ? 'atrisk' : st === 'none' ? 'waiting' : 'ontrack'; B[k].n++; B[k].sum += i.investment || 0; }
      const tot = inits.reduce((a, i) => a + (i.investment || 0), 0) || 1; const pct = (n) => Math.round(n / tot * 100);
      const order = ['delivered', 'ontrack', 'atrisk', 'waiting']; const colors = { delivered: C.jade, ontrack: C.blue, atrisk: C.red, waiting: C.grey };
      const bx = 44, by = bodyY + 4, bw = W - 88, bh = 34; let x = bx;
      for (const k of order) { const w = bw * (B[k].sum / tot); if (w > 0) rect(x, by, w, bh, colors[k]); x += w; }
      txt(bx, by + bh + 18, '$0', 8.5, false, C.muted); txt(bx + bw, by + bh + 18, `${money(tot)} committed  ·  ${inits.length} initiatives`, 8.5, false, C.muted, 'right');
      const cw = (bw - 3 * 12) / 4;
      order.forEach((k, i) => { const cx = bx + i * (cw + 12), cy = by + 36; rect(cx, cy, cw, 112, C.card); frame(cx, cy, cw, 112, C.rule, 0.8); rect(cx, cy, 5, 112, colors[k]); txt(cx + 16, cy + 24, B[k].label.toUpperCase(), 7.5, true, C.muted); txt(cx + 16, cy + 62, money(B[k].sum), 25, true, C.ink); txt(cx + 16, cy + 86, `${B[k].n} initiative${B[k].n === 1 ? '' : 's'}  ·  ${pct(B[k].sum)}% of committed`, 8.5, false, C.muted); });
      const good = B.delivered.sum + B.ontrack.sum;
      wrap(44, by + 182, `What it tells us: ${money(B.atrisk.sum)} (${pct(B.atrisk.sum)}%) is behind or at risk — that is where decisions and unblockers protect the most spend. ${money(good)} (${pct(good)}%) is delivered or on track. ${money(B.waiting.sum)} (${pct(B.waiting.sum)}%) is waiting on go-live before its results can be measured.`, 10, false, C.ink, W - 88, 15);
      foot(); continue;
    }
    if (kind === 'momentum') {
      const bodyY = head('Momentum', 'Portfolio momentum', `Every initiative, colored by pace against target. ${s.behindOrCritical} of ${s.initiativeCount} are behind pace or critical.`);
      const segs = [['critical', s.pace.critical, 'At risk'], ['behind', s.pace.behind, 'Behind pace'], ['onpace', s.pace.onpace, 'On pace'], ['ahead', s.pace.ahead, 'Ahead of pace'], ['hit', s.pace.hit, 'Complete'], ['none', s.pace.none, 'No live results yet']];
      const totalN = Math.max(1, s.initiativeCount); const bx = 44, bw = W - 88, by = bodyY + 4, bh = 36; let x = bx;
      const scol = { critical: C.red, behind: C.amber, onpace: C.blue, ahead: C.jade, hit: C.violet, none: C.grey };
      for (const [k, n] of segs) { const w = bw * (n / totalN); if (w > 0) rect(x, by, w, bh, scol[k]); x += w; }
      const sw = bw / segs.length;
      segs.forEach(([k, n, lab], i) => { const cx = bx + i * sw; rect(cx + 4, by + 62, 9, 9, scol[k]); txt(cx + 18, by + 71, String(n), 20, true, C.ink); txt(cx + 18 + pdfWidth(String(n), 20, true) + 8, by + 71, lab, 8.5, false, C.muted); });
      const doms = [...new Set(inits.map(i => i.group))];
      const domRows = doms.map(g => { const all = inits.filter(i => i.group === g); const crit = all.filter(i => L.tileState(i, A) === 'critical').length; const bad = all.filter(i => ['critical', 'behind'].includes(L.tileState(i, A))).length; return { g, all: all.length, crit, bad }; }).filter(x2 => x2.all).sort((a, b) => b.bad - a.bad || b.all - a.all).slice(0, 6);
      let y = by + 112; txt(44, y, 'WHERE THE SLIP IS  ·  BY DOMAIN', 8, true, C.muted); txt(W - 44, y, 'initiatives behind pace or at risk', 8, false, C.muted, 'right'); y += 14;
      for (const r of domRows) {
        txt(44, y + 12, short(r.g, 22), 9.5, true, C.ink);
        rect(210, y + 3, 470, 13, C.soft);
        const wCrit = 470 * (r.crit / r.all); const wBad = 470 * (r.bad / r.all);
        if (wBad > wCrit) rect(210 + wCrit, y + 3, wBad - wCrit, 13, C.amber);
        if (wCrit > 0) rect(210, y + 3, wCrit, 13, C.red);
        txt(700, y + 13, `${r.bad} of ${r.all} behind${r.crit ? '  ·  ' + r.crit + ' at risk' : ''}`, 8.8, false, C.muted);
        y += 32;
      }
      foot(); continue;
    }
    if (kind === 'landscape') {
      const bodyY = head('Portfolio', 'Portfolio at a glance', `Each tile is one initiative — area is committed investment (demo $), color is pace against target.${grp !== 'all' ? ' Scope: ' + grp + '.' : ''}`);
      if (!inits.length) { txt(44, bodyY + 20, 'No initiatives in this scope.', 10, false, C.muted); foot(); continue; }
      const items = inits.map(i => ({ label: i.shortName || i.name, value: Math.max(0.2, i.investment || 0.2), st: L.tileState(i, A), ratio: (L.worstPace(i.results, A) || {}).ratio }));
      const rects = L.squarify(items, 44, bodyY + 2, W - 88, 330);
      for (const r of rects) {
        const sc = stCol[r.st] || stCol.none; rect(r.x + 1.5, r.y + 1.5, Math.max(1, r.w - 3), Math.max(1, r.h - 3), sc.bg);
        if (r.w > 84 && r.h > 34) txt(r.x + 8, r.y + 19, short(r.label, Math.max(4, Math.floor((r.w - 16) / 5.6))), 8.6, true, sc.fg);
        if (r.w > 94 && r.h > 52) txt(r.x + 8, r.y + 34, r.ratio != null ? L.fmtPct(r.ratio) + ' of pace' : 'no live result', 7.6, false, sc.fg);
      }
      const counts = ['critical', 'behind', 'onpace', 'ahead', 'hit', 'none'].map(k => [k, inits.filter(i => L.tileState(i, A) === k).length]).filter(([, n]) => n > 0);
      let lx = 44; const ly = 500; for (const [k, n] of counts) { rect(lx, ly - 9, 10, 10, stCol[k].bg); txt(lx + 15, ly, `${n} ${stLabel[k]}`, 8.3, false, C.muted); lx += 24 + pdfWidth(`${n} ${stLabel[k]}`, 8.3, false); }
      continue;
    }
    if (kind === 'riskmap') {
      const bodyY = head('Focus', 'Where to look first', 'Pace against target (across) versus committed investment (up). Bubble size is investment; top-right is healthy, bottom-left is where the money is exposed.');
      const rows = [];
      for (const i of inits) { const st = L.tileState(i, A); const w = L.worstPace(i.results, A); if (st === 'none' || !w) continue; rows.push({ i, st, ratio: w.ratio, inv: Math.max(0.2, i.investment || 0) }); }
      if (!rows.length) { txt(44, bodyY + 20, 'No initiative in this view has a live result measured yet.', 10, false, C.muted); foot(); continue; }
      const px = 92, py = bodyY + 8, pw = 780, ph = 262; const maxInv = Math.max(5, Math.ceil(Math.max(...rows.map(r => r.inv)) / 5) * 5);
      const xVal = (pctv) => px + Math.max(0, Math.min(1, (pctv - 20) / (125 - 20))) * pw;
      const yVal = (inv) => py + ph - Math.max(0, Math.min(1, inv / maxInv)) * ph;
      rect(px, py, pw, ph, C.card); frame(px, py, pw, ph, C.rule, 0.8);
      for (const f of [0, 0.25, 0.5, 0.75, 1]) { const v = maxInv * f; const yy = yVal(v); line(px, yy, px + pw, yy, C.rule, 0.5); txt(px - 8, yy + 3, v === 0 ? '$0' : money(v), 7.5, false, C.muted, 'right'); }
      for (const p of [25, 50, 75, 100, 125]) { const xx = xVal(p); line(xx, py, xx, py + ph, p === 100 ? '0.55 0.52 0.47' : C.rule, p === 100 ? 1 : 0.5); txt(xx, py + ph + 14, p + '%', 7.5, false, C.muted, 'center'); }
      txt(px + pw / 2, py + ph + 28, 'Pace against target (today = 100%)', 7.8, false, C.muted, 'center');
      const scored = rows.map(r => ({ ...r, x: xVal(Math.max(20, Math.min(125, r.ratio * 100))), y: yVal(r.inv), rad: 5 + Math.sqrt(r.inv) * 2.1, attn: Math.max(0, 1 - Math.min(1, r.ratio)) * r.inv + (r.st === 'critical' ? 4 : r.st === 'behind' ? 2 : 0) })).sort((a, b) => a.rad - b.rad);
      for (const b of scored) { const sc = stCol[b.st] || stCol.none; circle(b.x, b.y, b.rad, sc.bg); }
      const labels = scored.slice().sort((a, b) => b.attn - a.attn).slice(0, 6);
      for (const b of labels) { txt(Math.min(px + pw - 8, b.x + b.rad + 4), Math.max(py + 12, b.y - 2), short(b.i.shortName || b.i.name, 20), 7.6, true, C.ink); }
      const riskIds = new Set(labels.map(b => b.i.id)); for (const b of scored) if (riskIds.has(b.i.id)) frame(b.x - b.rad, b.y - b.rad, b.rad * 2, b.rad * 2, C.red, 0.6);
      const riskRows = rows.filter(r => r.st === 'critical' || r.st === 'behind'); const riskMoney = riskRows.reduce((a, r) => a + r.inv, 0);
      txt(44, 508, `${riskRows.length} initiatives behind or at risk hold ${money(riskMoney)} of committed spend (demo). Bubbles outlined in red are named above.`, 8.5, false, C.muted);
      foot(); continue;
    }
    if (kind === 'celebrate' || kind === 'win') {
      const init = initById(slide.initId) || (data.initiatives || []).find(x => x.id === slide.initId); if (!init) continue;
      const r = (init.results || []).find(x => x.id === slide.resultId) || (init.results || [])[0]; if (!r) continue;
      const p = L.paceInfo(r, A); const att = L.attainmentInfo(r, A);
      let kicker = 'Win'; if (kind === 'celebrate') kicker = 'Complete  ·  celebrate'; else { winIdx++; kicker = `Win ${winIdx} of ${Math.max(1, winTotal)}`; }
      const bodyY = head(kicker, init.name, `${init.group}  ·  ${init.owner || 'No owner'}  ·  ${r.label}`);
      const sc = stCol[p.state] || stCol.jade; let x = 44; x = pill(x, bodyY + 18, kind === 'celebrate' ? 'Target reached' : 'Ahead of pace', 8.5, sc.bg, sc.fg); pill(x, bodyY + 18, att.label, 8.5, C.jadeSoft, C.jade);
      const y0 = bodyY + 46; rect(44, y0, 420, 128, C.card); frame(44, y0, 420, 128, C.rule, 0.8);
      txt(60, y0 + 54, L.fmtValue(r), 38, true, C.ink); txt(60 + pdfWidth(L.fmtValue(r), 38, true) + 10, y0 + 54, 'against ' + L.fmtValue(r, r.target) + ' target', 10, false, C.muted);
      txt(60, y0 + 74, `${r.flavor === '$' ? 'Dollars' : r.flavor === 'OKR' ? 'OKR' : 'KPI'}  ·  ${L.fmtPct(att.progress)} of the way from baseline to goal`, 8.8, false, C.muted);
      rect(60, y0 + 92, 388, 10, C.soft); rect(60, y0 + 92, 388 * Math.max(0, Math.min(1, att.progress)), 10, C.jade);
      txt(60, y0 + 118, `${L.fmtPct(att.progress)} attained  ·  pace ${L.fmtPct(p.ratio)}`, 8.3, false, C.muted);
      const rx = 500, rw = W - 44 - rx;
      txt(rx, y0 + 6, "WHY IT'S WORKING", 8, true, C.jade);
      const story = init.why || r.why || `${init.narrative ? short(init.narrative, 260) : 'The result is on track against its target.'}`;
      let yy = wrap(rx, y0 + 24, story, 10, false, C.ink, rw, 14);
      const peers = data.initiatives.filter(i => i.id !== init.id && i.group === init.group && ['critical', 'behind'].includes(L.tileState(i, A))).slice(0, 2);
      if (peers.length) { txt(rx, yy + 14, 'COPY IT TO', 8, true, C.muted); let cx = rx; for (const pe of peers) cx = pill(cx, yy + 34, short(pe.shortName || pe.name, 26), 8, C.soft, C.ink); yy += 52; }
      const poc = init.poc || {}; txt(44, 506, `POC ${poc.name || '—'}${poc.role ? ' · ' + poc.role : ''}${poc.email ? ' · ' + poc.email : ''}`, 8.5, false, C.muted);
      foot(); continue;
    }
    if (kind === 'ask') {
      const init = (data.initiatives || []).find(i => i.id === slide.initId); if (!init) continue;
      const plan = pl[init.id] || {}; const ex = L.deriveExceptions(init, A).sort((a, b) => b.weight - a.weight); const top = ex[0]; const ps = L.planState(init, plan, A); const rt = L.deciderFor(data, init, plan); const asker = init.owner || init.sponsor || 'PMO';
      newPage(C.ink); rect(0, 0, W, 6, C.amber);
      txt(44, 38, `DECISION NEEDED  ·  ${slideNo} / ${total}`, 8.5, true, C.amber);
      txt(W - 44, 38, `${init.group || ''}  ·  asked by ${asker}`, 8.5, false, '0.72 0.76 0.82', 'right');
      const qy = wrap(44, 86, plan.ask || 'Executive decision needed.', 24, true, C.light, W - 120, 30);
      txt(44, qy + 10, init.name + '  ->', 11, true, C.amber);
      const cy = Math.max(qy + 42, 208); const colW = (W - 88 - 24) / 2;
      rect(44, cy, colW, 190, '0.075 0.135 0.205'); rect(44 + colW + 24, cy, colW, 190, '0.075 0.135 0.205');
      txt(60, cy + 24, 'WHY IT NEEDS YOU', 8, true, C.amber); let ly = wrap(60, cy + 44, (top && top.text) || init.why || 'No exception reason recorded.', 10, false, C.light, colW - 32, 14);
      if (init.why) wrap(60, ly + 6, 'Why: ' + init.why, 9, false, '0.72 0.76 0.82', colW - 32, 13);
      const rx2 = 44 + colW + 40; txt(rx2, cy + 24, 'THE PLAN', 8, true, C.amber);
      let py = wrap(rx2, cy + 44, plan.what || 'No recovery plan written yet.', 10, false, C.light, colW - 32, 14);
      if (plan.when) { txt(rx2, py + 6, 'By when: ' + L.fmtDate(plan.when), 9, false, '0.72 0.76 0.82'); py += 18; }
      txt(rx2, py + 8, ps.label || '', 9, true, ps.key === 'ready' ? '0.5 0.86 0.72' : '0.95 0.7 0.35');
      txt(44, 468, `Decision from: ${rt.known ? rt.name + (rt.title ? ' · ' + rt.title : '') : 'Needs a decision maker — route it'}`, 9.5, true, C.light);
      const poc = init.poc || {}; txt(44, 488, `POC ${poc.name || '—'}${poc.email ? ' · ' + poc.email : ''}`, 8.5, false, '0.68 0.72 0.78');
      txt(W - 44, 488, ws + '  ·  synthetic demo data', 8, false, '0.55 0.6 0.68', 'right'); continue;
    }
    if (kind === 'risks') {
      const rows = slide.ids.map(id => s.queue.find(q => q.init.id === id)).filter(Boolean);
      const bodyY = head('Risks', "What's slipping", `The next ${rows.length} risks after the asks — whether a plan exists, and how long the oldest blocker has been open.`);
      const cw = (W - 88 - 2 * 16) / 3;
      rows.slice(0, 3).forEach((it, i) => {
        const x = 44 + i * (cw + 16), y = bodyY + 2; const top = it.ex.slice().sort((a, b) => b.weight - a.weight)[0]; const ps = L.planState(it.init, it.plan, A); const st = L.tileState(it.init, A); const sc = stCol[st] || stCol.none;
        const openBl = (it.init.blockers || []).filter(b => !b.resolvedOn); const oldDays = openBl.reduce((m2, b) => Math.max(m2, b.openedOn ? Math.round((Date.parse(A + 'T00:00:00Z') - Date.parse(b.openedOn + 'T00:00:00Z')) / 86400000) : 0), 0); const impact = openBl.reduce((a, b) => a + (b.estimateImpactDays || 0), 0);
        rect(x, y, cw, 300, C.card); frame(x, y, cw, 300, C.rule, 0.8); rect(x, y, cw, 5, sc.bg);
        pill(x + 14, y + 28, stLabel[st], 8, sc.bg, sc.fg);
        let yy = wrap(x + 14, y + 58, it.init.name, 12.5, true, C.ink, cw - 28, 16);
        yy = wrap(x + 14, yy + 8, (top && top.text) || it.init.why || '', 9, false, C.muted, cw - 28, 13);
        line(x + 14, y + 176, x + cw - 14, y + 176, C.rule, 0.8);
        txt(x + 14, y + 196, 'Open blockers', 8, false, C.muted); txt(x + cw - 14, y + 196, String(openBl.length), 9, true, C.ink, 'right');
        txt(x + 14, y + 214, 'Oldest blocker', 8, false, C.muted); txt(x + cw - 14, y + 214, oldDays ? oldDays + 'd' : '—', 9, true, C.ink, 'right');
        txt(x + 14, y + 232, 'Forecast adds', 8, false, C.muted); txt(x + cw - 14, y + 232, impact ? '+' + impact + 'd' : '—', 9, true, C.ink, 'right');
        txt(x + 14, y + 254, 'Plan', 8, false, C.muted); txt(x + cw - 14, y + 254, ps.label || 'No plan', 9, true, ps.key === 'ready' ? C.jade : ps.key === 'none' ? C.red : C.amberText, 'right');
        if (it.plan && it.plan.ask) { txt(x + 14, y + 278, 'Ask: ' + short(it.plan.ask, 40), 8, false, C.muted); }
      });
      foot(); continue;
    }
    if (kind === 'timeline') {
      const bodyY = head('Timeline', 'When it lands — plan vs projected', 'Grey is the plan; color is the projected finish from actual pace and open blockers. The line is today.');
      const rows = inits.map(i => ({ i, est: L.estimateInitiative(i, A), st: L.tileState(i, A) })).filter(x => x.est.plannedFinish && x.est.remaining > 0);
      const rank = { critical: 0, behind: 1, onpace: 2, none: 3, ahead: 4, hit: 5 };
      const list = rows.slice().sort((a, b) => (rank[a.st] ?? 9) - (rank[b.st] ?? 9) || (a.est.varianceDays || 0) - (b.est.varianceDays || 0)).slice(0, 8);
      if (!list.length) txt(44, bodyY + 20, 'No open initiatives with dated tasks to place on a timeline.', 10, false, C.muted);
      else {
        const today = Date.parse(A + 'T00:00:00Z'); const dd = (iso) => Math.round((Date.parse(iso + 'T00:00:00Z') - today) / 86400000);
        const maxRaw = Math.max(30, ...list.map(x => Math.max(0, dd(x.est.plannedFinish), x.est.forecastWithBlockers ? Math.max(0, dd(x.est.forecastWithBlockers)) : 0)));
        const domain = Math.min(540, Math.max(60, Math.ceil(maxRaw * 1.05 / 30) * 30)); const px = 286, pw = 520;
        const wx = (days) => px + Math.max(0, Math.min(1, days / domain)) * pw;
        line(px, bodyY, px, bodyY + list.length * 38 + 8, '0.55 0.52 0.47', 1); txt(px, bodyY - 6, 'today', 7.5, false, C.muted, 'center');
        let y = bodyY + 20;
        for (const x of list) {
          const planD = Math.max(0, dd(x.est.plannedFinish)); const projD = x.est.forecastWithBlockers ? dd(x.est.forecastWithBlockers) : null;
          txt(44, y, short(x.i.shortName || x.i.name, 34), 9.5, true, C.ink); txt(44, y + 13, `${x.i.group || ''}${x.est.openBlockerDays ? '  ·  +' + x.est.openBlockerDays + 'd blockers' : ''}`, 8, false, C.muted);
          rect(px, y - 2, pw, 16, C.soft); frame(px, y - 2, pw, 16, C.rule, 0.5);
          const wp = wx(planD) - px; rect(px, y - 2, Math.max(1, wp), 16, '0.78 0.76 0.72');
          if (projD != null) { const sc = stCol[x.st] || stCol.none; const wf = Math.max(0, wx(projD) - px); rect(px, y + 1, Math.max(1, wf), 10, sc.bg); }
          const lateW = x.est.varianceDays != null && x.est.forecastWithBlockers ? Math.round(x.est.varianceDays / 7) : null;
          txt(W - 44, y + 11, projD == null ? 'no forecast yet' : (projD > 540 ? 'beyond 18 months' : L.fmtDate(x.est.forecastWithBlockers)) + (lateW ? '  ·  ' + (lateW > 0 ? '+' + lateW + 'w' : lateW + 'w') : ''), 8.3, false, (x.st === 'critical' || x.st === 'behind') ? C.red : C.muted, 'right');
          y += 38;
        }
      }
      foot(); continue;
    }
    if (kind === 'delivered') {
      const revs = (slide.ids || []).map(id => (data.initiatives || []).find(i => i.id === id)).filter(Boolean).map(init => L.postReviewFor(init, A)).filter(Boolean).slice(0, 2);
      if (!revs.length) continue;
      const bodyY = head('Complete', "What's complete — did it deliver?", `${revs.length} completed initiative${revs.length === 1 ? '' : 's'} reviewed after go-live: what they actually changed, how delivery went, and what to copy or watch.`);
      const avg = Math.round(revs.reduce((a, r) => a + (r.primaryRealizationPct || 0), 0) / revs.length);
      const onTime = revs.filter(r => r.onTime === true).length;
      const onBudget = revs.filter(r => r.underBudget === true).length;
      const app = revs.map(r => r.adoptionPct).filter(x => x != null); const avgAdopt = app.length ? Math.round(app.reduce((a, b) => a + b, 0) / app.length) : null;
      const tiles = [['Completed', String(revs.length)], ['Benefit realised', avg + '%'], ['On time', onTime + ' of ' + revs.length], ['On budget', onBudget + ' of ' + revs.length], ['Adoption', avgAdopt != null ? avgAdopt + '%' : '—']];
      const tw = (W - 88 - 4 * 8) / 5;
      tiles.forEach((t, i) => { const x = 44 + i * (tw + 8), y = bodyY + 2; rect(x, y, tw, 54, C.card); frame(x, y, tw, 54, C.rule, 0.8); rect(x, y, tw, 3, i === 1 ? C.violet : C.ink); txt(x + 10, y + 18, t[0].toUpperCase(), 6.8, true, C.muted); txt(x + 10, y + 40, t[1], 15, true, C.ink); });
      const cw = (W - 88 - (revs.length > 1 ? 14 : 0)) / revs.length; const cy = bodyY + 68; const ch = 300;
      revs.forEach((rev, i) => {
        const x = 44 + i * (cw + 14); rect(x, cy, cw, ch, C.card); frame(x, cy, cw, ch, C.rule, 0.8); rect(x, cy, cw, 4, C.violet);
        txt(x + 14, cy + 24, short(rev.init.shortName, 46), 12, true, C.ink);
        pill(x + 14, cy + 34, short(rev.verdict, 42), 7.4, C.violetSoft, C.violet);
        const d = rev.daysVariance; const timeTxt = d == null ? '' : d === 0 ? 'On time' : Math.abs(d) + 'd ' + (d < 0 ? 'early' : 'late');
        const costTxt = rev.costVariance == null ? '' : rev.costVariance === 0 ? 'On budget' : money(Math.abs(rev.costVariance)) + (rev.costVariance < 0 ? ' under' : ' over');
        txt(x + 14, cy + 66, [timeTxt, costTxt, rev.adoptionPct != null ? rev.adoptionPct + '% adoption' : ''].filter(Boolean).join('  ·  '), 8, false, C.muted);
        let yy = cy + 84;
        for (const xr of rev.results.slice(0, 2)) {
          txt(x + 14, yy + 8, short(xr.r.label, 48), 8.8, true, C.ink);
          txt(x + cw - 14, yy + 8, xr.pct + '% of the gain', 8, true, C.violet, 'right');
          txt(x + 14, yy + 21, short(L.fmtValue(xr.r, xr.before), 16) + '  ->  ' + short(L.fmtValue(xr.r), 16) + '   target ' + short(L.fmtValue(xr.r, xr.r.target), 16), 7.8, false, C.muted);
          const bx = x + 14, bw2 = cw - 28, byy = yy + 27; rect(bx, byy, bw2, 7, C.soft); const frac = Math.max(0.02, Math.min(1, xr.realization)); rect(bx, byy, bw2 * frac, 7, C.violet);
          if (xr.realization > 1) rect(bx + bw2 - 1.5, byy - 2, 2, 11, C.violet);
          yy += 44;
        }
        const note = rev.primary && rev.primary.note ? rev.primary.note : rev.summary;
        txt(x + 14, yy + 8, 'WHY THE RESULT MOVED', 6.8, true, C.violet);
        yy = wrap(x + 14, yy + 20, short(note, 190), 8, false, C.ink, cw - 28, 11.5);
        if (rev.whatWorked[0]) { txt(x + 14, yy + 8, 'COPY THIS', 6.8, true, C.jade); yy = wrap(x + 14, yy + 20, short(rev.whatWorked[0], 118), 7.8, false, C.muted, cw - 28, 11); }
        if (rev.whatToWatch[0]) { txt(x + 14, yy + 8, 'WATCH', 6.8, true, C.red); yy = wrap(x + 14, yy + 20, short(rev.whatToWatch[0], 118), 7.8, false, C.muted, cw - 28, 11); }
      });
      foot(); continue;
    }
    if (kind === 'reco') {
      const bodyY = head('Recommend', 'What we recommend', "What this week's leadership session should do.");
      const tones = { cobalt: [C.cobaltSoft, C.cobalt], red: [C.redSoft, C.red], jade: [C.jadeSoft, C.jade] };
      let y = bodyY + 8;
      recs.slice(0, 4).forEach((r, i) => {
        const t = tones[r.tone] || tones.cobalt; rect(44, y, W - 88, 72, C.card); frame(44, y, W - 88, 72, C.rule, 0.7);
        txt(58, y + 30, String(i + 1), 20, true, C.rule);
        const pw = pdfWidth(r.tag, 9, true) + 16; rect(96, y + 24, pw, 22, t[0]); txt(104, y + 39, r.tag.toUpperCase(), 9, true, t[1]);
        wrap(170, y + 26, r.text, 10.5, false, C.ink, W - 170 - 60, 15);
        y += 82;
      });
      foot(); continue;
    }
    if (kind === 'steps') {
      const bodyY = head('Next steps', 'Next steps', 'Who does what, by when.');
      let y = bodyY + 8;
      steps.slice(0, 4).forEach((st) => {
        rect(44, y, W - 88, 58, C.card); frame(44, y, W - 88, 58, C.rule, 0.7);
        rect(56, y + 16, 108, 24, C.cobaltSoft); txt(110, y + 32, st.who.toUpperCase(), 8.5, true, C.cobalt, 'center');
        wrap(184, y + 25, st.text, 10.5, false, C.ink, 560, 14);
        txt(W - 60, y + 33, st.due, 9, false, C.muted, 'right');
        y += 68;
      });
      foot(); continue;
    }
    if (kind === 'close') {
      newPage(C.ink); ellipse(820, 480, 200, 200, '0.12 0.16 0.22');
      txt(44, 90, "THAT'S THE BRIEF", 9, true, C.amber);
      txt(44, 150, "That's the brief.", 38, true, C.light); txt(44, 180, 'The detail is on tap when you want it.', 12, false, '0.72 0.76 0.82');
      const links = [['Feed', 'Wins, asks and updates as they happen — the social stream.'], ['Portfolio', `The pulse board and every exception — ${s.queue.length} on the list.`], ['Sources', 'Where the data comes from and how its columns map.']];
      links.forEach(([tt, tx], i) => { const x = 44 + i * 292; rect(x, 260, 270, 120, '0.075 0.135 0.205'); rect(x, 260, 270, 4, C.cobalt); txt(x + 18, 298, tt, 14, true, C.light); wrap(x + 18, 320, tx, 9.5, false, '0.72 0.76 0.82', 236, 14); });
      txt(44, 450, `Demo data: synthetic portfolio for ${ws} with illustrative results, plans, asks and notes  ·  as of ${L.fmtLongDate(A)}`, 8.5, false, '0.6 0.65 0.72');
      txt(W - 44, 450, 'Open Helm: ' + (typeof location !== 'undefined' ? location.origin + location.pathname : ''), 8.5, false, '0.6 0.65 0.72', 'right');
      continue;
    }
  }
  // assemble PDF (landscape 960 x 540 pt)
  const streams = pages.map(pg => pg.join('\n'));
  const objs = [];
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push('<< /Type /Pages /Kids [' + streams.map((_, i) => (5 + i * 2) + ' 0 R').join(' ') + '] /Count ' + streams.length + ' >>');
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  streams.forEach((st, i) => {
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${(6 + i * 2)} 0 R >>`);
    objs.push('<< /Length ' + st.length + ' >>\nstream\n' + st + '\nendstream');
  });
  let out = '%PDF-1.4\n'; const offsets = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const xrefPos = out.length;
  out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
  for (const off of offsets) out += String(off).padStart(10, '0') + ' 00000 n \n';
  out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xFF;
  return { bytes, pages: streams.length };
}

function applyPresentScale() {
  if (!state.presenting) return;
  const vw = window.innerWidth || 1280, vh = window.innerHeight || 800;
  const scale = Math.max(0.5, Math.min(2.2, Math.min(vw / 1280, (vh - 70) / 760)));
  document.documentElement.style.setProperty('--pz', String(Math.round(scale * 1000) / 1000));
}
function openQuickUpdateSheet(initId) {
  const init = initById(initId); if (!init) return;
  if (!canPostFor(init)) { toast('Only the initiative owner, a project lead, a delegate, someone granted edit, or an Admin can post updates here'); return; }
  openPostSheet(init.id);
}
function updateRoundHTML() {
  const u = currentUser(); if (!u || u.guest || (SERVER.on && !SERVER.user)) return '';
  const mine = (state.data.initiatives || []).filter(i => !i.archived && (i.owner === u.name || i.pgm === u.name || i.updateDelegate === u.name || (i.projects || []).some(p => p.lead === u.name)));
  if (!mine.length) return '';
  const A = asOf(); const At = Date.parse(A + 'T00:00:00Z');
  const rows = mine.map(i => { const latest = (state.posts || []).filter(p => p.initId === i.id).map(p => p.at).filter(Boolean).sort().pop() || ''; const d = latest ? Math.max(0, Math.round((At - Date.parse(String(latest).slice(0, 10) + 'T00:00:00Z')) / 86400000)) : null; return { i, d, st: L.tileState(i, A) }; })
    .sort((a, b) => { const da = a.d == null ? 9999 : a.d, db = b.d == null ? 9999 : b.d; return db - da; }).slice(0, 8);
  const stale = rows.filter(r => r.d == null || r.d >= 7).length;
  const sub = stale ? `${stale} of ${rows.length} ${rows.length === 1 ? 'needs' : 'need'} a fresh update · log only what moved` : `${rows.length === 1 ? '1 initiative' : rows.length + ' initiatives'} · all updated this week`;
  const open = stale > 0;
  return `<section class="update-round fx-round${stale ? ' has-stale' : ''}" aria-label="Update round">
    <div class="ur-head fx-round-head">
      <div class="fx-round-title"><h2>Update round</h2><span class="fx-round-sub">${esc(sub)}</span></div>
      <button type="button" class="fx-round-toggle" id="urToggle" aria-expanded="${open}" aria-controls="urList">${open ? 'Hide' : 'Show'}</button>
    </div>
    <div class="ur-list fx-round-list" id="urList"${open ? '' : ' hidden'}>${rows.map(r => `<div class="ur-row fx-round-row">
      <div class="ur-what fx-round-what"><b>${esc(shorten(r.i.shortName || r.i.name, 46))}</b><span>${esc(r.i.group || '')} · ${r.d == null ? 'No update yet' : r.d === 0 ? 'Updated today' : 'Updated ' + r.d + 'd ago'}</span></div>
      <span class="pill ${(STATE_META[r.st] || {}).tone || 'neutral'}">${esc((STATE_META[r.st] || {}).label || r.st)}</span>
      <button type="button" class="btn small ${r.d == null || r.d >= 7 ? 'primary' : ''}" data-quick-update="${esc(r.i.id)}">Log what moved</button>
    </div>`).join('')}</div>
  </section>`;
}

let accountReturnFocus = null;
function renderAccountMenu() {
  const box = $('#accountMenu'); if (!box) return false;
  const u = currentUser(); if (!u || u.guest) return false;
  const signed = SERVER.on ? !!SERVER.user : true;
  box.innerHTML = `<div class="am-head">${avatarHTML(u.name)}<div class="am-id"><b>${esc(u.name)}</b><span>${esc(u.title || '')}${u.department ? ' · ' + esc(u.department) : ''}</span><em>${esc(roleLabelOf(u))}${u.email ? ' · ' + esc(u.email) : ''}</em></div></div>
    <div class="am-sep"></div>
    <button type="button" role="menuitem" class="am-item" data-am="feed"><b>My feed</b><span>Your work, follows and what is waiting on you</span></button>
    <button type="button" role="menuitem" class="am-item" data-am="prefs"><b>My preferences</b><span>Photo, landing page, notifications, privacy</span></button>
    <button type="button" role="menuitem" class="am-item" data-am="settings"><b>Settings</b><span>${isAdmin() || isSubAdmin() ? 'Workspace, roles, brand, history' : 'Your workspace options'}</span></button>
    <button type="button" role="menuitem" class="am-item" data-am="digest"><b>Preview Monday digest</b><span>What the digest email would say for you</span></button>
    ${signed && SERVER.on && SERVER.user ? '<div class="am-sep"></div><button type="button" role="menuitem" class="am-item is-signout" data-am="signout"><b>Sign out</b><span>End this session on this device</span></button>' : ''}`;
  return true;
}
function openAccountMenu() {
  const box = $('#accountMenu'); if (!box) return;
  if (!renderAccountMenu()) { openSignin(); return; }
  accountReturnFocus = document.activeElement && document.activeElement.id ? document.activeElement : null;
  box.hidden = false; const av = $('#avatarBtn'); if (av) av.setAttribute('aria-expanded', 'true');
  const first = box.querySelector('.am-item'); if (first) { try { first.focus(); } catch { /* ignore */ } }
}
function closeAccountMenu() {
  const box = $('#accountMenu'); if (!box || box.hidden) return;
  box.hidden = true; const av = $('#avatarBtn'); if (av) av.setAttribute('aria-expanded', 'false');
  if (accountReturnFocus && typeof accountReturnFocus.focus === 'function') { try { accountReturnFocus.focus(); } catch { /* ignore */ } }
  accountReturnFocus = null;
}
function betaPaneHTML() {
  const u = currentUser();
  const dir = directory().filter(p => p && p.name).slice().sort((a, b) => a.name.localeCompare(b.name));
  const row = (p) => { const rk = L.roleOf(p); const on = p.name === u.name; return `<button type="button" class="signin-row ${on ? 'is-on' : ''}" data-beta-signin="${esc(p.name)}" data-beta-name="${esc([p.name, p.title || '', p.department || '', L.ROLE_DEFS[rk] ? L.ROLE_DEFS[rk].label : ''].join(' ').toLowerCase())}">${avatarHTML(p.name)}<span class="signin-who"><b>${esc(p.name)}${on ? ' <em>· signed in</em>' : ''}</b><span>${esc(p.title || '')}${p.department ? ' · ' + esc(p.department) : ''}</span></span>${roleTagOf(p)}</button>`; };
  return `<section class="d-block" id="betaPane">
    <div class="sec-head"><h2>Testing sign-in <span class="pill warn" style="margin-left:6px">beta</span></h2><span class="count">prototype only · removed in production</span></div>
    <p class="plan-hint">This roster and the passwordless demo sign-in exist only for testing the prototype. In production, people sign in with <b>Microsoft Entra ID (SSO)</b> — the roster, this tab and the demo sign-in all disappear once demo sign-in is turned off (Admin gets that switch in Security &amp; email after SSO is configured).</p>
    <div class="signin-me">${avatarHTML(u.guest ? '' : u.name)}<div><b>${esc(u.name)}</b><span>${esc(u.guest ? 'Not signed in' : (u.title || '') + (u.department ? ' · ' + u.department : ''))}</span></div><span class="signin-level">${esc(u.guest ? 'Guest' : roleLabelOf(u))}</span></div>
    <div class="people-actions">${SERVER.on && SERVER.user ? '<button type="button" class="btn small ghost" data-signout="1">Sign out</button>' : ''}<span class="plan-hint">Pick any person below to switch accounts instantly (no password).</span></div>
    <div class="signin-search-wrap"><input type="search" id="betaSearch" class="dir-search" placeholder="Search people by name, title, department or role…" aria-label="Search people to switch to"></div>
    <p class="q-meta" id="betaNoMatch" hidden style="padding:10px 0">No one matches that search.</p>
    <div class="beta-list" id="betaList">${dir.map(row).join('')}</div>
  </section>`;
}
function wireBetaPane(pane) {
  const inp = pane.querySelector('#betaSearch'); const list = pane.querySelector('#betaList'); const nm = pane.querySelector('#betaNoMatch');
  if (inp && list) inp.addEventListener('input', () => { const q = inp.value.trim().toLowerCase(); let vis = 0; list.querySelectorAll('.signin-row').forEach(r => { r.hidden = !!q && !(r.dataset.betaName || '').includes(q); if (!r.hidden) vis++; }); if (nm) nm.hidden = !q || vis > 0; });
  pane.querySelectorAll('[data-beta-signin]').forEach(b => b.addEventListener('click', () => { signInAs(b.dataset.betaSignin); }));
}

function resultsSpotlightHTML(d, A, group) {
  const rows = [];
  for (const i of d.initiatives.filter(x => !x.archived && L.inScope(x, group))) for (const r of (i.results || [])) { const p = L.paceInfo(r, A); if (p.state === 'pending') continue; if (p.state === 'critical' || p.state === 'behind') rows.push({ i, r, p }); }
  if (!rows.length) return '';
  rows.sort((a, b) => a.p.ratio - b.p.ratio);
  return `<div class="results-spot"><div class="rs-head"><b>${rows.length} result${rows.length === 1 ? '' : 's'} behind pace</b><span>worst gaps to close first</span></div>${rows.slice(0, 3).map(x => { const sc = x.p.state === 'critical' ? 'var(--red)' : 'var(--amber-bright)'; const denom = (x.r.target - x.r.baseline) || 1; const prog = Math.max(0, Math.min(1, (x.r.current - x.r.baseline) / denom)); const expected = Math.max(2, Math.min(98, (Number(x.p.expected) || 0) * 100)); return `<div class="rs-row"><button type="button" class="rs-name" data-open="${esc(x.i.id)}">${esc(shorten(x.i.shortName, 28))}</button><span class="rs-label">${esc(shorten(x.r.label, 40))}</span><div class="rs-track" title="Progress ${L.fmtPct(prog)} · expected today ${Math.round(expected)}%"><i style="width:${Math.max(3, Math.min(100, prog * 100)).toFixed(1)}%;background:${sc}"></i><u style="left:${expected.toFixed(1)}%"></u></div><span class="rs-val">${esc(L.fmtValue(x.r))} / ${esc(L.fmtValue(x.r, x.r.target))} · ${L.fmtPct(x.p.ratio)} pace</span></div>`; }).join('')}</div>`;
}
function blockerAgeingHTML(d, A, group) {
  const today = Date.parse(A + 'T00:00:00Z');
  const open = [];
  for (const i of d.initiatives.filter(x => !x.archived && L.inScope(x, group))) for (const b of (i.blockers || [])) if (!b.resolvedOn) open.push({ days: b.openedOn ? Math.max(0, Math.round((today - Date.parse(b.openedOn + 'T00:00:00Z')) / 86400000)) : 0, impact: b.estimateImpactDays || 0 });
  if (!open.length) return '';
  const buckets = [{ label: '0–7 days', n: 0 }, { label: '8–14 days', n: 0 }, { label: '15–30 days', n: 0 }, { label: '31+ days', n: 0 }];
  for (const o of open) { const idx = o.days <= 7 ? 0 : o.days <= 14 ? 1 : o.days <= 30 ? 2 : 3; buckets[idx].n++; }
  const max = Math.max(1, ...buckets.map(b => b.n)); const maxDays = Math.max(...open.map(o => o.days)); const impact = open.reduce((a, o) => a + o.impact, 0);
  return `<div class="risk-ageing"><div class="rs-head"><b>Blocker ageing</b><span>${open.length} open · oldest ${maxDays}d · +${impact}d forecast impact</span></div><div class="ra-bars">${buckets.map((b, i) => `<div class="ra-b"><div class="ra-top"><span>${b.label}</span><b>${b.n}</b></div><div class="bar"><i style="width:${(b.n / max * 100).toFixed(1)}%;background:${i >= 2 ? 'var(--red)' : i === 1 ? 'var(--amber-bright)' : 'var(--cobalt)'}"></i></div></div>`).join('')}</div></div>`;
}

function impactBarHTML(x, extraClass) {
  const r = x.r; const pct = Math.max(0, Math.min(100, x.realization * 100));
  const fmt = (v) => L.fmtValue(r, v);
  const aria = `${r.label}: ${fmt(x.before)} before, ${fmt(x.after)} after, target ${fmt(x.target)} — ${x.pct}% of the committed gain`;
  return `<div class="impact-bar-wrap ${extraClass || ''}" role="img" aria-label="${esc(aria)}">
    <div class="impact-bar"><i class="impact-fill" style="width:${Math.max(2, pct).toFixed(1)}%"></i><u style="left:100%"></u></div>
    <div class="impact-meta"><span>Before <b>${esc(fmt(x.before))}</b></span><span>After <b>${esc(fmt(x.after))}</b></span><span>Target <b>${esc(fmt(x.target))}</b></span><span class="impact-pct">${x.pct}% of the gain</span></div>
  </div>`;
}
function safeHttpUrlApp(u) { return (typeof u === 'string' && /^https?:\/\/[^\s]+$/i.test(u.trim())) ? u.trim().slice(0, 400) : ''; }
function kudosList() {
  const raw = state.data && Array.isArray(state.data.kudos) ? state.data.kudos : [];
  return raw.filter(k => k && typeof k === 'object' && typeof k.id === 'string' && typeof k.title === 'string');
}
function kudosForInit(initId) {
  return kudosList().filter(k => k.initId === initId).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
function kudosCardHTML(k, opts) {
  const o = opts || {};
  const init = k.initId ? initById(k.initId) : null;
  const group = init ? init.group : (k.group || '');
  const proj = init && k.projectId ? ((init.projects || []).find(p => p.id === k.projectId) || null) : null;
  const evidence = safeHttpUrlApp(k.evidenceUrl);
  const people = (Array.isArray(k.people) ? k.people : []).filter(x => typeof x === 'string' && x.trim()).slice(0, 10);
  const kinds = ['Outcome', 'Customer', 'Cost', 'Delivery', 'Teamwork', 'Innovation'];
  const kind = kinds.includes(k.kind) ? k.kind : 'Outcome';
  const search = [k.title, k.why, k.impact, kind, k.date, group, proj && proj.name, init && init.shortName, init && init.name, ...people].filter(Boolean).join(' ').toLowerCase();
  const wallAttrs = o.wall ? ` data-kudos-card data-search="${esc(search)}" data-group="${esc(group)}" data-init="${esc(k.initId || '')}" data-kind="${esc(kind)}"` : '';
  return `<article class="kudos-card${o.wall ? ' is-wall' : ''}"${wallAttrs}>
    <div class="k-head"><span class="k-kind k-kind-${esc(kind.toLowerCase())}">${esc(kind)}</span><span class="k-date">${esc(k.date ? L.fmtDate(k.date) : '')}</span></div>
    <h3 class="k-title">${esc(k.title)}</h3>
    <p class="k-why">${esc(k.why || '')}</p>
    ${k.impact ? `<div class="k-impact"><span>Impact</span><b>${esc(k.impact)}</b></div>` : ''}
    <div class="k-foot">
      ${init ? `<button type="button" class="linkish k-init" data-open="${esc(init.id)}">${esc(shorten(init.shortName, 42))}</button>${proj ? `<span class="k-proj">${esc(shorten(proj.name, 32))}</span>` : ''}<span class="k-grp">${esc(group)}</span>` : `<span class="k-grp">${esc(group || 'Workspace')}</span>`}
      ${evidence ? `<a class="k-evidence" href="${esc(evidence)}" target="_blank" rel="noopener noreferrer">Evidence ↗</a>` : ''}
    </div>
    ${people.length ? `<div class="k-people">${people.map(n => `<span class="k-person">${esc(n)}</span>`).join('')}</div>` : ''}
  </article>`;
}
function kudosBlockHTML(init) {
  const list = kudosForInit(init.id);
  const canAdd = can('kudos.add') && isSignedIn();
  return `<section class="d-block kudos-block" id="kudosBlock" aria-label="Kudos">
    <div class="sec-head"><h2>Kudos — wins worth showing</h2><span class="count">${list.length} win${list.length === 1 ? '' : 's'} on this initiative${list.length ? ' · the why behind them' : ''}</span><a class="linkish kudos-see" href="#/kudos/i/${encodeURIComponent(init.id)}">Kudos wall →</a></div>
    <div class="kudos-actions">${canAdd ? `<button type="button" class="btn small primary" data-kudos-add="${esc(init.id)}">+ Add Kudos</button>` : ''}${list.length ? '' : `<span class="k-empty-inline">Capture a win while the why is fresh — it rolls up by initiative, project and portfolio.</span>`}</div>
    ${list.length ? `<div class="kudos-grid">${list.map(k => kudosCardHTML(k, {})).join('')}</div>` : ''}
  </section>`;
}
function didDeliverHeroHTML(init, A, rev) {
  if (!rev) return '';
  const d = rev.daysVariance;
  const timeTxt = d == null ? '—' : d === 0 ? 'On time' : `${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} ${d < 0 ? 'early' : 'late'}`;
  const costTxt = rev.actualCost == null ? '—' : rev.costVariance === 0 ? 'On budget' : `${L.fmtMoney(Math.abs(rev.costVariance))} ${rev.costVariance < 0 ? 'under' : 'over'}`;
  const primary = rev.primary;
  const win = primary ? `${primary.r.label}: ${L.fmtValue(primary.r, primary.before)} → ${L.fmtValue(primary.r)} (target ${L.fmtValue(primary.r, primary.r.target)})` : rev.verdict;
  const why = primary && primary.note ? primary.note : rev.summary;
  const kudos = kudosForInit(init.id);
  const checksTxt = rev.checks.map(c => c.state === 'done' ? (c.day + 'd ✓') : c.state === 'due' ? (c.day + 'd due') : (c.day + 'd upcoming')).join(' · ');
  return `<section class="dd-hero" id="didDeliver" aria-label="Did it deliver?">
    <div class="dd-top">
      <span class="dd-kicker">Did it deliver?</span>
      <span class="pill done">${esc(rev.verdict)}</span>
      ${rev.signoff ? `<span class="dd-signoff">Signed off by <b>${esc(rev.signoff.by)}</b>${rev.signoff.role ? ' · ' + esc(rev.signoff.role) : ''}</span>` : ''}
      <span class="dd-top-links">${rev.evidenceUrl ? `<a class="linkish k-evidence" href="${esc(rev.evidenceUrl)}" target="_blank" rel="noopener noreferrer">Evidence ↗</a>` : ''}<button type="button" class="linkish" data-scroll-to="pirBlock">Full review ↓</button></span>
    </div>
    <div class="dd-main">
      <div class="dd-win">
        <h2 class="dd-headline">${esc(win)}${primary && primary.pct != null ? ` <span>· ${primary.pct}% of the committed gain</span>` : ''}</h2>
        <p class="dd-why"><b>Why it moved</b> ${esc(why)}</p>
        <div class="dd-actions">
          ${can('kudos.add') && isSignedIn() ? `<button type="button" class="btn small primary" data-kudos-add="${esc(init.id)}">+ Add Kudos</button>` : ''}
          <a class="btn small ghost" href="#/kudos/i/${encodeURIComponent(init.id)}">Kudos wall${kudos.length ? ' · ' + kudos.length : ''} →</a>
          <span class="dd-checks" title="Benefit checks after go-live">${esc(checksTxt)}</span>
        </div>
      </div>
      <div class="dd-stats">
        <div class="dd-stat"><span>Delivered</span><b>${esc(timeTxt)}</b><small>${rev.plannedFinish ? 'plan ' + esc(L.fmtDate(rev.plannedFinish)) : ''}${rev.actualFinish ? (rev.plannedFinish ? ' · ' : '') + 'done ' + esc(L.fmtDate(rev.actualFinish)) : ''}</small></div>
        <div class="dd-stat"><span>Cost vs approved</span><b>${esc(costTxt)}</b><small>${rev.actualCost != null ? esc(L.fmtMoney(rev.actualCost)) + ' vs ' + esc(L.fmtMoney(rev.committedCost)) : ''}</small></div>
        <div class="dd-stat"><span>Adoption</span><b>${rev.adoptionPct != null ? rev.adoptionPct + '%' : '—'}</b><small>on the new way</small></div>
        <div class="dd-stat"><span>Benefit</span><b>${primary && primary.pct != null ? primary.pct + '%' : '—'}</b><small>of committed gain</small></div>
      </div>
    </div>
    ${kudos.length ? `<div class="dd-kudos"><span class="dd-kudos-lbl">Kudos on this work</span>${kudos.slice(0, 2).map(k => `<span class="dd-kudos-chip"><b>${esc(k.title)}</b>${Array.isArray(k.people) && k.people.length ? ' · ' + esc(k.people.slice(0, 3).join(', ')) : ''}</span>`).join('')}</div>` : ''}
  </section>`;
}
function pirBlockHTML(init, A) {
  const rev = L.postReviewFor(init, A); if (!rev) return '';
  const canManage = canEditInitiative(init) || isPmo() || isAdmin() || isSubAdmin();
  const req = L.pirRequirements(init, A);
  const d = rev.daysVariance;
  const timeBig = d == null ? 'Timing not recorded' : d === 0 ? 'On time' : `${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} ${d < 0 ? 'early' : 'late'}`;
  const timeSub = (rev.plannedFinish ? `planned ${L.fmtDate(rev.plannedFinish)}` : '') + (rev.actualFinish ? `${rev.plannedFinish ? ' · ' : ''}done ${L.fmtDate(rev.actualFinish)}` : '');
  const costBig = rev.actualCost == null ? 'Not recorded' : rev.costVariance === 0 ? 'On budget' : `${L.fmtMoney(Math.abs(rev.costVariance))} ${rev.costVariance < 0 ? 'under' : 'over'}`;
  const costSub = rev.actualCost == null ? `approved ${L.fmtMoney(rev.committedCost)}` : `${L.fmtMoney(rev.actualCost)} actual vs ${L.fmtMoney(rev.committedCost)} approved`;
  const primary = rev.primary;
  const fmtCheck = (c) => c.value == null ? '' : (primary ? L.fmtValue(primary.r, c.value) : String(c.value));
  const checksHTML = rev.checks.length ? `<div class="bc-wrap">
    <div class="bc-head"><h3 class="mini-title">Benefit checks — 30 / 60 / 90 days after go-live</h3><span class="bc-anchor">day 0 ${rev.benefitAnchor ? esc(L.fmtDate(rev.benefitAnchor)) : '—'}</span></div>
    <ol class="bc-steps">${rev.checks.map(c => {
      const dueLine = c.state === 'done' ? 'recorded ' + esc(L.fmtDate(c.recordedOn || c.due || '')) : c.due ? (c.state === 'due' ? ('due ' + esc(L.fmtDate(c.due)) + (c.dueInDays != null && c.dueInDays < 0 ? ' · ' + Math.abs(c.dueInDays) + 'd late' : ' · due now')) : ('due ' + esc(L.fmtDate(c.due)) + (c.dueInDays != null ? ' · in ' + c.dueInDays + 'd' : ''))) : 'not scheduled';
      return `<li class="bc-step is-${c.state}"><span class="bc-dot" aria-hidden="true"></span><div class="bc-body"><b>${c.day}-day check</b><span class="bc-when">${dueLine}</span>${c.value != null ? `<span class="bc-val">${esc(fmtCheck(c))}</span>` : (c.state === 'due' ? '<span class="bc-val bc-due">Needs recording</span>' : '')}${c.note ? `<small class="bc-note">${esc(c.note)}</small>` : ''}</div></li>`;
    }).join('')}</ol>
    ${canManage ? `<details class="bc-form-wrap"><summary>${rev.checks.some(c => c.state !== 'done') ? 'Record a benefit check' : 'Update a benefit check'}</summary><form id="bcForm" class="bc-form">
      <label>Check<select id="bcDay">${rev.checks.map(c => `<option value="${c.day}">${c.day}-day${c.state === 'done' ? ' (recorded' + (c.recordedOn ? ' ' + esc(L.fmtDate(c.recordedOn)) : '') + ')' : c.due ? ' · due ' + esc(L.fmtDate(c.due)) : ''}</option>`).join('')}</select></label>
      <label>Value${primary ? ` <span class="bc-unit">${esc(primary.r.label)} (${esc(primary.r.unit || '')})</span>` : ''}<input id="bcValue" type="number" step="any" required aria-label="Benefit check value"></label>
      <label class="bc-note-lab">Note<input id="bcNote" type="text" maxlength="200" placeholder="What the check shows"></label>
      <button type="submit" class="btn small primary">Save check</button>
    </form></details>` : ''}
  </div>` : '';
  return `<section class="d-block pir-block" id="pirBlock" aria-label="Post-implementation review">
    <div class="sec-head"><h2>Post-implementation review — did it deliver?</h2><span class="count">completed ${esc(rev.actualFinish ? L.fmtDate(rev.actualFinish) : '')} · reviewed ${esc(rev.reviewedOn ? L.fmtDate(rev.reviewedOn) : 'after go-live')}</span><a class="linkish pir-learn-link" href="#/kudos/i/${encodeURIComponent(init.id)}">In the Kudos wall &amp; learnings →</a></div>
    ${!req.ok ? `<div class="pir-warn"><b>Review incomplete</b> — needed before this counts as signed off: ${esc(req.missing.join(', '))}. ${canManage ? `<button type="button" class="btn small primary" data-pir-edit="${esc(init.id)}">Complete the review</button>` : ''}</div>` : ''}
    <div class="pir-card">
      <div class="pir-top"><span class="pill done">${esc(rev.verdict)}</span><p class="pir-summary">${esc(rev.summary)}</p></div>
      <div class="pir-credit">
        ${rev.signoff ? `<span>Signed off by <b>${esc(rev.signoff.by)}</b>${rev.signoff.role ? ' · ' + esc(rev.signoff.role) : ''}${rev.signoff.at ? ' · ' + esc(L.fmtDate(rev.signoff.at)) : ''}</span>` : '<span class="pir-missing-inline">Not signed off yet</span>'}
        ${rev.evidenceUrl ? `<a class="linkish k-evidence" href="${esc(rev.evidenceUrl)}" target="_blank" rel="noopener noreferrer">Evidence ↗</a>` : '<span class="pir-missing-inline">Evidence link missing</span>'}
        ${canManage ? `<button type="button" class="linkish" data-pir-edit="${esc(init.id)}">Edit review</button>` : ''}
      </div>
      <div class="pir-stats">
        <div class="pir-stat"><span>Delivered</span><b>${esc(timeBig)}</b><small>${esc(timeSub || 'against the plan')}</small></div>
        <div class="pir-stat"><span>Cost vs approved</span><b>${esc(costBig)}</b><small>${esc(costSub)}</small></div>
        <div class="pir-stat"><span>Adoption</span><b>${rev.adoptionPct != null ? rev.adoptionPct + '%' : '—'}</b><small>on the new way of working</small></div>
        <div class="pir-stat"><span>Benefit realised</span><b>${rev.primaryRealizationPct != null ? rev.primaryRealizationPct + '%' : '—'}</b><small>of the committed gain</small></div>
      </div>
      <div class="pir-results"><h3 class="mini-title">How it moved the results</h3>
        ${rev.results.map(x => `<div class="pir-res">
          <div class="pir-res-top"><span class="pir-res-label">${esc(x.r.label)}</span><span class="pill ${esc(x.pace.tone)}">${esc((STATE_META[x.pace.state] || {}).label || x.pace.state)}</span><span class="pir-res-flavor">${esc(x.r.flavor === '$' ? 'Dollars' : x.r.flavor === 'OKR' ? 'OKR' : 'KPI')}</span></div>
          <div class="pir-res-nums"><span>${esc(L.fmtValue(x.r, x.before))}</span><span class="pir-arrow" aria-hidden="true">→</span><b>${esc(L.fmtValue(x.r))}</b><span class="pir-res-target">target ${esc(L.fmtValue(x.r, x.r.target))}</span><span class="pir-res-pct">${x.pct}% of the gain</span></div>
          ${impactBarHTML(x, 'pir-impact')}
          ${x.note ? `<p class="pir-note"><b>Why it moved</b> ${esc(x.note)}</p>` : ''}
        </div>`).join('')}
      </div>
      ${checksHTML}
      <div class="pir-lessons">
        <div><h3 class="mini-title">What worked — copy this</h3>${rev.whatWorked.length ? `<ul>${rev.whatWorked.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '<p class="q-meta">No notes recorded.</p>'}</div>
        <div><h3 class="mini-title">What to watch</h3>${rev.whatToWatch.length ? `<ul>${rev.whatToWatch.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '<p class="q-meta">No notes recorded.</p>'}</div>
      </div>
    </div>
  </section>`;
}
function bridgeSlideHTML(A) {
  const b = L.outcomeBridge(state.data, A, state.plans, state.group);
  if (!b || !b.target) return '<p class="q-meta">No dollar results in this scope yet.</p>';
  const W = b.total || 1;
  const pct = (v) => Math.max(0, Math.min(100, (v / W) * 100));
  const segs = [];
  if (b.baseline > 0) segs.push({ cls: 'base', v: b.baseline, label: 'Baseline', amt: L.fmtMoney(b.baseline) });
  if (b.delivered > 0) segs.push({ cls: 'done', v: b.delivered, label: 'Completed work', amt: '+' + L.fmtMoney(b.delivered) });
  if (b.inflight > 0) segs.push({ cls: 'flight', v: b.inflight, label: 'In flight', amt: '+' + L.fmtMoney(b.inflight) });
  if (b.over > 0) segs.push({ cls: 'over', v: b.over, label: 'Above target', amt: '+' + L.fmtMoney(b.over) });
  if (b.gap > 0) segs.push({ cls: 'gap', v: b.gap, label: 'Gap to target', amt: L.fmtMoney(b.gap) });
  const deliveredRows = b.deliveredItems.slice(0, 3).map(x => `<div class="br-row"><button type="button" class="br-name" data-open="${esc(x.init.id)}">${esc(shorten(x.init.shortName, 34))}</button><span class="br-res">${esc(shorten(x.r.label, 40))}</span><span class="br-amt done">+${esc(L.fmtMoney(x.delta))}</span></div>`).join('') || '<p class="q-meta">No completed dollar results yet.</p>';
  const inflightRows = b.inflightItems.slice(0, 3).map(x => `<div class="br-row"><button type="button" class="br-name" data-open="${esc(x.init.id)}">${esc(shorten(x.init.shortName, 34))}</button><span class="br-res">${esc(shorten(x.r.label, 36))}</span><span class="br-amt">+${esc(L.fmtMoney(x.delta))}</span>${pill((STATE_META[x.pace.state] || STATE_META.none).tone, (STATE_META[x.pace.state] || STATE_META.none).label)}</div>`).join('') || '<p class="q-meta">Nothing in flight in this scope.</p>';
  return `<div class="slide-head"><h2 class="slide-title">How results move — outcome bridge</h2><p class="slide-sub">Dollar results from baseline to target: what completed work delivered, what is still in flight, and the gap left to close.</p></div>
  <div class="slide-body bridge-body">
    <div class="br-bar" role="img" aria-label="${esc(`Baseline ${L.fmtMoney(b.baseline)}, completed work plus ${L.fmtMoney(b.delivered)}, in flight plus ${L.fmtMoney(b.inflight)}, today ${L.fmtMoney(b.current)} of ${L.fmtMoney(b.target)} target, gap ${L.fmtMoney(b.gap)}`)}">
      ${segs.map((s, i) => `<div class="br-seg is-${s.cls}" style="width:${pct(s.v).toFixed(2)}%${pct(s.v) > 0.5 ? ';min-width:4px' : ''};animation-delay:${(i * 0.09).toFixed(2)}s" title="${esc(s.label + ' ' + s.amt)}">${pct(s.v) >= 7 ? `<span>${esc(s.label)}</span><b>${esc(s.amt)}</b>` : ''}</div>`).join('')}
    </div>
    <div class="br-legend">
      <span><i class="br-dot is-done"></i>Completed work <b>+${esc(L.fmtMoney(b.delivered))}</b></span>
      <span><i class="br-dot is-flight"></i>In flight <b>+${esc(L.fmtMoney(b.inflight))}</b></span>
      <span><i class="br-dot is-gap"></i>Gap to target <b>${esc(L.fmtMoney(b.gap))}</b></span>
      <span class="br-today">Today <b>${esc(L.fmtMoney(b.current))}</b> of ${esc(L.fmtMoney(b.target))} target${b.target ? ' (' + Math.round(b.current / b.target * 100) + '%)' : ''}</span>
    </div>
    <div class="br-cols">
      <div class="br-col"><h3 class="mini-title">Delivered by completed work</h3>${deliveredRows}<p class="br-note">${b.deliveredShare}% of today’s dollar progress ($X of $Y) came from finished work.</p></div>
      <div class="br-col"><h3 class="mini-title">Largest in-flight movers</h3>${inflightRows}<p class="br-note">In flight means live dollar results on work not yet complete — ${esc(L.fmtMoney(b.inflight))} of today’s gain still depends on them.</p></div>
    </div>
    <p class="slide-footnote">Dollar results only; each segment starts at its baseline and stops at today’s value. Completed = status Complete; in flight = every other live dollar result.${b.pending ? ` ${b.pending} pending result${b.pending === 1 ? '' : 's'} not yet live are left out.` : ''}</p>
  </div>`.replace('$X of $Y', `${esc(L.fmtMoney(b.delivered))} of ${esc(L.fmtMoney(b.current))}`);
}
function applyKudosFilters() {
  const q = (state.kudosQuery || '').trim().toLowerCase();
  let shown = 0; let total = 0;
  document.querySelectorAll('#main [data-kudos-card]').forEach(el => {
    total++;
    const okInit = !state.kudosInit || state.kudosInit === 'all' || el.dataset.init === state.kudosInit;
    const okGroup = !state.kudosGroup || state.kudosGroup === 'all' || el.dataset.group === state.kudosGroup;
    const okQ = !q || (el.dataset.search || '').includes(q);
    const show = okInit && okGroup && okQ;
    el.hidden = !show; if (show) shown++;
  });
  let lShown = 0; let lTotal = 0;
  document.querySelectorAll('#main [data-learn-card]').forEach(el => {
    lTotal++;
    const okInit = !state.kudosInit || state.kudosInit === 'all' || el.dataset.init === state.kudosInit;
    const okGroup = !state.kudosGroup || state.kudosGroup === 'all' || el.dataset.group === state.kudosGroup;
    const okQ = !q || (el.dataset.search || '').includes(q);
    const show = okInit && okGroup && okQ;
    el.hidden = !show; if (show) lShown++;
  });
  const cnt = $('#kudosCount'); if (cnt) cnt.textContent = `${shown} kudos${lTotal ? ' · ' + lShown + ' learning' + (lShown === 1 ? '' : 's') : ''}`;
  const empty = $('#kudosEmpty'); if (empty) empty.hidden = !(shown === 0 && lShown === 0);
  const lEmpty = $('#learnEmpty'); if (lEmpty) lEmpty.hidden = lShown !== 0 || !lTotal;
}
function renderKudos() {
  updateWhoUI();
  const d = state.data, A = asOf();
  const all = kudosList().slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const wall = [];
  for (const k of all) {
    const init = k.initId ? initById(k.initId) : null;
    if (k.initId && (!init || init.archived)) continue;
    wall.push({ k, init, group: init ? init.group : (k.group || '') });
  }
  const groups = [...new Set(wall.map(x => x.group).filter(Boolean))].sort();
  const initFilter = state.kudosInit && state.kudosInit !== 'all' ? (initById(state.kudosInit) || null) : null;
  if (state.kudosInit !== 'all' && !initFilter) state.kudosInit = 'all';
  if (state.kudosGroup !== 'all' && !groups.includes(state.kudosGroup)) state.kudosGroup = 'all';
  const reviews = L.completedReviews(d, A, 'all').filter(r => !r.init.archived);
  const people = new Set(); const inits = new Set();
  wall.forEach(x => { if (x.init) inits.add(x.init.id); (Array.isArray(x.k.people) ? x.k.people : []).forEach(n => people.add(n)); });
  const html = `<div class="view view-enter kudos-view">
    <header class="page-head">
      <h1>Kudos — wins worth showing</h1>
      <p>The why behind the wins, who made them happen, and the lessons other teams can copy. Add kudos from any initiative; the wall rolls up by initiative, project and portfolio.</p>
      <div class="page-head-tools"><a class="linkish" href="#/portfolio">← Portfolio</a><a class="linkish" href="#/brief">Brief</a>${initFilter ? `<span class="k-filter-pill">Showing initiative: <b>${esc(initFilter.shortName)}</b><a class="k-clear" href="#/kudos" aria-label="Clear initiative filter">×</a></span>` : ''}</div>
    </header>
    <section class="k-stats" aria-label="Kudos at a glance">
      <div><b>${all.length}</b><span>wins on the wall</span></div>
      <div><b>${inits.size}</b><span>initiatives recognised</span></div>
      <div><b>${groups.length}</b><span>portfolios &amp; groups</span></div>
      <div><b>${people.size}</b><span>people credited</span></div>
      <div><b>${reviews.length}</b><span>completed reviews with lessons</span></div>
    </section>
    <div class="k-tools">
      <label class="k-search"><span class="sr">Search kudos</span><input id="kudosSearch" type="search" placeholder="Search wins, why, people, project or initiative…" value="${esc(state.kudosQuery || '')}"></label>
      <label class="scope-inline"><span class="sr">Portfolio or group</span><select id="kudosGroupSel" aria-label="Filter by portfolio or group"><option value="all">All portfolios &amp; groups</option>${groups.map(g => `<option value="${esc(g)}" ${state.kudosGroup === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
      <span class="k-count" id="kudosCount"></span>
    </div>
    <section class="d-block">
      <div class="sec-head"><h2>Kudos wall</h2><span class="count">newest first · click an initiative to open it${initFilter ? '' : ''}</span></div>
      ${wall.length ? `<div class="kudos-grid kudos-wall">${wall.map(x => kudosCardHTML(x.k, { wall: true })).join('')}</div>` : '<p class="q-meta">No kudos yet. Open an initiative and add the first win.</p>'}
      <div id="kudosEmpty" class="q-meta k-empty-filter" hidden>No kudos match that filter yet.</div>
    </section>
    <section class="d-block" id="learningsBlock">
      <div class="sec-head"><h2>What we learned — from completed work</h2><span class="count">straight from post-implementation reviews · copy this / watch</span></div>
      ${reviews.length ? `<div class="learn-grid">${reviews.map(rev => {
        const init = rev.init; const why = rev.primary && rev.primary.note ? rev.primary.note : rev.summary;
        const search = [rev.verdict, rev.summary, rev.primary && rev.primary.note, ...rev.whatWorked, ...rev.whatToWatch, init.shortName, init.name, init.group].filter(Boolean).join(' ').toLowerCase();
        return `<article class="learn-card" data-learn-card data-search="${esc(search)}" data-group="${esc(init.group)}" data-init="${esc(init.id)}">
          <div class="lc-head"><button type="button" class="lc-name" data-open="${esc(init.id)}">${esc(shorten(init.shortName, 44))}</button><span class="pill done">${esc(rev.verdict)}</span></div>
          <div class="lc-meta">${esc(init.group)}${rev.primaryRealizationPct != null ? ' · ' + rev.primaryRealizationPct + '% of the committed gain' : ''}${rev.signoff ? ' · signed off by ' + esc(rev.signoff.by) : ''}</div>
          <p class="lc-why"><b>Why the result moved</b> ${esc(shorten(why || '', 320))}</p>
          <div class="lc-cols">
            <div><h3 class="mini-title">Copy this</h3><ul>${rev.whatWorked.slice(0, 3).map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
            <div><h3 class="mini-title">Watch</h3><ul>${rev.whatToWatch.slice(0, 2).map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
          </div>
          <div class="lc-foot"><a class="linkish" href="#/initiative/${esc(init.id)}">Open the review →</a>${rev.evidenceUrl ? `<a class="k-evidence" href="${esc(rev.evidenceUrl)}" target="_blank" rel="noopener noreferrer">Evidence ↗</a>` : ''}</div>
        </article>`;
      }).join('')}</div><p id="learnEmpty" class="q-meta k-empty-filter" hidden>No learnings match that filter.</p>` : '<p class="q-meta">No completed reviews yet — close an initiative with a post-implementation review to add lessons here.</p>'}
    </section>
    <p class="trust-line kudos-footer">Helm prototype · synthetic demo data · names invented · Kudos roll up from every initiative by project and portfolio.</p>
  </div>`;
  const main = $('#main'); main.innerHTML = html; window.scrollTo(0, 0);
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  const ks = $('#kudosSearch'); if (ks) ks.addEventListener('input', () => { state.kudosQuery = ks.value; applyKudosFilters(); });
  const kg = $('#kudosGroupSel'); if (kg) kg.addEventListener('change', () => { state.kudosGroup = kg.value || 'all'; state.kudosInit = 'all'; applyKudosFilters(); const pillf = main.querySelector('.k-filter-pill'); if (pillf && kg.value !== 'all') { /* keep filter pill out; group select shows it */ } });
  applyKudosFilters();
}
function openKudosSheet(initId) {
  const init = initById(initId); if (!init) return;
  if (!can('kudos.add') || !isSignedIn()) { toast('Your role cannot add Kudos'); return; }
  const A = asOf();
  const kinds = ['Outcome', 'Customer', 'Cost', 'Delivery', 'Teamwork', 'Innovation'];
  const projs = init.projects || [];
  const html = `<form id="kudosForm" class="kudos-form">
    <p class="plan-hint">Capture the win and the why while it is fresh. It shows on ${esc(shorten(init.shortName, 32))}, the Kudos wall, and under its project and portfolio.</p>
    <label>Win title <span class="field-hint">one line, specific</span><input name="title" required maxlength="140" placeholder="e.g. Standard work landed 18 days early" value=""></label>
    <label>What happened and why it worked <span class="field-hint">the reason behind the win</span><textarea name="why" rows="3" required maxlength="800"></textarea></label>
    <div class="kudos-form-grid">
      <label>Kind<select name="kind">${kinds.map(k => `<option value="${k}">${k}</option>`).join('')}</select></label>
      <label>Project (optional)<select name="projectId"><option value="">Whole initiative</option>${projs.map(p => `<option value="${esc(p.id)}">${esc(shorten(p.name, 48))}</option>`).join('')}</select></label>
    </div>
    <label>Impact <span class="field-hint">optional — a number or a short outcome line</span><input name="impact" maxlength="220" placeholder="e.g. $4.9M run-rate · 91% adoption"></label>
    <label>Credit people <span class="field-hint">comma separated names</span><input name="people" maxlength="360" placeholder="e.g. Harper Sutton, Avery Dawson, Quinn Yates"></label>
    <label>Evidence link <span class="field-hint">optional — https://…</span><input name="evidenceUrl" type="url" maxlength="360" placeholder="https://"></label>
    <div class="kudos-form-actions"><button type="submit" class="btn primary">Add Kudos</button><button type="button" class="btn ghost" id="kudosCancel">Cancel</button></div>
  </form>`;
  openSheet('Add Kudos · ' + shorten(init.shortName, 36), html);
  const f = $('#kudosForm'); if (!f) return;
  const cancel = $('#kudosCancel'); if (cancel) cancel.addEventListener('click', closeSheet);
  f.addEventListener('submit', (ev) => {
    ev.preventDefault(); const fd = new FormData(f);
    const title = String(fd.get('title') || '').trim(); const why = String(fd.get('why') || '').trim();
    if (!title || !why) { toast('Add a win title and what happened / why it worked'); return; }
    const evUrl = String(fd.get('evidenceUrl') || '').trim();
    if (evUrl && !/^https?:\/\/[^\s]+$/i.test(evUrl)) { toast('Evidence link must start with http:// or https://'); return; }
    const projId = String(fd.get('projectId') || '');
    const projOk = projId && projs.some(p => p.id === projId);
    const kind = kinds.includes(String(fd.get('kind'))) ? String(fd.get('kind')) : 'Outcome';
    const people = String(fd.get('people') || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 12).map(x => x.slice(0, 80));
    const entry = { id: 'k-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), initId: init.id, projectId: projOk ? projId : '', kind, date: A, title: title.slice(0, 140), why: why.slice(0, 800), impact: String(fd.get('impact') || '').trim().slice(0, 220), people, evidenceUrl: evUrl.slice(0, 400), createdBy: currentUser().name || 'Helm' };
    state.data.kudos = [...kudosList(), entry];
    savePortfolioData(); logChange('kudos.add', 'initiative', init.id, init.shortName, 'Kudos: ' + entry.title);
    closeSheet(); renderDetail(); toast('Kudos added — on the initiative and the Kudos wall');
  });
}
function openClosePirSheet(init, onSaved) {
  if (!init) return;
  const A = asOf();
  const existing = (init.postReview && typeof init.postReview === 'object') ? init.postReview : {};
  const primary = (init.results || []).find(r => r.flavor === '$') || (init.results || [])[0] || null;
  const dir = directory();
  const sponsor = dir.find(p => p.name === init.sponsor);
  const eligible = dir.filter(p => p.name === init.sponsor || ['pmo', 'subadmin', 'admin', 'executive'].includes(L.roleOf(p)))
    .sort((a, b) => ((a.name === init.sponsor ? 0 : 1) - (b.name === init.sponsor ? 0 : 1)) || a.name.localeCompare(b.name)).slice(0, 80);
  if (existing.signoff && existing.signoff.by && !eligible.some(p => p.name === existing.signoff.by)) { const sp = dir.find(p => p.name === existing.signoff.by); if (sp) eligible.unshift(sp); }
  const est = L.estimateInitiative(init, A);
  const defPlanned = existing.plannedFinish || est.plannedFinish || A;
  const defActual = existing.actualFinish || A;
  const defCost = existing.actualCost != null ? existing.actualCost : init.investment;
  const defAdopt = existing.adoptionPct != null ? existing.adoptionPct : '';
  const defSigner = existing.signoff && existing.signoff.by ? existing.signoff.by : (sponsor ? sponsor.name : (eligible[0] ? eligible[0].name : ''));
  const why = existing.resultNotes && primary && typeof existing.resultNotes[primary.id] === 'string' ? existing.resultNotes[primary.id] : (typeof existing.whyMoved === 'string' ? existing.whyMoved : '');
  const worked = Array.isArray(existing.whatWorked) ? existing.whatWorked.join('\n') : '';
  const watch = Array.isArray(existing.whatToWatch) ? existing.whatToWatch.join('\n') : '';
  const editing = init.status === 'Complete' && !!existing.verdict;
  const html = `<form id="closePirForm" class="pir-form">
    <p class="plan-hint">${editing ? 'Update the post-implementation review. Changes update the “Did it deliver?” summary, benefit checks and the Kudos &amp; learnings wall.' : 'A completed initiative needs a signed-off post-implementation review. Fill this in and have the sponsor or PMO sign off — it becomes the “Did it deliver?” summary, the Kudos source and the lessons other teams can copy.'}</p>
    <label>Verdict<input name="verdict" required maxlength="90" value="${esc(existing.verdict || 'Delivered')}" placeholder="e.g. Delivered ahead of plan"></label>
    <label>What did it deliver? <span class="field-hint">the headline outcome against the committed case</span><textarea name="summary" rows="2" required maxlength="700">${esc(existing.summary || '')}</textarea></label>
    <div class="pir-form-grid">
      <label>Planned finish<input name="plannedFinish" type="date" required value="${esc(defPlanned)}"></label>
      <label>Actual finish<input name="actualFinish" type="date" required value="${esc(defActual)}"></label>
      <label>Actual cost ($M)<input name="actualCost" type="number" step="0.1" min="0" required value="${esc(defCost)}"></label>
      <label>Adoption (%)<input name="adoptionPct" type="number" step="1" min="0" max="100" required value="${esc(defAdopt)}"></label>
    </div>
    <label>Why did the results move? <span class="field-hint">${primary ? 'what caused ' + esc(primary.label) + ' to move' : 'what caused the outcome'}</span><textarea name="why" rows="2" required maxlength="480">${esc(why)}</textarea></label>
    <label>What worked — copy this <span class="field-hint">one per line</span><textarea name="worked" rows="2" required>${esc(worked)}</textarea></label>
    <label>What to watch <span class="field-hint">one per line</span><textarea name="watch" rows="2" required>${esc(watch)}</textarea></label>
    <label>Evidence link <span class="field-hint">https://…</span><input name="evidenceUrl" type="url" required placeholder="https://" value="${esc(existing.evidenceUrl || '')}"></label>
    <label>Signed off by <span class="field-hint">sponsor or PMO</span><select name="signoffBy" required>${eligible.map(p => `<option value="${esc(p.name)}" ${p.name === defSigner ? 'selected' : ''}>${esc(p.name)} — ${esc(p.name === init.sponsor ? 'ExCom sponsor' : (p.title || p.role || ''))}</option>`).join('')}</select></label>
    <div class="pir-form-actions"><button type="submit" class="btn primary">${editing ? 'Save review' : 'Save review & close initiative'}</button><button type="button" class="btn ghost" id="pirCancel">Cancel</button></div>
  </form>`;
  openSheet(editing ? ('Edit review · ' + shorten(init.shortName, 34)) : 'Close initiative · post-implementation review required', html);
  const f = $('#closePirForm'); if (!f) return;
  const cancel = $('#pirCancel'); if (cancel) cancel.addEventListener('click', closeSheet);
  f.addEventListener('submit', (ev) => {
    ev.preventDefault(); const fd = new FormData(f);
    const verdict = String(fd.get('verdict') || '').trim(); const summary = String(fd.get('summary') || '').trim();
    const plannedFinish = String(fd.get('plannedFinish') || ''); const actualFinish = String(fd.get('actualFinish') || '');
    const actualCost = parseFloat(String(fd.get('actualCost'))); const adoptionPct = parseFloat(String(fd.get('adoptionPct')));
    const whyTxt = String(fd.get('why') || '').trim();
    const workedList = String(fd.get('worked') || '').split(/\n/).map(x => x.trim()).filter(Boolean);
    const watchList = String(fd.get('watch') || '').split(/\n/).map(x => x.trim()).filter(Boolean);
    const evidenceUrl = String(fd.get('evidenceUrl') || '').trim(); const signerName = String(fd.get('signoffBy') || '');
    const signer = dir.find(p => p.name === signerName);
    if (!verdict || !summary || !plannedFinish || !actualFinish || isNaN(actualCost) || isNaN(adoptionPct)) { toast('Fill in the verdict, outcome, dates, cost and adoption'); return; }
    if (adoptionPct < 0 || adoptionPct > 100) { toast('Adoption must be between 0 and 100'); return; }
    if (!whyTxt || !workedList.length || !watchList.length) { toast('Add why the results moved, one thing that worked and one thing to watch'); return; }
    if (!/^https?:\/\/[^\s]+$/i.test(evidenceUrl)) { toast('Evidence link must start with http:// or https://'); return; }
    if (!signer || !(signer.name === init.sponsor || ['executive', 'admin', 'subadmin', 'pmo'].includes(L.roleOf(signer)))) { toast('Sign-off must be the sponsor, an executive, Admin, Sub Admin or PMO'); return; }
    const resultNotes = { ...((existing && existing.resultNotes) || {}) };
    if (primary) resultNotes[primary.id] = whyTxt;
    init.postReview = {
      ...existing, reviewedOn: A, verdict: verdict.slice(0, 90), summary: summary.slice(0, 700),
      plannedFinish, actualFinish, actualCost: Math.round(actualCost * 10) / 10, adoptionPct: Math.round(adoptionPct),
      whatWorked: workedList.slice(0, 5), whatToWatch: watchList.slice(0, 5), evidenceUrl: evidenceUrl.slice(0, 400),
      resultNotes, signoff: { by: signer.name, role: signer.name === init.sponsor ? 'ExCom sponsor' : (signer.title || L.roleOf(signer)), at: A },
    };
    if (onSaved) onSaved();
    savePortfolioData();
    logChange(editing ? 'pir.updated' : 'pir.signedoff', 'initiative', init.id, init.shortName, (editing ? 'Post-implementation review updated' : 'Post-implementation review signed off') + ' by ' + signer.name + (signer.name === init.sponsor ? ' (sponsor)' : '') + ': ' + verdict);
    closeSheet(); renderDetail(); toast('Post-implementation review saved — signed off by ' + signer.name);
  });
}
function deliveredSlideHTML(slide, A) {
  const revs = (slide.ids || []).map(id => L.postReviewFor(initById(id), A)).filter(Boolean);
  if (!revs.length) return '';
  const avgPct = Math.round(revs.reduce((a, r) => a + (r.primaryRealizationPct || 0), 0) / revs.length);
  const onTime = revs.filter(r => r.onTime === true).length;
  const onBudget = revs.filter(r => r.underBudget === true).length;
  const app = revs.map(r => r.adoptionPct).filter(x => x != null);
  const avgAdopt = app.length ? Math.round(app.reduce((a, b) => a + b, 0) / app.length) : null;
  return `<div class="slide-head">
      <h2 class="slide-title">What's complete — did it deliver?</h2>
      <p class="slide-sub">${revs.length} completed initiative${revs.length === 1 ? '' : 's'} reviewed after go-live: what they actually changed, how delivery went, and what to copy or watch.</p>
    </div>
    <div class="slide-body de-body">
      <div class="de-tiles" role="group" aria-label="Completed work at a glance">
        <div class="de-tile"><span>Completed</span><b>${revs.length}</b><small>reviewed after go-live</small></div>
        <div class="de-tile"><span>Benefit realised</span><b>${avgPct}%</b><small>of the committed gain, average</small></div>
        <div class="de-tile"><span>On time</span><b>${onTime} of ${revs.length}</b><small>against the planned finish</small></div>
        <div class="de-tile"><span>On budget</span><b>${onBudget} of ${revs.length}</b><small>against the approved cost</small></div>
        <div class="de-tile"><span>Adoption</span><b>${avgAdopt != null ? avgAdopt + '%' : '—'}</b><small>using the new way of working</small></div>
      </div>
      <div class="de-grid" style="grid-template-columns:repeat(${Math.min(2, revs.length)},minmax(0,1fr))">
        ${revs.slice(0, 2).map(rev => {
          const init = rev.init; const d = rev.daysVariance;
          const timeTxt = d == null ? '' : d === 0 ? 'On time' : `${Math.abs(d)}d ${d < 0 ? 'early' : 'late'}`;
          const costTxt = rev.costVariance == null ? '' : rev.costVariance === 0 ? 'On budget' : `${L.fmtMoney(Math.abs(rev.costVariance))} ${rev.costVariance < 0 ? 'under' : 'over'}`;
          const meta = [timeTxt, costTxt, rev.adoptionPct != null ? rev.adoptionPct + '% adoption' : ''].filter(Boolean).join(' · ');
          const why = rev.primary && rev.primary.note ? rev.primary.note : rev.summary;
          return `<article class="de-card">
            <header class="de-card-head"><button type="button" class="de-name" data-open="${esc(init.id)}">${esc(shorten(init.shortName, 44))}</button><span class="pill done">${esc(rev.verdict)}</span></header>
            <div class="de-meta">${esc(meta)}${rev.actualFinish ? ' · done ' + esc(L.fmtDate(rev.actualFinish)) : ''}</div>
            <div class="de-results">${rev.results.slice(0, 2).map(x => `<div class="de-res">
              <div class="de-res-top"><span class="de-res-lab">${esc(x.r.label)}</span><span class="de-res-val"><b>${esc(L.fmtValue(x.r, x.before))} → ${esc(L.fmtValue(x.r))}</b> · target ${esc(L.fmtValue(x.r, x.r.target))}</span></div>
              ${impactBarHTML(x, 'de-impact')}
            </div>`).join('')}</div>
            <p class="de-why"><b>Why the result moved</b> ${esc(shorten(why, 240))}</p>
            <div class="de-lessons">
              ${rev.whatWorked[0] ? `<p><b>Copy this</b> ${esc(shorten(rev.whatWorked[0], 140))}</p>` : ''}
              ${rev.whatToWatch[0] ? `<p><b>Watch</b> ${esc(shorten(rev.whatToWatch[0], 140))}</p>` : ''}
            </div>
          </article>`;
        }).join('')}
      </div>
      <p class="slide-footnote">Post-implementation review recorded by PMO with the sponsor and POC · <a class="linkish" href="#/kudos">Kudos wall &amp; what we learned →</a></p>
    </div>`;
}

function renderBrief() {
  const bd = briefDataForUser();
  const d = bd.data, asOfS = asOf(); const scoped = bd.scoped;
  if (scoped && state.group !== 'all' && !(d.portfolios || []).some(p => p.name === state.group)) state.group = 'all';
  if (scoped && !d.initiatives.length) {
    const mainEmpty = $('#main');
    if (mainEmpty) mainEmpty.innerHTML = `<div class="view view-enter brief-empty"><header class="page-head"><h1>Your Brief</h1><p>The Brief is yours to use — it just shows the part of the portfolio you are connected to. Right now no initiative is in your scope yet: nothing you own, edit, follow or share a department/portfolio with.</p><div class="people-actions"><a class="btn small primary" href="#/portfolio">Open Portfolio</a><a class="btn small ghost" href="#/feed">Open Feed</a></div><p class="plan-hint">Ask PMO to add you as an owner, lead or editor — or follow an initiative to bring it into your Brief.</p></header></div>`;
    window.scrollTo(0, 0); updateWhoUI(); return;
  }
  const lenKey = L.normalizeDeckPreset(state.briefLength); state.briefLength = lenKey;
  const deck = L.buildDeck(d, asOfS, state.plans, state.group, lenKey);
  const s = deck.summary, slides = deck.slides;
  if (state.slide >= slides.length) state.slide = slides.length - 1;
  if (state.slide < 0) state.slide = 0;
  const idx = state.slide, slide = slides[idx];
  const titles = slides.map(sl => L.slideTitle(sl, d));

  const okr = s.byFlavor.OKR, kpi = s.byFlavor.KPI, dol = s.byFlavor.$;
  const msPct = s.msRecorded ? Math.round(s.msDone / s.msRecorded * 100) : 0;
  const dots = (on, total) => Array.from({ length: total }, (_, i) => `<i class="${i < on ? 'on' : 'off'}"></i>`).join('');
  const wins = s.wins.slice(0, 2);
  const noPlanCrit = s.queue.filter(q => q.ex.some(e => e.kind === 'result-critical') && L.planState(q.init, q.plan, asOfS).key !== 'ready');
  const noPlanCritByGroup = {};
  for (const q of noPlanCrit) noPlanCritByGroup[q.init.group] = (noPlanCritByGroup[q.init.group] || 0) + 1;
  const topNoPlanGroup = Object.entries(noPlanCritByGroup).sort((a, b) => b[1] - a[1])[0];
  const firstDue = s.escalations.map(q => q.plan && q.plan.when).filter(Boolean).sort()[0];
  const briefAtRisk = d.initiatives.filter(i => !i.archived && L.inScope(i, state.group) && ['critical', 'behind'].includes(L.tileState(i, asOfS)));
  const briefRiskSpend = briefAtRisk.reduce((a, i) => a + (i.investment || 0), 0);
  const briefAskSpend = s.escalations.reduce((a, q) => a + (q.init.investment || 0), 0);
  const briefWinCount = (s.wins ? s.wins.length : 0) + (s.achieved ? s.achieved.length : 0);

  // recommendations
  const recs = [];
  if (s.escalations.length) {
    const n = s.escalations.length;
    recs.push({ tag: 'Decide', tone: 'cobalt', text: `${n === 1 ? 'One ask is' : 'Two asks are'} waiting on you — both costed, both time-bound.${firstDue ? ' The first is due ' + L.fmtDate(firstDue, false) + '.' : ''}`, open: s.escalations[0].init.id });
  }
  if (noPlanCrit.length) recs.push({ tag: 'Chase', tone: 'red', text: `${noPlanCrit.length} initiatives at risk of failure still have no recovery plan${topNoPlanGroup ? ` — ${topNoPlanGroup[0]} has ${topNoPlanGroup[1]}` : ''}. Owners should post one before Friday.`, go: '#/portfolio' });
  if (wins.length) recs.push({ tag: 'Copy', tone: 'jade', text: `Copy the ${wins[0].init.group} playbook from “${shorten(wins[0].init.shortName, 32)}” to its behind-pace peers before the next review.`, go: '#/feed' });
  const decidedQ = s.queue.filter(q => q.plan && q.plan.decision && q.plan.decision.choice);
  for (const q of decidedQ.slice(0, 1)) { const dd = q.plan.decision; recs.push({ tag: 'Follow', tone: 'cobalt', text: `${dd.assignee} (${dd.assigneeRole}) and ${q.init.poc.name} (${q.init.poc.role}) are starting “${shorten(q.init.shortName, 32)}” — first update at the next brief.`, open: q.init.id }); }
  if (s.achieved && s.achieved.length) { const a = s.achieved[0].init; recs.push({ tag: 'Celebrate', tone: 'jade', text: `“${shorten(a.shortName, 34)}” hit its goal — recognize the team and schedule a post-mortem to bottle what worked.`, open: a.id }); }

  const REC_ORDER = { Decide: 0, Follow: 1, Chase: 2, Celebrate: 3, Copy: 4 };
  recs.sort((a, b) => (REC_ORDER[a.tag] ?? 9) - (REC_ORDER[b.tag] ?? 9));

  // next steps
  const steps = [];
  if (s.escalations.length) steps.push({ who: 'You', text: `Answer the ${s.escalations.length === 1 ? 'ask' : s.escalations.length + ' asks'} in the decisions slides`, due: firstDue ? 'by ' + L.fmtDate(firstDue, false) : 'this week' });
  for (const q of decidedQ.slice(0, 1)) { const dd = q.plan.decision; steps.push({ who: 'Assignee', text: `Start “${shorten(q.init.shortName, 26)}” with ${q.init.poc.name} — ${dd.assignee} leads`, due: 'this week' }); }
  if (noPlanCrit.length) steps.push({ who: 'PMO', text: `Get recovery plans written for ${noPlanCrit.length} initiatives at risk of failure`, due: 'by Fri 3 Jul' });
  if (wins.length) {
    const w = wins[0];
    const peer = d.initiatives.find(i => i.id !== w.init.id && i.group === w.init.group && ['critical', 'behind'].includes(L.tileState(i, asOfS)));
    if (peer) steps.push({ who: 'Owners', text: `Share the “${shorten(w.init.shortName, 28)}” playbook with ${shorten(peer.shortName, 26)}`, due: 'next review' });
  }
  if (s.achieved && s.achieved.length) steps.push({ who: 'Sponsor', text: `Celebrate “${shorten(s.achieved[0].init.shortName, 28)}” and run its post-mortem`, due: 'this week' });
  if (s.behindOrCritical) steps.push({ who: 'ExCom', text: `Review the ${s.behindOrCritical} behind-pace initiatives`, due: 'next review' });

  const bandHTML = () => {
    const ringTone = (frac) => frac >= 0.6 ? '#2F7D5B' : frac >= 0.4 ? '#D99A16' : '#B3261E';
    const okrFrac = okr.on / Math.max(1, okr.total), kpiFrac = kpi.on / Math.max(1, kpi.total);
    const dolFrac = Math.max(0, Math.min(1, dol.cur / Math.max(1, dol.tgt))), msFrac = s.msTotal ? s.msDone / s.msTotal : 0;
    const msRecFrac = s.msTotal ? s.msRecorded / s.msTotal : 0;
    return `<div class="results-band" aria-label="Results against targets">
      <div class="rb" ${flavorOn('OKR') ? '' : 'hidden'}>
        <div class="rb-label"><span class="rb-flavor">OKRs</span><span class="rb-state ${okrFrac >= .6 ? 'good' : 'warn'}">${okr.on} of ${okr.total} on pace</span></div>
        <div class="rb-top">${ringGauge(okrFrac * 100, Math.round(okrFrac * 100) + '%', 'on pace', ringTone(okrFrac), okr.on + ' of ' + okr.total + ' key results on pace')}<div class="rb-num"><b>${okr.on}</b><span>of ${okr.total} key results on track</span><div class="rb-mini" aria-hidden="true"><i style="width:${(okrFrac * 100).toFixed(1)}%;background:${ringTone(okrFrac)}"></i></div></div></div>
        <div class="rb-foot"><b>${okr.at}</b> at or above goal · <b>${okr.total - okr.on}</b> behind pace</div>
      </div>
      <div class="rb" ${flavorOn('KPI') ? '' : 'hidden'}>
        <div class="rb-label"><span class="rb-flavor">KPIs</span><span class="rb-state ${kpiFrac >= .6 ? 'good' : 'warn'}">${kpi.on} of ${kpi.total} on pace</span></div>
        <div class="rb-top">${ringGauge(kpiFrac * 100, Math.round(kpiFrac * 100) + '%', 'on pace', ringTone(kpiFrac), kpi.on + ' of ' + kpi.total + ' indicators on pace')}<div class="rb-num"><b>${kpi.on}</b><span>of ${kpi.total} indicators on track</span><div class="rb-mini" aria-hidden="true"><i style="width:${(kpiFrac * 100).toFixed(1)}%;background:${ringTone(kpiFrac)}"></i></div></div></div>
        <div class="rb-foot"><b>${kpi.at}</b> at or above goal · <b>${kpi.total - kpi.on}</b> behind pace</div>
      </div>
      <div class="rb" ${flavorOn('$') ? '' : 'hidden'}>
        <div class="rb-label"><span class="rb-flavor">Dollars</span><span class="rb-state ${dolFrac >= .45 ? 'good' : 'warn'}">${dol.on} of ${dol.total} on pace</span></div>
        <div class="rb-top">${ringGauge(dolFrac * 100, Math.round(dolFrac * 100) + '%', 'of target', ringTone(dolFrac), L.fmtMoney(dol.cur) + ' of ' + L.fmtMoney(dol.tgt) + ' target')}<div class="rb-num"><b>${esc(L.fmtMoney(dol.cur))}</b><span>of ${esc(L.fmtMoney(dol.tgt))} target</span><div class="rb-mini" aria-hidden="true"><i style="width:${(dolFrac * 100).toFixed(1)}%;background:${ringTone(dolFrac)}"></i></div></div></div>
        <div class="rb-foot"><b>${dol.at}</b> of ${dol.total} at or above goal · <b>${dol.total - dol.on}</b> behind pace</div>
      </div>
      <div class="rb" ${flavorOn('tasks') ? '' : 'hidden'}>
        <div class="rb-label"><span class="rb-flavor">Milestones</span><span class="rb-state warn">${s.msRecorded} of ${s.msTotal} recorded</span></div>
        <div class="rb-top">${ringGauge(msFrac * 100, Math.round(msFrac * 100) + '%', 'complete', ringTone(msFrac), s.msDone + ' of ' + s.msTotal + ' milestones done')}<div class="rb-num"><b>${esc(s.msDone.toLocaleString('en-US'))}</b><span>of ${esc((s.msTotal || 0).toLocaleString('en-US'))} milestones complete${s.msRecorded ? ' · ' + msPct + '% of recorded' : ''}</span><div class="rb-mini" aria-hidden="true"><i style="width:${(msFrac * 100).toFixed(1)}%;background:${ringTone(msFrac)}"></i><u style="width:${(msRecFrac * 100).toFixed(1)}%"></u></div></div></div>
        <div class="rb-foot"><b>${(s.msTotal - s.msRecorded).toLocaleString('en-US')}</b> milestones have no status recorded</div>
      </div>
    </div>`;
  };
  function slideHTML() {
    if (slide.kind === 'cover') {
      return `<div class="slide-cover">
        <h1 class="cover-h1">${esc(L.headline(s))}</h1>
        <p class="cover-lede">${esc(L.lede(s))}</p>
        <div class="cover-stats" role="group" aria-label="Brief at a glance">
          <div class="cs-tile"><span>Decisions waiting</span><b>${s.escalations.length}</b><small>${s.escalations.length ? esc(L.fmtMoney(briefAskSpend)) + ' committed behind them' + (firstDue ? ' · first wanted ' + esc(L.fmtDate(firstDue, false)) : '') : 'None blocking today'}</small></div>
          <div class="cs-tile"><span>Spend behind pace</span><b>${esc(L.fmtMoney(briefRiskSpend))}</b><small>${briefAtRisk.length} initiative${briefAtRisk.length === 1 ? '' : 's'} at risk or behind${s.investment ? ' · ' + Math.round(briefRiskSpend / s.investment * 100) + '% of committed' : ''}</small></div>
          <div class="cs-tile"><span>Results on pace</span><b>${s.onTrackResults} of ${s.totalResults}</b><small>${s.pendingResults ? s.pendingResults + ' wait on go-live · ' : ''}${s.msRecorded} of ${s.msTotal} milestones recorded</small></div>
        </div>
        <div class="cover-foot">
          <button type="button" class="btn primary big" data-slide="1">Start with the results →</button>
          <span class="cover-note">${scoped ? 'Your view' : 'Exec view'} · ${s.initiativeCount} initiatives${scoped ? ' in your scope' : ''} · ${esc(L.fmtMoney(s.investment))} committed (demo) · ${s.groupCount} portfolios${state.group !== 'all' ? ' · ' + esc(state.group) : ''}</span>
        </div>
      </div>`;
    }
    if (slide.kind === 'results') {
      return `<div class="slide-head">
          <h2 class="slide-title">Results vs targets</h2>
          <p class="slide-sub">${s.onTrackResults} of ${s.totalResults} tracked results are on pace — across OKRs, KPIs and dollars — plus the milestones behind them.${state.group !== 'all' ? ' Scope: ' + esc(state.group) + '.' : ''}${s.pendingResults ? ` ${s.pendingResults} more wait on go-live and are not measured yet.` : ''}</p>
        </div>
        <div class="slide-body">${bandHTML()}${resultsSpotlightHTML(d, asOfS, state.group)}</div>`;
    }
    if (slide.kind === 'value') return valueHTML(d, s, state.group, asOfS);
    if (slide.kind === 'riskmap') return riskMapHTML(d, s, state.group, asOfS);
    if (slide.kind === 'momentum') {
      const segs = [['critical', s.pace.critical, 'At risk'], ['behind', s.pace.behind, 'Behind pace'], ['onpace', s.pace.onpace, 'On pace'], ['ahead', s.pace.ahead, 'Ahead of pace'], ['hit', s.pace.hit, 'Complete'], ['none', s.pace.none, 'No live results yet']];
      const doms = [...new Set(d.initiatives.filter(i => !i.archived && L.inScope(i, state.group)).map(i => i.group))];
      const domRows = doms.map(g => { const all = d.initiatives.filter(i => !i.archived && L.inScope(i, state.group) && i.group === g); const crit = all.filter(i => L.tileState(i, asOfS) === 'critical').length; const bad = all.filter(i => ['critical', 'behind'].includes(L.tileState(i, asOfS))).length; return { g, all: all.length, crit, bad }; }).filter(x => x.all).sort((a, b) => b.bad - a.bad || b.all - a.all).slice(0, 6);
      return `<div class="slide-head">
          <h2 class="slide-title">Portfolio momentum</h2>
          <p class="slide-sub">Every initiative, colored by pace against target. <b>${s.behindOrCritical}</b> of ${s.initiativeCount} are behind pace or critical.</p>
        </div>
        <div class="slide-body">
          <div class="mom-bar big" role="img" aria-label="${segs.map(([k, n, lab]) => n + ' ' + lab).join(', ')}">${segs.map(([k, n]) => `<i class="m-${k}" style="flex:${n}"></i>`).join('')}</div>
          <div class="mom-stats">${segs.map(([k, n, lab]) => `<button type="button" class="mom-stat" data-pf="${k}" title="See these on the Portfolio"><b class="t-${k}">${n}</b><span><i class="m-${k}"></i>${esc(lab)}</span></button>`).join('')}</div>
          <div class="val-act mom-watch"><b>Watch first</b>${d.initiatives.filter(i => !i.archived && L.inScope(i, state.group) && ['critical', 'behind'].includes(L.tileState(i, asOfS))).sort((a, b) => (b.investment || 0) - (a.investment || 0)).slice(0, 4).map(i => `<button type="button" class="act-chip" data-open="${esc(i.id)}">${esc(shorten(i.shortName, 24))} <b>${esc(L.fmtMoney(i.investment))}</b></button>`).join('') || '<span class="q-meta">Nothing behind pace in this scope.</span>'}</div>
          <div class="mom-domains"><div class="mom-domains-head"><h3>Where the slip is · by domain</h3><span>initiatives behind pace or at risk</span></div>${domRows.map(x => `<div class="md-row"><span class="md-name">${esc(x.g)}</span><div class="md-track"><i class="md-crit" style="width:${(x.crit / x.all * 100).toFixed(1)}%"></i><i class="md-behind" style="width:${((x.bad - x.crit) / x.all * 100).toFixed(1)}%"></i></div><span class="md-val"><b>${x.bad}</b> of ${x.all}</span></div>`).join('')}</div>
          <p class="slide-footnote">${s.pace.none} initiatives have no results loaded yet. <a class="linkish" href="#/portfolio">Open the Portfolio board →</a></p>
        </div>`;
    }
    if (slide.kind === 'landscape') return landscapeHTML(d, s, state.group, asOfS);
    if (slide.kind === 'timeline') return timelineHTML(d, s, state.group, asOfS);
    if (slide.kind === 'celebrate') {
      const init = initById(slide.initId); if (!init) return '';
      const r = init.results.find(x => x.id === slide.resultId) || bestResult(init);
      const p = L.paceInfo(r, asOfS); const att = L.attainmentInfo(r, asOfS);
      const peers = d.initiatives.filter(i => i.id !== init.id && ['critical', 'behind'].includes(L.tileState(i, asOfS))).slice(0, 2);
      return `<div class="cel-slide">
        <div class="cel-top"><span class="cel-kicker">Complete · celebrate</span><span class="cel-pill">${esc(att.label)}</span></div>
        <h2 class="cel-title">${esc(init.name)}</h2>
        <div class="cel-grid">
          <div>
            <div class="cel-metric"><b>${esc(L.fmtValue(r))}</b><span>against ${esc(L.fmtValue(r, r.target))} target</span></div>
            <div class="cel-sub">${esc(r.flavor === '$' ? 'Dollars' : r.flavor === 'OKR' ? 'OKR' : 'KPI')} · ${esc(r.label)} · ${L.fmtPct(att.progress)} of the way from baseline to goal${init.status === 'Complete' ? ' · initiative closed' : ''}</div>
            <div class="pace-track big cel-track">${paceTrack(r, p)}${paceLegend(r, p)}</div>
            <div class="traj-wrap cel-traj">${trajectorySVG(r, asOfS)}</div>
          </div>
          <div class="cel-side">
            <h3 class="mini-title cel-mini">Why it worked</h3>
            <p class="cel-why">${esc(L.whyNote(init))}</p>
            <h3 class="mini-title cel-mini" style="margin-top:20px">Share what worked</h3>
            <p class="cel-why">Hold a 45-minute post-mortem with the sponsor and POC, write down what made it work, then hand the playbook to ${peers.length ? peers.map(x => '“' + shorten(x.shortName, 26) + '”').join(' and ') : 'the next initiatives'}.</p>
            <div class="cel-actions"><button type="button" class="btn primary light big" data-postmortem="${init.id}">Schedule post-mortem</button><button type="button" class="btn light-ghost" data-open="${init.id}">Open the initiative</button></div>
          </div>
        </div>
        <div class="cel-foot"><span class="ask-poc">POC <b>${esc(init.poc.name)}</b>, ${esc(init.poc.role)} · <a href="mailto:${esc(init.poc.email)}">${esc(init.poc.email)}</a></span><span class="ask-poc">As of ${esc(L.fmtDate(asOfS))}</span></div>
      </div>`;
    }
    if (slide.kind === 'win') {
      const init = initById(slide.initId); if (!init) return '';
      const r = init.results.find(x => x.id === slide.resultId) || bestResult(init);
      const p = L.paceInfo(r, asOfS);
      const att = L.attainmentInfo(r, asOfS);
      const peers = d.initiatives.filter(i => i.id !== init.id && i.group === init.group && ['critical', 'behind'].includes(L.tileState(i, asOfS))).slice(0, 2);
      const winIdx = slides.slice(0, idx).filter(x => x.kind === 'win').length + 1;
      const winTotal = slides.filter(x => x.kind === 'win').length;
      return `<div class="slide-head">
          <div class="slide-tags">${pill(p.state === 'hit' ? 'done' : 'good', p.state === 'hit' ? 'Complete · target reached' : 'Win · Ahead of pace')}${pill(att.tone, att.label)}<span class="slide-index">Win ${winIdx} of ${winTotal}</span></div>
        </div>
        <div class="slide-body">
          <button type="button" class="plain-title win-slide-title" data-open="${init.id}">${esc(init.name)}</button>
          <p class="slide-sub">${esc(init.group)} · ${esc(init.owner || 'Owner not named')}</p>
          <p class="poc-line">POC <b>${esc(init.poc.name)}</b> · ${esc(init.poc.role)} · <a href="mailto:${esc(init.poc.email)}">${esc(init.poc.email)}</a></p>
          <div class="win-slide-grid">
            <div>
              <div class="big-metric"><b>${esc(L.fmtValue(r))}</b><span>against ${esc(L.fmtValue(r, r.target))} target</span></div>
              <div class="big-metric-sub">${esc(r.flavor === '$' ? 'Dollars' : r.flavor === 'OKR' ? 'OKR' : 'KPI')} · ${esc(r.label)} · ${L.fmtPct(p.ratio)} of pace · ${esc(att.label)}</div>
              <div class="pace-track big">${paceTrack(r, p)}${paceLegend(r, p)}</div>
              <div class="traj-wrap">${trajectorySVG(r, asOfS)}</div>
            </div>
            <div class="win-slide-side">
              <h3 class="mini-title">Why it's working</h3>
              <p class="win-slide-why">${esc(L.whyNote(init))}</p>
              <h3 class="mini-title" style="margin-top:20px">Copy it to</h3>
              <div class="bwin-rep">${peers.map(x => `<button type="button" class="rep-chip" data-open="${x.id}">${esc(shorten(x.shortName, 30))}</button>`).join('') || '<span class="q-meta">No peers behind pace in this group.</span>'}</div>
              <button type="button" class="btn small" style="margin-top:12px" data-attach="${peers[0] ? peers[0].id : init.id}" data-from="${init.id}">Attach playbook</button>
            </div>
          </div>
        </div>`;
    }
    if (slide.kind === 'ask') {
      const init = initById(slide.initId); if (!init) return '';
      const plan = state.plans[init.id] || {};
      const ex = L.deriveExceptions(init, asOfS).sort((a, b) => b.weight - a.weight);
      const top = ex[0];
      const ps = L.planState(init, plan, asOfS);
      const rt = L.deciderFor(d, init, plan); const asker = init.owner || init.sponsor || 'PMO';
      return `<div class="ask-slide">
        <div class="ask-slide-top">${pill('ask', 'Decision needed', 'plain')}<span class="ask-who">${esc(init.group)} · asked by ${esc(asker)}</span></div>
        <h2 class="ask-slide-ask">${esc(plan.ask || 'Executive decision needed.')}</h2>
        <button type="button" class="ask-slide-title" data-open="${init.id}">${esc(init.name)} →</button>
        <div class="ask-stakes"><span class="ask-stake ask-from${rt.known ? '' : ' is-unknown'}">${rt.known ? `Decision from <b>${esc(rt.name)}</b>${rt.title ? ' · ' + esc(rt.title) : ''}` : 'Needs a decision maker — route it'}</span><span class="ask-stake">At stake ${esc(L.fmtMoney(init.investment))} (demo)</span>${plan.when ? `<span class="ask-stake">Wanted by ${esc(L.fmtDate(plan.when, false))}${(() => { const dDay = Math.round((Date.parse(plan.when + 'T00:00:00Z') - Date.parse(asOfS + 'T00:00:00Z')) / 86400000); return dDay < 0 ? ' · ' + Math.abs(dDay) + 'd overdue' : dDay === 0 ? ' · today' : ' · in ' + dDay + 'd'; })()}</span>` : ''}${plan.owner ? `<span class="ask-stake">Plan owner ${esc(plan.owner)}</span>` : ''}</div>
        <div class="ask-slide-grid">
          <div><h3 class="mini-title">Why it needs you</h3><p>${esc(top ? top.text : '')}</p>${init.why ? `<p class="ask-why"><b>Why</b> ${esc(init.why)}</p>` : ''}</div>
          <div><h3 class="mini-title">The plan</h3><p>${esc(ps.key === 'ready' ? plan.what : 'No plan yet — PMO Operator to write one.')}</p>${ps.key === 'ready' ? `<p class="ask-meta">Owner ${esc(plan.owner)} · by ${esc(L.fmtDate(plan.when))}</p>` : ''}</div>
        </div>
        ${plan && plan.decision && plan.decision.choice === 'more_info' ? `<p class="ask-moreinfo">You asked for more info on ${esc(L.fmtDate(plan.decision.decidedAt))}. Nothing has changed yet — approve or decline below when ready.</p>` : ''}
        ${askCostHTML(init, asOfS)}
        ${can('ask.answer') ? `<form class="ask-answer" id="askAnswer" data-init="${init.id}">
          <div class="aa-row"><label for="aaAssignee">Who makes it happen</label><select id="aaAssignee" data-searchable data-search-placeholder="Search people…">${(() => { const ans = L.answererForInitiative(d, init); return L.directoryOf(d).filter(p => ['executive', 'admin', 'manager'].includes(L.roleOf(p))).sort((a, b) => ({ executive: 0, admin: 1, manager: 2 }[L.roleOf(a)] - { executive: 0, admin: 1, manager: 2 }[L.roleOf(b)]) || a.name.localeCompare(b.name)).slice(0, 40).map(e => `<option value="${esc(e.name)}" data-role="${esc(e.title || e.role)}" data-email="${esc(e.email)}" ${e.name === ans.name ? 'selected' : ''}>${esc(e.name)} — ${esc(e.title || e.role)}</option>`).join(''); })()}</select><span class="aa-with">then works with <b>${esc(init.poc.name)}</b> (${esc(init.poc.role)}), who raised the ask</span></div>
          <div class="aa-btns"><button type="button" class="btn primary light big" data-choice="approve">Approve</button><button type="button" class="btn light-ghost" data-choice="decline">Decline</button><button type="button" class="btn light-ghost" data-choice="more_info">Need more info</button></div>
        </form>` : `<p class="ask-waiting">Waiting on the executive. Whoever is assigned will work with <b>${esc(init.poc.name)}</b> (${esc(init.poc.role)}), who raised the ask.</p>`}
        <div class="ask-slide-foot"><button type="button" class="btn primary light" data-open="${init.id}">Open the initiative →</button><span class="ask-poc">POC <b>${esc(init.poc.name)}</b>, ${esc(init.poc.role)} · <a href="mailto:${esc(init.poc.email)}">${esc(init.poc.email)}</a></span></div>
      </div>`;
    }
    if (slide.kind === 'risks') {
      const rows = slide.ids.map(id => s.queue.find(q => q.init.id === id)).filter(Boolean);
      return `<div class="slide-head">
          <h2 class="slide-title">What's slipping</h2>
          <p class="slide-sub">The next ${rows.length} risks after the asks — whether a plan exists, and how long the oldest blocker has been open.</p>
        </div>
        <div class="slide-body">
          <div class="risk-slide">${rows.map((it, i) => {
            const top = it.ex.slice().sort((a, b) => b.weight - a.weight)[0];
            const ps = L.planState(it.init, it.plan, asOfS);
            const st = L.tileState(it.init, asOfS);
            const openBl = (it.init.blockers || []).filter(b => !b.resolvedOn);
            const oldDays = openBl.reduce((m, b) => Math.max(m, b.openedOn ? Math.round((Date.parse(asOfS + 'T00:00:00Z') - Date.parse(b.openedOn + 'T00:00:00Z')) / 86400000) : 0), 0);
            const impactDays = openBl.reduce((a, b) => a + (b.estimateImpactDays || 0), 0);
            return `<div class="risk-row" data-open="${it.init.id}" role="button" tabindex="0">
              <span class="risk-rank">${String(i + 1).padStart(2, '0')}</span>
              <div><button type="button" class="risk-title" data-open="${it.init.id}">${esc(it.init.name)}</button><p class="risk-why">${esc(top ? top.text : '')}</p>${it.init.why ? `<p class="risk-cause"><b>Why</b> ${esc(it.init.why)}</p>` : ''}${openBl.length ? `<div class="risk-age"><span class="ra-lab">Oldest blocker open <b>${oldDays} days</b> · +${impactDays} days impact</span><span class="ra-track"><i style="width:${Math.max(2, Math.min(100, oldDays / 90 * 100)).toFixed(1)}%"></i></span></div>` : '<div class="risk-age ra-none">No blocker recorded yet — nothing named as getting in the way.</div>'}</div>
              <div class="risk-side">${pill(STATE_META[st].tone, STATE_META[st].label)}<span class="plan-tag ${ps.key}">${esc(ps.label)}</span><a class="poc-mini" href="mailto:${esc(it.init.poc.email)}" title="POC: ${esc(it.init.poc.name)}">Ask ${esc(it.init.poc.name.split(' ')[0])}</a></div>
            </div>`;
          }).join('')}</div>
          ${blockerAgeingHTML(d, asOfS, state.group)}
          <p class="slide-footnote">${s.queue.length} exceptions in total. <a class="linkish" href="#/portfolio/${s.pace.critical ? 'critical' : 'all'}">See all ${s.pace.critical} at-risk initiatives on the Portfolio →</a></p>
        </div>`;
    }
    if (slide.kind === 'bridge') return bridgeSlideHTML(asOfS);
    if (slide.kind === 'delivered') return deliveredSlideHTML(slide, asOfS);
    if (slide.kind === 'reco') {
      return `<div class="slide-head">
          <h2 class="slide-title">What we recommend</h2>
          <p class="slide-sub">What this week's leadership session should do.</p>
        </div>
        <div class="slide-body">
          <ol class="reco-slide">${recs.slice(0, 4).map(r => `<li><span class="reco-big reco-${r.tone}">${esc(r.tag)}</span><p>${esc(r.text)}${r.open ? ` <button type="button" class="linkish" data-open="${r.open}">Open</button>` : (r.go ? ` <a class="linkish" href="${r.go}">View</a>` : '')}</p></li>`).join('')}</ol>
        </div>`;
    }
    if (slide.kind === 'steps') {
      return `<div class="slide-head">
          <h2 class="slide-title">Next steps</h2>
          <p class="slide-sub">Who does what, by when.</p>
        </div>
        <div class="slide-body">
          <ol class="steps big">${steps.slice(0, 4).map(st => `<li><span class="step-who">${esc(st.who)}</span><p>${esc(st.text)}</p><span class="step-due">${esc(st.due)}</span></li>`).join('')}</ol>
        </div>`;
    }
    if (slide.kind === 'close') {
      return `<div class="slide-close">
        <h2 class="close-title">That's the brief.</h2>
        <p class="slide-sub">The detail is on tap when you want it.</p>
        <div class="close-recap">
          <div class="cr-tile"><b>${s.escalations.length}</b><span>decision${s.escalations.length === 1 ? '' : 's'} waiting${briefAskSpend ? ' · ' + esc(L.fmtMoney(briefAskSpend)) + ' committed behind them' : ''}</span></div>
          <div class="cr-tile"><b>${esc(L.fmtMoney(briefRiskSpend))}</b><span>committed spend behind or at risk (${briefAtRisk.length} initiative${briefAtRisk.length === 1 ? '' : 's'})</span></div>
          <div class="cr-tile"><b>${briefWinCount}</b><span>win${briefWinCount === 1 ? '' : 's'} to celebrate or copy</span></div>
        </div>
        <div class="close-links">
          <a class="close-link" href="#/feed"><b>Feed</b><span>Wins, asks and updates as they happen — the social stream.</span></a>
          <a class="close-link" href="#/portfolio"><b>Portfolio</b><span>The pulse board and every exception — ${s.queue.length} on the list.</span></a>
          <a class="close-link" href="#/sources"><b>Sources</b><span>Where the data comes from and how its columns map.</span></a>
        </div>
        <p class="slide-footnote">Demo data: FY24 EPMO milestone export (pseudonymised) with illustrative results, plans, asks, notes and feed times · as of ${esc(L.fmtLongDate(asOfS))}</p>
      </div>`;
    }
    return '';
  }

  const dotHTML = slides.map((_, i) => `<button type="button" class="dot ${i === idx ? 'is-on' : ''}" data-slide="${i}" aria-label="Slide ${i + 1}: ${esc(titles[i])}" title="${esc(titles[i])}" ${i === idx ? 'aria-current="true"' : ''}></button>`).join('');
  const contentsHTML = slides.map((_, i) => `<li><button type="button" class="contents-item ${i === idx ? 'is-on' : ''}" data-slide="${i}"><span class="ci-num">${String(i + 1).padStart(2, '0')}</span><span>${esc(titles[i])}</span></button></li>`).join('');

  const jumpSlideIdx = state.liveJump ? slides.findIndex(sl => sl.initId === state.liveJump || (sl.ids && sl.ids.includes(state.liveJump))) : -1;
  const html = `<div class="view view-enter deck-view">
    ${state.presenting ? '<button type="button" class="present-exit" id="presentExit">Exit present (Esc)</button>' : ''}
    ${state.liveNotes && state.liveNotes.length ? `<div class="live-bar" role="status"><span class="live-pulse" aria-hidden="true"></span><div class="live-text"><b>Live update</b>${esc(state.liveNotes.slice(0, 2).join(' · '))}${state.liveNotes.length > 2 ? ` · +${state.liveNotes.length - 2} more` : ''}</div>${state.liveJump ? `<button type="button" class="btn small primary" id="liveJump">${jumpSlideIdx >= 0 ? 'Jump to the slide' : 'Open the initiative'}</button>` : ''}<button type="button" class="btn small ghost" id="liveDismiss">Dismiss</button></div>` : ''}
    <div class="deck-bar">
      <div class="dateline"><span>${scoped ? 'Your brief' : 'Monday brief'}</span><span aria-hidden="true">·</span><time datetime="${asOfS}">${esc(L.fmtLongDate(asOfS))}</time><span aria-hidden="true">·</span><label class="scope-inline"><span class="sr">Scope</span><select id="groupSel" aria-label="Filter by group">${scoped ? briefGroupOptions(d) : groupOptions()}</select></label>${scoped ? `<span class="brief-scope-tag" title="Initiatives you own, edit, follow or share a department/portfolio with">Scoped · ${bd.visible} of ${bd.total}</span>` : ''}<span class="deck-len"><span class="sr">Brief length</span><select id="briefLen" aria-label="Brief length" title="Adjust the brief for the audience or goal">${L.DECK_PRESETS.map(pr => { let n = 0; try { n = L.buildDeck(d, asOfS, state.plans, state.group, pr.key).slides.length; } catch { /* ignore */ } return `<option value="${pr.key}" ${lenKey === pr.key ? 'selected' : ''} title="${esc(pr.use)}">${esc(pr.label)} · ${n} slide${n === 1 ? '' : 's'}</option>`; }).join('')}</select></span></div>
      <div class="deck-bar-right">
        <span class="deck-hint">← → keys</span>
        <button type="button" class="btn small ghost" id="shareBtn">Share</button>
        <button type="button" class="btn small ghost" id="presentBtn">${state.presenting ? 'Exit present' : 'Present'}</button>
        <button type="button" class="btn small ghost" id="snapshotBtn">Snapshot link</button>
        <button type="button" class="btn small ghost" id="exportBtn">Print / PDF</button>
        <button type="button" class="btn small ghost" id="contentsBtn" aria-expanded="${state.contentsOpen ? 'true' : 'false'}" aria-controls="contentsPop">${state.contentsOpen ? 'Close contents' : 'Contents'}</button>
      </div>
    </div>
    <section class="stage-wrap">
      <article class="slide slide-${slide.kind}" id="stage" aria-live="polite">${slideHTML()}</article>
      <nav class="contents-pop" id="contentsPop" aria-label="Slides" ${state.contentsOpen ? '' : 'hidden'}><ol>${contentsHTML}</ol></nav>
    </section>
    <nav class="deck-nav" aria-label="Slide navigation">
      <div class="deck-count"><b>${String(idx + 1).padStart(2, '0')}</b><span>/ ${String(slides.length).padStart(2, '0')}</span></div>
      <div class="dots" role="group" aria-label="Jump to slide">${dotHTML}</div>
      <div class="deck-arrows">
        <button type="button" class="btn small ghost" id="prevSlide" ${idx === 0 ? 'disabled' : ''}>← Prev</button>
        <button type="button" class="btn small primary" id="nextSlide" ${idx === slides.length - 1 ? 'disabled' : ''}>Next →</button>
      </div>
    </nav>
  </div>`;

  const main = $('#main'); main.innerHTML = html;
  if (state.presenting) applyPresentScale();
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  const go = (n) => { state.slide = Math.max(0, Math.min(slides.length - 1, n)); state.contentsOpen = false; try { history.replaceState(null, '', '#/brief/' + (state.slide + 1)); } catch { /* ignore */ } renderBrief(); };
  const sel = $('#groupSel'); if (sel) sel.addEventListener('change', () => { state.group = sel.value; state.slide = 0; state.contentsOpen = false; renderBrief(); });
  const lenSel = $('#briefLen'); if (lenSel) lenSel.addEventListener('change', () => {
    state.briefLength = L.normalizeDeckPreset(lenSel.value); persist();
    const curKind = slide && slide.kind; const nd = L.buildDeck(d, asOfS, state.plans, state.group, state.briefLength).slides;
    let ni = curKind ? nd.findIndex(x => x.kind === curKind) : 0; if (ni < 0) ni = 0;
    state.slide = Math.min(ni, nd.length - 1); state.contentsOpen = false;
    const pr = L.deckPreset(state.briefLength); toast(`${pr.label} brief · ${nd.length} slides — ${pr.use}`);
    renderBrief();
  });
  const prev = $('#prevSlide'); if (prev) prev.addEventListener('click', () => go(idx - 1));
  const next = $('#nextSlide'); if (next) next.addEventListener('click', () => go(idx + 1));
  const swipeEl = $('#stage') || document.querySelector('.stage-wrap');
  if (swipeEl) {
    let tsX = 0, tsY = 0;
    swipeEl.addEventListener('touchstart', e => { const t = e.changedTouches && e.changedTouches[0]; if (t) { tsX = t.clientX; tsY = t.clientY; } }, { passive: true });
    swipeEl.addEventListener('touchend', e => { const t = e.changedTouches && e.changedTouches[0]; if (!t) return; const dx = t.clientX - tsX, dy = t.clientY - tsY; if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) go(idx + (dx < 0 ? 1 : -1)); }, { passive: true });
  }
  document.querySelectorAll('#main [data-slide]').forEach(b => b.addEventListener('click', () => go(+b.dataset.slide)));
  const cb = $('#contentsBtn'); if (cb) cb.addEventListener('click', () => { state.contentsOpen = !state.contentsOpen; renderBrief(); });
  const pb = $('#presentBtn'); if (pb) pb.addEventListener('click', () => { state.presenting = !state.presenting; document.body.classList.toggle('presenting', state.presenting); renderBrief(); });
  const pex = $('#presentExit'); if (pex) pex.addEventListener('click', () => { state.presenting = false; document.body.classList.remove('presenting'); renderBrief(); });
  const shb = $('#shareBtn'); if (shb) shb.addEventListener('click', () => openShare(briefShareCtx()));
  const eb = $('#exportBtn'); if (eb) eb.addEventListener('click', () => { openPrintBrief(); toast('Print view ready — use Print / Save as PDF'); });
  const snb = $('#snapshotBtn'); if (snb) snb.addEventListener('click', () => openSnapshotsSheet());
  const lj = $('#liveJump'); if (lj) lj.addEventListener('click', () => { const jump = state.liveJump; const dk = L.buildDeck(d, asOfS, state.plans, state.group, state.briefLength); const i = dk.slides.findIndex(sl => sl.initId === jump || (sl.ids && sl.ids.includes(jump))); state.liveNotes = []; state.liveJump = null; if (i >= 0) { state.slide = i; state.contentsOpen = false; renderBrief(); } else { location.hash = '#/initiative/' + jump; } });
  const ld = $('#liveDismiss'); if (ld) ld.addEventListener('click', () => { state.liveNotes = []; state.liveJump = null; renderBrief(); });
  document.querySelectorAll('.mom-stat[data-pf]').forEach(b => b.addEventListener('click', () => { location.hash = '#/portfolio/' + b.dataset.pf; }));
  const aa = $('#askAnswer');
  if (aa) aa.querySelectorAll('[data-choice]').forEach(btn => btn.addEventListener('click', () => {
    const initId = aa.dataset.init, choice = btn.dataset.choice;
    const sel = $('#aaAssignee'); const opt = sel.options[sel.selectedIndex];
    const labels = { approve: 'Approved', decline: 'Declined', more_info: 'More info requested' };
    const prev = state.plans[initId] || {};
    state.plans[initId] = { ...prev, decision: { choice, label: labels[choice] || choice, assignee: opt.value, assigneeRole: opt.dataset.role, assigneeEmail: opt.dataset.email, decidedBy: currentUser().name, decidedAt: asOfS, ask: prev.ask || '' } };
    const target = initById(initId);
    persist(); logChange('decision.record', 'decision', initId, target ? target.shortName : initId, (labels[choice] || choice) + ' — ' + opt.value + ' (' + (opt.dataset.role || '') + ') makes it happen with ' + (target ? target.poc.name : 'the POC')); broadcast('decision'); state.contentsOpen = false; renderBrief();
    toast(`Decision recorded: ${labels[choice]} — ${opt.value} (${opt.dataset.role}) will make it happen with ${target.poc.name}`);
  }));
  wireSearchableSelects($('#main'));
}

function deckGo(delta) {
  if (state.view !== 'brief' || !state.data) return;
  const deck = L.buildDeck(briefDataForUser().data, asOf(), state.plans, state.group, state.briefLength);
  const n = Math.max(0, Math.min(deck.slides.length - 1, state.slide + delta));
  if (n !== state.slide) { state.slide = n; state.contentsOpen = false; try { history.replaceState(null, '', '#/brief/' + (state.slide + 1)); } catch { /* ignore */ } renderBrief(); }
}

let pulseRO = null;

// ============================================================
// PORTFOLIO — deep end: pulse board + full help-needed queue
// ============================================================
function paceMatch(st, pf) {
  if (pf === 'all') return true;
  if (pf === 'ahead') return st === 'ahead';
  return st === pf;
}

// ============================================================
// PORTFOLIO — the deep end: pulse board + full help-needed queue, filterable by pace
// ============================================================
function newInitFormHTML() {
  const ps = state.data.portfolios || [];
  const by = (k) => ps.filter(p => p.kind === k);
  const opt = (list) => list.map(p => `<option value="${esc(p.name)}">${esc(p.name)}</option>`).join('');
  const people = directory().filter(p => p.level === 'manager' || p.level === 'pmo').sort((a, b) => a.name.localeCompare(b.name));
  const execs = directory().filter(p => L.roleOf(p) === 'executive');
  return `<section class="newinit-card" aria-label="New initiative">
    <form id="newInitForm">
      <div class="sec-head"><h2>New initiative</h2><span class="count">PMO · added straight to the portfolio</span></div>
      <div class="edit-grid">
        <label class="full">Name<input name="name" required maxlength="90" placeholder="e.g. Stock Accuracy Rollout"></label>
        <label>Short name<input name="shortName" maxlength="60" placeholder="Optional — defaults to the name"></label>
        <label>Domain (always one)<select name="domain">${opt(by('domain'))}</select></label>
        ${lensOn('segment') ? `<label>Segment<select name="segment">${opt(by('segment'))}</select></label>` : ''}
        ${lensOn('region') ? `<label>Region<select name="region">${opt(by('region'))}</select></label>` : ''}
        ${lensOn('theme') ? `<label>Strategic theme<select name="theme">${opt(by('theme'))}</select></label>` : ''}
        <label>Owner<select name="owner" data-searchable data-search-placeholder="Search people…">${people.map(p => `<option value="${esc(p.name)}">${esc(p.name)} — ${esc(p.title || '')}</option>`).join('')}</select></label>
        <label>ExCom sponsor<select name="sponsor">${execs.map(p => `<option value="${esc(p.name)}">${esc(p.name)} — ${esc(p.title || '')}</option>`).join('')}</select></label>
        <label>Committed $M<input name="investment" type="number" step="0.1" min="0" value="2"></label>
        <label>Status<select name="status">${['In Discovery', 'In Execution', 'On Hold'].map(x => `<option>${x}</option>`).join('')}</select></label>
        <label>Approved by<select name="approvedBy">${['ExCom', 'Investment Committee', 'Portfolio Board', 'Steering Committee', 'Not yet approved'].map(x => `<option>${x}</option>`).join('')}</select></label>
        <label>Approved on<input name="approvedOn" type="date" value="${asOf()}"></label>
      </div>
      <div class="newinit-actions"><button type="submit" class="btn primary">Create initiative</button><button type="button" class="btn ghost" id="newInitCancel">Cancel</button><p class="plan-hint">Helm starts after approval: record the approving forum and date so the portfolio can trace which strategy the work was funded under. An ask raised here routes up the owner's reporting line to an executive.</p></div>
    </form>
  </section>`;
}
function wireNewInitForm() {
  const btn = $('#newInitBtn'); if (btn) btn.addEventListener('click', () => { state.newInitOpen = !state.newInitOpen; renderPortfolio(); });
  const cancel = $('#newInitCancel'); if (cancel) cancel.addEventListener('click', () => { state.newInitOpen = false; renderPortfolio(); });
  const f = $('#newInitForm'); if (!f) return;
  f.addEventListener('submit', (ev) => {
    ev.preventDefault(); const fd = new FormData(f);
    const name = String(fd.get('name') || '').trim(); if (!name) return;
    const shortName = String(fd.get('shortName') || '').trim() || name;
    const domain = String(fd.get('domain') || 'Technology');
    const codeLetter = { Technology: 'T', Operations: 'O', Sales: 'S', 'Supply Chain': 'SC', 'People & Safety': 'P', 'Finance & Legal': 'F' }[domain] || domain.slice(0, 1).toUpperCase();
    const sameDomain = state.data.initiatives.filter(i => i.group === domain).length;
    const code = codeLetter + '-' + String(sameDomain + 1).padStart(2, '0');
    const maxNum = state.data.initiatives.reduce((m, i) => Math.max(m, parseInt(String(i.id).replace(/\D+/g, ''), 10) || 0), 0);
    const id = 'init-' + String(maxNum + 1).padStart(3, '0');
    const segment = lensOn('segment') ? String(fd.get('segment') || '') : '';
    const region = lensOn('region') ? String(fd.get('region') || '') : '';
    const theme = lensOn('theme') ? String(fd.get('theme') || '') : '';
    const owner = String(fd.get('owner') || ''); const sponsor = String(fd.get('sponsor') || '');
    const investment = Math.max(0, parseFloat(String(fd.get('investment') || '0')) || 0);
    const status = String(fd.get('status') || 'In Discovery');
    const ownerPerson = directory().find(p => p.name === owner);
    const init = {
      id, code, name: `(${code}) ${name}`, shortName, group: domain, area: domain,
      domains: [domain], segments: segment ? [segment] : [], segment, regions: region ? [region] : [], themes: theme ? [theme] : [], programs: [],
      portfolios: [domain, segment, region, theme].filter(Boolean), tags: [],
      owner, sponsor, poc: { name: owner, role: (ownerPerson && ownerPerson.title) || 'Initiative Owner', email: (ownerPerson && ownerPerson.email) || '' },
      pgm: owner, pm: owner, funded: true, approval: 'Approved', status, reportedHealth: 'Pending', hasDependencyFlag: false, investment,
      approvedBy: String(fd.get('approvedBy') || 'ExCom'), approvedOn: String(fd.get('approvedOn') || asOf()),
      projects: [], milestones: [], results: [], narrative: 'Newly created by the PMO — no narrative yet. Post a status, a result or a blocker once something changes.', blockers: [], why: '', pmoDecisions: [],
    };
    state.data.initiatives.push(init);
    state.newInitOpen = false;
    logChange('initiative.create', 'initiative', id, shortName, name + ' · owner ' + (owner || 'not named') + ' · ' + domain);
    try { localStorage.setItem(DATA_KEY, JSON.stringify(state.data)); } catch { /* ignore */ }
    buildSearchIndex(); persist(); broadcast('data');
    toast('Initiative created — ' + shortName);
    location.hash = '#/initiative/' + id;
  });
}

function portfolioWhatIfHTML() {
  const pairs = [];
  for (const i of state.data.initiatives) for (const p of (i.projects || [])) if ((p.tasks || []).some(t => (t.points || 0) > 0)) pairs.push({ v: i.id + '|' + p.id, label: shorten(i.shortName, 28) + ' · ' + shorten(p.name.split(':').pop().trim(), 26) });
  if (pairs.length < 2) return '';
  const opts = (sel) => pairs.map(o => `<option value="${esc(o.v)}" ${o.v === sel ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
  const defFrom = pairs[0].v; const defTo = (pairs.find(o => o.v.split('|')[0] !== defFrom.split('|')[0]) || pairs[1]).v;
  return `<details class="newinit-card pf-whatif" id="pfWhatIf"><summary><b>What-if: move shared capacity across initiatives</b><span class="count">project → project · see impact on both</span></summary>
    <p class="plan-hint">If a shared resource is pulled from one project to another in a different initiative, both projects and both initiative forecasts move. Uses recent story-point velocity; nothing changes until you decide to act.</p>
    <div class="whatif-controls pf-wi-controls">
      <label>Take capacity from<select id="pfWiFrom">${opts(defFrom)}</select></label>
      <label>Give it to<select id="pfWiTo">${opts(defTo)}</select></label>
      <label>Share moved (%)<input id="pfWiPct" type="number" min="5" max="90" step="5" value="25"></label>
    </div>
    <div id="pfWiOut" class="whatif-out"></div>
  </details>`;
}
function wirePortfolioWhatIf() {
  const root = $('#pfWhatIf'); if (!root) return;
  const out = $('#pfWiOut');
  const render = () => {
    const A = asOf();
    const [fid, fpid] = String($('#pfWiFrom').value).split('|'); const [tid, tpid] = String($('#pfWiTo').value).split('|');
    const fi = initById(fid), ti = initById(tid); if (!fi || !ti) { out.innerHTML = ''; return; }
    const sim = L.simulatePortfolioShift(fi, ti, A, fpid, tpid, +$('#pfWiPct').value);
    if (!sim) { out.innerHTML = '<p class="q-meta">Pick two projects first.</p>'; return; }
    if (sim.error === 'donor-no-velocity') { out.innerHTML = '<p class="plan-hint">The donor project has no completed points in its recent window to move yet — pick another donor.</p>'; return; }
    const fd = (d) => d ? L.fmtDate(d) : '—';
    const delta = (n) => n == null ? '—' : n === 0 ? '<span class="wi-same">no change</span>' : n > 0 ? `<span class="wi-late">${Math.round(n)} days later (+${Math.round(n / 7)}w)</span>` : `<span class="wi-early">${Math.abs(Math.round(n))} days earlier (−${Math.abs(Math.round(n / 7))}w)</span>`;
    const vsP = (n) => n == null ? '' : `<div class="wi-plan">vs plan: ${n === 0 ? 'on plan' : (n > 0 ? '+' : '') + Math.round(n / 7) + 'w'}</div>`;
    const pRow = (label, s) => `<tr><td><b>${esc(label)}</b><div class="wi-name">${esc(shorten(s.name, 44))} · ${esc(s.initName)} · ${s.velocityBefore} → <b>${s.velocityAfter}</b> pts/wk</div></td><td>${fd(s.before)}</td><td><b>${fd(s.after)}</b></td><td>${delta(s.deltaDays)}${vsP(s.vsPlanAfterDays)}</td></tr>`;
    const iRow = (label, s) => `<tr><td><b>${esc(label)}</b><div class="wi-name">${esc(shorten(s.name, 44))} · ${s.velocityBefore} → <b>${s.velocityAfter}</b> pts/wk</div></td><td>${fd(s.before)}</td><td><b>${fd(s.after)}</b></td><td>${delta(s.deltaDays)}${vsP(s.vsPlanAfterDays)}</td></tr>`;
    out.innerHTML = `<table class="whatif-table"><thead><tr><th>Where capacity moves</th><th>Today's projection</th><th>After shift</th><th>Impact</th></tr></thead><tbody>${pRow('Gives up ' + sim.pct + '% · project', sim.fromProj)}${pRow('Receives ' + sim.pct + '% · project', sim.toProj)}${sim.sameInit ? iRow('Same initiative · net forecast', sim.fromInit) : iRow('Donor initiative · forecast', sim.fromInit) + iRow('Receiver initiative · forecast', sim.toInit)}</tbody></table><p class="plan-hint">Simulation only. ${sim.moved} pts/week of recent donor pace moves to the receiver${sim.fromProj.after ? '' : '; the donor would stop forecasting a finish'}.</p>`;
  };
  ['pfWiFrom', 'pfWiTo', 'pfWiPct'].forEach(id => { const el = $('#' + id); if (el) el.addEventListener('input', render); });
  render();
}

function renderPortfolio() {
  const d = state.data, s = L.summarize(d, asOf(), state.plans, state.group);
  const pf = state.paceFilter || 'all';
  const inits = d.initiatives.filter(i => L.inScope(i, state.group) && paceMatch(L.tileState(i, asOf()), pf));
  const qAll = s.queue.filter(it => paceMatch(L.tileState(it.init, asOf()), pf));
  if (state.queueLimit > qAll.length) state.queueLimit = Math.min(6, Math.max(qAll.length, 6));
  const q = qAll.slice(0, state.queueLimit);
  const chips = [['all', 'All', s.initiativeCount], ['critical', 'At risk', s.pace.critical], ['behind', 'Behind pace', s.pace.behind], ['onpace', 'On pace', s.pace.onpace], ['ahead', 'Ahead of pace', s.pace.ahead], ['hit', 'Complete', s.pace.hit], ['none', 'No results', s.pace.none]]
    .map(([k, label, n]) => `<button type="button" class="chip ${pf === k ? 'is-on' : ''}" data-pf="${k}">${label} <span>${n}</span></button>`).join('');
  const filterLabel = { all: '', critical: 'at risk', behind: 'behind pace', onpace: 'on pace', ahead: 'ahead of pace', hit: 'complete', none: 'with no results yet' }[pf];
  const queueHTML = q.map((item, i) => {
    const { init, ex, plan } = item;
    const exSorted = ex.slice().sort((a, b) => b.weight - a.weight);
    const reasons = exSorted.slice(0, 2).map(e => `<div class="q-reason"><span class="rule-tag">${esc(L.RULE_META[e.rule].short)}</span><span>${esc(e.text)}</span></div>`).join('') +
      (exSorted.length > 2 ? `<div class="q-reason"><span class="rule-tag"></span><span style="color:var(--muted)">+ ${exSorted.length - 2} more signal${exSorted.length - 2 > 1 ? 's' : ''}</span></div>` : '');
    const ps = L.planState(init, plan, asOf());
    const planLine = ps.key === 'none'
      ? `<span class="plan-tag none">No recovery plan</span><span class="q-plan-text">PMO Operator has not written one yet.</span>`
      : `<span class="plan-tag ${ps.key}">${esc(ps.label)}</span><span class="q-plan-text">${esc(plan.what)}</span>`;
    const ask = item.escalated ? (() => { const rt = item.decider || L.deciderFor(state.data, init, plan); const mine = rt.known && rt.name === currentUser().name; return `<div class="q-ask"><div><div class="q-ask-label">${mine ? 'Your decision' : rt.known ? 'Decision · waiting on ' + esc(rt.name) : 'Decision · needs a decision maker'}</div><div class="q-ask-text">${esc(plan.ask || 'Decision needed.')}</div></div><button type="button" class="q-ask-go" data-open="${init.id}">Open</button></div>`; })() : '';
    const decided = plan && plan.decision && plan.decision.choice ? `<div class="q-decided"><span class="plan-tag" style="background:var(--jade-soft);color:var(--jade)">${esc(plan.decision.label)}</span><span>${esc(plan.decision.assignee)} makes it happen with ${esc(init.poc ? init.poc.name : 'the POC')}, who raised the ask</span></div>` : '';
    const st = L.tileState(init, asOf());
    const poc = init.poc || {};
    return `<li class="queue-row ${item.escalated ? 'is-ask' : ''}" data-open="${init.id}">
      <span class="queue-rank">${String(i + 1).padStart(2, '0')}</span>
      <div>
        <div class="q-top"><button type="button" class="q-title" data-open="${init.id}">${esc(init.name)}</button>${item.escalated ? pill('ask', 'Decision needed', 'plain') : pill(STATE_META[st].tone, STATE_META[st].label)}</div>
        <div class="q-meta">${esc(init.group)} · ${esc(init.owner || 'No owner named')} · ${esc(L.fmtMoney(init.investment))} committed (demo)${poc.email ? ` · POC <a class="linkish" href="mailto:${esc(poc.email)}">${esc(poc.name)}</a>` : ''}</div>
        <div class="q-reasons">${reasons}</div>
        ${init.why ? `<div class="q-why"><b>Why</b> ${esc(init.why)}</div>` : ''}
        <div class="q-plan">${planLine}</div>
        ${ask}${decided}
      </div>
    </li>`;
  }).join('') || `<li class="queue-row"><span></span><div><div class="q-meta">No exceptions on the starter rules for this filter.</div></div></li>`;

  const html = `<div class="view view-enter">
    <header class="page-head">
      <h1>Portfolio</h1>
      <p>The deep end: every initiative on the pulse board, every exception in the queue${filterLabel ? `, narrowed to the <b>${esc(filterLabel)}</b> initiatives` : ''}. The brief stays short on purpose — this is where you dig when a line on the brief makes you look twice.</p>
      <div class="page-head-tools">
        ${can('update.postScope') ? `<button type="button" class="btn small ${state.rollupScopeOpen ? 'primary' : ''}" id="scopeRollupBtn">${state.rollupScopeOpen ? 'Close roll-up' : 'Compose portfolio update'}</button>` : ''}
        ${canAdminAny() ? `<button type="button" class="btn small primary" id="newInitBtn">${state.newInitOpen ? 'Close form' : '+ New initiative'}</button>` : ''}
        <button type="button" class="btn small ghost" data-go="value">Benefits &amp; value</button>
        <a class="btn small ghost" href="#/kudos${state.group !== 'all' ? '/g/' + encodeURIComponent(state.group) : ''}">Kudos &amp; wins →</a>
        <button type="button" class="btn small ghost" id="pfExport">Export CSV</button>
        <label class="scope-inline"><span class="sr">Scope</span><select id="groupSel" aria-label="Filter by portfolio">${groupOptions()}</select></label>
        <div class="chips pf-chips" role="group" aria-label="Filter by pace">${chips}</div>
      </div>
    </header>
    ${can('update.postScope') && state.rollupScopeOpen ? scopeRollupHTML() : ''}
    ${canAdminAny() && state.newInitOpen ? newInitFormHTML() : ''}
    ${portfolioWhatIfHTML()}

    ${savedViewsHTML('portfolio')}
    <section class="board" aria-labeledby="boardTitle">
      <div class="board-head">
        <div>
          <h2 class="board-title" id="boardTitle">${pf === 'all' ? 'Where the portfolio stands' : esc(filterLabel.charAt(0).toUpperCase() + filterLabel.slice(1)) + ' initiatives'}</h2>
          <p class="board-sub">Every initiative is one tile. Size is committed investment (demo $); color is pace against target. Hover for the story, click to open.${pf !== 'all' ? ' Filtered from the pace chips above.' : ''}</p>
        </div>
        <ul class="legend" aria-label="Legend">
          <li><i class="swatch-critical"></i>At risk</li>
          <li><i class="swatch-behind"></i>Behind pace</li>
          <li><i class="swatch-onpace"></i>On pace</li>
          <li><i class="swatch-ahead"></i>Ahead of pace</li>
          <li><i class="swatch-none"></i>No live results yet</li>
        </ul>
      </div>
      <div class="pulse" id="pulse"></div>
      <div class="board-foot">
        <span><b>${inits.length}</b> initiative${inits.length === 1 ? '' : 's'} shown${state.group !== 'all' ? ' · ' + esc(state.group) : ''}${pf !== 'all' ? ' · ' + esc(filterLabel) : ''} · <b>${esc(L.fmtMoney(inits.reduce((a, i) => a + (i.investment || 0), 0)))}</b> committed (demo)</span>
        <span>Reported health in the source is optimistic; the color is the pace the data supports.</span>
      </div>
    </section>

    <section aria-labeledby="queueTitle">
      <div class="sec-head"><h2 id="queueTitle">Help needed${pf !== 'all' ? ' · ' + esc(filterLabel) : ''}</h2><span class="count">showing ${q.length} of ${qAll.length}${s.escalations.length && pf === 'all' ? ` · ${s.escalations.length} waiting on your decision` : ''}</span></div>
      <ol class="queue">${queueHTML}</ol>
      <div class="queue-more">
        ${state.queueLimit < qAll.length ? `<button type="button" class="btn small ghost" id="moreQueue">Show ${Math.min(6, qAll.length - state.queueLimit)} more</button>` : ''}
        ${state.queueLimit > 6 ? `<button type="button" class="btn small ghost" id="lessQueue">Show fewer</button>` : ''}
        ${s.noPlanCount ? `<span class="q-meta">${s.noPlanCount} of ${s.queue.length} risks have no complete plan.</span>` : ''}
      </div>
    </section>
  </div>`;
  const main = $('#main'); main.innerHTML = html; window.scrollTo(0, 0);
  paintPulse(inits);
  if (pulseRO) pulseRO.disconnect();
  if (window.ResizeObserver) {
    let t; pulseRO = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { if ($('#pulse')) paintPulse(inits); }, 140); });
    pulseRO.observe($('#pulse'));
  }
  wireNewInitForm();
  const srb = $('#scopeRollupBtn'); if (srb) srb.addEventListener('click', () => { state.rollupScopeOpen = !state.rollupScopeOpen; state.rollupScope = state.rollupScope || (state.group !== 'all' ? state.group : null); renderPortfolio(); });
  wireScopeRollup();
  wirePortfolioWhatIf();
  const sel = $('#groupSel'); if (sel) sel.addEventListener('change', () => { state.group = sel.value; state.queueLimit = 6; renderPortfolio(); });
  const pfX = $('#pfExport'); if (pfX) pfX.addEventListener('click', exportPortfolioCSV);
  const more = $('#moreQueue'); if (more) more.addEventListener('click', () => { state.queueLimit = Math.min(qAll.length, state.queueLimit + 6); renderPortfolio(); });
  const less = $('#lessQueue'); if (less) less.addEventListener('click', () => { state.queueLimit = 6; renderPortfolio(); });
  document.querySelectorAll('.pf-chips [data-pf]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.pf; state.queueLimit = 6; location.hash = k === 'all' ? '#/portfolio' : '#/portfolio/' + k; }));
}

// ---------- pulse board ----------
function paintPulse(initsArg) {
  const box = $('#pulse'); if (!box) return;
  const W = box.clientWidth, H = box.clientHeight;
  const base = initsArg || state.data.initiatives.filter(i => L.inScope(i, state.group));
  const list = base.map(i => ({ id: i.id, value: Math.max(0.25, i.investment || 0.3), init: i }));
  const rects = L.squarify(list, 0, 0, W, H);
  box.innerHTML = rects.map((rc, idx) => {
    const init = rc.init;
    const st = L.tileState(init, asOf());
    const w = rc.w - 3, h = rc.h - 3, area = w * h;
    const sizeCls = area < 6500 ? (area < 2600 ? 'xs' : 'sm') : '';
    return `<button type="button" class="tile ${sizeCls}" data-state="${st}" data-open="${init.id}" data-tip="${init.id}"
      style="left:${(rc.x + 1.5).toFixed(1)}px;top:${(rc.y + 1.5).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;animation-delay:${Math.min(idx * 5, 260)}ms"
      aria-label="${esc(init.name)} — ${STATE_META[st].label}">
      ${area >= 1400 && init.code ? `<span class="t-code">${esc(init.code)}</span>` : ''}
      ${area >= 5200 ? `<span class="t-name">${esc(init.shortName)}</span>` : ''}
    </button>`;
  }).join('');
  bindTips();
}

function bindTips() {
  const tip = $('#tip');
  const place = (ev) => {
    if (!tip || tip.hidden) return;
    const tw = 268, th = tip.offsetHeight || 150;
    let x = ev.clientX + 18, y = ev.clientY + 18;
    if (typeof ev.clientX !== 'number' || ev.clientX === 0) { const b = ev.target.getBoundingClientRect(); x = b.left + 12; y = b.bottom + 10; }
    if (x + tw > window.innerWidth - 10) x = ev.clientX - tw - 14;
    if (y + th > window.innerHeight - 10) y = Math.max(10, ev.clientY - th - 14);
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  };
  const show = (el, ev) => {
    const init = initById(el.dataset.tip); if (!init) return;
    const st = L.tileState(init, asOf());
    const best = bestResult(init); const p = best ? L.paceInfo(best, asOf()) : null;
    const meta = STATE_META[st];
    tip.innerHTML = `<div class="tip-title">${esc(init.name)}</div>
      <div class="tip-meta">${esc(init.group)} · ${esc(init.owner || 'No owner named')}</div>
      ${best ? `<div class="tip-line"><span>${esc(best.label)}</span></div>
      <div class="tip-line"><b>${esc(L.fmtValue(best))}</b><span>against ${esc(L.fmtValue(best, best.target))} target · ${L.fmtPct(p.ratio)} of pace</span></div>` : `<div class="tip-line">No results loaded for this initiative yet.</div>`}
      <div class="tip-state ${meta.tone}">${meta.label}</div>
      <div class="tip-meta" style="margin-top:8px">${esc(L.fmtMoney(init.investment))} committed (demo) · click to open</div>`;
    tip.hidden = false; place(ev);
  };
  const hide = () => { if (tip) tip.hidden = true; };
  document.querySelectorAll('.tile').forEach(t => {
    t.addEventListener('mouseenter', e => show(t, e));
    t.addEventListener('mousemove', place);
    t.addEventListener('mouseleave', hide);
    t.addEventListener('focus', e => show(t, e));
    t.addEventListener('blur', hide);
  });
}

// ============================================================
// FEED — the social-style stream
// ============================================================
function avatarTone(name) {
  const tones = ['#1B44D6', '#0B7A57', '#8F5600', '#C1362A', '#3F3A7A', '#0E6B7A'];
  return tones[L.hashOf(name || 'x') % tones.length];
}
const AVATAR_KEY = 'helm.avatars.v1';
function sanitizeAvatars(raw) {
  const out = {}; if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out; let n = 0;
  for (const name of Object.keys(raw)) { if (n++ >= 500 || !name || name.length > 120 || name === '__proto__' || name === 'constructor') continue; const v = raw[name]; if (typeof v === 'string' && v.length <= 360000 && /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) out[name] = v; }
  return out;
}
function loadAvatars() { try { state.avatars = sanitizeAvatars(JSON.parse(localStorage.getItem(AVATAR_KEY) || '{}')); } catch { state.avatars = {}; } }
function saveAvatarsLocal() { try { localStorage.setItem(AVATAR_KEY, JSON.stringify(state.avatars || {})); } catch { /* ignore */ } }
function avatarOf(name) { return (state.avatars && state.avatars[name]) || ''; }
function avatarHTML(name, extraClass) { const img = avatarOf(name); return `<span class="fc-avatar ${extraClass || ''}" style="background:${avatarTone(name)}">${img ? `<img class="avatar-img" src="${esc(img)}" alt="">` : esc(initials(name || ''))}</span>`; }
function serverRefreshAvatars() {
  if (!SERVER.on) return Promise.resolve();
  return apiReq('GET', './api/avatars').then(r => { if (r.ok && r.data && r.data.avatars) state.avatars = { ...(state.avatars || {}), ...sanitizeAvatars(r.data.avatars) }; }).catch(() => {});
}
async function saveMyAvatar(dataUrl) {
  const u = currentUser(); if (!u || u.guest) { toast('Sign in to set a profile photo'); return; }
  state.avatars = state.avatars || {};
  if (dataUrl) state.avatars[u.name] = dataUrl; else delete state.avatars[u.name];
  saveAvatarsLocal();
  if (SERVER.on && SERVER.user) { const r = await apiReq('PUT', './api/me/avatar', { dataUrl: dataUrl || '' }); if (!r.ok) { serverError(r, 'Could not save your photo'); return; } }
  updateWhoUI();
  if (state.view === 'settings') renderSettings(); else refreshCurrentView();
  toast(dataUrl ? 'Profile photo updated' : 'Profile photo removed');
}
function resizeAvatarFile(file, cb) {
  if (!file) return; if (file.size > 4 * 1024 * 1024) { toast('Pick an image under 4 MB'); return; }
  const rd = new FileReader();
  rd.onload = () => {
    const img = new Image();
    img.onload = () => { try { const S = 128; const c = document.createElement('canvas'); c.width = S; c.height = S; const ctx = c.getContext('2d'); const m = Math.max(1, Math.min(img.width || S, img.height || S)); const sx = Math.max(0, ((img.width || S) - m) / 2), sy = Math.max(0, ((img.height || S) - m) / 2); ctx.drawImage(img, sx, sy, m, m, 0, 0, S, S); cb(c.toDataURL('image/jpeg', 0.84)); } catch { toast('Could not read that image'); } };
    img.onerror = () => toast('That file is not an image Helm can read');
    img.src = String(rd.result);
  };
  rd.readAsDataURL(file);
}
const POST_TYPE_META = {
  status: { label: 'Status change', verb: 'changed the reported status', tone: 'warn' },
  result: { label: 'Result update', verb: 'updated a result', tone: 'pace' },
  blocker: { label: 'Blocker', verb: 'raised a blocker', tone: 'bad' },
  milestone: { label: 'Milestone', verb: 'completed a milestone', tone: 'good' },
  decision: { label: 'Decision needed', verb: 'asked for a decision', tone: 'ask' },
  project: { label: 'Project update', verb: 'updated a project', tone: 'pace' },
  rollup: { label: 'Roll-up', verb: 'posted a roll-up', tone: 'pace' },
  note: { label: 'Update', verb: 'shared an update', tone: 'plain' },
};
function postTypeMeta(type) { return POST_TYPE_META[type] || POST_TYPE_META.note; }

/** A post always carries a list of changes (older posts: one change from type + summary). */
function postChanges(p) {
  if (!p) return [];
  if (Array.isArray(p.changes) && p.changes.length) return p.changes;
  const text = p.summary || p.text || '';
  return text ? [{ type: p.type || 'note', summary: text }] : [];
}
function postScopeLabel(p) {
  if (p.level === 'project') {
    const init = p.initId ? initById(p.initId) : null;
    const pr = init ? (init.projects || []).find(x => x.id === p.projectId) : null;
    return 'Project · ' + (p.projectName || (pr ? pr.name : 'project'));
  }
  if (p.level === 'scope') return 'Portfolio update · ' + (p.scopeName || '');
  return '';
}

/** Who can see a post. Workspace = everyone. Team = people on the initiative and its followers. Exec = executives only (plus the author and PMO, who operate the workspace). Portfolio roll-ups follow the same visibility choices. */
function visiblePost(p, user) {
  if (!p) return false;
  const u = user || currentUser();
  if (SERVER.on) {
    if (!SERVER.user) return (p.visibility || 'workspace') === 'workspace';
    if (can('update.editAny')) return true;
    if (roleKey() === 'pmo') return true;
    if (p.actor === SERVER.user.name) return true;
    const v = p.visibility || 'workspace';
    if (v === 'workspace') return true;
    if (v === 'exec') return roleKey() === 'executive';
    if (v === 'team') { const init = p.initId ? initById(p.initId) : null; return !!(init && (isMyWork(init, u) || state.follows.includes(init.id))); }
    return false;
  }
  if (can('update.editAny', u)) return true;
  if (roleKey(u) === 'pmo') return true;
  if (p.actor === u.name) return true;
  const v = p.visibility || 'workspace';
  if (v === 'workspace') return true;
  if (v === 'exec') return roleKey(u) === 'executive';
  if (v === 'team') { const init = p.initId ? initById(p.initId) : null; return !!(init && (isMyWork(init, u) || state.follows.includes(init.id))); }
  return false;
}

function waitingOnUser(user) {
  const out = [];
  for (const init of state.data.initiatives) {
    if (init.archived) continue;
    const plan = state.plans[init.id] || {};
    const dec = plan.decision;
    if (plan.escalate && (plan.ask || '').trim() && !(dec && dec.choice && dec.choice !== 'more_info')) {
      const rt = L.deciderFor(state.data, init, plan);
      if (!rt.known) {
        if (can('ask.route', user)) out.push({ kind: 'route', init, plan, title: 'Needs a decision maker — route it', text: plan.ask });
      } else if (rt.name === user.name) out.push({ kind: 'ask', init, plan, title: 'Decision waiting on you', text: plan.ask, decider: rt });
    }
    if (dec && dec.choice && dec.choice !== 'more_info' && dec.assignee === user.name) {
      out.push({ kind: 'follow', init, plan, title: 'You are making this happen', text: `${dec.label}: ${plan.ask || shorten(init.shortName, 80)}` });
    }
    for (const b of (init.blockers || [])) {
      if (b.resolvedOn) continue;
      const owner = L.blockerOwner(state.data, init, b);
      if (owner && owner.name === user.name) out.push({ kind: 'blocker', init, b, owner, title: 'Blocker you can unblock', text: b.title, where: blockerWhere(b) });
    }
  }
  for (const p of (state.posts || [])) {
    if (!p || !Array.isArray(p.tags) || !p.tags.includes(user.name)) continue;
    if (!visiblePost(p, user)) continue;
    const seen = (state.tagSeen && state.tagSeen[user.name]) || [];
    if (seen.includes(p.id)) continue;
    const init = p.initId ? initById(p.initId) : null;
    if (p.initId && (!init || init.archived)) continue;
    const first = p.narrative ? ((p.narrative.split(/\n/).map(x => x.trim()).filter(Boolean)[0]) || '') : (p.summary || postChanges(p).map(c => c.summary).join(' · '));
    out.push({ kind: 'tag', post: p, init, title: 'You were tagged', text: `${p.actor} tagged you: ${shorten(first || 'see the update', 110)}` });
  }
  const order = { ask: 0, follow: 1, route: 2, tag: 3, blocker: 4 };
  out.sort((a, b) => order[a.kind] - order[b.kind]);
  return out;
}

function blockerWhere(b) {
  if (b && b.blocks) return (b.blocks.projectName || '') + (b.blocks.taskName ? ' · ' + b.blocks.taskName : '') || 'the initiative';
  return '';
}

/** Open blockers in an executive's area that someone else owns: visible read-only, no action expected from the viewer. */
function blockersInArea(user) {
  const out = [];
  if (user.level !== 'exec' || !user.department) return out;
  for (const init of state.data.initiatives) {
    if (init.archived) continue;
    if (!(init.domains || [init.group]).includes(user.department)) continue;
    for (const b of (init.blockers || [])) {
      if (b.resolvedOn || b.private) continue;
      const owner = L.blockerOwner(state.data, init, b);
      if (owner && owner.name === user.name) continue;
      out.push({ init, b, owner });
    }
  }
  return out;
}

function commentItemHTML(c, hi) {
  return `<li data-comment-id="${esc(c.id)}"${hi ? ' class="is-new-comment"' : ''}><b>${esc(c.actor)}</b><span class="cc-role">${esc(c.actorRole || '')}</span><span class="cc-text">${esc(c.text)}</span>${canManageComment(c) ? `<button type="button" class="cc-del" data-del-comment="${esc(c.id)}" aria-label="Delete comment" title="Delete comment">×</button>` : ''}</li>`;
}
function commentBlockHTML(postId) {
  const list = (state.comments || []).filter(c => c.postId === postId);
  return `<div class="fc-comments" data-comments="${esc(postId)}">
    ${list.length ? `<ul class="cc-list">${list.map(c => commentItemHTML(c, false)).join('')}</ul>` : ''}
    ${(can('comment.create') && isSignedIn()) ? `<form class="cform" data-comment-post="${esc(postId)}"><input name="ctext" maxlength="240" placeholder="Add a comment…" aria-label="Add a comment"><button type="submit" class="linkish cform-send">Comment</button></form>` : `<p class="cform-off">${isSignedIn() ? 'Your role cannot comment.' : 'Sign in to comment.'}</p>`}
  </div>`;
}
let mentionCtx = null;
function closeMentionPop() { const p = $('#mentionPop'); if (p) p.hidden = true; mentionCtx = null; }
function mentionToken(input) {
  const pos = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
  const before = input.value.slice(0, pos);
  const at = before.lastIndexOf('@');
  if (at < 0) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null;
  const q = before.slice(at + 1);
  if (q.length > 36 || /[\n@]/.test(q)) return null;
  return { at, pos, query: q };
}
function renderMentionPop(input, items, active) {
  let pop = $('#mentionPop');
  if (!pop) { pop = document.createElement('div'); pop.id = 'mentionPop'; pop.className = 'mention-pop'; pop.hidden = true; pop.setAttribute('role', 'listbox'); pop.setAttribute('aria-label', 'People you can mention'); document.body.appendChild(pop); }
  pop.innerHTML = items.map((p, i) => '<button type="button" role="option" class="mention-opt' + (i === active ? ' is-active' : '') + '" data-mention-i="' + i + '" aria-selected="' + (i === active) + '">' + avatarHTML(p.name) + '<span class="mention-who"><b>' + esc(p.name) + '</b><span>' + esc(p.title || '') + (p.department ? ' Â· ' + esc(p.department) : '') + '</span></span></button>').join('');
  const r = input.getBoundingClientRect();
  pop.style.left = Math.max(8, r.left + window.scrollX) + 'px';
  pop.style.top = (r.bottom + window.scrollY + 4) + 'px';
  pop.style.width = Math.max(260, Math.min(420, r.width || 300)) + 'px';
  pop.hidden = false;
}
function updateMentionPop(input) {
  const tok = mentionToken(input);
  if (!tok) { closeMentionPop(); return; }
  const me = currentUser(); const q = tok.query.trim().toLowerCase();
  const dir = directory().filter(p => p && p.name && p.name !== (me && me.name));
  const words = q ? q.split(/\s+/) : [];
  const score = (p) => {
    const n = p.name.toLowerCase(); const hay = (n + ' ' + (p.title || '') + ' ' + (p.department || '')).toLowerCase();
    if (!words.every(w => hay.includes(w))) return -1;
    if (!q) return 1;
    if (n === q) return 100; if (n.startsWith(q)) return 90;
    const first = n.split(/\s+/)[0]; if (first.startsWith(q)) return 80;
    if (n.split(/\s+/).some(w => w.startsWith(q))) return 70;
    if (hay.includes(q)) return 50;
    return 10;
  };
  const items = dir.map(p => ({ p, s: score(p) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name)).slice(0, 8).map(x => x.p);
  if (!items.length) { closeMentionPop(); return; }
  mentionCtx = { input, tok, items, active: 0 };
  renderMentionPop(input, items, 0);
}
function chooseMention(p) {
  if (!mentionCtx) return;
  const { input, tok } = mentionCtx;
  const before = input.value.slice(0, tok.at); const after = input.value.slice(tok.pos);
  const ins = '@' + p.name + ' ';
  input.value = before + ins + after;
  const caret = (before + ins).length;
  closeMentionPop();
  try { input.focus(); input.setSelectionRange(caret, caret); } catch { /* ignore */ }
}
function wireMentionInputs(root) {
  (root || document).querySelectorAll('.cform input[name="ctext"]').forEach(inp => {
    if (inp.dataset.mentionWired) return; inp.dataset.mentionWired = '1';
    inp.setAttribute('autocomplete', 'off');
    inp.addEventListener('input', () => updateMentionPop(inp));
    inp.addEventListener('click', () => updateMentionPop(inp));
    inp.addEventListener('keyup', (ev) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) updateMentionPop(inp); });
    inp.addEventListener('keydown', (ev) => {
      if (!mentionCtx || mentionCtx.input !== inp) return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        const n = mentionCtx.items.length; mentionCtx.active = (mentionCtx.active + (ev.key === 'ArrowDown' ? 1 : n - 1)) % n;
        renderMentionPop(inp, mentionCtx.items, mentionCtx.active);
      } else if (ev.key === 'Enter' || ev.key === 'Tab') {
        ev.preventDefault(); ev.stopPropagation();
        const p = mentionCtx.items[mentionCtx.active]; if (p) chooseMention(p);
      } else if (ev.key === 'Escape') {
        ev.preventDefault(); ev.stopPropagation(); closeMentionPop();
      }
    });
    inp.addEventListener('blur', () => { setTimeout(() => { if (mentionCtx && mentionCtx.input === inp) closeMentionPop(); }, 120); });
  });
}
document.addEventListener('mousedown', (ev) => {
  const opt = ev.target.closest && ev.target.closest('.mention-opt');
  if (opt) { ev.preventDefault(); if (mentionCtx) { const p = mentionCtx.items[Number(opt.dataset.mentionI)]; if (p) chooseMention(p); } return; }
  if (mentionCtx && !ev.target.closest('#mentionPop') && ev.target !== mentionCtx.input) closeMentionPop();
});
document.addEventListener('scroll', (ev) => { if (mentionCtx && !(ev.target && ev.target.closest && ev.target.closest('#mentionPop'))) closeMentionPop(); }, true);

function wireCommentForms(root) {
  wireMentionInputs(root);
  (root || document).querySelectorAll('.cform').forEach(f => f.addEventListener('submit', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const inp = f.querySelector('input[name="ctext"]'); const text = inp ? inp.value.trim() : ''; if (!text) return;
    const u = currentUser();
    if (!can('comment.create') || !isSignedIn()) { toast(isSignedIn() ? 'Your role cannot comment' : 'Sign in to comment'); return; }
    state.comments = state.comments || [];
    const comment = { id: 'c-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), postId: f.dataset.commentPost, actor: u.name, actorRole: u.title || '', text, at: asOf() };
    state.comments.push(comment);
    if (!SERVER.on) {
      const post = (state.posts || []).find(x => x.id === comment.postId);
      const init = post && post.initId ? initById(post.initId) : null; const where = init ? ' on ' + init.shortName : '';
      const targets = new Map();
      if (post && post.actor && post.actor !== u.name) targets.set(post.actor, { kind: 'comment', text: u.name + ' commented on your update' + where + ': “' + text.slice(0, 120) + '”' });
      for (const nm of L.mentionedNames(text, directory())) { if (nm === u.name) continue; targets.set(nm, { kind: 'mention', text: u.name + ' mentioned you in a comment' + where + ': “' + text.slice(0, 120) + '”' }); }
      for (const [nm, t] of targets) createLocalNotification(nm, t.kind, post && post.initId, post && post.projectId, t.text, u.name, { postId: post && post.id, commentId: comment.id });
    }
    persist(); broadcast('comment');
    // Append in place: the page does not move, the box clears, and the new comment lights up so you see it landed.
    const block = f.closest('.fc-comments');
    if (block) {
      let ul = block.querySelector('.cc-list');
      if (!ul) { ul = document.createElement('ul'); ul.className = 'cc-list'; block.insertBefore(ul, f); }
      ul.insertAdjacentHTML('beforeend', commentItemHTML(comment, true));
      const li = ul.lastElementChild;
      const del = li && li.querySelector('[data-del-comment]'); if (del) wireCommentDelete(del);
      if (li) {
        try { li.scrollIntoView({ block: 'nearest' }); } catch { /* ignore */ }
        setTimeout(() => { if (li.isConnected) li.classList.remove('is-new-comment'); }, 3400);
      }
    }
    if (inp) { inp.value = ''; try { inp.focus(); } catch { /* ignore */ } }
    closeMentionPop();
    toast('Comment added');
    if (SERVER.on) {
      apiReq('POST', './api/posts/' + encodeURIComponent(comment.postId) + '/comments', { id: comment.id, text: comment.text, at: comment.at }).then(r => {
        if (!r.ok) {
          state.comments = (state.comments || []).filter(c => c.id !== comment.id);
          const li = block && [...block.querySelectorAll('[data-comment-id]')].find(x => x.dataset.commentId === comment.id); if (li) li.remove();
          if (inp && !inp.value) inp.value = text;
          serverError(r, 'Could not add the comment');
          return;
        }
        if (r.data.comment) { const c = (state.comments || []).find(x => x.id === comment.id); if (c) Object.assign(c, r.data.comment); }
      });
    }
  }));
  (root || document).querySelectorAll('[data-del-comment]').forEach(wireCommentDelete);
}
function wireCommentDelete(b) {
  b.addEventListener('click', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const id = b.dataset.delComment; const c = (state.comments || []).find(x => x.id === id); if (!c) return;
    if (!canManageComment(c)) { toast('Only the author or an admin can delete this comment'); return; }
    if (!dangerArmed(b, 'Click again to delete')) return;
    state.comments = (state.comments || []).filter(x => x.id !== id);
    const li = b.closest('li'); const ul = li && li.parentElement;
    if (li) li.remove(); if (ul && !ul.children.length) ul.remove();
    persist(); broadcast('comment');
    toast('Comment deleted');
    if (SERVER.on) {
      apiReq('DELETE', './api/comments/' + encodeURIComponent(id)).then(r => {
        if (!r.ok) {
          state.comments = state.comments || []; state.comments.push(c);
          serverError(r, 'Could not delete the comment');
          if (state.view === 'detail') renderDetail(); else renderFeed();
        }
      });
    }
  });
}

/** Save portfolio data (state.data) for edits made outside the detail page (new initiative, roll-ups, direct blocker resolve, undo). */
function savePortfolioData() {
  persist();
  try { localStorage.setItem(DATA_KEY, JSON.stringify(state.data)); } catch { /* ignore */ }
  broadcast('data');
}

function quickResolveBlocker(initId, blockerId) {
  const init = initById(initId); if (!init) return;
  const b = (init.blockers || []).find(x => x.id === blockerId); if (!b || b.resolvedOn) return;
  const u = currentUser();
  const owner = L.blockerOwner(state.data, init, b);
  if (!L.canEditInitiative(init, u) && !(owner && owner.name === u.name)) { toast('Only ' + (owner ? owner.name : 'the owner') + ', the initiative owner or an Admin can mark this unblocked'); return; }
  const prev = { resolvedOn: b.resolvedOn, decidedOn: b.decidedOn, decidedBy: b.decidedBy, movedEstimateDays: b.movedEstimateDays };
  b.resolvedOn = asOf(); b.decidedOn = asOf(); b.decidedBy = u.name; b.movedEstimateDays = Math.max(0, b.estimateImpactDays || 0);
  savePortfolioData(); logChange('blocker.resolve', 'blocker', init.id, init.shortName, b.title + ' — estimate moved ' + b.movedEstimateDays + ' days earlier'); refreshCurrentView();
  toast('Blocker marked unblocked — estimate moved ' + b.movedEstimateDays + ' days earlier', () => {
    Object.assign(b, prev); savePortfolioData(); refreshCurrentView(); toast('Restored — blocker is open again');
  });
}

function nudgeBlocker(initId, blockerId) {
  const init = initById(initId); if (!init) return;
  const b = (init.blockers || []).find(x => x.id === blockerId); if (!b || b.resolvedOn) return;
  const owner = L.blockerOwner(state.data, init, b);
  b.nudgedBy = currentUser().name; b.nudgedOn = asOf();
  savePortfolioData(); logChange('blocker.nudge', 'blocker', init.id, init.shortName, 'Nudged ' + (owner ? owner.name : 'the owner') + ' about ' + b.title); refreshCurrentView();
  toast('Nudged ' + (owner ? owner.name : 'the owner') + ' about "' + shorten(b.title, 40) + '" — recorded on the blocker (demo: production notifies them)');
}

function seenPostIds(user) { return (state.feedSeen && state.feedSeen[user.name]) || []; }
function isPostNew(p, user) { return !!p && p.actor !== user.name && !seenPostIds(user).includes(p.id); }
function markPostsSeen(user, ids) {
  state.feedSeen = state.feedSeen || {};
  const cur = new Set(state.feedSeen[user.name] || []); for (const id of ids) cur.add(id);
  state.feedSeen[user.name] = [...cur].slice(-300); persist();
}
function postHeadline(p) {
  if (!p) return '';
  if (p.narrative) { const l = p.narrative.split(/\n/).map(x => x.trim()).filter(Boolean); return l[0] || ''; }
  return p.summary || postChanges(p).map(c => c.summary).join(' · ');
}

function feedNarrativeParts(text) {
  const lines = String(text || '').split(/\n/).map(l => l.trim()).filter(Boolean);
  const head = lines[0] || '';
  const rest = lines.slice(1);
  let restHTML = '';
  if (rest.length) {
    restHTML = `<div class="fx-nar narrative-body">${rest.map(l => {
      if (/^[•\-]\s?/.test(l)) return `<div class="nar-bullet">${esc(l.replace(/^[•\-]\s?/, ''))}</div>`;
      if (/:\s*$/.test(l) && l.length < 70) return `<div class="nar-head">${esc(l.replace(/:\s*$/, ''))}</div>`;
      return `<p class="nar-para">${esc(l)}</p>`;
    }).join('')}</div>`;
  }
  return { head, restHTML };
}
function feedCommentBlockHTML(postId) {
  const list = (state.comments || []).filter(c => c.postId === postId);
  const open = !!((state.openComments || {})[postId] || state.focusPost === postId || state.highlightPost === postId);
  const canComment = can('comment.create') && isSignedIn();
  return `<div class="fc-comments fx-cbody" id="c-${esc(postId)}" data-comments="${esc(postId)}"${open ? '' : ' hidden'}>
    ${list.length ? `<ul class="cc-list">${list.map(c => commentItemHTML(c, false)).join('')}</ul>` : ''}
    ${canComment ? `<form class="cform" data-comment-post="${esc(postId)}"><input name="ctext" maxlength="240" placeholder="Add a comment…" aria-label="Add a comment"><button type="submit" class="linkish cform-send">Send</button></form>` : `<p class="cform-off">${isSignedIn() ? 'Your role cannot comment.' : 'Sign in to comment.'}</p>`}
  </div>`;
}
function renderFeed() {
  updateWhoUI();
  const d = state.data;
  const user = currentUser();
  const A = asOf();
  const rawAll = L.buildFeed(d, A, state.plans, state.posts, state.group);
  const canEverything = canSeeEverything();
  const leader = !user.guest && (isAdmin() || isSubAdmin() || isPmo() || isExec());
  let scope = state.feedScope;
  if (!['mine', 'following', 'all'].includes(scope)) scope = 'mine';
  if (scope === 'all' && !canEverything) scope = 'mine';
  if (scope === 'all' && leader) scope = 'mine';
  if (user.guest) scope = 'all';
  state.feedWho = 'all';
  const visible = rawAll.filter(it => it.type !== 'post' || visiblePost(it.post, user));
  const scopePostMine = (p) => {
    if (!p) return true;
    if (p.level === 'scope') {
      if (user.department && user.department === p.scopeName) return true;
      return state.follows.some(id => { const i = initById(id); return i && (i.portfolios || []).includes(p.scopeName); });
    }
    return true;
  };
  const isMine = (it) => {
    if (leader) return true;
    if (it.type === 'post') { if (!it.init) return scopePostMine(it.post); return isMyWork(it.init, user) || state.follows.includes(it.init.id); }
    if (!it.init) return true;
    if (it.type === 'decision') { const ans = L.answererForInitiative(d, it.init); return (ans && ans.name === user.name) || isMyWork(it.init, user); }
    if (it.type === 'decided' && it.plan && it.plan.decision && it.plan.decision.assignee === user.name) return true;
    if (it.type === 'blocker') return isMyWork(it.init, user) || state.follows.includes(it.init.id);
    return isMyWork(it.init, user) || state.follows.includes(it.init.id);
  };
  const items = scope === 'all' ? visible : scope === 'following' ? visible.filter(it => it.init && state.follows.includes(it.init.id)) : visible.filter(isMine);
  const filter = FEED_TAXONOMY[state.feedFilter] ? state.feedFilter : 'all';
  if (filter !== state.feedFilter) state.feedFilter = 'all';
  const catOf = (i) => i.type === 'post' ? 'updates'
    : (i.type === 'win' || i.type === 'celebrate') ? 'win'
    : (i.type === 'decision' || i.type === 'decided') ? 'decision'
    : (i.type === 'risk' || i.type === 'blocker') ? 'risk'
    : i.type;
  const inFilter = (i) => filter === 'all' || catOf(i) === filter;
  const counts = { all: items.length };
  for (const t of Object.keys(FEED_TAXONOMY)) if (t !== 'all') counts[t] = items.filter(i => catOf(i) === t).length;
  const filtered = items.filter(inFilter);
  const limit = Math.max(6, Number(state.feedLimit) || 8);
  const bucketOf = (it) => (it.minutesAgo != null && it.minutesAgo < 1440) ? 'Today' : (it.minutesAgo != null && it.minutesAgo < 10080) ? 'Earlier this week' : 'Older';
  const commentsByPost = {};
  for (const c of (state.comments || [])) { (commentsByPost[c.postId] = commentsByPost[c.postId] || []).push(c); }
  const followsSet = new Set(state.follows || []);
  const mentionsMe = (txt) => { const nm = user && user.name ? user.name : ''; if (!nm) return false; const t = String(txt || '').toLowerCase(); return t.includes('@' + nm.toLowerCase()) || t.includes(nm.toLowerCase()); };
  const isDirectItem = (it) => {
    if (!user || user.guest) return true;
    if (scope === 'following') return true;
    const uname = user.name;
    if (it.type === 'post') {
      const post = it.post || {};
      if (post.actor === uname) return true;
      if ((post.tags || []).includes(uname)) return true;
      const cs = commentsByPost[post.id] || [];
      if (cs.some(c => c.actor === uname || mentionsMe(c.text))) return true;
      if (post.level === 'scope' && user.department && post.scopeName === user.department) return true;
      if (it.init && (isMyWork(it.init, user) || followsSet.has(it.init.id))) return true;
      return false;
    }
    if (!it.init) return false;
    if (it.type === 'decided' && it.plan && it.plan.decision && it.plan.decision.assignee === uname) return true;
    if (it.type === 'decision') { const ans = L.answererForInitiative(d, it.init); if (ans && ans.name === uname) return true; }
    if (it.type === 'blocker') { const ow = it.owner || L.blockerOwner(d, it.init, it.blocker || {}); if (ow && ow.name === uname) return true; }
    if (it.type === 'plan' && it.plan && it.plan.owner === uname) return true;
    return isMyWork(it.init, user) || followsSet.has(it.init.id);
  };
  const useGrouping = filter === 'all';
  const directItems = useGrouping ? filtered.filter(isDirectItem) : filtered;
  const realmItems = useGrouping ? filtered.filter(it => !isDirectItem(it)) : [];
  const shown = directItems.slice(0, limit);
  const olderCount = directItems.length - shown.length;
  const unseenIds = [];
  const pushUnseen = (it) => { if (it.type === 'post' && it.post && isPostNew(it.post, user) && !unseenIds.includes(it.post.id)) unseenIds.push(it.post.id); };
  shown.forEach(pushUnseen); realmItems.forEach(pushUnseen);
  const waiting = (scope === 'mine' || scope === 'all') ? waitingOnUser(user) : [];
  const notes = user.guest ? [] : (state.notifications || []).filter(n => n.user === user.name && !n.read).slice(0, 4);
  const areaBlockers = (scope === 'mine' || scope === 'all') ? blockersInArea(user) : [];
  const given = [];
  for (const i of d.initiatives) { if (i.archived) continue; if ((i.editors || []).includes(user.name)) given.push({ init: i, label: 'Initiative editor' }); for (const pr of (i.projects || [])) if ((pr.editors || []).includes(user.name)) given.push({ init: i, label: 'Editor · ' + pr.name }); }

  const WAIT_LABELS = { ask: 'Decision', follow: 'Follow-through', route: 'Needs a decision maker', blocker: 'Blocker you own', tag: 'Tagged' };
  const needRows = waiting.map(w => {
    const isTag = w.kind === 'tag';
    const whereInit = w.init ? w.init.shortName : (w.post && w.post.scopeName ? w.post.scopeName + ' portfolio' : 'Workspace');
    const openPost = isTag ? `data-open-post="${esc(w.post.id)}" data-open-post-init="${w.init ? esc(w.init.id) : ''}"` : '';
    let btn = '';
    if (isTag) btn = `<button type="button" class="btn small primary" ${openPost}>View post</button>`;
    else if (w.kind === 'blocker') btn = `<button type="button" class="btn small primary" data-resolve-blocker="${esc(w.b.id)}" data-rb-init="${esc(w.init.id)}">Mark unblocked</button><button type="button" class="btn small ghost" data-open="${esc(w.init.id)}">Open</button>`;
    else if (w.kind === 'route') btn = `<button type="button" class="btn small primary" data-go="decisions">Route decision →</button>`;
    else if (w.kind === 'ask') btn = `<button type="button" class="btn small primary" data-decide="${esc(w.init.id)}">Decide now</button><button type="button" class="btn small ghost" data-open="${esc(w.init.id)}">Open</button>`;
    else btn = `<button type="button" class="btn small primary" data-open="${esc(w.init.id)}">Open</button>`;
    return `<div class="fx-need fx-need-${esc(w.kind)}">
      <span class="fx-need-kind">${esc(WAIT_LABELS[w.kind] || w.kind)}</span>
      <div class="fx-need-main"><b>${esc(w.title)} <span class="fx-need-where">· ${esc(whereInit)}</span></b><span>${esc(shorten(w.text || '', 160))}</span>${w.kind === 'blocker' && w.where ? `<span class="fx-need-where">Blocks: ${esc(w.where)}</span>` : ''}</div>
      <div class="fx-need-act">${btn}</div>
    </div>`;
  }).join('');
  const noteRows = notes.map(n => `<div class="fx-need fx-noterow fx-note-${esc(n.kind)}">
      <span class="fx-need-kind fx-note-kind">${esc(noteKindLabel(n.kind))}</span>
      <div class="fx-need-main"><b>${esc(n.text)}</b><span>From ${esc(n.by || 'Someone')}${n.emailed ? ' · email sent (demo)' : ' · in Helm only'}</span></div>
      <div class="fx-need-act">${(n.initId || n.postId) ? `<button type="button" class="btn small" data-note-open="${esc(n.id)}">Open</button>` : ''}<button type="button" class="linkish fx-note-read" data-note-dismiss="${esc(n.id)}">Mark read</button></div>
    </div>`).join('');
  const needsHTML = (filter === 'all' && (waiting.length || notes.length)) ? `<section class="fx-needs wait-band" aria-label="Needs you">
    <div class="fx-needs-head"><h2>Needs you</h2>${waiting.length ? `<span class="fx-needs-count">${waiting.length}</span>` : ''}<span class="fx-needs-sub">${waiting.length ? 'Waiting on your decision, unblock, follow-through or reply' : 'Updates about your account'}</span></div>
    <div class="fx-need-list">${needRows}${noteRows ? `${waiting.length ? '<div class="fx-notes-head">Notifications</div>' : ''}${noteRows}` : ''}</div>
  </section>` : '';
  const areaHTML = (filter === 'all' && areaBlockers.length) ? `<details class="fx-area">
    <summary><b>${areaBlockers.length} open blocker${areaBlockers.length === 1 ? '' : 's'} elsewhere in ${esc(user.department || 'your area')}</b><span>Each has one owner; nothing here needs you unless you are that owner</span></summary>
    <div class="fx-area-list">${areaBlockers.slice(0, 8).map(x => `<div class="fx-area-row">
      <div class="fx-area-main"><button type="button" class="fx-init" data-open="${esc(x.init.id)}">${esc(x.init.shortName)}</button><b>${esc(x.b.title)}</b><span>${esc(x.owner.name)}${x.owner.title ? ' · ' + esc(x.owner.title) : ''} · ${x.b.estimateImpactDays || 0}d impact${x.b.blocks ? ' · Blocks: ' + esc(blockerWhere(x.b)) : ''}${x.b.nudgedBy ? ' · Nudged by ' + esc(x.b.nudgedBy) + ' on ' + esc(L.fmtDate(x.b.nudgedOn)) : ''}</span></div>
      <div class="fx-area-act"><button type="button" class="btn small" data-nudge-blocker="${esc(x.b.id)}" data-nudge-init="${esc(x.init.id)}">Nudge ${esc(x.owner.name.split(/\s+/)[0])}</button></div>
    </div>`).join('')}${areaBlockers.length > 8 ? `<p class="q-meta">+ ${areaBlockers.length - 8} more open blockers in ${esc(user.department)} — see the queue on Portfolio.</p>` : ''}</div>
  </details>` : '';

  const commentsFor = (pid) => (state.comments || []).filter(c => c.postId === pid);
  const itemHTML = (it) => {
    const post = it.type === 'post' ? (it.post || {}) : null;
    const changes = post ? postChanges(post) : [];
    const one = changes.length === 1 ? changes[0] : null;
    let tone = 'neutral', typeLabel = '', verb = '';
    if (post) {
      const oneMeta = one ? postTypeMeta(one.type) : null;
      tone = post.level === 'scope' ? 'pace' : oneMeta ? oneMeta.tone : (post.kind === 'rollup' ? 'pace' : 'neutral');
      typeLabel = post.level === 'scope' ? 'Portfolio update' : oneMeta ? oneMeta.label : changes.length > 1 ? changes.length + ' changes' : 'Update';
      verb = post.level === 'scope' ? 'posted a portfolio update' : oneMeta ? oneMeta.verb : changes.length > 1 ? `logged ${changes.length} changes` : 'posted an update';
    } else if (it.type === 'decided') { tone = 'good'; typeLabel = 'Decision recorded'; verb = 'answered a decision ask'; }
    else if (it.type === 'decision') { tone = 'ask'; typeLabel = 'Decision needed'; verb = 'is asking for a decision'; }
    else if (it.type === 'win') { tone = 'good'; typeLabel = 'Win'; verb = 'shared a win'; }
    else if (it.type === 'celebrate') { tone = 'done'; typeLabel = 'Complete'; verb = 'hit the goal'; }
    else if (it.type === 'progress') { const m = STATE_META[it.pace.state] || STATE_META.none; tone = m.tone; typeLabel = 'Progress'; verb = 'posted a progress update'; }
    else if (it.type === 'plan') { tone = 'neutral'; typeLabel = 'Recovery plan'; verb = 'wrote a recovery plan'; }
    else if (it.type === 'blocker') { tone = 'bad'; typeLabel = 'Blocker'; verb = 'flagged a blocker'; }
    else if (it.type === 'risk') { tone = 'bad'; typeLabel = 'Risk flagged'; verb = 'flagged a risk'; }

    const actor = canViewDirectory() ? `<button type="button" class="person-link fx-actor" data-person="${esc(it.actor)}">${esc(it.actor)}</button>` : `<b class="fx-actor">${esc(it.actor)}</b>`;
    const initLink = it.init ? `<button type="button" class="fx-init" data-open="${esc(it.init.id)}">${esc(it.init.shortName || it.init.name)}</button>${it.init.group ? `<span class="fx-group">${esc(it.init.group)}</span>` : ''}` : '';
    const eyebrow = it.init ? `<div class="fx-eyebrow">${initLink}</div>` : '';
    let head = '', detail = '';

    if (post) {
      if (post.narrative) {
        const np = feedNarrativeParts(post.narrative);
        head = `<p class="fx-headline">${esc(np.head)}</p>`;
        detail += np.restHTML;
        if (!it.init) detail += `<div class="fx-eyebrow"><span class="fx-init fx-init-plain">${esc(post.level === 'scope' ? (post.scopeName || 'Portfolio') + ' portfolio' : 'Workspace')}</span></div>`;
        if (post.note) detail += `<p class="fx-note-text">${esc(post.note)}</p>`;
      } else if (post.level === 'scope' || post.kind === 'rollup') {
        head = `<p class="fx-headline">${esc(post.summary || `${post.scopeName || 'Portfolio'} portfolio update`)}</p>`;
        if (changes.length) detail += `<ul class="fx-changes">${changes.map(c => { const m = postTypeMeta(c.type); return `<li><span class="fx-chg-type chg-${esc(c.type)}">${esc(m.label)}</span><span>${esc(c.summary || '')}</span></li>`; }).join('')}</ul>`;
        if (post.note) detail += `<p class="fx-note-text">${esc(post.note)}</p>`;
      } else if (changes.length > 1) {
        const generic = !post.summary || /^\d+\s+changes?$/i.test(post.summary.trim()) || post.summary === changes.map(c => c.summary).join(' · ');
        head = `<p class="fx-headline">${esc(generic ? `${changes[0].summary} (+${changes.length - 1} more)` : post.summary)}</p>`;
        detail += `<ul class="fx-changes">${changes.map(c => { const m = postTypeMeta(c.type); return `<li><span class="fx-chg-type chg-${esc(c.type)}">${esc(m.label)}</span><span>${esc(c.summary || '')}</span></li>`; }).join('')}</ul>`;
        if (post.note) detail += `<p class="fx-note-text">${esc(post.note)}</p>`;
      } else {
        head = `<p class="fx-headline">${esc(changes.length === 1 ? changes[0].summary : (post.summary || 'Update'))}</p>`;
        if (post.note) detail += `<p class="fx-note-text">${esc(post.note)}</p>`;
      }
      if (post.tags && post.tags.length) detail += `<div class="fx-tagline">Tagged ${post.tags.map(n => '@' + esc(n)).join(' · ')}</div>`;
      if (post.visibility === 'exec') detail += `<div class="fx-vis">Executives only — private</div>`;
      else if (post.visibility === 'team') detail += `<div class="fx-vis">Team &amp; followers</div>`;
    } else if (it.type === 'decided') {
      const dc = it.plan.decision; const poc = it.init.poc || {};
      head = `<p class="fx-headline">${esc(dc.label)} — <b>${esc(dc.assignee)}</b> makes it happen</p>`;
      detail += `<p class="fx-text">With <b>${esc(poc.name || 'the POC')}</b>${poc.role ? ' (' + esc(poc.role) + ')' : ''}, who raised the ask · recorded ${esc(L.fmtDate(dc.decidedAt))}</p>${(dc.ask || it.plan.ask) ? `<p class="fx-quote">The ask was: “${esc(shorten(dc.ask || it.plan.ask, 180))}”</p>` : ''}`;
    } else if (it.type === 'decision') {
      const ps = L.planState(it.init, it.plan, A);
      const rt = L.deciderFor(d, it.init, it.plan);
      head = `<p class="fx-headline">${esc(it.plan.ask || 'Executive decision needed.')}</p>`;
      detail += `<div class="fx-decider${rt.known ? '' : ' is-unknown'}"><span>${rt.known ? 'Decision from' : 'Needs a decision maker — route it'}</span>${rt.known ? `<b>${esc(rt.name)}${rt.title ? ' · ' + esc(rt.title) : ''}</b>` : '<b>no owner set yet</b>'}</div><div class="fx-planline"><span class="plan-tag ${ps.key}">${esc(ps.label)}</span>${it.plan.what ? `<span>${esc(shorten(it.plan.what, 150))}</span>` : ''}</div>${it.init.why ? `<p class="fx-why"><b>Why it needs you</b> ${esc(it.init.why)}</p>` : ''}`;
    } else if (it.type === 'win') {
      const r = it.result, p = it.pace;
      const peers = d.initiatives.filter(x => x.id !== it.init.id && !x.archived && x.group === it.init.group && ['critical', 'behind'].includes(L.tileState(x, A))).slice(0, 2);
      head = `<p class="fx-headline">${esc(r.label)} is ahead of pace — ${esc(L.fmtValue(r))} vs ${esc(L.fmtValue(r, r.target))}</p>`;
      detail += `<div class="fx-pace"><div class="fx-pace-top"><span class="fx-pace-pct">${L.fmtPct(p.ratio)} of pace</span><span class="fx-muted">${esc(r.flavor === '$' ? 'Dollars' : r.flavor === 'OKR' ? 'OKR' : 'KPI')}</span></div>${paceTrack(r, p)}${paceLegend(r, p)}</div>
        <p class="fx-why"><b>Why it's working</b> ${esc(L.whyNote(it.init))}</p>
        <div class="fx-rep"><span>Replicate with</span>${peers.map(x => `<button type="button" class="rep-chip" data-open="${esc(x.id)}">${esc(shorten(x.shortName, 28))}</button>`).join('') || '<span class="fx-muted">no peers behind pace</span>'}${peers.length ? `<button type="button" class="linkish" data-attach="${peers[0].id}" data-from="${it.init.id}">Attach playbook</button>` : ''}</div>`;
    } else if (it.type === 'celebrate') {
      const r = it.result, p = it.pace, att = L.attainmentInfo(r, A);
      head = `<p class="fx-headline">${esc(r.label)} hit its goal — ${esc(L.fmtValue(r))} of ${esc(L.fmtValue(r, r.target))}</p>`;
      detail += `<div class="fx-pace"><div class="fx-pace-top"><span class="fx-pace-pct">${esc(att.label)} · ${L.fmtPct(att.progress)} of goal</span><span class="fx-muted">${esc(r.flavor === '$' ? 'Dollars' : r.flavor === 'OKR' ? 'OKR' : 'KPI')}</span></div>${paceTrack(r, p)}${paceLegend(r, p)}</div>
        <p class="fx-why"><b>Why it worked</b> ${esc(L.whyNote(it.init))}</p>
        <div class="fx-rep"><button type="button" class="btn small" data-postmortem="${it.init.id}">Schedule post-mortem</button><button type="button" class="linkish" data-open="${it.init.id}">Open the initiative →</button></div>`;
    } else if (it.type === 'progress') {
      const r = it.result, p = it.pace;
      head = `<p class="fx-headline">${esc(r.label)} — ${esc(L.fmtValue(r))} of ${esc(L.fmtValue(r, r.target))} target</p>`;
      detail += `<div class="fx-pace"><div class="fx-pace-top"><span class="fx-pace-pct">${L.fmtPct(p.ratio)} of the pace expected today</span><span class="fx-muted">${esc(r.flavor === '$' ? 'Dollars' : r.flavor === 'OKR' ? 'OKR' : 'KPI')}</span></div>${paceTrack(r, p)}${paceLegend(r, p)}</div>
        <p class="fx-why"><b>Why it's moving</b> ${esc(L.whyNote(it.init))}</p>`;
    } else if (it.type === 'plan') {
      const ps = L.planState(it.init, it.plan, A);
      head = `<p class="fx-headline">${esc(it.plan.what || 'Recovery plan')}</p>`;
      detail += `<div class="fx-planline"><span class="plan-tag ${ps.key}">${esc(ps.label)}</span><span><b>Owner</b> ${esc(it.plan.owner || '—')} · <b>By</b> ${esc(L.fmtDate(it.plan.when))}</span></div>`;
    } else if (it.type === 'blocker') {
      const b = it.blocker || {}; const owner = it.owner || {};
      head = `<p class="fx-headline">${esc(b.title || it.text || 'Blocker')}</p>`;
      detail += `<p class="fx-text">${owner.name ? `Owner who can unblock: ${personLink(owner.name)}` : ''}${b.blocks ? ' · Blocks: ' + esc(blockerWhere(b)) : ''}${b.resolvedOn ? ' · resolved ' + esc(L.fmtDate(b.resolvedOn)) : ' · open'}</p>`;
    } else if (it.type === 'risk') {
      const top = (it.ex || []).slice().sort((a, b) => b.weight - a.weight)[0];
      head = `<p class="fx-headline">${esc(top ? top.text : 'Risk flagged')}</p>`;
      detail += `${it.init.why ? `<p class="fx-why"><b>Why it's slipping</b> ${esc(it.init.why)}</p>` : ''}<div class="fx-planline"><span class="plan-tag none">No recovery plan</span><span>PMO has not written one yet</span></div>`;
    }

    const pid = post ? post.id : null;
    const cList = pid ? commentsFor(pid) : [];
    const cOpen = pid ? !!((state.openComments || {})[pid] || state.focusPost === pid || state.highlightPost === pid) : false;
    const canComment = can('comment.create') && isSignedIn();
    const commentsBtn = pid && (cList.length || canComment) ? `<button type="button" class="fx-foot-btn fx-ctog" data-toggle-comments="${esc(pid)}" aria-expanded="${cOpen}" aria-controls="c-${esc(pid)}">${cList.length ? `<b>${cList.length}</b> comment${cList.length === 1 ? '' : 's'}` : 'Add comment'}</button>` : '';
    const applauds = 2 + (L.hashOf(it.id) % 11) + (state.applause[it.id] ? 1 : 0);
    const canClap = ['win', 'progress', 'celebrate', 'post'].includes(it.type) && currentPrefs().showApplauds !== false && (state.config ? state.config.applauseWho !== 'exec' || L.roleOf(user) === 'executive' || can('settings.admin', user) : true);
    const clapBtn = canClap ? `<button type="button" class="fx-foot-btn clap-btn ${state.applause[it.id] ? 'is-on' : ''}" data-clap="${it.id}" data-base="${applauds - (state.applause[it.id] ? 1 : 0)}" aria-pressed="${!!state.applause[it.id]}"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 11V6a1.5 1.5 0 0 1 3 0v4m0 0V5a1.5 1.5 0 0 1 3 0v5m0 0V6a1.5 1.5 0 0 1 3 0v5m0 0V8a1.5 1.5 0 0 1 3 0v6a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-5-2.7L4 14.5a1.6 1.6 0 0 1 2.6-1.8L7 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="clap-lbl">Applaud · ${applauds}</span></button>` : '';
    const shareBtn = it.init ? `<button type="button" class="fx-foot-btn" data-share-init="${esc(it.init.id)}">Share</button>` : '';
    const editDel = (post && canManagePost(post)) ? `<button type="button" class="fx-foot-btn fx-muted" data-edit-post="${esc(post.id)}">Edit</button><button type="button" class="fx-foot-btn fx-muted" data-del-post="${esc(post.id)}">Delete</button>` : '';
    const openBtn = it.init ? `<button type="button" class="fx-open" data-open="${esc(it.init.id)}">Open initiative →</button>` : '';
    const isNewPost = pid && post && isPostNew(post, user);
    const articleClass = `fcard fx-card fx-${it.type}${isNewPost ? ' is-new' : ''}${pid && state.highlightPost === pid ? ' is-hi' : ''}`;
    const newPill = isNewPost ? `<button type="button" class="new-pill new-pill-btn" data-seen-post="${esc(pid)}" title="Mark this update as read">New</button>` : '';
    return `<article class="${articleClass}"${pid ? ` id="post-${esc(pid)}"` : ''}>
      <header class="fx-top">
        ${avatarHTML(it.actor)}
        <div class="fx-by">${actor}<span class="fx-verb">${esc(verb)}${post && post.actorRole ? ' · ' + esc(post.actorRole) : ''}</span></div>
        <div class="fx-tags">${newPill}<span class="fx-time">${esc(L.ago(it.minutesAgo))}</span>${pill(tone, typeLabel, 'fx-pill')}</div>
      </header>
      <div class="fx-body">
        ${eyebrow}
        ${head}
        ${detail}
      </div>
      <footer class="fx-foot">
        <div class="fx-foot-l">${clapBtn}${commentsBtn}${shareBtn}</div>
        <div class="fx-foot-r">${editDel}${openBtn}</div>
      </footer>
      ${pid ? feedCommentBlockHTML(pid) : ''}
    </article>`;
  };

  const scopeBtns = user.guest ? '' : `<div class="fx-scope" role="group" aria-label="Feed scope">
      <button type="button" class="fx-scope-btn ${scope === 'mine' ? 'is-on' : ''}" data-feedscope="mine">${leader ? 'My feed' : 'My work'}</button>
      <button type="button" class="fx-scope-btn ${scope === 'following' ? 'is-on' : ''}" data-feedscope="following">Following</button>
      ${canEverything && !leader ? `<button type="button" class="fx-scope-btn ${scope === 'all' ? 'is-on' : ''}" data-feedscope="all">Everything</button>` : ''}
    </div>`;
  const heading = user.guest ? 'Workspace feed' : scope === 'mine' ? 'My feed' : scope === 'following' ? 'Following' : 'Everything';
  const intro = user.guest ? 'Updates the workspace shares with everyone — newest first.'
    : scope === 'mine' ? (leader ? 'What moved across the portfolio, and what needs you — newest first.' : 'What moved on your work, and what needs you — newest first.')
    : scope === 'following' ? 'Updates on the initiatives you follow — newest first.'
    : 'Every update across the portfolio — newest first.';
  const chipDefs = [['all', 'All']].concat(Object.entries(FEED_TAXONOMY).filter(([k]) => k !== 'all'));
  const chips = chipDefs.filter(([k]) => k === 'all' || k === filter || (counts[k] || 0) > 0).map(([k, label]) => `<button type="button" class="fx-chip ${filter === k ? 'is-on' : ''}" data-ff="${k}">${esc(label)} <span>${counts[k] || 0}</span></button>`).join('');
  const newBar = unseenIds.length ? `<div class="fx-newbar" role="status"><span class="new-pill">${unseenIds.length} new</span><span>unread update${unseenIds.length === 1 ? '' : 's'} below</span><button type="button" class="linkish" id="markSeenBtn">Mark all as read</button></div>` : '';

  const railFollows = state.follows.map(initById).filter(Boolean).map(init => {
    const st = L.tileState(init, A); const meta = STATE_META[st];
    const worst = L.worstPace(init.results, A);
    return `<div class="follow-row" data-open="${init.id}" role="link" tabindex="0">
      <div><button type="button" class="follow-name" data-open="${init.id}">${esc(init.name)}</button><div class="follow-sub">${esc(init.group)}</div></div>
      <div class="follow-right">${pill(meta.tone, meta.label)}${worst ? `<span class="follow-num">${L.fmtPct(worst.ratio)} of pace</span>` : ''}</div>
    </div>`;
  }).join('') || `<p class="q-meta fx-rail-empty">Nothing followed yet. Open any initiative and choose Follow.</p>`;
  const accessRailHTML = given.length ? `<section class="rail-block rail-access"><h2 class="rail-title">Edit access you've been given</h2>
          <div class="follow-list">${given.slice(0, 6).map(g => `<div class="follow-row" data-open="${esc(g.init.id)}" role="link" tabindex="0"><div><button type="button" class="follow-name" data-open="${esc(g.init.id)}">${esc(shorten(g.init.shortName, 32))}</button><div class="follow-sub">${esc(g.label)}</div></div><div class="follow-right"><span class="follow-num">Can edit</span></div></div>`).join('')}</div>
          ${given.length > 6 ? `<p class="plan-hint">+ ${given.length - 6} more</p>` : ''}
        </section>` : '';
  const s = L.summarize(d, A, state.plans, state.group);
  const topWin = s.wins[0];
  const playCard = topWin ? (() => {
    const init = topWin.init, r = bestResult(init), p = L.paceInfo(r, A);
    return `<section class="rail-play">
      <h2 class="rail-title">Play of the week</h2>
      <div class="follow-sub">${esc(init.group)}</div>
      <button type="button" class="bwin-title" data-open="${init.id}">${esc(shorten(init.shortName, 40))}</button>
      <div class="win-metric" style="margin-top:6px"><b>${esc(L.fmtValue(r))}</b><span>against ${esc(L.fmtValue(r, r.target))} target</span></div>
      <p class="fc-why"><b>Why it's working</b> ${esc(L.whyNote(init))}</p>
      <button type="button" class="btn small" data-attach="${init.id}">Attach playbook</button>
    </section>`;
  })() : '';

  const realmRowHTML = (it) => {
    const post = it.type === 'post' ? (it.post || {}) : null;
    const changes = post ? postChanges(post) : [];
    const one = changes.length === 1 ? changes[0] : null;
    let tone = 'neutral', typeLabel = '', verb = '', headline = '';
    if (post) {
      const oneMeta = one ? postTypeMeta(one.type) : null;
      tone = post.level === 'scope' ? 'pace' : oneMeta ? oneMeta.tone : (post.kind === 'rollup' ? 'pace' : 'neutral');
      typeLabel = post.level === 'scope' ? 'Portfolio' : oneMeta ? oneMeta.label : changes.length > 1 ? changes.length + ' changes' : 'Update';
      verb = post.level === 'scope' ? 'posted a portfolio update' : oneMeta ? oneMeta.verb : changes.length > 1 ? `logged ${changes.length} changes` : 'posted an update';
      if (post.narrative) headline = feedNarrativeParts(post.narrative).head;
      else if (changes.length > 1) headline = post.summary || `${changes[0].summary} (+${changes.length - 1} more)`;
      else headline = changes.length ? changes[0].summary : (post.summary || post.note || 'Update');
    } else if (it.type === 'decided') { const dc = it.plan.decision; tone = 'good'; typeLabel = 'Decision recorded'; verb = 'recorded a decision'; headline = `${dc.label} — ${dc.assignee} makes it happen`; }
    else if (it.type === 'decision') { const rt = L.deciderFor(d, it.init, it.plan); tone = 'ask'; typeLabel = 'Decision needed'; verb = 'is asking for a decision'; headline = `${it.plan.ask || 'Executive decision needed.'} · ${rt.known ? 'decision from ' + rt.name : 'needs a decision maker'}`; }
    else if (it.type === 'win') { const r = it.result; tone = 'good'; typeLabel = 'Win'; verb = 'shared a win'; headline = `${r.label} is ahead of pace — ${L.fmtValue(r)} vs ${L.fmtValue(r, r.target)}`; }
    else if (it.type === 'celebrate') { const r = it.result; tone = 'done'; typeLabel = 'Complete'; verb = 'hit the goal'; headline = `${r.label} hit its goal — ${L.fmtValue(r)} of ${L.fmtValue(r, r.target)}`; }
    else if (it.type === 'progress') { const r = it.result; const m = STATE_META[it.pace.state] || STATE_META.none; tone = m.tone; typeLabel = 'Progress'; verb = 'posted a progress update'; headline = `${r.label} — ${L.fmtValue(r)} of ${L.fmtValue(r, r.target)} target`; }
    else if (it.type === 'plan') { tone = 'neutral'; typeLabel = 'Recovery plan'; verb = 'wrote a recovery plan'; headline = it.plan.what || 'Recovery plan'; }
    else if (it.type === 'blocker') { tone = 'bad'; typeLabel = 'Blocker'; verb = 'flagged a blocker'; headline = (it.blocker && it.blocker.title) || it.text || 'Blocker'; }
    else if (it.type === 'risk') { const top = (it.ex || []).slice().sort((a, b) => b.weight - a.weight)[0]; tone = 'bad'; typeLabel = 'Risk flagged'; verb = 'flagged a risk'; headline = top ? top.text : 'Risk flagged'; }
    const init = it.init;
    const where = init ? (init.shortName || init.name) : (post && post.level === 'scope' ? (post.scopeName || 'Portfolio') + ' portfolio' : 'Workspace');
    const isNewPost = post && isPostNew(post, user);
    const pid = post ? post.id : '';
    const attrs = init ? `data-open="${esc(init.id)}" role="link" tabindex="0"` : '';
    return `<div class="fx-realm-row" ${attrs}${isNewPost ? ` data-row-seen="${esc(pid)}"` : ''}>
      <span class="fx-realm-kind tone-${esc(tone)}">${esc(typeLabel)}</span>
      <div class="fx-realm-main"><b>${esc(it.actor)}</b> <span class="fx-realm-verb">${esc(verb)}</span><span class="fx-realm-h">${esc(headline)}</span></div>
      <span class="fx-realm-init">${esc(shorten(where, 34))}</span>
      ${isNewPost ? `<button type="button" class="new-pill new-pill-btn" data-seen-post="${esc(pid)}" title="Mark this update as read">New</button>` : ''}
      <span class="fx-realm-time">${esc(L.ago(it.minutesAgo))}</span>
    </div>`;
  };
  const realmRowsHTML = () => {
    const parts = []; let last = '';
    for (const it of realmItems) {
      const b = bucketOf(it);
      if (b !== last) { parts.push(`<div class="fx-realm-bucket">${esc(b)}</div>`); last = b; }
      parts.push(realmRowHTML(it));
    }
    return parts.join('');
  };
  const directCardsHTML = (() => {
    const parts = []; let last = '';
    for (const it of shown) {
      const b = bucketOf(it);
      if (b !== last) { parts.push(`<div class="fx-divider"><span>${esc(b)}</span></div>`); last = b; }
      parts.push(itemHTML(it));
    }
    return parts.join('');
  })();
  const realmNew = realmItems.reduce((n, it) => n + (it.type === 'post' && it.post && isPostNew(it.post, user) ? 1 : 0), 0);
  const realmOpen = (state.realmOpenFor === user.name && state.realmOpen != null) ? !!state.realmOpen : realmItems.length <= 3;
  const realmLabel = (leader && scope === 'mine') || scope === 'all' ? 'Across the portfolio' : 'Also in your scope';
  const realmHTML = realmItems.length ? `<details class="fx-realm" id="fxRealm" ${realmOpen ? 'open' : ''}>
      <summary>
        <span class="fx-realm-title"><b>More in your realm</b><span class="fx-realm-count">${realmItems.length}</span></span>
        <span class="fx-realm-sub">${esc(realmLabel)} — ${realmNew ? realmNew + ' new · ' : ''}headlines first, open only what matters</span>
        <span class="fx-realm-act" aria-hidden="true"></span>
      </summary>
      <div class="fx-realm-list">${realmRowsHTML()}</div>
    </details>` : '';
  const moreBtn = olderCount > 0 ? `<button type="button" class="fx-more" id="feedMore">Show ${Math.min(limit, olderCount)} older update${Math.min(limit, olderCount) === 1 ? '' : 's'}</button>` : '';
  const forYouSub = filter !== 'all' ? 'In this filter' : 'Your posts, your work, comments and @mentions';
  const forYouEmpty = `<p class="fx-sec-empty">Nothing directly on you${filter !== 'all' ? ' in this filter' : ' yet'} — posts by you, your initiatives, comments and @mentions land here.${realmItems.length ? ' New in your realm is folded just below.' : ''}</p>`;
  const streamHTML = realmItems.length
    ? `<section class="fx-foryou" aria-label="For you"><div class="fx-sec-head"><h2>For you</h2><span>${esc(forYouSub)}</span></div>${directCardsHTML || forYouEmpty}${moreBtn}</section>${realmHTML}`
    : `${directCardsHTML}${moreBtn}`;
  const emptyMsg = filter !== 'all' ? `No ${(FEED_TAXONOMY[filter] || filter).toLowerCase()} updates in this scope right now. Try All, or switch scope above.` : scope === 'mine' ? 'Nothing in your feed yet — follow the initiatives you care about, or switch scope above.' : scope === 'following' ? 'You are not following any initiatives yet. Open any initiative and choose Follow.' : 'Nothing here yet.';

  const html = `<div class="view view-enter feed-view fx-feed">
    <header class="fx-head">
      <div class="fx-head-main">
        <h1>${esc(heading)}</h1>
        <p>${esc(intro)}</p>
      </div>
      ${scopeBtns}
    </header>
    <div class="fx-toolbar">
      <div class="fx-chips" role="group" aria-label="Filter the feed by type">${chips}</div>
      <div class="fx-saved-wrap">${savedViewsHTML('feed')}</div>
    </div>
    ${updateRoundHTML()}
    <div class="feed-grid fx-grid">
      <div class="stream fx-stream">
        ${needsHTML}
        ${areaHTML}
        ${newBar}
        ${streamHTML || `<div class="fx-empty"><p>${esc(emptyMsg)}</p></div>`}
      </div>
      <aside class="feed-rail fx-rail">
        <section class="rail-block">
          <h2 class="rail-title">Following</h2>
          <div class="follow-list">${railFollows}</div>
        </section>
        ${accessRailHTML}
        ${playCard}
        <section class="rail-block rail-note"><p class="plan-hint">Demo data: updates, applause counts and relative times are illustrative; names are invented. Posts only happen when something changed.</p></section>
      </aside>
    </div>
  </div>`;
  const main = $('#main'); main.innerHTML = html; window.scrollTo(0, 0);
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  document.querySelectorAll('[data-ff]').forEach(b => b.addEventListener('click', () => { state.feedFilter = b.dataset.ff; state.feedLimit = 8; state.realmOpen = null; state.realmOpenFor = null; renderFeed(); }));
  document.querySelectorAll('[data-feedscope]').forEach(b => b.addEventListener('click', () => { state.feedScope = b.dataset.feedscope; persist(); state.feedLimit = 8; state.realmOpen = null; state.realmOpenFor = null; renderFeed(); }));
  const realmDet = $('#fxRealm'); if (realmDet) realmDet.addEventListener('toggle', () => { state.realmOpenFor = user.name; state.realmOpen = realmDet.open; });
  main.querySelectorAll('.fx-realm-row[data-row-seen]').forEach(r => r.addEventListener('click', (ev) => { if (ev.target.closest('button[data-seen-post]')) return; markPostsSeen(user, [r.dataset.rowSeen]); }));
  const msb = $('#markSeenBtn'); if (msb) msb.addEventListener('click', () => { markPostsSeen(user, unseenIds); renderFeed(); toast('Marked ' + unseenIds.length + ' update' + (unseenIds.length === 1 ? '' : 's') + ' as read'); });
  const more = $('#feedMore'); if (more) more.addEventListener('click', () => { state.feedLimit = limit + 8; renderFeed(); });
  document.querySelectorAll('[data-clap]').forEach(b => b.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const id = b.dataset.clap; const was = !!state.applause[id];
    if (was) delete state.applause[id]; else state.applause[id] = true;
    persist();
    b.classList.toggle('is-on', !was); b.setAttribute('aria-pressed', String(!was));
    const base = parseInt(b.dataset.base || '0', 10); const lbl = b.querySelector('.clap-lbl'); if (lbl) lbl.textContent = 'Applaud · ' + (base + (!was ? 1 : 0));
    if (!was) {
      b.classList.remove('clap-burst'); void b.offsetWidth; b.classList.add('clap-burst');
      const fx = document.createElement('span'); fx.className = 'clap-fx'; fx.setAttribute('aria-hidden', 'true'); fx.textContent = '👏 +1';
      b.appendChild(fx); setTimeout(() => fx.remove(), 900); setTimeout(() => b.classList.remove('clap-burst'), 650);
    }
    toast(was ? 'Applause removed' : 'Applaused — the team sees it');
  }));
  document.querySelectorAll('[data-note-open]').forEach(b => b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); openNote(b.dataset.noteOpen); }));
  document.querySelectorAll('[data-note-dismiss]').forEach(b => b.addEventListener('click', async (ev) => { ev.preventDefault(); ev.stopPropagation(); await markNoteRead(b.dataset.noteDismiss); renderFeed(); toast('Marked as read'); }));
  main.querySelectorAll('.new-pill-btn[data-seen-post]').forEach(b => b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); markPostsSeen(user, [b.dataset.seenPost]); renderFeed(); toast('Marked as read'); }));
  main.querySelectorAll('.fcard.is-new').forEach(card => {
    card.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-seen-post]')) return;
      if (ev.target.closest('form, input, textarea, select, a, button')) return;
      const pid = card.id && card.id.indexOf('post-') === 0 ? card.id.slice(5) : '';
      if (!pid) return;
      markPostsSeen(user, [pid]);
      card.classList.remove('is-new');
      const np = card.querySelector('[data-seen-post]'); if (np) np.remove();
    });
  });
  wireCommentForms(main);
  applyPostFocus(main);
}


// ============================================================
// INITIATIVE DETAIL
// ============================================================
function openTasksOf(init) {
  const out = [];
  (init.projects || []).forEach(pr => (pr.tasks || []).forEach(t => { if (t.state !== 'Completed') out.push({ pid: pr.id, pname: pr.name, name: t.name, due: t.end, index: out.length }); }));
  return out;
}
function capturePfDraft() {
  const d = {};
  document.querySelectorAll('#pfFields [id]').forEach(el => { d[el.id] = (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value; });
  return d;
}
function pfFieldsFor(init, types, level, projectId, draft) {
  const pr = level === 'project' ? (init.projects || []).find(p => p.id === projectId) : null;
  const allowed = level === 'project' ? types.filter(t => t !== 'result') : types;
  if (!allowed.length) return '<p class="pf-hint">Nothing ticked yet — tick what changed. If nothing changed, don’t post.</p>';
  const d = draft || {}; const v = (id, dflt) => d[id] !== undefined ? d[id] : dflt;
  const out = [];
  const dirPeople = directory().filter(p => p.level !== 'pmo').sort((a, b) => a.name.localeCompare(b.name));
  if (allowed.includes('status')) {
    if (level === 'project') {
      out.push(`<div class="pf-box" data-for="status"><div class="pf-box-title">Project status change${pr ? ' · ' + esc(pr.name) : ''}</div>${pr ? `<div class="pf-grid2"><div class="pf-row"><label for="pfProjStatus">Project status <span class="pf-was">was ${esc(pr.status)}</span></label><select id="pfProjStatus">${['On Track', 'At Risk', 'Blocked', 'Complete', 'Not Started'].map(x => `<option ${x === v('pfProjStatus', pr.status) ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="pf-row"><label for="pfProjPct">Percent complete <span class="pf-was">was ${pr.percent}%</span></label><input id="pfProjPct" type="number" min="0" max="100" value="${esc(v('pfProjPct', pr.percent))}"></div></div>` : '<p class="pf-hint">Pick a project first.</p>'}</div>`);
    } else {
      const cur = init.reportedHealth || 'Pending';
      out.push(`<div class="pf-box" data-for="status"><div class="pf-box-title">Status change</div><div class="pf-row"><label for="pfStatus">Reported health now <span class="pf-was">was ${esc(cur)}</span></label><select id="pfStatus">${['Green', 'Yellow', 'Red', 'Pending'].map(x => `<option ${x === v('pfStatus', cur) ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>`);
    }
  }
  if (allowed.includes('result')) {
    const res = (init.results || []).filter(r => flavorOn(r.flavor) && r.driver && r.driver.live);
    if (!res.length) out.push(`<div class="pf-box" data-for="result"><div class="pf-box-title">Result moved</div><p class="pf-hint">No live results yet on this initiative — results are measured once their driver task is live.</p></div>`);
    else {
      const selId = v('pfResult', res[0].id); const cur = res.find(r => r.id === selId) || res[0];
      out.push(`<div class="pf-box" data-for="result"><div class="pf-box-title">Result moved</div><div class="pf-grid2"><div class="pf-row"><label for="pfResult">Which result</label><select id="pfResult">${res.map(r => `<option value="${esc(r.id)}" ${r.id === cur.id ? 'selected' : ''}>${esc(r.label)} — now ${esc(L.fmtValue(r))} (target ${esc(L.fmtValue(r, r.target))})</option>`).join('')}</select></div><div class="pf-row"><label for="pfValue">New value</label><input id="pfValue" type="number" step="any" value="${esc(v('pfValue', cur.current))}"></div></div></div>`);
    }
  }
  if (allowed.includes('blocker')) {
    const blocksOpts = [['', 'Whole initiative']].concat((init.projects || []).map(p => [`proj|${p.id}|${p.name}`, 'Project: ' + p.name])).concat((init.projects || []).flatMap(p => (p.tasks || []).map(t => [`task|${p.id}|${t.name}`, p.name + ' · ' + t.name])));
    const defBlock = level === 'project' && pr ? `proj|${pr.id}|${pr.name}` : '';
    const defOwner = v('pfBlockerOwner', currentUser().name);
    out.push(`<div class="pf-box" data-for="blocker"><div class="pf-box-title">Blocker / help needed</div>
      <div class="pf-row"><label for="pfBlocker">What is stuck</label><input id="pfBlocker" maxlength="120" value="${esc(v('pfBlocker', ''))}" placeholder="e.g. Two hires not approved yet"></div>
      <div class="pf-grid2">
        <div class="pf-row"><label for="pfBlockerOwner">Who can unblock it — owner</label><select id="pfBlockerOwner" data-searchable data-search-placeholder="Search people…">${dirPeople.map(p => `<option value="${esc(p.name)}" ${p.name === defOwner ? 'selected' : ''}>${esc(p.name)} — ${esc(p.title || '')}</option>`).join('')}</select></div>
        <div class="pf-row"><label for="pfBlocks">What it holds up</label><select id="pfBlocks">${blocksOpts.map(([val, label]) => `<option value="${esc(val)}" ${val === v('pfBlocks', defBlock) ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></div>
        <div class="pf-row"><label for="pfDays">Adds days to the forecast</label><input id="pfDays" type="number" min="1" max="60" value="${esc(v('pfDays', 10))}"></div>
        <label class="chk pf-chk"><input type="checkbox" id="pfPrivate" ${v('pfPrivate', false) ? 'checked' : ''}><span><b>Private</b><em>Details visible only to the owner and PMO</em></span></label>
      </div></div>`);
  }
  if (allowed.includes('milestone')) {
    const tasks = openTasksOf(init).filter(t => level !== 'project' || !pr || t.pid === pr.id);
    if (!tasks.length) out.push(`<div class="pf-box" data-for="milestone"><div class="pf-box-title">Milestone completed</div><p class="pf-hint">${level === 'project' ? 'This project has no open milestones.' : 'No open milestones on this initiative.'}</p></div>`);
    else out.push(`<div class="pf-box" data-for="milestone"><div class="pf-box-title">Milestone completed</div><div class="pf-row"><label for="pfTask">Milestone</label><select id="pfTask">${tasks.map(t => { const val = `${t.pid}|${t.name}`; return `<option value="${esc(val)}" ${val === v('pfTask', '') ? 'selected' : ''}>${esc(t.pname)} · ${esc(t.name)} (due ${esc(L.fmtDate(t.due))})</option>`; }).join('')}</select></div></div>`);
  }
  if (allowed.includes('decision')) {
    out.push(`<div class="pf-box" data-for="decision"><div class="pf-box-title">Needs a decision</div><div class="pf-row"><label for="pfAsk">The ask</label><textarea id="pfAsk" rows="2" maxlength="300" placeholder="One sentence: the decision needed and why.">${esc(v('pfAsk', ''))}</textarea></div><div class="pf-row"><label for="pfAskTo">Who decides?</label>${deciderSelectHTML('pfAskTo', init, v('pfAskTo', 'unknown'), false)}</div><p class="pf-hint">Pick whoever can actually make this call — a director or manager is fine. Not sure? Keep <b>unknown</b> and PMO routes it (or takes it up the line). Only asks an executive decides go on the brief's decision slide.</p></div>`);
  }
  return out.join('');
}
function tagPickerHTML(prefix, selected) {
  const sel = Array.isArray(selected) ? selected : [];
  const me = currentUser().name;
  const people = directory().filter(p => p.name !== me).sort((a, b) => a.name.localeCompare(b.name));
  return `<details class="tag-box"><summary>${sel.length ? 'Tagged: ' + esc(sel.map(n => '@' + n).join(', ')) : 'Tag people (optional)'}</summary>
    <input type="search" class="tag-search" placeholder="Filter people by name, title or department…" aria-label="Filter people to tag">
    <div class="tag-opts">${people.map(p => `<label class="tag-opt" data-name="${esc((p.name + ' ' + (p.title || '') + ' ' + (p.department || '')).toLowerCase())}"><input type="checkbox" name="${prefix}tag" value="${esc(p.name)}" ${sel.includes(p.name) ? 'checked' : ''}><span><b>${esc(p.name)}</b><em>${esc(p.title || '')}${p.department ? ' · ' + esc(p.department) : ''}</em></span></label>`).join('')}</div>
  </details>`;
}
function wireTagSearch(root) {
  (root || document).querySelectorAll('.tag-search').forEach(inp => inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase(); const box = inp.closest('.tag-box'); const list = box ? box.querySelector('.tag-opts') : null; if (!list) return;
    list.querySelectorAll('.tag-opt').forEach(o => { o.hidden = !!q && !(o.dataset.name || '').includes(q); });
  }));
}
function canManagePost(p) {
  if (!p) return false;
  const u = currentUser();
  return (p.actor === u.name && can('update.editOwn')) || can('update.editAny');
}
function canManageComment(c) {
  if (!c) return false;
  const u = currentUser();
  return (c.actor === u.name && can('comment.deleteOwn')) || can('comment.deleteAny');
}
function applyPostFocus(root) {
  const id = state.focusPost; const cid = state.focusComment;
  if (!id) return;
  state.focusPost = null; state.focusComment = null;
  const scope = root || document;
  const el = document.getElementById('post-' + id) || scope.querySelector('.latest-card.is-hi');
  if (el && !cid) { try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch { /* ignore */ } }
  if (cid) {
    const findC = () => [...scope.querySelectorAll('[data-comment-id]')].find(x => x.dataset.commentId === cid);
    const mark = (scroll) => { const cel = findC(); if (!cel) return false; cel.classList.add('is-hi-comment'); if (scroll) { try { cel.scrollIntoView({ behavior: 'auto', block: 'center' }); } catch { /* ignore */ } } return true; };
    if (!mark(false)) { let tries = 0; const t = setInterval(() => { tries++; if (mark(true) || tries > 15) clearInterval(t); }, 120); }
    else setTimeout(() => { const cel = findC(); if (cel) { try { cel.scrollIntoView({ behavior: 'auto', block: 'center' }); } catch { /* ignore */ } } }, 180);
  }
}
function openPostFromNotification(postId, initId) {
  const u = currentUser(); state.tagSeen = state.tagSeen || {};
  const arr = (state.tagSeen[u.name] || []).slice();
  if (!arr.includes(postId)) { arr.push(postId); state.tagSeen[u.name] = arr; persist(); }
  state.focusPost = postId; state.highlightPost = postId;
  const target = initId ? '#/initiative/' + initId : '#/feed';
  if ((location.hash || '#/') === target) refreshCurrentView(); else location.hash = target;
}
function openEditPostSheet(postId) {
  const p = (state.posts || []).find(x => x.id === postId); if (!p) return;
  if (!canManagePost(p)) { toast('Only the author or PMO can edit this post'); return; }
  const isNarrative = typeof p.narrative === 'string';
  const changes = postChanges(p);
  const html = `<form id="editPostForm" class="post-form">
    ${isNarrative ? `<div class="pf-row"><label for="epNarrative">Narrative</label><textarea id="epNarrative" rows="10" class="adm-textarea">${esc(p.narrative)}</textarea></div>` : changes.map((c, i) => { const m = postTypeMeta(c.type); return `<div class="pf-row"><label for="epChg${i}">${esc(m.label)}</label><input id="epChg${i}" maxlength="260" value="${esc(c.summary || '')}"></div>`; }).join('')}
    <div class="field-row"><div class="field"><label for="epNote">Note / one-liner</label><input id="epNote" maxlength="180" value="${esc(p.note || '')}"></div><div class="field"><label for="epVis">Who sees it</label><select id="epVis">${[['workspace', 'Everyone in the workspace'], ['team', 'Initiative team & followers'], ['exec', 'Executives only — private']].map(([v, l]) => `<option value="${v}" ${(p.visibility || 'workspace') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    ${tagPickerHTML('ep', p.tags || [])}
    <div class="pf-actions"><button type="submit" class="btn small primary">Save changes</button><button type="button" class="btn small ghost" id="epCancel">Cancel</button></div>
    <p class="plan-hint">Editing changes the text of the update only — the underlying portfolio figures stay as recorded.</p>
  </form>`;
  openSheet('Edit post', html);
  wireTagSearch($('#sheetCard'));
  const cancel = $('#epCancel'); if (cancel) cancel.addEventListener('click', closeSheet);
  const f = $('#editPostForm'); if (!f) return;
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const note = $('#epNote').value.trim(); const vis = $('#epVis').value;
    const tags = [...f.querySelectorAll('input[name="eptag"]:checked')].map(x => x.value);
    const next = { note, visibility: vis, tags, editedAt: asOf() };
    if (isNarrative) next.narrative = $('#epNarrative').value.trim();
    else { const ch = changes.map((c, i) => ({ ...c, summary: (((document.getElementById('epChg' + i) || {}).value) || '').trim() || c.summary })); next.changes = ch; next.summary = ch.map(c => c.summary).join(' · '); }
    if (SERVER.on) {
      if (!SERVER.user) { toast('Sign in to edit updates'); return; }
      const body = { note, visibility: vis, tags, editedAt: next.editedAt };
      if ('narrative' in next) body.narrative = next.narrative; else { body.changes = next.changes; body.summary = next.summary; }
      const r = await apiReq('PATCH', './api/posts/' + encodeURIComponent(p.id), body);
      if (!r.ok) { serverError(r, 'Could not save the edit'); return; }
      if (r.data.post) Object.assign(next, r.data.post);
    }
    Object.assign(p, next);
    savePortfolioData(); closeSheet(); state.highlightPost = p.id;
    if (state.view === 'feed') renderFeed(); else if (state.view === 'detail') renderDetail(); else refreshCurrentView();
    toast('Post updated');
  });
}
function deletePost(postId) {
  const idx = (state.posts || []).findIndex(x => x.id === postId); if (idx < 0) return;
  const p = state.posts[idx]; if (!canManagePost(p)) { toast('Only the author or an admin can delete this post'); return; }
  const finish = (restored) => {
    if (restored) { state.posts.splice(Math.min(idx, state.posts.length), 0, p); toast('Post restored'); }
    savePortfolioData();
    if (state.view === 'feed') renderFeed(); else if (state.view === 'detail') renderDetail(); else refreshCurrentView();
  };
  if (SERVER.on) {
    if (!SERVER.user) { toast('Sign in to delete posts'); return; }
    apiReq('DELETE', './api/posts/' + encodeURIComponent(postId)).then(r => {
      if (!r.ok) { serverError(r, 'Could not delete that post'); return; }
      state.posts = state.posts.filter(x => x.id !== postId);
      finish(false);
      toast('Post deleted', () => {
        apiReq('POST', './api/posts', postPayload(p)).then(rr => {
          if (!rr.ok) { serverError(rr, 'Could not restore the post'); return; }
          finish(true);
        });
      });
    });
    return;
  }
  state.posts = state.posts.filter(x => x.id !== postId);
  finish(false);
  toast('Post deleted', () => finish(true));
}

function postFormHTML(init) {
  return `<form id="postForm" class="post-form">
      <div class="pf-level">
        <label for="pfLevel">Update is for</label>
        <select id="pfLevel"><option value="initiative">The whole initiative — ${esc(shorten(init.shortName, 34))}</option>${(init.projects || []).length ? '<option value="project">One project inside it</option>' : ''}</select>
        <span id="pfProjWrap" class="pf-proj" hidden><label for="pfProject">Project</label><select id="pfProject">${(init.projects || []).map(p => `<option value="${esc(p.id)}">${esc(shorten(p.name, 44))}</option>`).join('')}</select></span>
      </div>
      <div class="pf-prompt">What changed? <b>Tick one or more</b> — the fields for each appear below and become one update.</div>
      <div class="pf-types" role="group" aria-label="What changed">
        ${[['status', 'Status changed'], ['result', 'Result moved'], ['blocker', 'Blocker / help needed'], ['milestone', 'Milestone completed'], ['decision', 'Needs a decision']].map(([v, l]) => `<label class="pf-type" data-ptype="${v}"><input type="checkbox" name="pftype" value="${v}"><span>${l}</span></label>`).join('')}
      </div>
      <div id="pfFields" class="pf-fields"><p class="pf-hint">Nothing ticked yet — tick what changed. If nothing changed, don’t post.</p></div>
      ${tagPickerHTML('pf')}
      <div class="field-row">
        <div class="field"><label for="pfNote">Add a sentence (optional)</label><input id="pfNote" maxlength="180" placeholder="Context worth knowing — not required"></div>
        <div class="field"><label for="pfVis">Who sees this post</label><select id="pfVis"><option value="workspace">Everyone in the workspace</option><option value="team">Initiative team &amp; followers</option><option value="exec">Executives only — private</option></select></div>
      </div>
      <div class="pf-actions"><button type="submit" class="btn small primary">Post update</button><button type="button" class="btn small ghost" id="pfNothing">Nothing changed — don't post</button></div>
      <p class="plan-hint">A post is a recorded change, not a diary entry. Choose the level (whole initiative or one project), tick every change that applies, and Helm writes one update. “Executives only” stays private to the exec team (PMO maintains visibility).</p>
    </form>`;
}
function visiblePostsFor(init) {
  const u = currentUser();
  return (state.posts || []).filter(p => p.initId === init.id && visiblePost(p, u));
}
function postChangesListHTML(p) {
  return `<ul class="chg-list">${postChanges(p).map(c => { const m = postTypeMeta(c.type); return `<li><span class="chg-type chg-${esc(c.type)}">${esc(m.label)}</span><span>${esc(c.summary || '')}</span></li>`; }).join('')}</ul>`;
}
function postListHTML(init) {
  const posts = visiblePostsFor(init);
  if (!posts.length) return '<p class="q-meta post-empty">No updates posted on this initiative yet. The latest status, result, blocker or project update will appear here and on the feed of everyone involved.</p>';
  return posts.map(p => {
    const vis = p.visibility === 'exec' ? '<span class="vis-tag vis-exec">Executives only</span>' : p.visibility === 'team' ? '<span class="vis-tag">Team &amp; followers</span>' : '';
    const lvl = p.level === 'project' ? `<span class="ip-level">Project${p.projectId ? ' · ' + esc(((init.projects || []).find(x => x.id === p.projectId) || {}).name || '') : ''}</span>` : p.kind === 'rollup' ? '<span class="ip-level">Roll-up</span>' : '';
    const adminActs = canManagePost(p) ? `<span class="ip-actions"><button type="button" class="linkish" data-edit-post="${esc(p.id)}">Edit</button><button type="button" class="linkish" data-del-post="${esc(p.id)}">Delete</button></span>` : '';
    const tagsLine = (p.tags && p.tags.length) ? `<div class="fc-tags">Tagged: ${p.tags.map(n => '@' + esc(n)).join(' · ')}</div>` : '';
    return `<div class="init-post${state.highlightPost === p.id ? ' is-hi' : ''}" id="post-${esc(p.id)}"><div class="ip-head">${lvl}<b>${canViewDirectory() ? `<button type="button" class="person-link" data-person="${esc(p.actor || '')}">${esc(p.actor || 'Someone')}</button>` : esc(p.actor || 'Someone')}</b><span class="ip-meta">${esc(p.actorRole || '')}${p.at ? ' · ' + esc(L.fmtDate(p.at)) : ''}${p.editedAt ? ' · edited' : ''}</span>${vis}${isPostNew(p, currentUser()) ? '<span class="new-pill">New</span>' : ''}${adminActs}</div>${p.narrative ? '' : `<p class="ip-summary">${esc(p.summary || '')}</p>`}${postBodyHTML(p)}${p.note ? `<p class="ip-note">${esc(p.note)}</p>` : ''}${tagsLine}${commentBlockHTML(p.id)}</div>`;
  }).join('');
}
function rollupCandidates(init) {
  const rolled = new Set();
  for (const p of (state.posts || [])) if (p.initId === init.id && p.kind === 'rollup' && Array.isArray(p.rolls)) p.rolls.forEach(id => rolled.add(id));
  return (state.posts || []).filter(p => p.initId === init.id && p.level === 'project' && !rolled.has(p.id));
}
function rollupSectionHTML(init) {
  const cands = rollupCandidates(init);
  if (!cands.length) return '';
  return `<details class="rollup-box"><summary>Roll up project updates into one initiative update (${cands.length})</summary>
    <p class="plan-hint">Tick the project updates to consolidate. They stay on their projects; this posts one initiative-level update on top.</p>
    ${cands.map(p => `<label class="chk"><input type="checkbox" name="rollupPick" value="${esc(p.id)}"><span><b>${esc(postScopeLabel(p).replace('Project · ', ''))}</b><em>${esc((postChanges(p).map(c => c.summary).join(' · ') || p.summary || '').slice(0, 170))}</em></span></label>`).join('')}
    <div class="pf-actions"><input id="rollupNote" class="rollup-note" maxlength="180" placeholder="One-line summary (optional)"><button type="button" class="btn small primary" id="rollupPost">Create initiative update</button></div>
  </details>`;
}
function wirePostForm(init, saveData, rerender) {
  const form = $('#postForm');
  let draft = {};
  const levelNow = () => form && $('#pfLevel') ? $('#pfLevel').value : 'initiative';
  const projNow = () => { const p = form && $('#pfProject') ? $('#pfProject').value : ''; return p || ((init.projects || [])[0] || {}).id || ''; };
  const typeNow = () => form ? [...form.querySelectorAll('input[name="pftype"]:checked')].map(x => x.value) : [];
  const syncResultVisible = () => {
    if (!form) return; const lab = form.querySelector('.pf-type[data-ptype="result"]'); const c = form.querySelector('input[name="pftype"][value="result"]');
    if (lab) lab.hidden = levelNow() === 'project';
    if (c && levelNow() === 'project') { c.checked = false; }
  };
  const redraw = (keepDraft) => {
    if (!form) return;
    syncResultVisible();
    const wrap = $('#pfProjWrap'); if (wrap) wrap.hidden = levelNow() !== 'project';
    const f = $('#pfFields'); if (f) { f.innerHTML = pfFieldsFor(init, typeNow(), levelNow(), projNow(), keepDraft ? draft : {}); wireSearchableSelects(f); }
  };
  if (form) {
    wireTagSearch(form);
    form.querySelectorAll('input[name="pftype"]').forEach(r => r.addEventListener('change', () => { draft = { ...capturePfDraft(), ...draft }; redraw(true); }));
    const lvl = $('#pfLevel'); if (lvl) lvl.addEventListener('change', () => { draft = capturePfDraft(); redraw(true); });
    const prj = $('#pfProject'); if (prj) prj.addEventListener('change', () => { draft = capturePfDraft(); redraw(true); });
    const resSel = document.querySelector('#pfFields #pfResult');
    const nothing = $('#pfNothing'); if (nothing) nothing.addEventListener('click', () => { form.reset(); draft = {}; redraw(false); toast('No update posted — nothing changed'); });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (SERVER.on && (!SERVER.user || !canPostFor(init))) { toast(!SERVER.user ? 'Sign in to post an update' : 'Your role cannot post updates on this initiative'); return; }
      const types = typeNow(); const level = levelNow(); const projectId = level === 'project' ? projNow() : null;
      const pr = projectId ? (init.projects || []).find(p => p.id === projectId) : null;
      if (!types.length) { toast('Tick what changed first — or choose “Nothing changed”'); return; }
      const u = currentUser();
      const noteEl = $('#pfNote'); const note = noteEl ? noteEl.value.trim() : '';
      const visibility = $('#pfVis') ? $('#pfVis').value : 'workspace';
      const tags = [...form.querySelectorAll('input[name="pftag"]:checked')].map(x => x.value);
      const changes = []; let blocked = '';
      const add = (type, summary, extra) => changes.push({ type, summary, ...(extra || {}) });
      if (types.includes('status')) {
        if (level === 'project') {
          if (!pr) blocked = 'Pick a project first';
          else {
            const to = $('#pfProjStatus') ? $('#pfProjStatus').value : pr.status;
            const pct = Math.max(0, Math.min(100, parseInt($('#pfProjPct') ? $('#pfProjPct').value : pr.percent, 10) || 0));
            const stChg = to !== pr.status, pcChg = pct !== pr.percent;
            if (stChg || pcChg) { const bits = []; if (stChg) bits.push(`from ${pr.status} to ${to}`); if (pcChg) bits.push(`percent complete from ${pr.percent}% to ${pct}%`); pr.status = to; pr.percent = pct; add('status', `${pr.name}: ${bits.join(', ')}`, { projectId: pr.id, from: stChg ? undefined : to, to }); }
          }
        } else {
          const from = init.reportedHealth || 'Pending'; const to = $('#pfStatus') ? $('#pfStatus').value : from;
          if (to !== from) { init.reportedHealth = to; add('status', `Reported health moved from ${from} to ${to}`, { from, to }); }
        }
      }
      if (types.includes('result') && level !== 'project') {
        const r = (init.results || []).find(x => x.id === ($('#pfResult') ? $('#pfResult').value : ''));
        const v = parseFloat($('#pfValue') ? $('#pfValue').value : '');
        if (r && !isNaN(v) && v !== r.current) { const before = L.fmtValue(r); const after = L.fmtValue({ ...r, current: v }); r.current = v; state.resultOverrides[r.id] = v; add('result', `${r.label} moved from ${before} to ${after}`, { resultId: r.id, from: r.current, to: v }); }
      }
      if (types.includes('blocker')) {
        const title = $('#pfBlocker') ? $('#pfBlocker').value.trim() : '';
        if (!title) blocked = 'Say what is stuck in the blocker';
        else {
          const owner = $('#pfBlockerOwner') ? $('#pfBlockerOwner').value : u.name;
          const bv = $('#pfBlocks') ? $('#pfBlocks').value : '';
          let blocks = null; let blocksLabel = 'the whole initiative';
          if (bv) {
            const seg = bv.split('|'); const kind = seg[0]; const pid = seg[1]; const nm = seg.slice(2).join('|');
            const bpr = (init.projects || []).find(p => p.id === pid);
            if (kind === 'proj' && bpr) { blocks = { projectId: bpr.id, projectName: bpr.name, taskName: '' }; blocksLabel = bpr.name; }
            else if (kind === 'task' && bpr) { blocks = { projectId: bpr.id, projectName: bpr.name, taskName: nm }; blocksLabel = bpr.name + ' · ' + nm; }
          }
          const days = Math.max(1, Math.min(60, parseInt(($('#pfDays') && $('#pfDays').value) || '10', 10) || 10));
          const isPrivate = !!($('#pfPrivate') && $('#pfPrivate').checked);
          init.blockers = init.blockers || [];
          const b = { id: init.id + '-b' + Date.now().toString(36), title, owner, openedOn: asOf(), resolvedOn: null, decidedOn: null, decidedBy: '', waitingOn: owner, estimateImpactDays: days, blocks, blocksLabel, private: isPrivate };
          init.blockers.push(b); if (!init.why) init.why = title;
          add('blocker', `Blocker raised: ${title} — owner who can unblock: ${owner}${blocksLabel && blocks ? ' · blocks ' + blocksLabel : ''}`, { blockerId: b.id, owner, blocks });
        }
      }
      if (types.includes('milestone')) {
        const tv = $('#pfTask') ? $('#pfTask').value : '';
        const idx = tv.indexOf('|'); const pid = idx > 0 ? tv.slice(0, idx) : ''; const nm = idx > 0 ? tv.slice(idx + 1) : '';
        const opr = (init.projects || []).find(p => p.id === pid); const task = opr && (opr.tasks || []).find(x => x.name === nm);
        if (task) { task.state = 'Completed'; const m = (init.milestones || []).find(x => x.project === opr.name && x.name === nm); if (m) m.state = 'Completed'; add('milestone', `Milestone complete: ${nm}${level === 'project' ? ' (' + opr.name + ')' : ''}`, { projectId: opr.id, task: nm }); }
      }
      if (types.includes('decision')) {
        const ask = $('#pfAsk') ? $('#pfAsk').value.trim() : '';
        if (!ask) blocked = 'Write the ask in one sentence';
        else {
          const prev = state.plans[init.id] || {};
          const askTo = $('#pfAskTo') ? $('#pfAskTo').value : 'unknown';
          state.plans[init.id] = { ...prev, escalate: true, ask, askTo, decision: prev.decision && prev.decision.choice === 'more_info' ? prev.decision : undefined };
          add('decision', `Decision needed${askTo && askTo !== 'unknown' ? ' — ' + askTo + ' decides' : ' — who decides is unknown (PMO to route)'}: ${ask}`, { ask, askTo });
        }
      }
      if (blocked) { toast(blocked); return; }
      if (!changes.length) { toast('Nothing actually changed — no update posted'); return; }
      const summary = changes.map(c => c.summary).join(' · ');
      const post = {
        id: 'post-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
        initId: init.id, projectId, level, type: changes.length === 1 ? changes[0].type : 'update', changes, summary, note,
        actor: u.name, actorRole: u.title || u.role || u.level, actorLevel: u.level, at: asOf(), visibility, tags,
      };
      state.posts.unshift(post);
      if (!SERVER.on && Array.isArray(post.tags)) { for (const nm of post.tags) { if (nm === u.name) continue; createLocalNotification(nm, 'tag', post.initId, post.projectId, u.name + ' tagged you in an update on ' + init.shortName + ': ' + summary.slice(0, 120), u.name, { postId: post.id }); } }
      state.focusPost = post.id; state.highlightPost = post.id;
      saveData(); rerender();
      if (SERVER.on) syncPostCreate(post, () => { saveData(); rerender(); });
      toast('Posted — ' + summary.slice(0, 90) + (summary.length > 90 ? '…' : ''), () => { state.posts = state.posts.filter(x => x.id !== post.id); saveData(); rerender(); if (SERVER.on) apiReq('DELETE', './api/posts/' + encodeURIComponent(post.id)).then(r => { if (!r.ok) { serverError(r, 'Undo failed'); refreshCurrentView(); } }); toast('Post removed'); });
    });
  }
  // roll-up of project updates into one initiative update
  const rb = $('#rollupPost');
  if (rb) rb.addEventListener('click', () => {
    if (SERVER.on && (!SERVER.user || !canPostFor(init))) { toast(!SERVER.user ? 'Sign in to post a roll-up' : 'Your role cannot post roll-ups here'); return; }
    const picks = [...document.querySelectorAll('input[name="rollupPick"]:checked')].map(x => x.value);
    if (!picks.length) { toast('Tick at least one project update to roll up'); return; }
    const chosen = picks.map(id => (state.posts || []).find(p => p.id === id)).filter(Boolean);
    const changes = [];
    for (const p of chosen) { const prShort = ((p.projectName || ((init.projects || []).find(x => x.id === p.projectId) || {}).name || 'Project').split(':')[0] || 'Project').trim(); for (const c of postChanges(p)) changes.push({ type: c.type, summary: (c.summary || '').toLowerCase().startsWith(prShort.toLowerCase()) ? c.summary : `${prShort}: ${c.summary}` }); }
    const u = currentUser(); const noteEl = $('#rollupNote');
    const post = {
      id: 'post-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
      initId: init.id, level: 'initiative', kind: 'rollup', type: 'rollup', changes,
      summary: `Roll-up: ${changes.length} project change${changes.length === 1 ? '' : 's'} consolidated`, note: noteEl ? noteEl.value.trim() : '',
      actor: u.name, actorRole: u.title || u.role || u.level, actorLevel: u.level, at: asOf(), visibility: 'workspace', rolls: picks,
    };
    state.posts.unshift(post);
    saveData(); rerender();
    if (SERVER.on) syncPostCreate(post, () => { saveData(); rerender(); });
    toast('Roll-up posted — one initiative update from ' + picks.length + ' project update' + (picks.length === 1 ? '' : 's'));
  });
  wireCommentForms($('#main'));
}

function whatIfHTML(init) {
  const ps = init.projects || [];
  if (ps.length < 2) return '';
  const opt = (p) => `<option value="${esc(p.id)}">${esc(shorten(p.name, 46))}</option>`;
  return `<div class="whatif" id="whatif">
    <h3 class="whatif-title">What-if: move shared capacity between projects</h3>
    <p class="plan-hint">If a shared resource is pulled from one project to another, see the impact on both before committing. Capacity is recent velocity (story points per week); nothing changes by running this simulation.</p>
    <div class="whatif-controls">
      <label>Take capacity from<select id="wiFrom">${ps.map(opt).join('')}</select></label>
      <label>Give it to<select id="wiTo">${ps.slice(1).concat(ps.slice(0, 1)).map(opt).join('')}</select></label>
      <label>Share moved (%)<input id="wiPct" type="number" min="5" max="90" step="5" value="25"></label>
    </div>
    <div id="wiOut" class="whatif-out"></div>
  </div>`;
}
function wireWhatIf(init) {
  const root = $('#whatif'); if (!root) return;
  const A = asOf();
  const render = () => {
    const sim = L.simulateShift(init, A, $('#wiFrom').value, $('#wiTo').value, +$('#wiPct').value);
    const out = $('#wiOut'); if (!out) return;
    if (!sim) { out.innerHTML = '<p class="q-meta">Pick two different projects.</p>'; return; }
    const fmt = (d) => d ? L.fmtDate(d) : '—';
    const delta = (n) => n == null ? '' : n === 0 ? '<span class="wi-same">no change</span>' : n > 0 ? `<span class="wi-late">${Math.round(n)} days later (+${Math.round(n / 7)}w)</span>` : `<span class="wi-early">${Math.abs(Math.round(n))} days earlier (−${Math.abs(Math.round(n / 7))}w)</span>`;
    const row = (label, s) => `<tr><td><b>${esc(label)}</b><div class="wi-name">${esc(shorten(s.name, 44))}${s.lead ? ' · ' + esc(s.lead) : ''}</div></td><td>${s.done}/${s.total} pts · ${s.donePct}%</td><td>${s.velocityBefore} → <b>${s.velocityAfter}</b> pts/wk</td><td>${fmt(s.before)} → <b>${fmt(s.after)}</b></td><td>${delta(s.deltaDays)}${s.vsPlanAfterDays != null ? `<div class="wi-plan">vs plan: ${s.vsPlanAfterDays === 0 ? 'on plan' : (s.vsPlanAfterDays > 0 ? '+' : '') + Math.round(s.vsPlanAfterDays / 7) + 'w'}</div>` : ''}</td></tr>`;
    out.innerHTML = `<table class="whatif-table"><thead><tr><th>Project</th><th>Progress</th><th>Capacity</th><th>Projected finish</th><th>Impact</th></tr></thead><tbody>${row('Gives up ' + sim.pct + '%', sim.from)}${row('Receives ' + sim.pct + '%', sim.to)}</tbody></table>${sim.lostToOther ? '<p class="plan-hint">The donor has no recent completed points to move yet — try another donor project.</p>' : ''}`;
  };
  ['wiFrom', 'wiTo', 'wiPct'].forEach(id => { const el = $('#' + id); if (el) el.addEventListener('input', render); });
  render();
}

function openSheet(title, html) {
  rememberOverlayFocus();
  const ov = $('#sheetOverlay'); if (!ov) return;
  const c = $('#sheetCard'); if (!c) return;
  c.innerHTML = `<div class="sheet-head"><b>${esc(title)}</b><button type="button" class="btn small ghost" id="sheetClose">Close</button></div>` + html;
  ov.hidden = false;
  wireSearchableSelects(c);
  const cl = $('#sheetClose'); if (cl) cl.addEventListener('click', closeSheet);
  const firstField = c.querySelector('input:not([type=hidden]):not(.combo-input), textarea, select:not(.select-hidden), button:not(#sheetClose)'); if (firstField) { try { firstField.focus(); } catch { /* ignore */ } }
}
function closeSheet() { const ov = $('#sheetOverlay'); if (ov) { const wasOpen = !ov.hidden; ov.hidden = true; const c = $('#sheetCard'); if (c) c.innerHTML = ''; if (wasOpen) restoreOverlayFocus(); } }
function narrativeHTML(text) {
  const lines = String(text || '').split(/\n/).map(l => l.trim()).filter(Boolean);
  return `<div class="narrative-body">${lines.map(l => {
    if (/^[•\-]\s?/.test(l)) return `<div class="nar-bullet">${esc(l.replace(/^[•\-]\s?/, ''))}</div>`;
    if (/:\s*$/.test(l) && l.length < 70) return `<div class="nar-head">${esc(l.replace(/:\s*$/, ''))}</div>`;
    return `<p class="nar-para">${esc(l)}</p>`;
  }).join('')}</div>`;
}
function postBodyHTML(p) {
  if (p && p.narrative) return narrativeHTML(p.narrative);
  return postChangesListHTML(p);
}

function initEditFormHTML(init) {
  return `<form id="initEditForm" class="edit-grid">
    <label>Owner<input name="owner" value="${esc(init.owner || '')}"></label>
    <label>ExCom sponsor<input name="sponsor" value="${esc(init.sponsor || '')}"></label>
    <label>Update delegate (can post updates)<select name="updateDelegate" data-searchable data-search-placeholder="Search people…"><option value="">— none: owner, project leads, granted editors &amp; Admin only —</option>${directory().filter(p => p.level !== 'pmo').sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="${esc(p.name)}" ${init.updateDelegate === p.name ? 'selected' : ''}>${esc(p.name)} — ${esc(p.title || '')}</option>`).join('')}</select></label>
    <label>Status<select name="status">${['In Execution', 'In Discovery', 'Complete', 'On Hold', 'Deferred'].map(x => `<option ${init.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <label>Reported health<select name="reportedHealth">${['Green', 'Yellow', 'Red', 'Pending'].map(x => `<option ${init.reportedHealth === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <label>ExCom approval<select name="approval">${['Approved', 'On hold'].map(x => `<option ${init.approval === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <label>Committed $M<input name="investment" type="number" step="0.1" value="${init.investment}"></label>
    <label>Approved by<select name="approvedBy">${['ExCom', 'Investment Committee', 'Portfolio Board', 'Steering Committee', 'Not yet approved'].map(x => `<option ${(init.approvedBy || 'ExCom') === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <label>Approved on<input name="approvedOn" type="date" value="${esc(init.approvedOn || '')}"></label>
    <label class="full">PMO narrative<textarea name="narrative" rows="3">${esc(init.narrative || '')}</textarea></label>
    <div class="full"><button type="submit" class="btn small primary">Save details</button></div>
  </form>`;
}
function openEditSheet(initId) {
  const init = initById(initId); if (!init) return;
  if (!canEditInitiative(init)) { toast('Only the initiative owner, program manager, someone granted edit, or an Admin can edit this initiative'); return; }
  openSheet('Edit initiative · ' + shorten(init.shortName, 36), initEditFormHTML(init));
  const f = $('#initEditForm'); if (!f) return;
  f.addEventListener('submit', (ev) => {
    ev.preventDefault(); const fd = new FormData(f);
    const beforeEdit = { owner: init.owner || '', sponsor: init.sponsor || '', status: init.status || '', reportedHealth: init.reportedHealth || '', approval: init.approval || '', investment: init.investment, narrative: init.narrative || '', updateDelegate: init.updateDelegate || '', approvedBy: init.approvedBy || '', approvedOn: init.approvedOn || '' };
    const nextStatus = String(fd.get('status'));
    const apply = () => {
      init.owner = String(fd.get('owner') || '').trim(); init.sponsor = String(fd.get('sponsor') || '').trim();
      init.status = nextStatus; init.reportedHealth = String(fd.get('reportedHealth')); init.approval = String(fd.get('approval'));
      const inv = parseFloat(String(fd.get('investment'))); if (!isNaN(inv)) init.investment = Math.round(inv * 10) / 10;
      init.narrative = String(fd.get('narrative') || '').trim();
      init.updateDelegate = String(fd.get('updateDelegate') || '');
      init.approvedBy = String(fd.get('approvedBy') || init.approvedBy || ''); init.approvedOn = String(fd.get('approvedOn') || init.approvedOn || '');
      return diffFields(beforeEdit, { owner: init.owner || '', sponsor: init.sponsor || '', status: init.status || '', reportedHealth: init.reportedHealth || '', approval: init.approval || '', investment: init.investment, narrative: init.narrative || '', updateDelegate: init.updateDelegate || '', approvedBy: init.approvedBy || '', approvedOn: init.approvedOn || '' }, { owner: 'owner', sponsor: 'sponsor', status: 'status', reportedHealth: 'reported health', approval: 'ExCom approval', investment: 'committed $M', narrative: 'narrative', updateDelegate: 'update delegate', approvedBy: 'approved by', approvedOn: 'approved on' });
    };
    const pirOk = beforeEdit.status === 'Complete' && L.pirRequirements(init, asOf()).missing.length === 0;
    if (nextStatus === 'Complete' && !pirOk) {
      openClosePirSheet(init, () => {
        const editDiff = apply();
        savePortfolioData();
        logChange('initiative.edit', 'initiative', init.id, init.shortName, editDiff.length ? editDiff.join('; ') : 'Saved with no field changes');
      });
      return;
    }
    const editDiff = apply();
    savePortfolioData(); logChange('initiative.edit', 'initiative', init.id, init.shortName, editDiff.length ? editDiff.join('; ') : 'Saved with no field changes'); closeSheet(); renderDetail(); toast('Initiative details saved');
  });
}

function openPostSheet(initId) {
  const init = initById(initId); if (!init) return;
  if (!canPostFor(init)) { toast('Only the initiative owner, a project lead, a delegate, someone granted edit, or an Admin can post updates here'); return; }
  openSheet('Post an update · ' + shorten(init.shortName, 40), postFormHTML(init));
  wirePostForm(init, savePortfolioData, () => { closeSheet(); if (state.view === 'detail') renderDetail(); else refreshCurrentView(); });
}
function openInitRollupSheet(initId) {
  const init = initById(initId); if (!init) return;
  if (!canPostFor(init)) { toast('You cannot post updates on this initiative'); return; }
  const cands = rollupCandidates(init);
  if (!cands.length) { toast('No new project updates to roll up'); return; }
  const html = `<p class="plan-hint">Tick the project updates to consolidate. They stay on their projects; Helm drafts one initiative update you can edit before posting.</p>
    <div class="rs-list">${cands.map(p => `<label class="chk"><input type="checkbox" name="rollupPick" value="${esc(p.id)}"><span><b>${esc(postScopeLabel(p).replace('Project · ', ''))}</b><em>${esc((postChanges(p).map(c => c.summary).join(' · ') || p.summary || '').slice(0, 170))}</em></span></label>`).join('')}</div>
    <div class="pf-row"><label for="rollupNarrative">Narrative — auto-drafted from your ticks, edit freely</label><textarea id="rollupNarrative" rows="7" class="adm-textarea" placeholder="Tick updates above and a draft appears here."></textarea></div>
    <div class="pf-actions"><button type="button" class="btn primary" id="initRollupPost">Post initiative update</button></div>`;
  openSheet('Roll up project updates · ' + shorten(init.shortName, 32), html);
  let dirty = false;
  const draft = () => {
    if (dirty) return;
    const picks = [...document.querySelectorAll('input[name="rollupPick"]:checked')].map(x => x.value);
    const chosen = picks.map(id => (state.posts || []).find(p => p.id === id)).filter(Boolean);
    const lines = [];
    if (chosen.length) {
      lines.push(`${init.shortName} — update`);
      const byPr = {};
      for (const p of chosen) { const nm = ((p.projectName || ((init.projects || []).find(x => x.id === p.projectId) || {}).name || 'Project')).split(':')[0].trim(); (byPr[nm] = byPr[nm] || []).push(...postChanges(p).map(c => c.summary)); }
      for (const [nm, arr] of Object.entries(byPr)) { lines.push(nm); for (const s of arr) lines.push('• ' + s); }
    }
    const ta = $('#rollupNarrative'); if (ta) ta.value = lines.join('\n');
  };
  document.querySelectorAll('input[name="rollupPick"]').forEach(c => c.addEventListener('change', draft));
  const ta0 = $('#rollupNarrative'); if (ta0) ta0.addEventListener('input', () => { dirty = true; });
  const btn = $('#initRollupPost'); if (btn) btn.addEventListener('click', () => {
    const picks = [...document.querySelectorAll('input[name="rollupPick"]:checked')].map(x => x.value);
    if (!picks.length) { toast('Tick at least one project update'); return; }
    const chosen = picks.map(id => (state.posts || []).find(p => p.id === id)).filter(Boolean);
    const changes = []; for (const p of chosen) { const prShort = ((p.projectName || ((init.projects || []).find(x => x.id === p.projectId) || {}).name || 'Project').split(':')[0] || 'Project').trim(); for (const c of postChanges(p)) changes.push({ type: c.type, summary: (c.summary || '').toLowerCase().startsWith(prShort.toLowerCase()) ? c.summary : `${prShort}: ${c.summary}` }); }
    const u = currentUser(); const narrative = ($('#rollupNarrative') ? $('#rollupNarrative').value.trim() : '');
    const post = { id: 'post-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), initId: init.id, level: 'initiative', kind: 'rollup', type: 'rollup', changes, narrative, summary: `Roll-up: ${changes.length} project change${changes.length === 1 ? '' : 's'} consolidated`, note: '', actor: u.name, actorRole: u.title || u.role || u.level, actorLevel: u.level, at: asOf(), visibility: 'workspace', rolls: picks };
    state.posts.unshift(post); state.focusPost = post.id; state.highlightPost = post.id; savePortfolioData(); if (SERVER.on) syncPostCreate(post, () => { savePortfolioData(); renderDetail(); }); closeSheet(); renderDetail();
    toast('Roll-up posted — one initiative update from ' + picks.length + ' project update' + (picks.length === 1 ? '' : 's'), () => { state.posts = state.posts.filter(x => x.id !== post.id); savePortfolioData(); renderDetail(); toast('Post removed'); });
  });
}

function renderDetail() {
  const init = initById(state.id);
  if (!init) { location.hash = '#/'; return; }
  const ex = L.deriveExceptions(init, asOf()).sort((a, b) => b.weight - a.weight);
  const plan = state.plans[init.id] || { what: '', owner: '', when: '', escalate: false, ask: '' };
  const ps = L.planState(init, plan, asOf());
  const derived = L.derivedHealth(init, asOf());
  const reported = init.reportedHealth || 'Pending';
  const reportedTone = /yellow/i.test(reported) ? 'warn' : /red/i.test(reported) ? 'bad' : /green/i.test(reported) ? 'good' : 'neutral';
  const cu = currentUser();
  const canEdit = canEditInitiative(init);
  const canGrantInit = canGrantEditFor(init);
  const followed = state.follows.includes(init.id);
  const postNow = canPostFor(init);
  const poc = init.poc && init.poc.name ? init.poc : { name: init.owner || 'PMO Operator', role: 'Program Lead', email: 'pmo@halden.example' };
  const trust = L.trustScore(init, asOf(), plan);

  const shownResults = (init.results || []).filter(r => flavorOn(r.flavor));
  const resultsHTML = shownResults.length ? shownResults.map(r => {
    const p = L.paceInfo(r, asOf()); const meta = STATE_META[p.state];
    const att = L.attainmentInfo(r, asOf());
    const pending = p.state === 'pending';
    const eta = L.resultEta(r, asOf());
    const etaLine = pending ? '' : eta.state === 'hit' ? 'Target reached — this is where the goal is.' : eta.state === 'date' ? (eta.lateDays >= 120 ? `At this pace, not before ${eta.date.slice(0, 4)}.` : `At this pace, reaches target about ${L.fmtDate(eta.date)}${eta.lateDays > 0 ? ' — ' + eta.lateDays + ' day' + (eta.lateDays === 1 ? '' : 's') + ' after the target date.' : ' — ahead of the target date.'}`) : eta.state === 'beyond' ? 'At this pace, more than two years from reaching target.' : '';
    const dv = r.driver;
    const driverLine = dv ? (pending
      ? `<p class="res-driver">Driven by <b>${esc(dv.project)}</b> → ${esc(dv.task)} — planned ${esc(L.fmtDate(dv.liveOn))}. Not measured until that work is live.</p>`
      : `<p class="res-driver">Driven by <b>${esc(dv.project)}</b> → ${esc(dv.task)} — live since ${esc(L.fmtDate(dv.liveOn))}.</p>`) : '';
    const edit = canEdit ? `<form class="res-edit" data-res="${r.id}"><label for="re-${r.id}">Current (${esc(r.unit)})</label><input id="re-${r.id}" type="number" step="any" value="${r.current}" ${pending ? 'disabled' : ''}><button type="submit" class="btn small ghost" ${pending ? 'disabled' : ''}>Update result</button></form>${pending ? `<button type="button" class="btn small" data-golive="${r.id}">Mark live now</button>` : ''}<details class="res-detail"><summary>Edit target &amp; details</summary><form class="res-detail-form" data-res-detail="${r.id}"><label>Label<input name="label" value="${esc(r.label)}" required></label><label>Target<input name="target" type="number" step="any" value="${r.target}" required></label><label class="full">Why it's behind<input name="why" value="${esc(r.why || '')}" placeholder="Leave empty if it is on pace"></label><button type="submit" class="btn small ghost">Save result details</button></form></details>` : '';
    return `<div class="res-card ${pending ? 'is-pending' : ''}">
      <div class="res-top">
        <div class="res-label"><span class="res-flavor">${esc(r.flavor === '$' ? 'Dollars' : r.flavor === 'OKR' ? 'OKR' : 'KPI')}</span>${esc(r.label)}</div>
        ${pending ? pill('neutral', 'Not yet live') : `<span class="res-pills">${pill(meta.tone, meta.label)} ${pill(att.tone, att.label)}</span>`}
      </div>
      <div class="res-nums" style="margin-top:8px"><b>${esc(L.fmtValue(r))}</b><span>${pending ? `at baseline · target ${esc(L.fmtValue(r, r.target))} · not yet measured` : `against ${esc(L.fmtValue(r, r.target))} target · ${L.fmtPct(p.ratio)} of the pace expected`}</span></div>
      ${pending ? '' : `<div class="pace-track">${paceTrack(r, p)}${paceLegend(r, p)}</div>`}
      <div class="res-explain">${esc(pending ? 'Nothing to judge yet: the enabling work has not gone live. Helm starts measuring pace against the target the day it does.' : explainPace(r, p) + ' ' + attainmentExplain(r))}</div>
      ${r.why ? `<p class="res-why"><b>Why it's behind</b>${esc(r.why)}</p>` : ''}
      ${etaLine ? `<p class="res-eta"><b>ETA</b> ${esc(etaLine)}</p>` : ''}
      ${driverLine}
      ${edit}
    </div>`;
  }).join('') : `<p class="q-meta" style="padding:14px 0">No results have been loaded for this initiative yet. Its story here is projects and tasks.</p>`;

  const projTone = (st) => st === 'Complete' ? 'done' : st === 'On Track' ? 'pace' : st === 'At Risk' ? 'warn' : st === 'Blocked' ? 'bad' : 'neutral';
  const projectsHTML = (init.projects || []).map((pr, pi) => {
    const canEditPr = canEditProject(init, pr);
    const canGrantPr = canGrantProjectEditFor(init, pr);
    const tasks = pr.tasks.slice().sort((a, b) => (a.end || '9999').localeCompare(b.end || '9999'));
    const ptsDone = tasks.filter(t => t.state === 'Completed').reduce((a, t) => a + (t.points || 0), 0);
    const ptsAll = tasks.reduce((a, t) => a + (t.points || 0), 0);
    const rows = tasks.map(m => {
      const past = m.end && m.end < asOf() && m.state !== 'Completed';
      const stTone = m.state === 'Completed' ? 'good' : m.state === 'In Progress' ? 'pace' : m.state === 'On Hold' ? 'warn' : 'neutral';
      const stateCell = canEditPr ? `<select class="ms-state" data-pid="${esc(pr.id)}" data-task="${esc(m.name)}" aria-label="Status for ${esc(m.name)}">${['', 'Not Started', 'In Progress', 'On Hold', 'Completed'].map(x => `<option value="${x}" ${x === (m.state || '') ? 'selected' : ''}>${x || 'Not recorded'}</option>`).join('')}</select>` : (m.state ? pill(stTone, m.state) : '<span style="color:var(--muted)">Not recorded</span>');
      const nameCell = canEditPr
        ? `<details class="te"><summary title="Click to edit this task">${esc(m.name)}</summary><form class="task-edit" data-pid="${esc(pr.id)}" data-task="${esc(m.name)}"><label>Task<input name="tname" value="${esc(m.name)}" required maxlength="140"></label><label>Due<input name="end" type="date" value="${esc(m.end || '')}" required></label><label>Points<input name="points" type="number" min="1" max="21" value="${m.points || 3}"></label><div class="te-actions"><button type="submit" class="btn small primary">Save</button><button type="button" class="btn small ghost" data-taskdel="${esc(pr.id)}" data-taskname="${esc(m.name)}">Delete</button></div></form></details>`
        : esc(m.name);
      const heldBy = (init.blockers || []).filter(b => !b.resolvedOn && b.blocks && b.blocks.projectId === pr.id && b.blocks.taskName === m.name && (!b.private || canEditPr || canEdit));
      return `<tr><td class="ms-name">${nameCell}${heldBy.map(b => `<span class="task-blocked">Blocked by: ${esc(b.title)}</span>`).join('')}</td><td class="num">${esc(L.fmtDate(m.end))}</td><td>${stateCell}</td><td>${past ? '<span class="ms-flag">Past due</span>' : (m.state === 'Completed' ? '<span class="ms-flag done">Complete</span>' : '')}</td></tr>`;
    }).join('');
    const prEditors = Array.isArray(pr.editors) ? pr.editors : [];
    const prPool = directory().filter(p => p.name !== pr.lead && p.name !== init.owner && p.name !== init.pgm && !prEditors.includes(p.name) && L.roleOf(p) !== 'viewer' && !p.guest).slice().sort((a, b) => a.name.localeCompare(b.name));
    const projAccess = `<div class="proj-access"><span class="pa-lab">Can edit</span><span class="pa-who">${pr.lead ? `<b>${esc(pr.lead)}</b> (lead)` : 'lead not named'}${prEditors.map(n => `<span class="ed-chip">${esc(n)}${canGrantPr ? `<button type="button" class="ed-x" data-revoke-proj-editor="${esc(pr.id)}|${esc(n)}" title="Remove edit access" aria-label="Remove edit access for ${esc(n)}">×</button>` : ''}</span>`).join('')}</span>${canGrantPr && prPool.length ? `<form class="add-editor" data-grant-proj="${esc(pr.id)}"><select name="person" data-searchable data-search-placeholder="Search people…" aria-label="Give edit access on ${esc(pr.name)}">${prPool.map(p => `<option value="${esc(p.name)}">${esc(p.name)} — ${esc(p.title || '')}</option>`).join('')}</select><button type="submit" class="btn small ghost">Give edit</button></form>` : ''}${canGrantPr ? '<span class="pa-note">Owner and initiative editors can also edit every project.</span>' : ''}</div>`;
    return `<details class="proj" ${pi === 0 ? 'open' : ''}>
      <summary class="proj-sum"><span class="proj-chev" aria-hidden="true"></span><span class="proj-name">${esc(pr.name)}</span>${pill(projTone(pr.status), pr.status)}<span class="proj-sum-meta">${ptsDone}/${ptsAll} pts · ${tasks.length} task${tasks.length === 1 ? '' : 's'}</span><span class="proj-pct">${pr.percent}%</span></summary>
      <div class="proj-body">
        <div class="proj-meta">Lead: ${esc(pr.lead || 'Not named')} (${esc(pr.leadRole || 'lead')})</div>
        <p class="proj-narr">${esc(pr.narrative)}</p>
        ${projAccess}
        ${canEditPr ? `<details class="proj-edit"><summary>Edit project details</summary><form class="proj-edit-form" data-proj="${esc(pr.id)}"><label>Name<input name="pname" value="${esc(pr.name)}" required maxlength="140"></label><label>Lead<input name="lead" value="${esc(pr.lead || '')}"></label><label>Status<select name="status">${['On Track', 'At Risk', 'Blocked', 'Complete', 'Not Started'].map(s => `<option ${s === pr.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label>Percent<input name="percent" type="number" min="0" max="100" value="${pr.percent}"></label><label class="full">Narrative<input name="pnarr" value="${esc(pr.narrative || '')}"></label><button type="submit" class="btn small ghost">Save project</button></form></details>` : ''}
        <div class="proj-bar" aria-hidden="true"><i style="width:${Math.max(2, Math.min(100, pr.percent))}%"></i></div>
        <div class="ms-wrap"><table class="ms-table"><thead><tr><th>Task</th><th>Due</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
        ${canEditPr ? `<form class="add-task" data-pid="${esc(pr.id)}"><input name="tname" placeholder="New task" required aria-label="Task name" maxlength="140"><input name="end" type="date" required aria-label="Due date"><input name="points" type="number" min="1" max="21" value="3" aria-label="Points"><button type="submit" class="btn small ghost">Add task</button></form>` : ''}
      </div>
    </details>`;
  }).join('') || '<p class="q-meta">No projects loaded.</p>';

  const whyHTML = ex.length ? ex.map(e => `<div class="why-item"><span class="rule-tag">${esc(e.rule)}</span><span>${esc(e.text)}</span></div>`).join('') : `<p class="q-meta">Nothing fires on the starter rules. Reported health is ${esc(reported)}; no derived exception.</p>`;

  const planBody = canEdit ? `
      <form id="planForm">
        <div class="field"><label for="planWhat">What is the plan</label><textarea id="planWhat" placeholder="One or two sentences an executive can read in ten seconds: what happens, by when.">${esc(plan.what)}</textarea></div>
        <div class="field-row">
          <div class="field"><label for="planOwner">Owner</label><input type="text" id="planOwner" value="${esc(plan.owner)}" placeholder="Who drives it"></div>
          <div class="field"><label for="planWhen">By when</label><input type="date" id="planWhen" value="${esc(plan.when)}"></div>
        </div>
        <div class="switch-row">
          <label class="switch"><input type="checkbox" id="planEsc" ${plan.escalate ? 'checked' : ''}><span></span></label>
          <span class="switch-label">Needs a decision</span>
        </div>
        <div class="field" id="askField" ${plan.escalate ? '' : 'hidden'}><label for="planAsk">The ask</label><textarea id="planAsk" placeholder="The decision needed and why, in one sentence.">${esc(plan.ask || '')}</textarea><label for="planAskTo" style="margin-top:12px">Who decides?</label>${deciderSelectHTML('planAskTo', init, plan.askTo, true)}<p class="plan-hint ask-route">Pick the person who can actually make this call — it can be a director or manager, not only an executive. Not sure? Leave <b>unknown</b> and PMO routes it (or escalates it up the line). Executive-decided asks appear on the brief's decision slide; others stay with their decision owner and in Decisions.</p></div>
        <div class="plan-actions"><button type="submit" class="btn primary">Save plan</button></div>
      </form>
      <p class="plan-hint">Saved recovery plans live in this prototype's local storage; other open Helm tabs get a live-update notice. A decision reaches the exec brief only when an executive decides it; directors and managers can be decision owners too, and “unknown” waits for PMO to route it.</p>` : `
      ${ps.key === 'ready' ? `<div class="plan-text">${esc(plan.what)}</div><div class="plan-meta"><span><b>Owner</b> ${esc(plan.owner)}</span><span><b>By</b> ${esc(L.fmtDate(plan.when))}</span></div>` : (ex.length ? `<div class="no-plan-banner">No recovery plan yet. The PMO Operator owns this; every risk shows either a recovery plan or this flag.</div>` : `<p class="q-meta">No exception is firing, so no recovery plan is needed.</p>`)}
      ${plan.escalate && (plan.ask || '').trim() && !(plan.decision && plan.decision.choice) ? (() => { const rt = L.deciderFor(state.data, init, plan); const mine = rt.known && rt.name === currentUser().name; return `<div class="exec-note"><div class="q-ask-label" style="color:var(--cobalt)">${rt.known ? (mine ? 'Your decision' : 'Decision waiting on ' + esc(rt.name)) : 'Needs a decision maker'}</div>${esc(plan.ask)}<div class="ask-route-line">${rt.known ? 'Decision from <b>' + esc(rt.name) + '</b>' + (rt.title ? ' · ' + esc(rt.title) : '') : 'No decision maker named yet — PMO or whoever knows routes it to the person who can decide.'}</div>${mine || can('ask.answer') ? `<div style="margin-top:8px"><button type="button" class="btn small primary" data-decide="${esc(init.id)}">Decide now</button></div>` : ''}${!rt.known && can('ask.route') ? `<div style="margin-top:8px"><button type="button" class="btn small" data-go="decisions">Route this decision →</button></div>` : ''}</div>`; })() : ''}
      <p class="plan-hint">Read-only. The initiative owner, program manager, someone granted edit, or an Admin can edit the recovery plan.</p>`;

  const dec = plan.decision;
  const decisionBlock = dec ? `<div class="decision-note"><div class="q-ask-label" style="color:var(--jade)">Decision · ${esc(dec.label)}</div><p><b>${esc(dec.assignee)}</b> (${esc(dec.assigneeRole || 'executive')}) makes it happen with <b>${esc(poc.name)}</b> (${esc(poc.role)}), who raised the ask. Recorded ${esc(L.fmtDate(dec.decidedAt))}${dec.decidedBy ? ' by ' + esc(dec.decidedBy) : ''}.</p></div>` : '';
  const portfolios = (init.portfolios || []).map(p => `<span class="rep-chip">${esc(p)}</span>`).join(' ');

  const A0 = asOf();
  const visiblePostList = visiblePostsFor(init);
  const latestPost = visiblePostList[0] || null;
  const estCard = L.estimateInitiative(init, A0);
  const tsCard = L.tileState(init, A0); const tsMeta = STATE_META[tsCard] || { label: tsCard, tone: 'neutral' };
  const openBlAll = (init.blockers || []).filter(b => !b.resolvedOn && (!b.private || canEdit || (L.blockerOwner(state.data, init, b) || {}).name === currentUser().name));
  const needsPlan = ex.length > 0 || ps.key !== 'none' || !!plan.escalate;
  const rollupN = rollupCandidates(init).length;
  const fcLabel = estCard.remaining === 0 ? 'Complete' : (estCard.forecastWithBlockers && !estCard.beyondHorizon) ? L.fmtDate(estCard.forecastWithBlockers) : estCard.beyondHorizon ? 'Not on course this year' : 'No forecast yet';
  const fcSub = estCard.remaining === 0 ? (estCard.plannedFinish ? 'Plan ' + L.fmtDate(estCard.plannedFinish) : '') : (estCard.forecastWithBlockers && !estCard.beyondHorizon) ? ((estCard.varianceDays == null ? '' : estCard.varianceDays > 0 ? `+${Math.round(estCard.varianceDays / 7)}w vs plan` : estCard.varianceDays < 0 ? `${Math.round(Math.abs(estCard.varianceDays) / 7)}w early vs plan` : 'on plan') + (estCard.plannedFinish ? ` · plan ${L.fmtDate(estCard.plannedFinish)}` : '')) : (estCard.plannedFinish ? 'Plan ' + L.fmtDate(estCard.plannedFinish) : '');
  const paceSub = init.why ? init.why : (ex[0] ? ex[0].text : 'No exception firing');
  const nextBl = openBlAll[0] || null;
  const latestComments = latestPost ? (state.comments || []).filter(c => c.postId === latestPost.id).length : 0;
  const whyBlock = `<div class="why-list"><div class="why-item" style="grid-template-columns:1fr"><span class="rule-tag" style="color:var(--muted)">Why this is on the brief</span></div>${whyHTML}</div>`;
  const canGrantAny = canGrantInit || (init.projects || []).some(p => canGrantProjectEditFor(init, p));
  const initEditors = Array.isArray(init.editors) ? init.editors : [];
  const editPool = directory().filter(p => p.name !== init.owner && p.name !== init.pgm && !initEditors.includes(p.name) && L.roleOf(p) !== 'viewer' && !p.guest).slice().sort((a, b) => a.name.localeCompare(b.name));
  const accessHTML = `<section class="d-block" id="accessBlock">
      <div class="sec-head"><h2>Who can edit</h2><span class="count">owners grant edit · Sub Admin and Admin can edit anything</span></div>
      <p class="access-note">Initiative owner <b>${esc(init.owner || 'not named')}</b>${init.pgm && init.pgm !== init.owner ? ' and program manager <b>' + esc(init.pgm) + '</b>' : ''} can edit this initiative and give edit access to others. Project leads can edit their own project and give edit access on it. A Sub Admin or Admin can always edit.</p>
      ${canGrantAny ? `<label class="chk chk-inline access-notify"><input type="checkbox" id="notifyAccess" checked><span><b>Notify them</b> — sends a Helm notification and email (demo) when I give or remove edit access. Uncheck to grant or remove silently; they still see the access on the initiative, project and in Edit access you've been given.</span></label>` : ''}
      <div class="ed-row"><span class="pa-lab">Initiative editors</span><span class="pa-who">${initEditors.length ? initEditors.map(n => `<span class="ed-chip">${esc(n)}${canGrantInit ? `<button type="button" class="ed-x" data-revoke-init-editor="${esc(n)}" title="Remove edit access" aria-label="Remove edit access for ${esc(n)}">×</button>` : ''}</span>`).join('') : '<span class="muted-inline">No extra editors yet</span>'}</span>${canGrantInit && editPool.length ? `<form id="addInitEditor" class="add-editor"><select name="person" data-searchable data-search-placeholder="Search people…" aria-label="Grant edit access on this initiative">${editPool.map(p => `<option value="${esc(p.name)}">${esc(p.name)} — ${esc(p.title || '')}</option>`).join('')}</select><button type="submit" class="btn small ghost">Give edit</button></form>` : ''}</div>
      ${canGrantInit ? '' : '<p class="plan-hint">Only the initiative owner, program manager, a Sub Admin or an Admin can grant edit access.</p>'}
    </section>`;
  const initHistory = (state.history || []).filter(e => e.entityId === init.id);
  const historyHTML = `<section class="d-block" id="historyBlock">
      <div class="sec-head"><h2>Change history</h2><span class="count">${initHistory.length} recorded · who changed what, when</span></div>
      ${changeListHTML(initHistory, { limit: 25, empty: 'No changes recorded yet on this initiative. Edits, plan saves, decisions, results, blockers and edit-access changes will show here with who made them and when.' })}
    </section>`;

  const planPanelInner = `<div class="plan-state-row">${ps.key === 'none' ? '<span class="plan-tag none">No plan</span>' : `<span class="plan-tag ${ps.key}">${esc(ps.label)}</span>`}${plan.escalate && ex.length ? '<span class="plan-tag" style="background:var(--cobalt-soft);color:var(--cobalt)">Needs a decision</span>' : ''}${plan.when && ps.key === 'ready' ? `<span class="plan-hint" style="margin:0">Due ${esc(L.fmtDate(plan.when))}</span>` : ''}</div>${decisionBlock}${whyBlock}${planBody}`;

  const pirHere = L.postReviewFor(init, A0);
  const html = `<div class="view view-enter detail-focus${pirHere ? ' detail-has-pir' : ''}">
    <div id="editConflict" class="conflict-bar" role="status" hidden></div>
    <button type="button" class="back" id="backBtn">← Back</button>
    <header class="detail-head">
      <div>
        <div class="crumb"><b>${esc(init.group)}</b>${init.code ? ' · ' + esc(init.code) : ''} · ${esc(init.status)}${init.approvedBy ? ' · Approved by ' + esc(init.approvedBy) + (init.approvedOn ? ' ' + esc(L.fmtDate(init.approvedOn)) : '') : ''}</div>
        <h1>${esc(init.name)}</h1>
        <div class="detail-sub">
          <span><b>Owner</b> ${init.owner ? personLink(init.owner) : 'Not named'}${init.updateDelegate ? ' · updates by ' + personLink(init.updateDelegate) : ''}</span>
          <span><b>Sponsor</b> ${init.sponsor ? personLink(init.sponsor) : 'Not named'}</span>
          <span><b>POC</b> ${personLink(poc.name)}</span>
          <span><b>Committed</b> ${esc(L.fmtMoney(init.investment))} (demo)</span>
        </div>
      </div>
      <div class="detail-actions">
        <div class="detail-pills">
          ${init.status === 'Complete' ? `${pill('done', 'Complete')}<span class="dp-note">Reported ${esc(reported)}${init.postReview && init.postReview.actualFinish ? ' · closed ' + esc(L.fmtDate(init.postReview.actualFinish)) : ''}${L.isAchieved(init, asOf()) ? ' · goal met' : ''}</span>` : `${pill(reportedTone, 'Reported: ' + reported)} ${pill(derived.tone, 'We see: ' + derived.label)}`}
          ${init.approval === 'On hold' ? pill('warn', 'ExCom: on hold') : ''}
          ${init.status !== 'Complete' && L.isAchieved(init, asOf()) ? pill('done', 'Goal met') : ''}
        </div>
        <div class="action-row">
          ${postNow ? `<button type="button" class="btn small primary" id="postUpdateBtn">Post an update</button>` : ''}
          <button type="button" class="btn small ${followed ? 'primary' : ''}" id="followBtn">${followed ? '★ Following' : '☆ Follow'}</button>
          <div class="init-actions">
            <button type="button" class="btn small ghost" id="initActionsBtn" aria-haspopup="menu" aria-expanded="false" aria-controls="initActionsMenu">⚙ Actions</button>
            <div class="action-menu" id="initActionsMenu" role="menu" aria-labelledby="initActionsBtn" hidden>
              ${postNow ? `<button type="button" role="menuitem" class="am-item" data-act="quick-update">Log what moved</button>` : ''}
              ${canEdit ? `<button type="button" role="menuitem" class="am-item" id="editInitBtn">Edit initiative details</button>` : ''}
              <button type="button" role="menuitem" class="am-item" data-act="access">Who can edit</button>
              <button type="button" role="menuitem" class="am-item" data-act="plan">Recovery plan &amp; decision</button>
              <button type="button" role="menuitem" class="am-item" id="shareBtn">Share brief</button>
              <button type="button" role="menuitem" class="am-item" data-act="copy-link">Copy link to this initiative</button>
              <button type="button" role="menuitem" class="am-item" data-act="portfolio">Back to Portfolio</button>
              ${canAdminAny() ? `<button type="button" role="menuitem" class="am-item is-danger" id="archiveBtn">Archive initiative…</button>` : ''}
            </div>
          </div>
        </div>
      </div>
    </header>

    ${didDeliverHeroHTML(init, A0, pirHere)}

    <section class="latest-card${latestPost && state.highlightPost === latestPost.id ? ' is-hi' : ''}${!latestPost ? ' is-empty-update' : ''}" aria-label="Latest update">
      ${latestPost ? (() => {
        const lp = latestPost;
        const lvl = lp.level === 'project' ? `<span class="ip-level">Project${lp.projectId ? ' · ' + esc(((init.projects || []).find(x => x.id === lp.projectId) || {}).name || '') : ''}</span>` : lp.kind === 'rollup' ? '<span class="ip-level">Roll-up</span>' : '';
        const vis = lp.visibility === 'exec' ? '<span class="vis-tag vis-exec">Executives only</span>' : lp.visibility === 'team' ? '<span class="vis-tag">Team &amp; followers</span>' : '';
        return `<div class="lu-head"><span class="lu-kicker">Latest update</span>${lvl}${vis}${isPostNew(lp, currentUser()) ? '<span class="new-pill">New</span>' : ''}<span class="lu-meta">${personLink(lp.actor || '')}${lp.actorRole ? ' · ' + esc(lp.actorRole) : ''} · ${esc(L.fmtDate(lp.at || A0))}${lp.editedAt ? ' · edited' : ''}</span></div>
        ${postBodyHTML(lp)}
        ${lp.note ? `<p class="lu-note">${esc(lp.note)}</p>` : ''}
        ${(lp.tags && lp.tags.length) ? `<div class="fc-tags">Tagged: ${lp.tags.map(n => '@' + esc(n)).join(' · ')}</div>` : ''}
        <div class="lu-foot">${visiblePostList.length > 1 ? `<button type="button" class="linkish" id="jumpUpdates">All ${visiblePostList.length} updates ↓</button>` : ''}${latestComments ? `<span class="lu-comments">${latestComments} comment${latestComments === 1 ? '' : 's'}</span>` : ''}${canManagePost(lp) ? `<span class="lu-actions"><button type="button" class="linkish" data-edit-post="${esc(lp.id)}">Edit</button><button type="button" class="linkish" data-del-post="${esc(lp.id)}">Delete</button></span>` : ''}${!postNow ? `<span class="lu-owner">${isExec() ? 'Executives review, decide and unblock here.' : 'Posted by the initiative owner, a delegate or PMO.'}</span>` : ''}</div>`; })()
      : `<p class="q-meta"><b>No updates yet.</b>${postNow ? ' Post the first one when something changes.' : ''}</p>`}
    </section>

    <div class="focus-stats">
      <div class="fs-card"><span class="fs-label">Pace</span><b class="fs-big fs-${esc(tsCard)}">${esc(tsMeta.label)}</b><span class="fs-sub">${esc(shorten(paceSub, 96))}</span></div>
      <div class="fs-card"><span class="fs-label">Projected finish</span><b class="fs-big">${esc(fcLabel)}</b><span class="fs-sub">${esc(fcSub || 'No sized tasks yet')}</span></div>
      <div class="fs-card"><span class="fs-label">Open blockers</span><b class="fs-big">${openBlAll.length}</b><span class="fs-sub">${nextBl ? esc(shorten(nextBl.title, 50)) + ' — ' + esc((L.blockerOwner(state.data, init, nextBl) || {}).name || '') : 'Nothing is blocked'}</span></div>
    </div>

    ${init.narrative && !pirHere ? `<p class="detail-narrative">${esc(init.narrative)}</p>` : ''}

    ${pirBlockHTML(init, A0)}

    ${kudosBlockHTML(init)}

    <section class="d-block" id="resultsBlock">
      <div class="sec-head"><h2>Results against target</h2><span class="count">${shownResults.length} result${shownResults.length === 1 ? '' : 's'}${canEdit ? ' · editable' : ''}</span></div>
      ${resultsHTML}
      ${canEdit ? `<details class="quiet"><summary>+ Add a result</summary><form class="add-result" id="addResult"><input name="label" placeholder="Result label (e.g. Adoption rate)" required aria-label="Result label"><select name="flavor" aria-label="Flavor"><option value="KPI">KPI</option><option value="OKR">OKR key result</option><option value="$">Dollars</option></select><input name="target" type="number" step="any" placeholder="Target" required aria-label="Target"><input name="current" type="number" step="any" placeholder="Current" required aria-label="Current"><button type="submit" class="btn small ghost">Add result</button></form></details>` : ''}
    </section>

    <section class="d-block" aria-labelledby="estTitle">
      ${(() => {
        const A = asOf();
        const est = L.estimateInitiative(init, A);
        const weeks = (n) => { const w = Math.max(1, Math.round(Math.abs(n) / 7)); return w + ' week' + (w === 1 ? '' : 's'); };
        let big, sub;
        if (est.total === 0) { big = 'No estimate yet'; sub = 'No sized tasks on this initiative.'; }
        else if (est.remaining === 0) { big = 'Complete'; sub = `${est.total} points done${est.plannedFinish ? ' · planned ' + L.fmtDate(est.plannedFinish) : ''}`; }
        else if (!est.forecastDate) { big = 'Not enough history yet'; sub = `${est.done} of ${est.total} points done — a forecast appears once some tasks are complete.`; }
        else if (est.beyondHorizon) { big = 'Not on course for this year'; sub = `${est.done} of ${est.total} points done in ${est.weeksElapsed} weeks (${est.velocity} pts/week). The plan was ${L.fmtDate(est.plannedFinish)}; at this pace the points left take ${est.monthsAtPace > 24 ? 'more than 24 months' : 'about ' + est.monthsAtPace + ' months'}.`; }
        else {
          big = 'Forecast ' + L.fmtDate(est.forecastWithBlockers);
          const v = est.varianceDays;
          sub = (v == null ? '' : v > 0 ? `${weeks(v)} later than the plan (${L.fmtDate(est.plannedFinish)})` : v < 0 ? `${weeks(v)} earlier than the plan (${L.fmtDate(est.plannedFinish)})` : `on the planned date (${L.fmtDate(est.plannedFinish)})`)
            + (est.openBlockerDays ? ` · includes ${est.openBlockerDays} days for open blockers (${L.fmtDate(est.forecastDate)} without them)` : ' · assumes no new blockers');
        }
        const projRows = (init.projects || []).map(p => { const pe = L.estimateProject(p, A); const late = pe.varianceDays; const bDays = (init.blockers || []).filter(b => !b.resolvedOn && b.blocks && b.blocks.projectId === p.id).reduce((a, b) => a + (b.estimateImpactDays || 0), 0); const projWithB = pe.forecastDate ? (() => { const d = new Date(Date.parse(pe.forecastDate + 'T00:00:00Z') + bDays * 86400000); return d.toISOString().slice(0, 10); })() : null; return `<div class="pest"><span class="pest-name">${esc(p.name)}<em class="pest-lead">${p.lead ? 'Led by ' + esc(p.lead) : ''}</em></span><span class="pest-pts">${pe.done} / ${pe.total} pts · ${pe.donePct}%</span><span class="pest-date">${pe.remaining === 0 ? 'Done' : pe.beyondHorizon ? 'too slow to forecast' : projWithB ? `<span class="pest-plan">Plan ${esc(L.fmtDate(pe.plannedFinish))}</span> → <b>Projected ${esc(L.fmtDate(projWithB))}</b>${late != null ? ` <span class="${late > 0 ? 'pest-late' : 'pest-ok'}">${late > 0 ? '+' + Math.round(late / 7) + 'w vs plan' : 'on plan'}</span>` : ''}${bDays ? ` <span class="pest-blk">incl. ${bDays}d blockers</span>` : ''}` : 'no forecast yet'}</span></div>`; }).join('');
        const bl = est.blockers.length ? est.blockers.map(b => {
          const bOwner = L.blockerOwner(state.data, init, b);
          const canResolve = canEdit || (bOwner && bOwner.name === currentUser().name);
          const where = blockerWhere(b);
          const nextOwner = b.blocks ? (((init.projects || []).find(p => p.id === b.blocks.projectId) || {}).lead || init.owner || '') : (init.owner || '');
          if (b.resolvedOn) return `<div class="blk blk-done"><span class="blk-state">Unblocked</span><div><b>${esc(b.title)}</b><p>Unblocked ${esc(L.fmtDate(b.resolvedOn))} by ${personLink(bOwner.name)} · ${b.daysOpen} days open · <span class="blk-move">estimate moved ${b.movedEstimateDays} days earlier</span>${nextOwner ? ` · next: ${personLink(nextOwner)} moves ${esc(where || init.shortName)} forward` : ''}</p></div></div>`;
          const resolveForm = canResolve ? `<form class="blk-resolve" data-bid="${esc(b.id)}"><label class="blk-moved">Estimate moves earlier by <input name="moved" type="number" min="0" value="${b.estimateImpactDays || 10}" aria-label="Days the estimate moved earlier"> days</label><button type="submit" class="btn small ghost">Mark unblocked</button></form>` : `<p class="blk-wait">Owned by <b>${esc(bOwner.name)}</b> ${bOwner.title ? '(' + esc(bOwner.title) + ')' : ''} — they, the initiative owner or an Admin can mark this unblocked.</p>`;
          return `<div class="blk blk-open"><span class="blk-state">Open · +${b.estimateImpactDays || 0} days</span><div><b>${esc(b.title)}</b>${b.private ? ' <span class="vis-tag vis-exec">Private</span>' : ''}<p>Owner who can unblock: ${personLink(bOwner.name)}${bOwner.title ? ' (' + esc(bOwner.title) + ')' : ''} · opened ${esc(L.fmtDate(b.openedOn))} · ${b.daysOpen} days open${b.blocks ? ' · holds up ' + esc(where) : ''}</p>${resolveForm}</div></div>`;
        }).join('') : (['critical', 'behind'].includes(L.tileState(init, A)) ? '<p class="q-meta">No blocker recorded yet. If help is needed, record a blocker with one owner who can unblock it and the task or project it holds up.</p>' : '<p class="q-meta">No blockers recorded on this initiative.</p>');
        const addBlocker = canEdit ? (() => {
          const people = directory().filter(p => p.level !== 'pmo').sort((a, b) => a.name.localeCompare(b.name));
          const blocksOpts = `<option value="">Holds up: whole initiative</option>${(init.projects || []).map(p => `<option value="proj|${esc(p.id)}|${esc(p.name)}">Holds up project: ${esc(shorten(p.name, 40))}</option>`).join('')}${(init.projects || []).flatMap(p => (p.tasks || []).map(t => `<option value="task|${esc(p.id)}|${esc(t.name)}">Holds up ${esc(shorten(p.name, 24))} · ${esc(t.name)}</option>`)).join('')}`;
          return `<form class="blk-add" id="addBlocker"><input name="btitle" placeholder="New blocker — what is stuck?" required><select name="bowner" data-searchable data-search-placeholder="Search people…" aria-label="Owner who can unblock" required>${people.map(p => `<option value="${esc(p.name)}" ${p.name === (init.owner || '') ? 'selected' : ''}>Owner who can unblock: ${esc(p.name)} — ${esc(p.title || '')}</option>`).join('')}</select><select name="blocks" aria-label="What it holds up">${blocksOpts}</select><input name="days" type="number" min="1" max="60" value="10" title="Estimated days this adds"><label class="chk pf-chk"><input type="checkbox" name="bprivate"><span>Private</span></label><button type="submit" class="btn small ghost">Add blocker</button></form>`;
        })() : '';
        return `<div class="sec-head"><h2 id="estTitle">Forecast &amp; blockers</h2><span class="count">story points · actual pace · blockers</span></div>
        <div class="est-top">
          <div class="est-big"><b>${esc(big)}</b><span>${esc(sub)}</span></div>
          <div class="est-stats">
            <div><b>${est.done} / ${est.total}</b><span>points done</span></div>
            <div><b>${est.velocity || '—'}</b><span>points per week</span></div>
            <div><b>${est.remaining}</b><span>points left</span></div>
          </div>
        </div>
        <p class="est-trend">Pace: <b>${est.velocity || '—'} pts/week</b>${est.velocityRecent ? ` over the last ${est.recentWeeks} weeks` : ''}${est.velocityEarlier ? ` · earlier ${est.velocityEarlier} pts/week` : ''}${est.slowed ? ' — slower than before, so the forecast moved out' : est.spedUp ? ' — faster than before, so the forecast moved in' : ''}${est.velocityRecent ? ' · the forecast uses the recent pace' : ''}.</p>
        <div class="proj-est">${projRows}</div>
        <div class="blk-list">${bl}</div>
        ${addBlocker ? `<details class="quiet"><summary>+ Add a blocker</summary>${addBlocker}</details>` : ''}
        <details class="quiet"><summary>What-if: move shared capacity between projects</summary>${whatIfHTML(init)}</details>
        <p class="plan-hint">Forecast = points left ÷ points finished per week, added to today. Each open blocker adds its estimated days; when a blocker is removed, Helm records how many days the estimate moved.</p>`;
      })()}
    </section>

    ${needsPlan ? `<section class="d-block plan-panel" id="planBlock" aria-labelledby="planTitle"><div class="sec-head"><h2 id="planTitle">Recovery plan</h2><span class="count">what the team does about the exception</span></div>${planPanelInner}</section>` : (canEdit ? `<details class="quiet plan-quiet" id="planBlock"><summary>Recovery plan — not needed right now (no exception firing)</summary><div class="plan-panel">${planPanelInner}</div></details>` : '')}

    <section class="d-block" id="updatesBlock">
      <div class="sec-head"><h2>Updates &amp; comments</h2><span class="count">${visiblePostList.length} update${visiblePostList.length === 1 ? '' : 's'}</span>
        <span class="sec-actions">${postNow && rollupN ? `<button type="button" class="btn small ghost" id="rollupOpenBtn">Roll up project updates (${rollupN})</button>` : ''}${postNow ? `<button type="button" class="btn small ghost" id="postUpdateBtn2">Post an update</button>` : ''}</span>
      </div>
      <div id="editPresence" class="presence" role="status" hidden></div>
      ${postNow ? '' : '<p class="plan-hint">Updates are posted by the initiative owner, project leads, a delegate, someone granted edit, or an Admin.</p>'}
      <div class="init-posts">${postListHTML(init)}</div>
    </section>

    <section class="d-block">
      <div class="sec-head"><h2>Projects &amp; tasks</h2><span class="count">${(init.projects || []).length} projects · ${init.milestones.length} tasks</span></div>
      ${projectsHTML}
      ${canEdit ? '<form class="add-task" id="addProject"><input name="pname" placeholder="New project name" required aria-label="Project name"><button type="submit" class="btn small ghost">Add project</button></form>' : ''}
    </section>

    ${(canAdminAny() || isPmo()) && (init.pmoDecisions || []).length ? `<section class="d-block">
      <div class="sec-head"><h2>Decision log (PMO-tracked)</h2><span class="count">not escalated to executives</span></div>
      ${init.pmoDecisions.map(d => `<div class="val-row"><span class="val-num">${esc(d.title)}</span><span class="val-note">${esc(d.decidedBy)} · ${esc(L.fmtDate(d.decidedOn))}${d.note ? ' · ' + esc(d.note) : ''}</span></div>`).join('')}
    </section>` : ''}

    ${accessHTML}

    ${historyHTML}

    <p class="trust-line detail-trust"><b>Data trust ${trust.score}% · ${esc(trust.level)}</b>${trust.reasons.length ? ' — ' + esc(trust.reasons.slice(0, 3).join('; ')) : ' — no gaps found'} · POC ${esc(poc.name)} · <a href="mailto:${esc(poc.email)}">${esc(poc.email)}</a></p>
  </div>`;

  const main = $('#main'); main.innerHTML = html; window.scrollTo(0, 0);
  state.editConflict = null;
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  main.querySelectorAll('[data-scroll-to]').forEach(b => b.addEventListener('click', () => { const el = document.getElementById(b.dataset.scrollTo); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  main.querySelectorAll('[data-kudos-add]').forEach(b => b.addEventListener('click', () => openKudosSheet(b.dataset.kudosAdd)));
  main.querySelectorAll('[data-pir-edit]').forEach(b => b.addEventListener('click', () => openClosePirSheet(init, null)));
  const bcForm = $('#bcForm');
  if (bcForm) bcForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const day = $('#bcDay') ? $('#bcDay').value : '30';
    const val = parseFloat($('#bcValue') ? $('#bcValue').value : '');
    const note = $('#bcNote') ? $('#bcNote').value.trim() : '';
    if (isNaN(val)) { toast('Enter the benefit value'); return; }
    const pr0 = (init.postReview && typeof init.postReview === 'object') ? { ...init.postReview } : {};
    if (!pr0.benefitAnchor) { const primR = (init.results || []).find(r => r.flavor === '$') || (init.results || [])[0]; pr0.benefitAnchor = primR && primR.driver && primR.driver.liveOn ? String(primR.driver.liveOn).slice(0, 10) : (pr0.actualFinish || asOf()); }
    pr0.benefitChecks = { ...(pr0.benefitChecks || {}), [String(day)]: { value: val, recordedOn: asOf(), note: note.slice(0, 200) } };
    init.postReview = pr0;
    savePortfolioData(); logChange('pir.check', 'initiative', init.id, init.shortName, day + '-day benefit check recorded: ' + val + (note ? ' — ' + note : ''));
    renderDetail(); toast(day + '-day benefit check saved');
  });
  $('#backBtn').addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = '#/'; });
  const fb = $('#followBtn'); if (fb) fb.addEventListener('click', () => {
    if (SERVER.on && !SERVER.user) { toast('Sign in to follow initiatives'); return; }
    if (state.follows.includes(init.id)) state.follows = state.follows.filter(x => x !== init.id); else state.follows = [...state.follows, init.id];
    persist(); syncFollowsToServer(); renderDetail(); toast(state.follows.includes(init.id) ? 'Following — it now shows on the Feed' : 'Unfollowed');
  });
  ['postUpdateBtn', 'postUpdateBtn2'].forEach(id => { const b = $('#' + id); if (b) b.addEventListener('click', () => openPostSheet(init.id)); });
  const rollB = $('#rollupOpenBtn'); if (rollB) rollB.addEventListener('click', () => openInitRollupSheet(init.id));
  const editB = $('#editInitBtn'); if (editB) editB.addEventListener('click', () => openEditSheet(init.id));
  const notifyNow = () => { const cb = $('#notifyAccess'); return cb ? !!cb.checked : true; };
  const addEd = $('#addInitEditor'); if (addEd) addEd.addEventListener('submit', (ev) => { ev.preventDefault(); setEditGrant(init, null, String(new FormData(addEd).get('person') || ''), true, notifyNow()); });
  document.querySelectorAll('[data-revoke-init-editor]').forEach(b => b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (!dangerArmed(b, 'Click again to remove')) return; setEditGrant(init, null, b.dataset.revokeInitEditor, false, notifyNow()); }));
  document.querySelectorAll('[data-grant-proj]').forEach(fm => fm.addEventListener('submit', (ev) => { ev.preventDefault(); const pr = (init.projects || []).find(p => p.id === fm.dataset.grantProj); if (pr) setEditGrant(init, pr, String(new FormData(fm).get('person') || ''), true, notifyNow()); }));
  document.querySelectorAll('[data-revoke-proj-editor]').forEach(b => b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (!dangerArmed(b, 'Click again to remove')) return; const seg = String(b.dataset.revokeProjEditor || '').split('|'); const pr = (init.projects || []).find(p => p.id === seg[0]); if (pr) setEditGrant(init, pr, seg.slice(1).join('|'), false, notifyNow()); }));
  const jumpB = $('#jumpUpdates'); if (jumpB) jumpB.addEventListener('click', () => { const u = $('#updatesBlock'); if (u) u.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  const shb = $('#shareBtn'); if (shb) shb.addEventListener('click', () => { const baseUrl = location.origin + location.pathname; openShare({ scope: 'initiative', defaultFormat: 'text', initId: init.id, title: init.name, text: `${init.name} (${init.group}) — ${derived.label}. ${init.why ? 'Why: ' + init.why + '. ' : ''}${init.narrative || ''}`.trim(), url: baseUrl + '#/initiative/' + init.id }); });
  document.querySelectorAll('.res-edit').forEach(f => f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const id = f.dataset.res; const v = parseFloat(f.querySelector('input').value); if (isNaN(v)) return;
    const r = init.results.find(x => x.id === id); if (!r) return;
    const beforeVal = L.fmtValue(r);
    r.current = v; state.resultOverrides[id] = v; if (typeof saveData === 'function') { saveData(); } else { persist(); broadcast('result'); }
    logChange('result.update', 'result', init.id, init.shortName, r.label + ': ' + beforeVal + ' → ' + L.fmtValue(r));
    renderDetail();
    toast('Result updated · the brief and feed now show it');
  }));
  const form = $('#planForm');
  if (form) {
    const escBox = $('#planEsc'), askField = $('#askField');
    escBox.addEventListener('change', () => { askField.hidden = !escBox.checked; });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const prevPlan = state.plans[init.id] || {};
      const nextPlan = { what: $('#planWhat').value.trim(), owner: $('#planOwner').value.trim(), when: $('#planWhen').value, escalate: $('#planEsc').checked, ask: $('#planAsk').value.trim(), askTo: $('#planAskTo') ? $('#planAskTo').value : 'unknown' };
      state.plans[init.id] = nextPlan;
      persist(); logChange('plan.save', 'plan', init.id, init.shortName, planChangeDetail(prevPlan, nextPlan)); broadcast('plan'); renderDetail(); toast('Plan saved · the Brief and Feed now show it');
    });
  }

  // ----- PMO in-app editing: Helm can be the source of truth without another tool -----
  const saveData = () => { persist(); try { localStorage.setItem(DATA_KEY, JSON.stringify(state.data)); } catch { /* ignore */ } broadcast('data'); };
  const initEdit = $('#initEditForm');
  if (initEdit) initEdit.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(initEdit);
    init.owner = String(fd.get('owner') || '').trim(); init.sponsor = String(fd.get('sponsor') || '').trim();
    init.status = String(fd.get('status')); init.reportedHealth = String(fd.get('reportedHealth')); init.approval = String(fd.get('approval'));
    const inv = parseFloat(String(fd.get('investment'))); if (!isNaN(inv)) init.investment = Math.round(inv * 10) / 10;
    init.narrative = String(fd.get('narrative') || '').trim();
    init.updateDelegate = String(fd.get('updateDelegate') || '');
    saveData(); renderDetail(); toast('Initiative details saved');
  });
  document.querySelectorAll('.ms-state').forEach(sel => sel.addEventListener('change', () => {
    const pr = init.projects.find(p => p.id === sel.dataset.pid); if (!pr) return;
    const t = pr.tasks.find(x => x.name === sel.dataset.task); if (!t) return;
    const beforeState = t.state || 'Not recorded';
    t.state = sel.value;
    const m = init.milestones.find(x => x.project === pr.name && x.name === t.name); if (m) m.state = t.state;
    saveData(); logChange('task.status', 'task', init.id, init.shortName, pr.name + ' · ' + t.name + ': ' + beforeState + ' → ' + (t.state || 'Not recorded')); renderDetail(); toast('Task status updated');
  }));
  document.querySelectorAll('.add-task').forEach(fm => fm.addEventListener('submit', (ev) => {
    ev.preventDefault(); const pr = init.projects.find(p => p.id === fm.dataset.pid); if (!pr) return;
    const fd = new FormData(fm); const name = String(fd.get('tname') || '').trim(); const end = String(fd.get('end') || '');
    if (!name || !end) return; const points = Math.max(1, parseInt(String(fd.get('points') || '3'), 10) || 3);
    pr.tasks.push({ name, start: asOf(), end, state: 'Not Started', points });
    init.milestones.push({ name, project: pr.name, start: asOf(), end, state: 'Not Started', points });
    saveData(); logChange('task.add', 'task', init.id, init.shortName, pr.name + ' · ' + name + ' — due ' + L.fmtDate(end) + ' · ' + points + ' pts'); renderDetail(); toast('Task added to ' + pr.name);
  }));
  document.querySelectorAll('.task-edit').forEach(fm => fm.addEventListener('submit', (ev) => {
    ev.preventDefault(); const pr = init.projects.find(p => p.id === fm.dataset.pid); if (!pr) return;
    const old = fm.dataset.task; const t = pr.tasks.find(x => x.name === old); if (!t) return;
    const fd = new FormData(fm); const nm = String(fd.get('tname') || '').trim() || t.name; const end = String(fd.get('end') || t.end); const pts = Math.max(1, parseInt(String(fd.get('points') || t.points || 3), 10) || 3);
    const beforeTask = t.name + ' · due ' + L.fmtDate(t.end) + ' · ' + t.points + ' pts';
    t.name = nm; t.end = end; t.points = pts;
    const m = init.milestones.find(x => x.project === pr.name && x.name === old); if (m) { m.name = nm; m.end = end; m.points = pts; }
    saveData(); logChange('task.edit', 'task', init.id, init.shortName, pr.name + ': ' + beforeTask + ' → ' + t.name + ' · due ' + L.fmtDate(t.end) + ' · ' + t.points + ' pts'); renderDetail(); toast('Task saved');
  }));
  document.querySelectorAll('[data-taskdel]').forEach(b => b.addEventListener('click', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    if (!dangerArmed(b, 'Click again to delete')) return;
    const pr = init.projects.find(p => p.id === b.dataset.taskdel); if (!pr) return; const nm = b.dataset.taskname;
    pr.tasks = pr.tasks.filter(x => x.name !== nm); init.milestones = init.milestones.filter(m => !(m.project === pr.name && m.name === nm));
    saveData(); logChange('task.delete', 'task', init.id, init.shortName, pr.name + ' · ' + nm); renderDetail(); toast('Task deleted');
  }));
  const addProject = $('#addProject');
  if (addProject) addProject.addEventListener('submit', (ev) => {
    ev.preventDefault(); const name = String(new FormData(addProject).get('pname') || '').trim(); if (!name) return;
    init.projects = init.projects || [];
    init.projects.push({ id: init.id + '-p' + (init.projects.length + 1) + '-' + Date.now().toString(36), name, lead: '', leadRole: 'delivery lead', status: 'On Track', percent: 0, narrative: 'Newly added — no update yet.', tasks: [] });
    saveData(); logChange('project.add', 'project', init.id, init.shortName, name); renderDetail(); toast('Project added');
  });
  const addResult = $('#addResult');
  if (addResult) addResult.addEventListener('submit', (ev) => {
    ev.preventDefault(); const fd = new FormData(addResult); const label = String(fd.get('label') || '').trim(); const flavor = String(fd.get('flavor')); const target = parseFloat(String(fd.get('target'))); const current = parseFloat(String(fd.get('current')));
    if (!label || isNaN(target) || isNaN(current)) return;
    const firstPr = (init.projects || [])[0];
    const liveTask = firstPr ? firstPr.tasks.find(t => t.state === 'Completed') : null;
    init.results = init.results || [];
    init.results.push({ id: 'res-' + init.id + '-' + Date.now().toString(36), flavor, label, unit: flavor === '$' ? '$M' : '%', target, baseline: 0, current, lowerIsBetter: false, periodStart: liveTask ? liveTask.end : asOf(), periodEnd: asOf().slice(0, 4) + '-12-31', driver: { projectId: firstPr ? firstPr.id : '', project: firstPr ? firstPr.name : '', task: liveTask ? liveTask.name : 'Go-live gate to confirm', liveOn: liveTask ? liveTask.end : asOf(), live: !!liveTask }, why: '' });
    const nr = init.results[init.results.length - 1];
    saveData(); logChange('result.add', 'result', init.id, init.shortName, label + ' added — current ' + L.fmtValue(nr) + ', target ' + L.fmtValue(nr, nr.target)); renderDetail(); toast('Result added' + (liveTask ? '' : ' — waiting on go-live'));
  });
  document.querySelectorAll('[data-golive]').forEach(b => b.addEventListener('click', () => {
    const r = init.results.find(x => x.id === b.dataset.golive); if (!r || !r.driver) return;
    r.driver.live = true; r.driver.liveOn = asOf(); r.periodStart = asOf(); r.current = r.baseline;
    saveData(); logChange('result.live', 'result', init.id, init.shortName, r.label + ' marked live — pace starts from today'); renderDetail(); toast('Marked live — pace starts from today');
  }));
  const addBlocker = $('#addBlocker');
  if (addBlocker) addBlocker.addEventListener('submit', (ev) => {
    ev.preventDefault(); const fd = new FormData(addBlocker); const title = String(fd.get('btitle') || '').trim(); if (!title) return;
    const owner = String(fd.get('bowner') || init.owner || currentUser().name);
    const bv = String(fd.get('blocks') || ''); let blocks = null;
    if (bv) { const seg = bv.split('|'); const kind = seg[0]; const pid = seg[1]; const nm = seg.slice(2).join('|'); const bpr = (init.projects || []).find(p => p.id === pid); if (kind === 'proj' && bpr) blocks = { projectId: bpr.id, projectName: bpr.name, taskName: '' }; else if (kind === 'task' && bpr) blocks = { projectId: bpr.id, projectName: bpr.name, taskName: nm }; }
    init.blockers = init.blockers || [];
    init.blockers.push({ id: init.id + '-b' + Date.now().toString(36), title, owner, openedOn: asOf(), resolvedOn: null, decidedOn: null, decidedBy: '', waitingOn: owner, estimateImpactDays: Math.max(1, parseInt(String(fd.get('days') || '10'), 10) || 10), blocks, private: fd.get('bprivate') === 'on' });
    if (!init.why) init.why = title;
    saveData(); logChange('blocker.add', 'blocker', init.id, init.shortName, title + ' — owner ' + owner + ' · +' + Math.max(1, parseInt(String(fd.get('days') || '10'), 10) || 10) + ' days' + (blocks ? ' · holds up ' + (blocks.taskName || blocks.projectName) : '')); renderDetail(); toast('Blocker added — owned by ' + owner + ' · forecast and ageing updated');
  });
  document.querySelectorAll('.blk-resolve').forEach(fm => fm.addEventListener('submit', (ev) => {
    ev.preventDefault(); const b = (init.blockers || []).find(x => x.id === fm.dataset.bid); if (!b) return;
    const fd = new FormData(fm); const prevB = { resolvedOn: b.resolvedOn, decidedOn: b.decidedOn, decidedBy: b.decidedBy, movedEstimateDays: b.movedEstimateDays }; b.resolvedOn = asOf(); b.decidedOn = asOf(); b.decidedBy = currentUser().name; b.movedEstimateDays = Math.max(0, parseInt(String(fd.get('moved') || '0'), 10) || 0);
    saveData(); logChange('blocker.resolve', 'blocker', init.id, init.shortName, b.title + ' — estimate moved ' + b.movedEstimateDays + ' days earlier'); renderDetail(); toast('Blocker marked unblocked — estimate moved ' + b.movedEstimateDays + ' days earlier', () => { Object.assign(b, prevB); saveData(); renderDetail(); toast('Restored — blocker is open again'); });
  }));
  const iab = $('#initActionsBtn'); const iam = $('#initActionsMenu');
  if (iab && iam) {
    const shutMenu = () => { iam.hidden = true; iab.setAttribute('aria-expanded', 'false'); };
    iab.addEventListener('click', (ev) => {
      ev.stopPropagation(); const open = iam.hidden; iam.hidden = !open; iab.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { const first = iam.querySelector('.am-item'); if (first) { try { first.focus(); } catch { /* ignore */ } } }
    });
    iam.querySelectorAll('.am-item').forEach(b => b.addEventListener('click', () => { setTimeout(() => { if (b.dataset.armed !== '1') shutMenu(); }, 0); }));
    const focusFlash = (el, delayFocus) => {
      if (!el) return;
      if (el.tagName === 'DETAILS') el.open = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.remove('flash-block'); void el.offsetWidth; el.classList.add('flash-block');
      setTimeout(() => el.classList.remove('flash-block'), 2600);
      if (delayFocus) setTimeout(() => { try { delayFocus(); } catch { /* ignore */ } }, 450);
    };
    const actAccess = iam.querySelector('[data-act="access"]');
    if (actAccess) actAccess.addEventListener('click', () => { const ab = document.getElementById('accessBlock'); focusFlash(ab, () => { const inp = ab.querySelector('.add-editor .combo-input, .add-editor select'); if (inp) { inp.focus(); } }); });
    const actPlan = iam.querySelector('[data-act="plan"]');
    if (actPlan) actPlan.addEventListener('click', () => { const pb = document.getElementById('planBlock'); focusFlash(pb, () => { const w = pb.querySelector('#planWhat'); if (w) w.focus(); }); });
    const actLink = iam.querySelector('[data-act="copy-link"]');
    if (actLink) actLink.addEventListener('click', () => { const url = location.origin + location.pathname + '#/initiative/' + init.id; const ok = copyToClipboard(url); toast(ok ? 'Initiative link copied' : url); });
    const actPort = iam.querySelector('[data-act="portfolio"]');
    if (actPort) actPort.addEventListener('click', () => { location.hash = '#/portfolio'; });
    const actQuick = iam.querySelector('[data-act="quick-update"]');
    if (actQuick) actQuick.addEventListener('click', () => { setTimeout(() => openQuickUpdateSheet(init.id), 0); });
  }
  const arch = $('#archiveBtn');
  if (arch) arch.addEventListener('click', () => {
    if (!dangerArmed(arch, 'Click again to archive')) return;
    state.data.initiatives = state.data.initiatives.filter(x => x.id !== init.id);
    state.data.archived = state.data.archived || [];
    state.data.archived.push(init);
    const prevFollows = state.follows.slice();
    state.follows = state.follows.filter(x => x !== init.id);
    syncFollowsToServer();
    saveData(); logChange('initiative.archive', 'initiative', init.id, init.shortName, 'Archived'); buildSearchIndex();
    toast('Archived ' + init.shortName, () => { state.data.initiatives.push(init); state.data.archived = (state.data.archived || []).filter(x => x.id !== init.id); state.follows = prevFollows; syncFollowsToServer(); saveData(); logChange('initiative.restore', 'initiative', init.id, init.shortName, 'Restored from archive'); buildSearchIndex(); location.hash = '#/initiative/' + init.id; toast('Restored ' + init.shortName); });
    location.hash = '#/portfolio';
  });
  document.querySelectorAll('.proj-edit-form').forEach(fm => fm.addEventListener('submit', (ev) => {
    ev.preventDefault(); const pr = (init.projects || []).find(p => p.id === fm.dataset.proj); if (!pr) return;
    const fd = new FormData(fm); const oldName = pr.name; const newName = String(fd.get('pname') || '').trim() || pr.name;
    pr.name = newName; pr.lead = String(fd.get('lead') || '').trim(); pr.status = String(fd.get('status') || pr.status);
    pr.percent = Math.max(0, Math.min(100, parseInt(String(fd.get('percent') || pr.percent), 10) || 0)); pr.narrative = String(fd.get('pnarr') || '').trim();
    if (newName !== oldName) {
      (init.milestones || []).forEach(m => { if (m.project === oldName) m.project = newName; });
      (init.results || []).forEach(r => { if (r.driver && r.driver.project === oldName) r.driver.project = newName; });
    }
    saveData(); logChange('project.edit', 'project', init.id, init.shortName, oldName === newName ? newName : oldName + ' → ' + newName); renderDetail(); toast('Project saved');
  }));
  document.querySelectorAll('.res-detail-form').forEach(fm => fm.addEventListener('submit', (ev) => {
    ev.preventDefault(); const r = (init.results || []).find(x => x.id === fm.dataset.resDetail); if (!r) return;
    const fd = new FormData(fm); const label = String(fd.get('label') || '').trim(); const target = parseFloat(String(fd.get('target')));
    if (!label || isNaN(target)) return;
    r.label = label; r.target = target; r.why = String(fd.get('why') || '').trim();
    saveData(); logChange('result.details', 'result', init.id, init.shortName, r.label + ' · target ' + L.fmtValue(r, r.target)); renderDetail(); toast('Result details saved — target is now ' + L.fmtValue(r, r.target));
  }));
  wireSearchableSelects($('#main'));
  wirePresence(init.id);
  wireWhatIf(init);
  wireCommentForms($('#main'));
  applyPostFocus(main);
  if (state.postFocus) { state.postFocus = false; if (canPostFor(init)) openPostSheet(init.id); else { const ub = $('#updatesBlock'); if (ub) ub.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
}

function attainmentExplain(r) { const a = L.attainmentInfo(r, asOf()); return `Result: ${a.label} — ${L.fmtPct(a.progress)} of the way from baseline to goal.`; }
function explainPace(r, p) {
  const cur = L.fmtValue(r), tgt = L.fmtValue(r, r.target), exp = L.fmtValue(r, p.expectedValue);
  if (p.state === 'hit') return `Target reached: ${cur} against a ${tgt} target.`;
  if (p.state === 'ahead') return `Ahead of pace: ${cur} against ${exp} expected by today; ${L.fmtPct(p.ratio)} of the pace needed to hit ${tgt}.`;
  if (p.state === 'onpace') return `On pace: ${cur} against ${exp} expected by today; ${L.fmtPct(p.ratio)} of the pace needed to hit ${tgt}.`;
  if (p.state === 'behind') return `Behind pace: ${cur} against ${exp} expected by today — ${L.fmtPct(p.ratio)} of the pace needed to hit ${tgt}. Below 90% counts as behind; below 75% is critical.`;
  return `Critical: ${cur} against ${exp} expected by today — ${L.fmtPct(p.ratio)} of the pace needed to hit ${tgt}. Below 75% of expected pace is critical.`;
}

// ============================================================
// SOURCES — loaded sources, file mapping kept deliberately small, and direct app-to-app mappings
// ============================================================
const DEFAULT_FIELD_MAP = (() => { const m = {}; for (const [src, , canonical] of SEED_COLUMNS) if (canonical !== 'Ignore' && !m[canonical]) m[canonical] = src; return m; })();
function defaultFieldMap() { return { ...DEFAULT_FIELD_MAP }; }
const HELM_CORE = [
  ['Initiative', 'The initiative (program) a row belongs to'],
  ['Milestone', 'Task or milestone inside the project'],
  ['End date', 'When the task is due'],
  ['Milestone status', 'Completed · In progress · Not started · On hold'],
  ['Owner', 'The accountable leader'],
  ['ExCom sponsor', 'The executive sponsor'],
  ['Business POC', 'The person who can answer questions'],
  ['Reported health (initiative)', 'What the team reports: Green, Yellow or Red'],
  ['Group', 'Domain — Technology, Sales, Operations…'],
  ['Investment ($M)', 'Committed investment'],
];
const HELM_OPTIONAL = [
  ['Start date', 'When the task starts'],
  ['Milestone health', 'Health flag on the task'],
  ['Strat funded', 'Funded from the strategy pot (yes / no)'],
  ['ExCom approval', 'Approved or on hold'],
  ['Initiative status', 'In Execution · In Discovery · Complete…'],
  ['PgM', 'Program manager'],
  ['Acting PM', 'Acting project manager'],
  ['Interdependency (parent)', 'Another work item depends on this one'],
  ['Interdependency (child)', 'This work item depends on another'],
  ['Demand # (ServiceNow)', 'Demand record reference'],
  ['Mitigation plan', 'Recovery plan copied from the file'],
];
const CONNECTORS = [
  { id: 'jira', name: 'Jira', kind: 'map', wave: 1, line: 'Epics and issues, mapped straight to initiatives and tasks', map: [['Epic', 'Initiative'], ['Issue / Story', 'Task'], ['Due date', 'Due date'], ['Status', 'Task status'], ['Assignee', 'Owner'], ['Fix version', 'Milestone'], ['Labels', 'Domain · Segment · Program'], ['Custom field: health', 'Reported health']] },
  { id: 'azure', name: 'Azure DevOps', kind: 'map', line: 'Epics, work items and dates', map: [['Epic', 'Initiative'], ['Work item', 'Task'], ['Target date', 'Due date'], ['State', 'Task status'], ['Assigned to', 'Owner'], ['Iteration path', 'Milestone'], ['Tags', 'Domain · Segment · Program']] },
  { id: 'airtable', name: 'Airtable', kind: 'map', wave: 1, line: 'Any table or view — columns matched by name', map: [['Table', 'Initiative'], ['Primary field', 'Task'], ['Due date column', 'Due date'], ['Status column', 'Task status'], ['Owner column', 'Owner'], ['Linked record', 'Project'], ['Single select', 'Domain · Segment · Program']] },
  { id: 'sheets', name: 'Google Sheets', kind: 'map', wave: 1, line: 'Any tab — headers matched automatically', map: [['Sheet tab', 'Initiative'], ['Header row', 'Tasks'], ['Due date', 'Due date'], ['Status', 'Task status'], ['Owner', 'Owner'], ['Labels', 'Domain · Segment · Program'], ['Health', 'Reported health']] },
  { id: 'excel', name: 'Excel / SharePoint', kind: 'map', wave: 1, line: 'Workbook or list — columns matched by header', map: [['Sheet', 'Initiative'], ['Rows', 'Tasks'], ['Due date', 'Due date'], ['Status', 'Task status'], ['Owner', 'Owner'], ['Health', 'Reported health']] },
  { id: 'smartsheet', name: 'Smartsheet', kind: 'map', line: 'Sheets, rows and dates', map: [['Sheet', 'Initiative'], ['Row', 'Task'], ['End date', 'Due date'], ['Status', 'Task status'], ['Assigned to', 'Owner'], ['Health', 'Reported health']] },
  { id: 'monday', name: 'Monday.com', kind: 'map', line: 'Boards and items', map: [['Board', 'Initiative'], ['Item', 'Task'], ['Timeline end', 'Due date'], ['Status', 'Task status'], ['Owner', 'Owner'], ['Labels', 'Domain · Segment · Program']] },
  { id: 'asana', name: 'Asana', kind: 'map', line: 'Projects and tasks', map: [['Project', 'Initiative'], ['Task', 'Task'], ['Due date', 'Due date'], ['Completed', 'Task status'], ['Assignee', 'Owner'], ['Custom field: health', 'Reported health']] },
  { id: 'servicenow', name: 'ServiceNow', kind: 'map', line: 'Demand records and portfolio items', map: [['Demand', 'Initiative'], ['Demand state', 'Initiative status'], ['Requested by', 'Owner'], ['Business case', 'Investment ($M)'], ['Approval', 'ExCom approval']] },
  { id: 'entra', name: 'Microsoft Entra ID', kind: 'auth', wave: 1, line: 'Single sign-on and roles from your groups', map: [] },
  { id: 'slack', name: 'Slack & Teams', kind: 'send', wave: 1, line: 'Send the brief, asks and decisions where people work', map: [] },
];
function defaultFieldMapFor() { return defaultFieldMap(); }

function renderFeeds() {
  const canEdit = canAdminAny();
  const dis = canEdit ? '' : 'disabled';
  const fm = state.fieldMap || defaultFieldMap();
  const colNames = SEED_COLUMNS.map(c => c[0]);
  const matchedCols = new Set(Object.values(fm).filter(Boolean));
  const coreMatched = HELM_CORE.filter(([f]) => fm[f]).length;
  const unusedCols = colNames.filter(c => !matchedCols.has(c));
  const autoMatched = (f, src) => !!src && DEFAULT_FIELD_MAP[f] === src;
  const optionalMapped = HELM_OPTIONAL.filter(([f]) => fm[f]);
  const optionalMissing = HELM_OPTIONAL.filter(([f]) => !fm[f]).map(([f]) => f);
  const row = ([f, desc]) => {
    const src = fm[f] || '';
    return `<div class="fmap-row ${src ? (autoMatched(f, src) ? 'is-auto' : 'is-manual') : 'is-missing'}"><div class="fmap-field"><b>${esc(f)}</b><span>${esc(desc)}</span></div><div class="fmap-sel"><select data-fmap="${esc(f)}" aria-label="Source column for ${esc(f)}" ${dis}><option value="">Not in this file</option>${colNames.map(c => `<option value="${esc(c)}" ${src === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div><div class="fmap-tag">${src ? (autoMatched(f, src) ? 'Auto-matched' : 'Changed by you') : 'Not in this file'}</div></div>`;
  };
  const conn = state.connector ? CONNECTORS.find(c => c.id === state.connector) : null;
  const connPreview = conn ? `<div class="conn-preview">
      <div class="conn-head"><div><div class="conn-name">${esc(conn.name)}</div><div class="conn-line">${esc(conn.line)}</div></div><button type="button" class="btn small ghost" id="connClose">Close</button></div>
      ${conn.map.length ? `<table class="conn-map"><thead><tr><th>${esc(conn.name)} field</th><th>Helm field</th></tr></thead><tbody>${conn.map.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
        <div class="conn-actions"><button type="button" class="btn small primary" data-connect="${esc(conn.id)}" ${dis}>Use this direct mapping</button><span class="plan-hint">Nothing to set up by hand. Demo: the connection is simulated.</span></div>`
      : `<p class="plan-hint" style="margin-top:8px">${conn.kind === 'auth' ? 'Single sign-on: Helm uses Entra ID for sign-in and reads roles from your security groups.' : 'Outbound notifications: Helm pushes the brief, asks and decisions to your channels.'}</p><div class="conn-actions"><button type="button" class="btn small primary" data-connect="${esc(conn.id)}" ${dis}>${conn.kind === 'auth' ? 'Connect SSO' : 'Connect'} (demo)</button></div>`}
    </div>` : '';
  const connectorChips = CONNECTORS.map(c => `<button type="button" class="conn-chip ${state.connector === c.id ? 'is-on' : ''}" data-conn="${c.id}" ${dis}><b>${esc(c.name)}</b><span>${esc(c.wave === 1 ? 'Wave 1 · direct' : c.kind === 'map' ? 'Direct mapping' : c.kind === 'auth' ? 'SSO' : 'Send')}</span></button>`).join('');
  const html = `<div class="view view-enter">
    <header class="page-head">
      <h1>Sources</h1>
      <p>Where Helm gets its data. Upload a file and Helm matches the columns for you, or connect an app and it maps field-to-field with nothing to configure. Nothing is written back to the source.</p>
    </header>
    ${canEdit ? '' : `<div class="roles-only"><span>Sources are managed by the PMO Operator role. You are viewing as Exec.</span><button type="button" class="btn small primary" id="toPmo">Switch to PMO</button></div>`}
    <div class="sources-grid">
      <div>
        <section>
          <div class="sec-head"><h2>Loaded source</h2><span class="count">1 active</span></div>
          <div class="feed-item">
            <div>
              <div class="feed-name">Halden strategy portfolio — master</div>
              <div class="feed-meta">CSV export · loaded ${esc(state.feedLoadedAt)} · reloading replaces this snapshot</div>
              <div class="feed-stats">
                <span class="feed-stat"><b>${state.data.initiatives.length}</b> initiatives</span>
                <span class="feed-stat"><b>${state.data.initiatives.reduce((a, i) => a + (i.projects || []).length, 0)}</b> projects</span>
                <span class="feed-stat"><b>${state.data.initiatives.reduce((a, i) => a + i.milestones.length, 0)}</b> tasks</span>
                <span class="feed-stat"><b>${coreMatched}</b> of ${HELM_CORE.length} core fields</span>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-end">
              ${pill('good', 'Active')}
              <button type="button" class="btn small ${canEdit ? '' : 'ghost'}" id="reloadFeed" ${dis}>Reload snapshot</button>
            </div>
          </div>
          <div class="data-io">
            <button type="button" class="btn small" id="exportJson">Export Helm JSON</button>
            <button type="button" class="btn small ghost" id="exportCsv">Export tasks CSV</button>
            ${isAdmin() ? '<label class="btn small ghost" for="importJson">Import Helm JSON</label><input type="file" id="importJson" accept=".json" hidden><button type="button" class="btn small ghost" id="resetData">Reset to demo data</button>' : ''}
            <span class="plan-hint">Interchange: work in Helm or in an app and bring the file across — Helm keeps one snapshot as the source of truth.</span>
          </div>
          <div class="drop">
            <strong>Upload a CSV or Excel file</strong>
            <p>Headers are matched automatically. You only touch a field if the match is wrong.</p>
            <input type="file" id="fileIn" accept=".csv,.xlsx,.xls" ${dis} aria-label="Choose a file">
          </div>
          <p class="plan-hint" id="fileNote"></p>
        </section>
        <section style="margin-top:28px">
          <div class="sec-head"><h2>Connect an app</h2><span class="count">direct mapping — nothing to configure</span></div>
          <p class="plan-hint">Pick an app to see how its fields land in Helm.</p>
          <div class="conn-grid">${connectorChips}</div>
          ${connPreview}
        </section>
      </div>
      <div>
        <section>
          <div class="sec-head"><h2>What Helm reads from this file</h2><span class="count" id="mapCount">${coreMatched} of ${HELM_CORE.length} core fields matched</span></div>
          <p class="plan-hint">Matched from the headers. Change a field only if it is wrong — the rest stays as it is.</p>
          <div class="fmap">${HELM_CORE.map(row).join('')}</div>
          ${optionalMapped.length ? `<details class="unused fmap-opt"><summary>Also read from this file: ${optionalMapped.length} more fields (${esc(optionalMapped.map(([f]) => f).join(', '))})</summary><div class="fmap-more">${optionalMapped.map(row).join('')}</div></details>` : ''}
          ${unusedCols.length ? `<details class="unused"><summary>${unusedCols.length} column${unusedCols.length === 1 ? '' : 's'} in this file are not used</summary><p>${esc(unusedCols.join(' · '))}</p></details>` : ''}
          ${optionalMissing.length ? `<p class="plan-hint">Not in this file (fine — Helm fills these when you add results and plans in the app): ${esc(optionalMissing.join(', '))}.</p>` : ''}
          <div class="map-summary">
            <button type="button" class="btn small primary" id="saveMap" ${dis}>Save mapping</button>
            <button type="button" class="btn small ghost" id="loadSnap" ${dis}>Load snapshot</button>
            <span class="plan-hint" id="mapSavedHint">${state.mappingSavedAt ? 'Mapping saved ' + esc(state.mappingSavedAt) : 'Mapping is remembered for the next upload of this file.'}</span>
          </div>
        </section>
      </div>
    </div>
  </div>`;
  const main = $('#main'); main.innerHTML = html;
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  const toPmo = $('#toPmo'); if (toPmo) toPmo.addEventListener('click', () => setRole('pmo'));
  document.querySelectorAll('[data-fmap]').forEach(sel => sel.addEventListener('change', () => {
    const f = sel.dataset.fmap; const v = sel.value || null;
    if (v) { for (const k of Object.keys(state.fieldMap)) if (k !== f && state.fieldMap[k] === v) state.fieldMap[k] = null; }
    state.fieldMap[f] = v; state.mappingSavedAt = null; persist();
    renderFeeds(); toast('Mapping updated — save it when you are happy');
  }));
  document.querySelectorAll('[data-conn]').forEach(b => b.addEventListener('click', () => { state.connector = state.connector === b.dataset.conn ? null : b.dataset.conn; renderFeeds(); if (state.connector) { const el = $('.conn-preview'); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }));
  const cc = $('#connClose'); if (cc) cc.addEventListener('click', () => { state.connector = null; renderFeeds(); });
  document.querySelectorAll('[data-connect]').forEach(b => b.addEventListener('click', () => { const c = CONNECTORS.find(x => x.id === b.dataset.connect); if (!c) return; if (c.kind === 'map') toast(c.name + ' connected · direct mapping active (demo)'); else if (c.kind === 'auth') toast(c.name + ' SSO connected (demo)'); else toast(c.name + ' connected (demo)'); state.connector = null; renderFeeds(); }));
  const saveMap = $('#saveMap'); if (saveMap) saveMap.addEventListener('click', () => { state.mappingSavedAt = 'just now'; persist(); $('#mapSavedHint').textContent = 'Mapping saved just now'; toast('Mapping saved for the Halden portfolio'); });
  const loadSnap = $('#loadSnap'); if (loadSnap) loadSnap.addEventListener('click', () => { state.feedLoadedAt = 'just now'; persist(); toast('Snapshot loaded · replaces the previous snapshot'); renderFeeds(); });
  const reloadFeed = $('#reloadFeed'); if (reloadFeed) reloadFeed.addEventListener('click', () => { state.feedLoadedAt = 'just now'; persist(); toast('Snapshot loaded · replaces the previous snapshot'); renderFeeds(); });
  const ej = $('#exportJson'); if (ej) ej.addEventListener('click', () => { downloadFile(`helm-portfolio-${asOf()}.json`, JSON.stringify(state.data, null, 1), 'application/json'); toast('Exported Helm JSON — the full portfolio snapshot'); });
  const ec = $('#exportCsv'); if (ec) ec.addEventListener('click', () => { downloadFile(`helm-tasks-${asOf()}.csv`, exportCsvText(state.data), 'text/csv'); toast('Exported tasks CSV — one row per task'); });
  const ij = $('#importJson'); if (ij) ij.addEventListener('change', () => { const f = ij.files && ij.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { try { if (f.size > 8 * 1024 * 1024) { toast('That file is too large for the prototype (max 8 MB)'); return; } const obj = JSON.parse(String(rd.result)); if (!obj || typeof obj !== 'object' || !Array.isArray(obj.initiatives) || !obj.initiatives.length || obj.initiatives.length > 5000) throw new Error('not a Helm portfolio'); if (!obj.initiatives.every(i => i && typeof i.id === 'string' && typeof i.name === 'string' && Array.isArray(i.results) && Array.isArray(i.projects))) throw new Error('bad shape'); obj.meta = { ...(obj.meta || {}), generatedAt: (state.data.meta && state.data.meta.generatedAt) || 'imported' }; localStorage.setItem(DATA_KEY, JSON.stringify(obj)); toast('Imported Helm JSON — reloading with the imported portfolio'); setTimeout(() => location.reload(), 600); } catch (e) { toast('That file is not a Helm portfolio JSON export'); } }; rd.readAsText(f); });
  const rs = $('#resetData'); if (rs) rs.addEventListener('click', () => { localStorage.removeItem(DATA_KEY); toast('Reset to demo data — reloading'); setTimeout(() => location.reload(), 500); });
  const fileIn = $('#fileIn'); if (fileIn) fileIn.addEventListener('change', () => { const f = fileIn.files && fileIn.files[0]; $('#fileNote').textContent = f ? `“${f.name}” selected — in this prototype the Halden workbook is matched on the right.` : ''; });
}

// ============================================================
// DECISIONS — the ledger: informal in tone, exact in accountability
// ============================================================
function decisionOpenCard(o) {
  const init = o.init; const poc = init.poc || {}; const plan = state.plans[init.id] || o.plan || {};
  const rt = o.decider || L.deciderFor(state.data, init, plan);
  const canRoute = can('ask.route');
  const mine = rt.known && rt.name === currentUser().name;
  const kind = !rt.known ? 'needs a decision maker' : L.isExecDecider(rt) ? 'executive decision' : 'decision owner';
  const moreInfo = o.moreInfoOn ? `<span class="dec-kind" style="color:var(--cobalt)">More info requested ${esc(L.fmtDate(o.moreInfoOn))} — still open</span>` : '';
  const sel = (cur, legacy) => deciderSelectHTML('route-' + init.id, init, cur, legacy).replace('<select ', `<select data-ask-route="${esc(init.id)}" `);
  const where = !rt.known
    ? `<div class="route-box"><span class="route-ask">Who can actually decide this?</span>${canRoute ? sel('unknown', false) : '<span class="plan-hint">Only PMO, managers and executives can route a decision.</span>'}<p class="plan-hint">Pick whoever can make the call — a director or manager is fine. Not sure? PMO picks, or takes it up the reporting line.</p></div>`
    : `<div class="route-box"><span class="route-known">${L.isExecDecider(rt) ? 'Waiting on an executive' : 'Waiting on a decision owner (not exec level)'}: <b>${esc(rt.name)}</b>${rt.title ? ' · ' + esc(rt.title) : ''}</span>${canRoute ? `<details class="route-change"><summary>Change who decides</summary>${sel(rt.route === 'suggested' ? (rt.name || 'unknown') : rt.name, true)}</details>` : ''}</div>`;
  const decideBtn = (mine || can('ask.answer')) ? `<button type="button" class="btn small primary" data-decide="${esc(init.id)}">Decide now</button>` : '';
  return `<div class="dec-card is-open">
    <div class="dec-top"><span class="dec-kind">${esc(kind)}</span>${moreInfo}<span class="dec-when">${o.plan && o.plan.when ? 'wanted by ' + esc(L.fmtDate(o.plan.when)) : 'open'}</span></div>
    <p class="dec-ask">“${esc(o.ask)}”</p>
    <div class="dec-meta"><button type="button" class="linkish" data-open="${init.id}">${esc(init.name)}</button> · asked by <b>${esc(poc.name || 'POC')}</b> (${esc(poc.role || '')}) · ${esc(init.group)}</div>
    ${where}
    <div class="dec-actions">${decideBtn}<button type="button" class="btn small ghost" data-open="${init.id}">Open</button></div>
  </div>`;
}
function ftStep(cls, label, valueHTML, sub) {
  return `<li class="ft-step ${cls}"><span class="ft-dot" aria-hidden="true"></span><div class="ft-step-txt"><span class="ft-step-lbl">${esc(label)}</span><b>${valueHTML}</b>${sub ? `<small>${sub}</small>` : ''}</div></li>`;
}
function ftRowHTML(r, chased) {
  const tone = /declin/i.test(r.decision) ? 'bad' : /more\s*info/i.test(r.decision) ? 'warn' : 'good';
  const first = String(r.assignee || '').split(/\s+/)[0] || 'them';
  const initBtn = r.init ? `<button type="button" class="linkish ft-init" data-open="${esc(r.init.id)}">${esc(shorten(r.init.name, 46))}</button>` : `<b>${esc(r.initName)}</b>`;
  const statusTxt = r.stale ? 'Needs chase' : r.moreInfo ? 'Needs info' : r.finished ? 'Closed' : r.firstUpdateOn ? 'Updating' : 'Waiting';
  const statusCls = r.stale ? 'is-warn' : r.moreInfo ? 'is-info' : r.finished ? 'is-done' : r.firstUpdateOn ? 'is-ok' : 'is-wait';
  const askedStep = ftStep(r.askedOn ? 'is-done' : 'is-wait', 'Asked', r.askedOn ? esc(L.fmtDate(r.askedOn)) : 'Not logged', '');
  const decidedSub = (r.decidedOn ? esc(L.fmtDate(r.decidedOn)) : '') + (r.daysToDecide != null ? ' · ' + r.daysToDecide + 'd to decide' : '');
  const decidedStep = ftStep(r.moreInfo ? 'is-warn' : 'is-done', 'Decided', esc(r.decision || 'Recorded'), decidedSub);
  const ownerStep = ftStep('is-done', 'Owner', esc(r.assignee || 'Executive'), esc(r.assigneeRole || ''));
  let updStep;
  if (r.firstUpdateOn) updStep = ftStep('is-done', 'First update', esc(L.fmtDate(r.firstUpdateOn)), r.updateDays != null ? '+' + r.updateDays + 'd after decision' : '');
  else if (r.moreInfo) updStep = ftStep('is-warn', 'First update', 'Waiting on more info', 'Answer the ask, then update');
  else if (r.finished) updStep = ftStep('is-done', 'First update', 'Closed / done', r.note ? esc(shorten(r.note, 60)) : '');
  else if (r.stale) updStep = ftStep('is-bad', 'First update', 'No update · ' + r.sinceDecision + 'd', 'Stale — ask for a first update');
  else updStep = ftStep('is-wait', 'First update', 'Waiting', '');
  let benStep;
  if (r.declined) benStep = ftStep('is-wait', 'Benefit', 'Not pursued', '');
  else if (r.benefit) benStep = ftStep(['ahead', 'hit'].includes(r.benefit.key) ? 'is-done' : r.benefit.key === 'none' ? 'is-wait' : 'is-pace', 'Benefit', esc(r.benefit.label), r.benefit.pirPct != null ? r.benefit.pirPct + '% of the committed gain' : r.benefit.ratio != null ? L.fmtPct(r.benefit.ratio) + ' of pace' : '');
  else benStep = ftStep('is-wait', 'Benefit', 'No initiative link', '');
  const chaseKey = r.init ? r.init.id : r.id;
  const ch = chased[chaseKey] || null;
  const chaseBtn = r.stale ? (ch ? `<span class="ft-chased">Chased ${esc(L.fmtDate(ch.at))}${ch.by ? ' by ' + esc(ch.by) : ''}</span>` : `<button type="button" class="btn small primary" data-chase-follow="${esc(chaseKey)}" data-chase-name="${esc(r.assignee)}" data-chase-init="${esc(r.initName)}">Chase ${esc(first)}</button>`) : '';
  return `<article class="ft-row${r.stale ? ' is-stale' : ''}">
    <div class="ft-top">${initBtn}${pill(tone, r.decision || 'Recorded')}<span class="ft-status ${statusCls}">${statusTxt}</span>${chaseBtn}</div>
    <ol class="ft-steps">${askedStep}${decidedStep}${ownerStep}${updStep}${benStep}</ol>
    ${r.note ? `<p class="ft-note">${esc(r.note)}</p>` : ''}
  </article>`;
}
function renderDecisions() {
  const d = state.data, A = asOf();
  const led = L.decisionLedger(d, A, state.plans, state.group);
  const ft = L.decisionFollowThrough(d, A, state.plans, state.posts, state.group);
  const chases = state.chases || {};
  const unrouted = led.open.filter(o => o.decider && !o.decider.known);
  const routed = led.open.filter(o => o.decider && o.decider.known);
  const unroutedHTML = unrouted.map(decisionOpenCard).join('');
  const routedHTML = routed.map(decisionOpenCard).join('');
  const rows = led.decided.map(x => {
    const initName = x.init ? x.init.name : (x.initCode || 'Initiative');
    const poc = x.init && x.init.poc ? x.init.poc : null;
    const tone = /declin/i.test(x.decision) ? 'bad' : /more info/i.test(x.decision) ? 'warn' : 'good';
    const ft = x.followThrough || 'Recorded';
    const ftTone = /done/i.test(ft) ? 'good' : /under way|starting/i.test(ft) ? 'pace' : 'neutral';
    const days = x.daysToDecide != null ? `${x.daysToDecide} day${x.daysToDecide === 1 ? '' : 's'}` : 'same day';
    const when = x.decidedOn ? L.fmtDate(String(x.decidedOn).slice(0, 10)) : '';
    return `<div class="dec-row">
      <div class="dec-row-top">${pill(tone, x.decision)}${pill(ftTone, ft)}<span class="dec-when">${esc(when)}${x.askedOn ? ` · asked ${esc(L.fmtDate(x.askedOn))}` : ''} · decided in ${days}</span></div>
      <p class="dec-ask">“${esc(x.ask)}”</p>
      <div class="dec-meta">${x.init ? `<button type="button" class="linkish" data-open="${x.init.id}">${esc(initName)}</button> · ` : ''}<b>${esc(x.assignee || 'Executive')}</b> (${esc(x.assigneeRole || 'executive')}) makes it happen${poc ? ` with <b>${esc(poc.name)}</b> (${esc(poc.role)}), who raised it` : ''}.</div>
      ${x.note ? `<p class="dec-note">${esc(x.note)}</p>` : ''}
    </div>`;
  }).join('') || `<p class="q-meta" style="padding:10px 0">No decisions recorded yet.</p>`;
  const html = `<div class="view view-enter">
    <header class="page-head">
      <h1>Decisions</h1>
      <p>The decision ledger, kept informal: what was asked, who can actually decide, who makes it happen and where it stands. A decision can sit with a director or manager, not only an executive. If nobody knows who should decide, it is marked <b>unknown</b> and PMO — or whoever should know — routes it, or takes it up the reporting line.</p>
      <div class="page-head-tools"><button type="button" class="btn small ghost" id="decExport">Export CSV</button><label class="scope-inline"><span class="sr">Scope</span><select id="groupSel" aria-label="Filter by portfolio">${groupOptions()}</select></label></div>
    </header>
    <section class="dec-stats">
      <div><b>${led.open.length}</b><span>open decision ask${led.open.length === 1 ? '' : 's'}</span></div>
      <div><b>${unrouted.length}</b><span>need routing (unknown)</span></div>
      <div><b>${routed.filter(o => o.execAsk).length}</b><span>waiting on an executive</span></div>
      <div><b>${led.decided.length}</b><span>decided · demo log + live</span></div>
      <div><b>${led.medianDays != null ? led.medianDays + 'd' : '—'}</b><span>median time to decide</span></div>
      <div><b>${ft.metrics.medianUpdateDays != null ? ft.metrics.medianUpdateDays + 'd' : '—'}</b><span>median days to first update</span></div>
      <div><b${ft.metrics.stale ? ' class="dt-warn"' : ''}>${ft.metrics.stale}</b><span>stale follow-through${ft.metrics.stale === 1 ? '' : 's'} to chase</span></div>
    </section>
    <section class="d-block">
      <div class="sec-head"><h2>Needs routing</h2><span class="count">${unrouted.length} unknown · PMO or whoever knows picks the decider</span></div>
      ${unrouted.length ? `<div class="dec-list">${unroutedHTML}</div>` : '<p class="q-meta" style="padding:10px 0">Nothing is unassigned — every open ask has a named decider.</p>'}
    </section>
    <section class="d-block">
      <div class="sec-head"><h2>Waiting on a decision owner</h2><span class="count">${routed.length} open · executives, directors and managers</span></div>
      ${routed.length ? `<div class="dec-list">${routedHTML}</div>` : '<p class="q-meta" style="padding:10px 0">No open decision asks in this scope.</p>'}
    </section>
    <section class="d-block" id="followThroughBlock">
      <div class="sec-head"><h2>Follow-through — from decision to benefit</h2><span class="count">${ft.metrics.total} decided · ${ft.metrics.withUpdate} with a first update${ft.metrics.medianUpdateDays != null ? ' · median ' + ft.metrics.medianUpdateDays + 'd to first update' : ''}${ft.metrics.stale ? ' · ' + ft.metrics.stale + ' need a chase' : ''}</span></div>
      ${ft.rows.length ? `<div class="ft-list">${ft.rows.map(r => ftRowHTML(r, chases)).join('')}</div>` : '<p class="q-meta" style="padding:10px 0">No decisions recorded yet — follow-through appears once a decision is made.</p>'}
    </section>
    <section class="d-block">
      <div class="sec-head"><h2>Decision ledger</h2><span class="count">${led.decided.length} recorded</span></div>
      <div class="dec-list">${rows}</div>
    </section>
  </div>`;
  const main = $('#main'); main.innerHTML = html; window.scrollTo(0, 0);
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  wireSearchableSelects(main);
  const sel = $('#groupSel'); if (sel) sel.addEventListener('change', () => { state.group = sel.value; renderDecisions(); });
  const decX = $('#decExport'); if (decX) decX.addEventListener('click', exportDecisionsCSV);
  main.querySelectorAll('[data-chase-follow]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.chaseFollow; if (!id) return;
    state.chases = state.chases || {}; state.chases[id] = { at: asOf(), by: currentUser().name || 'Helm' }; persist(); renderDecisions();
    toast('Nudge sent to ' + (b.dataset.chaseName || 'the owner') + ' — asked for a first update on ' + (b.dataset.chaseInit || 'the initiative'));
  }));
}

// ============================================================
// VALUE — benefit realization, forecast watch, blockers, playbooks, trust
// ============================================================
function renderValue() {
  const d = state.data, A = asOf();
  const bs = L.benefitSummary(d, A, state.plans, state.group);
  const ba = L.blockerAgeing(d, A);
  const bucketMeta = [['goal', 'At goal'], ['track', 'Live · on track'], ['risk', 'Live · behind or at risk'], ['waiting', 'Waiting on go-live']];
  const tiles = bucketMeta.map(([k, label]) => { const b = bs.buckets[k]; return `<div class="val-tile vt-${k}"><span class="vt-label">${esc(label)}</span><b>${b.n}</b><span class="vt-sub">result${b.n === 1 ? '' : 's'}${k === 'waiting' ? (b.tgt ? ` · ${esc(L.fmtMoney(b.tgt))} $ target waiting` : '') : (b.tgt ? ` · ${esc(L.fmtMoney(b.cur || 0))} of ${esc(L.fmtMoney(b.tgt))} $ target` : '')}</span></div>`; }).join('');
  const live = bs.rows.filter(r => r.state !== 'waiting');
  const lateEta = live.map(r => ({ ...r, eta: L.resultEta(r.result, A) })).filter(r => r.eta.state === 'beyond' || (r.eta.state === 'date' && r.eta.lateDays > 10)).sort((a, b) => (b.eta.lateDays || 9999) - (a.eta.lateDays || 9999)).slice(0, 5);
  const etas = live.map(r => ({ ...r, eta: L.resultEta(r.result, A) }));
  const inits = d.initiatives.filter(i => L.inScope(i, state.group));
  const ests = inits.map(init => ({ init, est: L.estimateInitiative(init, A) })).filter(x => x.est.forecastWithBlockers);
  const watch = ests.filter(x => x.est.openBlockerDays > 0 || (x.est.varianceDays != null && x.est.varianceDays > 30)).sort((a, b) => (b.est.varianceDays || 0) - (a.est.varianceDays || 0)).slice(0, 6);
  const watchHTML = watch.map(({ init, est }) => {
    const late = est.beyondHorizon ? 'off track this year' : est.varianceDays != null && est.varianceDays > 0 ? `${Math.round(est.varianceDays / 7)}w late` : est.varianceDays != null && est.varianceDays < 0 ? `${Math.round(-est.varianceDays / 7)}w early` : 'on plan';
    return `<div class="val-row"><button type="button" class="linkish" data-open="${init.id}">${esc(shorten(init.shortName, 36))}</button><span class="val-num">${est.beyondHorizon ? 'past next year' : esc(L.fmtDate(est.forecastWithBlockers))}</span><span class="val-tag ${est.varianceDays > 0 ? 'bad' : 'good'}">${late}</span><span class="val-note">${est.openBlockerDays ? `blockers add ${est.openBlockerDays}d · ${esc(L.fmtDate(est.forecastDate))} without them` : 'no open blockers'}</span></div>`;
  }).join('') || `<p class="q-meta" style="padding:8px 0">No forecasts are running late in this scope.</p>`;
  const lateHTML = lateEta.map(({ init, result, eta }) => {
    const txt = eta.state === 'beyond' || (eta.state === 'date' && eta.lateDays >= 120) ? `at this pace, not before ${eta.date ? eta.date.slice(0, 4) : '2028'}` : `reaches ${esc(L.fmtValue(result, result.target))} about ${esc(L.fmtDate(eta.date))} (${eta.lateDays > 0 ? eta.lateDays + ' days after' : 'by'} the target date)`;
    return `<div class="val-row"><button type="button" class="linkish" data-open="${init.id}">${esc(shorten(init.shortName, 34))}</button><span class="val-num">${esc(result.label)}</span><span class="val-note">ETA: ${txt}</span></div>`;
  }).join('') || `<p class="q-meta" style="padding:8px 0">Live results are all on course to reach target on time.</p>`;
  const blk = ba.open.slice(0, 8).map(x => `<div class="val-row"><button type="button" class="linkish" data-open="${x.init.id}">${esc(shorten(x.init.shortName, 32))}</button><span class="val-num">${esc(x.blocker.title)}</span><span class="val-tag ${x.daysOpen > 45 ? 'bad' : 'warn'}">${x.daysOpen} days</span><span class="val-note">waiting on ${esc(x.blocker.waitingOn || 'a decision')} · adds ~${x.blocker.estimateImpactDays} days · opened ${esc(L.fmtDate(x.blocker.openedOn))}</span></div>`).join('') || `<p class="q-meta" style="padding:8px 0">No open blockers recorded.</p>`;
  // playbooks copied (win replication tracking)
  const rep = state.replications || {};
  const repRows = [];
  for (const [fromId, targets] of Object.entries(rep)) {
    const from = initById(fromId); if (!from) continue;
    for (const toId of targets) { const to = initById(toId); if (!to) continue; const st = L.tileState(to, A); const meta = STATE_META[st]; repRows.push(`<div class="val-row"><span class="val-num">${esc(shorten(from.shortName, 26))} → ${esc(shorten(to.shortName, 26))}</span>${pill(meta.tone, meta.label)}<span class="val-note">${esc(to.group)} · watching whether the copy moves its pace</span></div>`); }
  }
  const repHTML = repRows.join('') || `<p class="q-meta" style="padding:8px 0">No playbooks copied yet. Use <b>Attach playbook</b> on a win or in the Feed and the copied-to initiative appears here, watched against its pace.</p>`;
  // trust scores
  const tss = inits.map(init => ({ init, t: L.trustScore(init, A, state.plans[init.id]) }));
  const avg = tss.length ? Math.round(tss.reduce((a, x) => a + x.t.score, 0) / tss.length) : 0;
  const low = tss.slice().sort((a, b) => a.t.score - b.t.score).slice(0, 6);
  const trustHTML = `<div class="val-row val-row-head"><b>Average trust in this scope: ${avg}%</b><span class="val-note">${tss.filter(x => x.t.score < 85).length} of ${tss.length} initiatives have gaps</span></div>` + (low.map(x => `<div class="val-row"><button type="button" class="linkish" data-open="${x.init.id}">${esc(shorten(x.init.shortName, 34))}</button><span class="val-tag ${x.t.score >= 85 ? 'good' : x.t.score >= 65 ? 'warn' : 'bad'}">${x.t.score}% · ${x.t.level}</span><span class="val-note">${esc(x.t.reasons.slice(0, 2).join('; ') || 'no gaps found')}</span></div>`).join(''));

  const html = `<div class="view view-enter">
    <header class="page-head">
      <h1>Value</h1>
      <p>What the portfolio is returning: benefits realized against target, updated ETAs from live pace, blockers getting old, playbooks copied and how far the numbers can be trusted.</p>
      <div class="page-head-tools"><label class="scope-inline"><span class="sr">Scope</span><select id="groupSel" aria-label="Filter by portfolio">${groupOptions()}</select></label></div>
    </header>
    <section class="d-block">
      <div class="sec-head"><h2>Benefit realization</h2><span class="count">${bs.liveResults} live · ${bs.buckets.waiting.n} waiting on go-live</span></div>
      <div class="val-tiles">${tiles}</div>
    </section>
    <div class="val-grid">
      <section class="d-block">
        <div class="sec-head"><h2>Forecast watch</h2><span class="count">updated from points and pace</span></div>
        <div class="val-list">${watchHTML}</div>
      </section>
      <section class="d-block">
        <div class="sec-head"><h2>Result ETAs behind target date</h2><span class="count">trend since go-live</span></div>
        <div class="val-list">${lateHTML}</div>
      </section>
      <section class="d-block">
        <div class="sec-head"><h2>Blocker ageing</h2><span class="count">${ba.open.length} open · median resolved ${ba.avgResolvedDays}d · ${ba.totalMovedDays} days given back</span></div>
        <div class="val-list">${blk}</div>
      </section>
      <section class="d-block">
        <div class="sec-head"><h2>Playbooks copied</h2><span class="count">${repRows.length} copy${repRows.length === 1 ? '' : ' copies'}</span></div>
        <div class="val-list">${repHTML}</div>
      </section>
    </div>
    <section class="d-block">
      <div class="sec-head"><h2>Data trust</h2><span class="count">how far to trust the green</span></div>
      <div class="val-list">${trustHTML}</div>
    </section>
  </div>`;
  const main = $('#main'); main.innerHTML = html; window.scrollTo(0, 0);
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  const sel = $('#groupSel'); if (sel) sel.addEventListener('change', () => { state.group = sel.value; renderValue(); });
}

// ============================================================
// SETTINGS — My preferences (per person) + Admin settings (workspace)
// ============================================================
function settingsTabs() {
  const t = [{ k: 'preferences', label: 'My preferences' }];
  if (isAdmin()) { t.push({ k: 'general', label: 'General' }, { k: 'measures', label: 'Measures' }, { k: 'structure', label: 'Structure' }, { k: 'rules', label: 'Rules' }, { k: 'access', label: 'Access & roles' }, { k: 'people', label: 'People & directory' }, { k: 'brand', label: 'Brand' }, { k: 'history', label: 'Change history' }); if (SERVER.on) t.push({ k: 'security', label: 'Security & email' }); t.push({ k: 'data', label: 'Data' }); }
  else if (isSubAdmin()) t.push({ k: 'general', label: 'General' }, { k: 'measures', label: 'Measures' }, { k: 'structure', label: 'Structure' }, { k: 'rules', label: 'Rules' }, { k: 'access', label: 'Access & roles' }, { k: 'people', label: 'People & directory' }, { k: 'brand', label: 'Brand' }, { k: 'history', label: 'Change history' });
  else if (can('audit.view')) t.push({ k: 'access', label: 'Access & roles' }, { k: 'history', label: 'Change history' });
  if (can('portfolio.view')) t.push({ k: 'value', label: 'Benefits & value' });
  if (canViewDirectory()) t.push({ k: 'directory', label: 'Directory' });
  if (isAdmin() || isSubAdmin() || isPmo()) t.push({ k: 'sources', label: 'Sources & connections' });
  if (!SERVER.on || SERVER.devLogin) t.push({ k: 'beta', label: 'Testing sign-in (beta)' });
  return t;
}

function renderSettings() {
  let tab = state.settingsTab || 'preferences';
  const tabs = settingsTabs();
  if (!tabs.some(x => x.k === tab)) tab = 'preferences';
  if (tab === 'admin') tab = 'general';
  if (tab === 'brand') tab = 'brand';
  state.settingsTab = tab;
  if (tab === 'value') { state.settingsTab = 'preferences'; state.view = 'value'; renderValue(); return; }
  if (tab === 'sources') { state.settingsTab = 'preferences'; state.view = 'sources'; renderFeeds(); return; }
  if (tab === 'directory') { state.settingsTab = 'preferences'; state.view = 'directory'; renderDirectory(); return; }
  const u = currentUser();
  const nav = settingsTabs().map(t => `<button type="button" class="stab ${tab === t.k ? 'is-on' : ''}" data-stab="${t.k}">${esc(t.label)}</button>`).join('');
  const html = `<div class="view view-enter settings-view">
    <header class="page-head">
      <h1>Settings</h1>
      <p>${isAdmin() ? 'Workspace settings apply to everyone in this workspace; My preferences apply to you only.' : isSubAdmin() ? 'Sub Admin: manage workspace settings, brand and every initiative and plan; IT-owned controls (roles and people management, data reset/restore/import) stay with Admin. My preferences apply to you only.' : can('audit.view') ? 'View-only workspace access for your role. Workspace settings are managed by an Admin or Sub Admin.' : 'Personal preferences for your account. Workspace settings are managed by an Admin.'} <span class="settings-who">Signed in as <b>${esc(u.name)}</b>${u.title ? ' — ' + esc(u.title) : ''}</span></p>
    </header>
    <div class="settings-grid">
      <nav class="settings-nav" aria-label="Settings sections">${nav}</nav>
      <div class="settings-pane" id="settingsPane"></div>
    </div>
  </div>`;
  const main = $('#main'); main.innerHTML = html; window.scrollTo(0, 0);
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  const pane = $('#settingsPane');
  if (tab === 'preferences') pane.innerHTML = prefPaneHTML();
  else if (tab === 'general') pane.innerHTML = generalPaneHTML();
  else if (tab === 'measures') pane.innerHTML = measuresPaneHTML();
  else if (tab === 'structure') pane.innerHTML = structurePaneHTML();
  else if (tab === 'rules') pane.innerHTML = rulesPaneHTML();
  else if (tab === 'access') { pane.innerHTML = accessPaneHTML(); wireAccessPane(pane); }
  else if (tab === 'history') { pane.innerHTML = historyPaneHTML(); wireHistoryPane(pane); }
  else if (tab === 'security') { pane.innerHTML = securityPaneHTML(); wireSecurityPane(pane); }
  else if (tab === 'people') pane.innerHTML = peoplePaneHTML();
  else if (tab === 'brand') { pane.innerHTML = brandPanelHTML(); wireBrandPanel(pane); }
  else if (tab === 'data') pane.innerHTML = dataPaneHTML();
  else if (tab === 'beta') { pane.innerHTML = betaPaneHTML(); wireBetaPane(pane); }
  wireSettingsPane(pane, tab);
}

function prefPaneHTML() {
  const p = currentPrefs(); const u = currentUser();
  const sel = (id, label, val, opts, hint) => `<div class="field"><label for="${id}">${label}</label><select id="${id}">${opts.map(([k, t]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${t}</option>`).join('')}</select>${hint ? `<p class="plan-hint">${hint}</p>` : ''}</div>`;
  const chk = (id, on, label, hint) => `<label class="chk"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span><b>${label}</b>${hint ? `<em>${hint}</em>` : ''}</span></label>`;
  const feedOpts = [['mine', 'My feed — my work, what I follow, and what is waiting on me'], ['following', 'Following — only initiatives I follow']];
  if (canSeeEverything()) feedOpts.push(['all', 'Everything — every update across the portfolio']);
  const landOpts = [['auto', 'Automatic — My feed'], ['feed', 'Feed'], ['portfolio', 'Portfolio'], ['value', 'Value']];
  if (canViewExecBrief()) landOpts.splice(2, 0, ['brief', 'Brief (the Exec view)']);
  const ek = p.emailKinds || {};
  return `<section class="d-block">
    <div class="sec-head"><h2>My preferences</h2><span class="count">${esc(u.name)} only</span></div>
    <p class="plan-hint">Saved for your account on this device — in production against your SSO profile, so they follow you to any browser.</p>
    <fieldset class="adm-set pref-avatar-set"><legend>Profile photo</legend>
      <div class="pref-avatar-row"><span id="prefAvatarPreview">${avatarHTML(u.name)}</span><div class="pref-avatar-actions"><label class="btn small" for="prefAvatarFile">${avatarOf(u.name) ? 'Change photo' : 'Upload photo'}</label><input type="file" id="prefAvatarFile" accept="image/png,image/jpeg,image/webp" hidden>${avatarOf(u.name) ? '<button type="button" class="btn small ghost" id="prefAvatarRemove">Remove photo</button>' : ''}<p class="plan-hint">Square crop, resized to 128px in your browser. Shown on your avatar across Helm.</p></div></div>
    </fieldset>
    <div class="pref-grid">
      ${sel('prefFeed', 'Default feed when I sign in', p.feedDefault, feedOpts)}
      ${sel('prefLanding', 'Start page after sign-in', p.landing, landOpts)}
      ${sel('prefDensity', 'Density', p.density, [['comfortable', 'Comfortable'], ['compact', 'Compact — more on screen']])}
      ${sel('prefMotion', 'Motion', p.motion, [['full', 'Full'], ['reduced', 'Reduced — no animation']])}
      ${sel('prefWeek', 'Week starts on', p.weekStart, [['mon', 'Monday'], ['sun', 'Sunday']])}
    </div>
    <fieldset class="adm-set"><legend>Notifications</legend>
      ${chk('prefDigest', p.digest, 'Monday brief email', 'The scheduled digest email of the brief, sent by the server when an Admin turns it on')}
      ${chk('prefWaiting', p.notifyWaiting, 'Tell me when something is waiting on me', 'Decision asks routed to me, follow-throughs I own, blockers waiting on me')}
      ${chk('prefEmailNotes', p.emailNotifications !== false, 'Email me about notifications', 'Edit access changes, @mentions and comments on my updates — in-app notifications always appear in the bell')}
      <div class="pref-kinds" id="prefEmailKinds">
        ${chk('prefEmailMention', ek.mention !== false, 'Mentions', 'Someone @mentions me in a comment')}
        ${chk('prefEmailComment', ek.comment !== false, 'Comments', 'Someone comments on my update')}
        ${chk('prefEmailTag', ek.tag !== false, 'Tags', 'Someone tags me in an update')}
        ${chk('prefEmailAccess', ek.access !== false, 'Edit access', 'I am granted or removed as an editor')}
        ${chk('prefEmailDigest', ek.digest !== false, 'Digest', 'The scheduled brief digest email')}
      </div>
      ${chk('prefClap', p.showApplauds !== false, 'Show applause on the feed', 'Hide the applaud button and counts if applause is not for you')}
    </fieldset>
    <fieldset class="adm-set"><legend>Directory &amp; privacy</legend>
      ${chk('prefDirVisible', p.directoryVisible !== false, 'List me in the Directory', 'Others can find your profile, reporting line and what you are involved in')}
      ${chk('prefShowEmail', p.showEmail !== false, 'Show my email address on my profile', 'When off, people see your name and role but not your email')}
    </fieldset>
    <div class="pref-digest"><button type="button" class="btn small" id="prefPreviewDigest">Preview my Monday digest</button><button type="button" class="btn small ghost" id="prefTour">Take the 60-second tour</button><span class="plan-hint">See what the per-person digest email would say for you right now.</span></div>
    <p class="plan-hint">Preferences save the moment you change them. Your admin can limit who sees the Exec view and the Everything feed.</p>
  </section>`;
}

function generalPaneHTML() {
  const c = state.config;
  return `<section class="d-block">
    <form id="generalForm">
      <div class="sec-head"><h2>Workspace</h2><span class="count">applies to everyone</span></div>
      <div class="field"><label for="admWorkspace">Workspace name</label><input type="text" id="admWorkspace" maxlength="60" value="${esc(c.workspace)}"></div>
      <fieldset class="adm-set"><legend>Brief scope</legend>
        <div class="field"><label for="admExecWho">What people see in the Brief</label><select id="admExecWho">
          <option value="pmo" ${c.execViewWho === 'pmo' ? 'selected' : ''}>Role-scoped — default: leaders, Admin, Sub Admin & PMO see everything; everyone else sees their work, follows and department</option>
          <option value="exec" ${c.execViewWho === 'exec' ? 'selected' : ''}>Executives & Admin see everything; PMO and others see their own scope</option>
          <option value="all" ${c.execViewWho === 'all' ? 'selected' : ''}>Everyone sees the whole portfolio</option>
        </select></div>
        <p class="plan-hint">Everyone can open the Brief now. The Brief follows what each person is allowed to see: leaders, Admin, Sub Admin and PMO see the whole portfolio; everyone else sees initiatives they own, edit, follow or share a department/portfolio with. Each person's own <b>My feed</b> stays private either way.</p>
      </fieldset>
      <fieldset class="adm-set"><legend>Directory</legend>
        <div class="field"><label for="admDirectoryWho">Who can open the Directory</label><select id="admDirectoryWho">
          <option value="pmo" ${(c.directoryWho || 'pmo') === 'pmo' ? 'selected' : ''}>PMO &amp; workspace admins only — default</option>
          <option value="all" ${c.directoryWho === 'all' ? 'selected' : ''}>Everyone — each profile still respects personal privacy settings</option>
        </select></div>
        <p class="plan-hint">The Directory maps people to their reporting line, initiatives, projects, blockers and updates. Sync, import and titles always stay PMO-only under People &amp; directory.</p>
      </fieldset>
      <fieldset class="adm-set"><legend>Feeds &amp; posting</legend>
        <div class="field"><label for="admEverything">Who can open the Everything feed</label><select id="admEverything">
          <option value="all" ${c.everythingFeed === 'all' ? 'selected' : ''}>Everyone — each person chooses their default</option>
          <option value="leaders" ${c.everythingFeed === 'leaders' ? 'selected' : ''}>Executives &amp; PMO only — everyone else has My feed and Following</option>
        </select></div>
        <div class="field"><label for="admWhoCanPost">Who can post updates</label><select id="admWhoCanPost">
          <option value="owners" ${c.whoCanPost === 'owners' || !c.whoCanPost ? 'selected' : ''}>Owner, project leads, delegates &amp; PMO — default (one accountable voice)</option>
          <option value="team" ${c.whoCanPost === 'team' ? 'selected' : ''}>Anyone involved + executives</option>
          <option value="all" ${c.whoCanPost === 'all' ? 'selected' : ''}>Everyone in the workspace</option>
        </select></div>
        <p class="plan-hint">By default the initiative owner, its project leads and a PMO-named delegate post updates (PMO can always post). Executives do not post unless they own the initiative or are its delegate. A PMO can name an update delegate on the initiative page.</p>
        <div class="field"><label for="admClap">Who can applaud</label><select id="admClap">
          <option value="all" ${c.applauseWho !== 'exec' ? 'selected' : ''}>Everyone</option>
          <option value="exec" ${c.applauseWho === 'exec' ? 'selected' : ''}>Executives &amp; PMO only</option>
        </select></div>
        <p class="plan-hint">Posts are change-driven everywhere. Visibility choices on a post: Everyone, Initiative team &amp; followers, or Executives only (private to the exec team; PMO maintains visibility).</p>
      </fieldset>
      <button type="submit" class="btn primary">Save workspace settings</button>
    </form>
  </section>`;
}

function measuresPaneHTML() {
  const c = state.config;
  const cb = (name, on, label, hint) => `<label class="chk"><input type="checkbox" id="${name}" name="${name}" ${on ? 'checked' : ''}><span><b>${label}</b><em>${hint}</em></span></label>`;
  return `<section class="d-block">
    <form id="measuresForm">
      <div class="sec-head"><h2>What you measure</h2><span class="count">turn off what your teams don't use</span></div>
      <p class="plan-hint">Nothing is locked in. Disabled measures drop out of the results band on the brief, the result cards on initiative pages and the “Add result” form. Pick any combination — OKRs alone, KPIs alone, or both.</p>
      <fieldset class="adm-set"><legend>Measures</legend>
        ${cb('fl_OKR', c.flavors.OKR, 'OKRs', 'Key results against targets')}
        ${cb('fl_KPI', c.flavors.KPI, 'KPIs', 'Operating measures')}
        ${cb('fl_DOLLAR', c.flavors['$'], 'Dollars', 'Savings, revenue and spend targets')}
        ${cb('fl_tasks', c.flavors.tasks, 'Milestones', 'Task completion against the plan')}
      </fieldset>
      <button type="submit" class="btn primary">Save measures</button>
    </form>
  </section>`;
}

function structurePaneHTML() {
  const c = state.config; const ps = state.data.portfolios || [];
  const count = (k) => ps.filter(p => p.kind === k).length;
  const cb = (name, on, label, hint) => `<label class="chk"><input type="checkbox" id="${name}" name="${name}" ${on ? 'checked' : ''}><span><b>${label}</b><em>${hint}</em></span></label>`;
  return `<section class="d-block">
    <form id="structureForm">
      <div class="sec-head"><h2>Structure &amp; lenses</h2><span class="count">how the portfolio can be sliced</span></div>
      <p class="plan-hint">Every initiative belongs to one domain — domains are always on. Add the lenses your business actually uses; each one becomes a portfolio in the scope selector and a tag on the initiative. See <code>STRUCTURE.md</code> for how other businesses slice the same portfolio.</p>
      <fieldset class="adm-set"><legend>Always on</legend>
        <div class="chk-static"><b>Domains</b><em>${count('domain')} in this workspace: ${esc(ps.filter(p => p.kind === 'domain').map(p => p.name).join(', '))}</em></div>
      </fieldset>
      <fieldset class="adm-set"><legend>Optional lenses</legend>
        ${cb('ln_segment', c.lenses.segment, 'Segments', count('segment') + ' — e.g. Climate Systems, Fluid Systems: how each business is doing across domains')}
        ${cb('ln_region', c.lenses.region, 'Regions', count('region') + ' — where initiatives are delivered (North, South, East, West, Central)')}
        ${cb('ln_theme', c.lenses.theme, 'Strategic themes', count('theme') + ' — the goal an initiative serves (Customer Experience, Market Growth…)')}
        ${cb('ln_program', c.lenses.program, 'Cross-domain programs', count('program') + ' — large programs measured on their own')}
      </fieldset>
      <button type="submit" class="btn primary">Save structure</button>
    </form>
  </section>`;
}

function rulesPaneHTML() {
  const c = state.config;
  const cb = (name, on, label) => `<label class="chk"><input type="checkbox" id="${name}" name="${name}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
  return `<section class="d-block">
    <form id="rulesForm">
      <div class="sec-head"><h2>Pace rules</h2><span class="count">tune how strict Helm is</span></div>
      <fieldset class="adm-set"><legend>Pace thresholds (% of the expected line today)</legend>
        <div class="field-row">
          <div class="field"><label for="pcAhead">Ahead of pace at or above</label><input id="pcAhead" type="number" step="1" min="100" max="150" value="${Math.round(c.pace.ahead * 100)}"></div>
          <div class="field"><label for="pcBehind">Behind pace below</label><input id="pcBehind" type="number" step="1" min="50" max="99" value="${Math.round(c.pace.behind * 100)}"></div>
          <div class="field"><label for="pcCrit">At risk below</label><input id="pcCrit" type="number" step="1" min="20" max="98" value="${Math.round(c.pace.critical * 100)}"></div>
        </div>
      </fieldset>
      <fieldset class="adm-set"><legend>Starter exception rules</legend>
        <p class="plan-hint">Switch any rule off and it stops firing on the brief, the risk queue and initiative pages.</p>
        ${['R1', 'R2', 'R3', 'R4', 'R5'].map(k => cb('rl_' + k, c.rules[k], esc((L.RULE_META[k] ? L.RULE_META[k].name : k) + ' (' + k + ')' + (L.RULE_META[k] && L.RULE_META[k].short ? ' — ' + L.RULE_META[k].short : '')))).join('')}
      </fieldset>
      <button type="submit" class="btn primary">Save rules</button>
    </form>
  </section>`;
}

function directorySampleCSV(n) {
  const dir = directory();
  const rows = dir.filter(p => p.level === 'pmo' || p.level === 'exec').slice(0, n).concat(dir.filter(p => p.level !== 'pmo' && p.level !== 'exec').slice(0, Math.max(0, n - 7)));
  return 'Name,Title,Email,Manager,Department\n' + rows.map(p => { const m = dir.find(x => x.id === p.managerId); return [p.name, p.title || '', p.email || '', m ? m.name : '', p.department || ''].map(x => /,/.test(x) ? '"' + x + '"' : x).join(','); }).join('\n');
}
function parseDirectoryCsv(txt) {
  const lines = String(txt || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const split = (l) => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; };
  const rows = lines.map(split);
  const isHeader = /^name$/i.test(rows[0][0] || '');
  const body = isHeader ? rows.slice(1) : rows;
  const domain = (state.data.meta && state.data.meta.domain) || 'halden.example';
  const list = [];
  for (const r of body) {
    const name = (r[0] || '').trim(); if (!name) continue;
    const title = (r[1] || '').trim(); const email = (r[2] || '').trim() || name.toLowerCase().replace(/[^a-z]+/g, '.') + '@' + domain;
    list.push({ name, title, email, managerName: (r[3] || '').trim(), department: (r[4] || '').trim() });
  }
  const uniq = new Map(); for (const p of list) uniq.set(p.name, p);
  if (uniq.size < 2) return null;
  const byName = new Map();
  for (const p of uniq.values()) {
    const level = /chief|vice president|\bvp\b|president/i.test(p.title) ? 'exec' : /pmo|program management office/i.test(p.department + ' ' + p.title) ? 'pmo' : /director|manager|owner|lead|head/i.test(p.title) || !p.title ? 'manager' : 'employee';
    byName.set(p.name, { id: 'p-' + p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: p.name, title: p.title || '', email: p.email, level, department: p.department || '', managerId: null, source: 'CSV import' });
  }
  for (const p of uniq.values()) {
    if (!p.managerName) continue;
    const rec = byName.get(p.name);
    let mgr = byName.get(p.managerName);
    if (!mgr) { const first = p.managerName.split(/\s+/)[0]; const hit = [...byName.values()].find(x => x.name.startsWith(first + ' ') && x.name.split(/\s+/).slice(1).join(' ').startsWith(p.managerName.split(/\s+/).slice(1).join(' '))); mgr = hit; }
    if (!mgr && p.managerName.includes('—')) { const nm = p.managerName.split('—')[0].trim(); mgr = byName.get(nm); }
    if (mgr && mgr.name !== p.name) rec.managerId = mgr.id;
  }
  return [...byName.values()];
}

function peoplePaneHTML() {
  const dir = directory(); const c = state.config; const canManage = can('people.manage');
  const sync = c.dirSync || { source: 'Sample directory (Workday format)', at: '30 Jun 2026 · 06:00', count: dir.length };
  const demoInits = state.data.initiatives.slice(0, 4).map(i => {
    const a = L.answererForInitiative(state.data, i);
    const owner = L.personByName(state.data, i.owner);
    const chain = owner ? L.managerChain(state.data, owner).map(p => p.name).join(' → ') : '';
    const sug = L.suggestedDeciders(state.data, i).slice(0, 3).map(x => x.name).join(', ');
    return `<li><b>${esc(i.owner)}</b> <span>${esc(owner ? owner.title || 'owner' : 'owner')}</span> → ${esc(chain)}<br><em>Suggested deciders: <b>${esc(sug || a.name)}</b> — anyone can be named instead, including a director or manager; if nobody knows, the ask is marked unknown for PMO to route.</em></li>`;
  }).join('');
  const rows = dir.slice(0, 18).map(p => { const m = dir.find(x => x.id === p.managerId); return `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.title || '—')}</td><td>${esc(p.department || '—')}</td><td>${esc(m ? m.name : '—')}</td><td>${esc(roleLabelOf(p))}</td></tr>`; }).join('');
  return `<section class="d-block">
    <div class="sec-head"><h2>People &amp; directory</h2><span class="count">${dir.length} people · routing by reporting line${canManage ? '' : ' · view only (IT-owned)'}</span></div>
    <p>Helm does not keep a separate list of “people who answer asks”. It reads the people directory you already have — who reports to whom — and <b>suggests</b> deciders from the owner's reporting line, sponsor, program manager and PMO. The raiser can name whoever can actually decide (a director or manager is fine); if nobody is sure yet the ask is marked <b>unknown</b> and PMO — or whoever knows — routes it, or takes it up to the next level. Reporting lines are required; job titles are optional.</p>
    <div class="sync-row">
      <div class="sync-card"><b>${esc(sync.source || 'Directory')}</b><span>${esc(sync.at || '')}</span><small>${dir.length} people in the directory</small></div>
      ${canManage ? '<button type="button" class="btn small primary" id="syncWorkday">Sync from Workday (demo)</button><button type="button" class="btn small" id="syncTeams">Sync from Microsoft Teams org chart (demo)</button>' : ''}
    </div>
    ${canManage
      ? `<label class="chk"><input type="checkbox" id="useTitles" ${c.useTitles !== false ? 'checked' : ''}><span><b>Use job titles from the HR system</b><em>Optional — Helm works from names and reporting lines alone; titles just label people on cards and sign-in</em></span></label>`
      : '<p class="plan-hint">Directory sync, CSV import, job-title display and role management are IT-owned controls — an Admin can change them. You can see the directory and reporting lines here.</p>'}
    <h3 class="sub-h">How asks route today</h3>
    <ul class="route-list">${demoInits}</ul>
    ${canManage ? `<h3 class="sub-h">Import people from CSV</h3>
    <p class="plan-hint">Columns: Name, Title, Email, Manager, Department. Managers are matched by name. Anyone without a manager higher in the chain routes to their department's executive. In production this is the Workday report or the Teams org-chart sync.</p>
    <textarea id="dirCsv" rows="6" class="adm-textarea" placeholder="Name,Title,Email,Manager,Department"></textarea>
    <div class="people-actions"><button type="button" class="btn small primary" id="dirImport">Import directory</button><button type="button" class="btn small ghost" id="dirTemplate">Load a sample CSV</button></div>` : ''}
    <h3 class="sub-h">Directory <span class="count">first 18 of ${dir.length}</span></h3>
    <div class="dir-wrap"><table class="dir-table"><thead><tr><th>Name</th><th>Title</th><th>Department</th><th>Reports to</th><th>Access</th></tr></thead><tbody>${rows}</tbody></table></div>
  </section>`;
}

function roleListForMe() { const me = currentUser(); const isCreator = !!(me && L.roleOf(me) === 'creator'); return L.ROLE_LIST.filter(r => isCreator || r.key !== 'creator'); }
function roleOptionsHTML(selected) {
  return roleListForMe().map(r => `<option value="${r.key}" ${r.key === selected ? 'selected' : ''}>${esc(r.label)}</option>`).join('');
}
async function applyRoleChange(sel) {
  const id = sel.dataset.rolePerson; const role = sel.value; const p = directory().find(x => x.id === id || x.name === id); if (!p || !L.ROLE_LIST.some(r => r.key === role)) return;
  const prev = L.roleOf(p); if (prev === role && !SERVER.on) return;
  if (!can('people.manage')) { toast('Only an Admin can change roles'); sel.value = prev; return; }
  if (SERVER.on) {
    if (!SERVER.user) { toast('Sign in as an Admin to change roles'); sel.value = prev; return; }
    const r = await apiReq('PATCH', './api/admin/users/' + encodeURIComponent(p.id), { role });
    if (!r.ok) { serverError(r, 'Could not change that role'); sel.value = prev; return; }
    p.accessRole = r.data.user ? r.data.user.role : role;
    if (SERVER.user && (SERVER.user.id === p.id || SERVER.user.name === p.name) && r.data.user) SERVER.user = { ...SERVER.user, role: r.data.user.role, permissions: r.data.user.permissions };
    await serverRefreshHistory();
  } else {
    p.accessRole = role; savePortfolioData();
    if (state.persona === p.name) { state.role = role === 'admin' ? 'pmo' : role === 'executive' ? 'exec' : 'staff'; persist(); }
    logChange('role.change', 'user', p.id, p.name, JSON.stringify({ from: prev, to: role }));
  }
  const eff = sel.closest('tr') ? sel.closest('tr').querySelector('.role-effective') : null;
  if (eff) eff.textContent = L.ROLE_DEFS[role].label;
  updateWhoUI();
  toast(p.name + ' is now ' + L.ROLE_DEFS[role].label + (SERVER.on ? ' — saved on the server' : ' — saved in this browser'));
  const self = SERVER.on ? (SERVER.user && SERVER.user.name === p.name) : (state.persona === p.name);
  if (self) { if (state.view === 'settings') renderSettings(); else refreshCurrentView(); }
}
function wireRoleSelects(root) {
  (root || document).querySelectorAll('select[data-role-person]').forEach(sel => {
    if (sel.dataset.roleWired) return; sel.dataset.roleWired = '1';
    sel.addEventListener('change', () => applyRoleChange(sel));
    sel.addEventListener('click', ev => ev.stopPropagation());
  });
}
function accessPaneHTML() {
  const dir = directory().slice().sort((a, b) => a.name.localeCompare(b.name));
  const roles = Object.keys(L.ROLE_DEFS);
  const roleRows = roles.map(k => {
    const r = L.ROLE_DEFS[k];
    const hint = k === 'admin' ? ' <span class="pill good">IT system administrator</span>' : k === 'subadmin' ? ' <span class="pill pace">PMO sub admin — all but IT controls</span>' : k === 'pmo' ? ' <span class="pill neutral">PMO — all seeing, not all editing</span>' : k === 'executive' ? ' <span class="pill pace">default for executive level</span>' : k === 'manager' ? ' <span class="pill neutral">default for managers</span>' : k === 'contributor' ? ' <span class="pill neutral">default for everyone else</span>' : ' <span class="pill warn">explicit only</span>';
    return `<tr><td><b>${esc(r.label)}</b>${hint}</td><td>${esc(r.description)}</td><td>${r.perms.map(p => `<code class="perm">${esc(p)}</code>`).join(' ')}</td></tr>`;
  }).join('');
  const canManageRoles = can('people.manage');
  const peopleRows = dir.map(p => {
    const k = L.roleOf(p); const derived = L.derivedRole(p); const override = !!(p.accessRole && p.accessRole !== derived);
    return `<tr data-role-row="${esc((p.name + ' ' + (p.title || '') + ' ' + (p.department || '') + ' ' + k + ' ' + L.ROLE_DEFS[k].label).toLowerCase())}">
      ${canManageRoles ? `<td><input type="checkbox" class="role-pick" value="${esc(p.id)}" aria-label="Select ${esc(p.name)}"></td>` : ''}<td><b>${esc(p.name)}</b>${override ? ' <span class="vis-tag">override</span>' : ''}</td><td>${esc(p.title || '—')}</td><td>${esc(p.department || '—')}</td><td class="role-effective">${esc(L.ROLE_DEFS[k].label)}</td>
      <td>${canManageRoles ? `<select class="role-select" data-role-person="${esc(p.id)}" aria-label="Role for ${esc(p.name)}">${roleOptionsHTML(k)}</select>` : `<span class="role-fixed">${esc(L.ROLE_DEFS[k].label)}</span>`}</td></tr>`;
  }).join('');
  const audit = SERVER.on
    ? (can('audit.view') ? '<div class="people-actions"><button type="button" class="btn small" id="loadAudit">Load recent audit log</button><span class="plan-hint">Every sign-in, post, edit, delete, comment, follow and role change is recorded.</span></div><div id="auditOut" class="audit-out"></div>' : '<p class="plan-hint">Only roles with audit access can read the audit log.</p>')
    : '<p class="plan-hint">Audit logging is written to the server database (<code>data/helm.db</code>) when Helm runs with <code>node server.mjs</code>. The static demo has no server, so nothing is logged here.</p>';
  return `<section class="d-block">
    <div class="sec-head"><h2>Access &amp; roles</h2><span class="count">${SERVER.on ? 'enforced by the server · SQLite' : 'demo — saved in this browser'}</span></div>
    <p>Helm uses <b>permission-based roles</b>, not job titles. <b>Admin</b> (IT system administrator) sees and edits everything, including IT-owned controls: roles, people &amp; directory sync/import and data reset/restore/import. <b>Sub Admin</b> (PMO) can do everything else an Admin can — edit every initiative, plan and post, manage workspace settings, brand and history — without the IT controls. <b>PMO</b> sees everything but only edits initiatives or projects they own, manage or are granted edit on, like any owner. Someone can be an executive without an executive title, and a director can be a Manager or Contributor.</p>
    <p class="plan-hint">${can('people.manage') ? (SERVER.on ? 'Role changes are saved to SQLite, apply to that person’s next request and are written to the audit and change history. At least one Admin must remain.' : 'This is the static demo: role changes apply to this browser only. Run <code>node server.mjs</code> to have the server enforce, persist and audit them.') : 'View-only: role and people changes are IT-owned — an Admin makes them.'}</p>
    <div class="dir-wrap"><table class="dir-table role-table"><thead><tr><th>Role</th><th>What it is for</th><th>Permissions</th></tr></thead><tbody>${roleRows}</tbody></table></div>
    <h3 class="sub-h">People <span class="count">${dir.length} accounts${can('people.manage') ? '' : ' · view only'}</span></h3>
    <label class="scope-inline"><span class="sr">Search people</span><input type="search" id="roleSearch" class="dir-search" placeholder="Search name, title, department or role…" aria-label="Search people"></label>
    ${canManageRoles ? '<div class="bulk-bar" id="roleBulk"><span id="roleBulkCount">0 selected</span><select id="roleBulkRole" aria-label="Role to apply"><option value="">Choose role…</option>' + roleListForMe().map(r => '<option value="' + r.key + '">' + esc(r.label) + '</option>').join('') + '</select><button type="button" class="btn small primary" id="roleBulkApply">Apply role to selected</button></div>' : ''}
    <div class="dir-wrap" style="margin-top:10px"><table class="dir-table role-people"><thead><tr>${canManageRoles ? '<th><input type="checkbox" id="roleCheckAll" aria-label="Select all people shown"></th>' : ''}<th>Name</th><th>Title</th><th>Department</th><th>Effective role</th><th>Set role</th></tr></thead><tbody>${peopleRows}</tbody></table></div>
    <h3 class="sub-h">Audit log</h3>
    ${audit}
  </section>`;
}
function wireAccessPane(pane) {
  wireRoleSelects(pane);
  const picks = [...pane.querySelectorAll('.role-pick')];
  const updateBulk = () => { const n = picks.filter(x => x.checked).length; const c = pane.querySelector('#roleBulkCount'); if (c) c.textContent = n + ' selected'; const all = pane.querySelector('#roleCheckAll'); if (all) all.checked = picks.length > 0 && n === picks.length; };
  picks.forEach(x => x.addEventListener('change', updateBulk));
  const allPick = pane.querySelector('#roleCheckAll'); if (allPick) allPick.addEventListener('change', () => { picks.forEach(x => { if (!x.closest('tr').hidden) x.checked = allPick.checked; }); updateBulk(); });
  const ba = pane.querySelector('#roleBulkApply');
  if (ba) ba.addEventListener('click', async () => {
    const ids = picks.filter(x => x.checked).map(x => x.value); const role = pane.querySelector('#roleBulkRole').value;
    if (!ids.length) { toast('Select at least one person first'); return; }
    if (!role) { toast('Choose a role to apply'); return; }
    if (!can('people.manage')) { toast('Only an Admin can change roles'); return; }
    if (!dangerArmed(ba, 'Click again to apply')) return;
    let ok = 0, fail = 0;
    for (const id of ids) {
      const p = directory().find(x => x.id === id); if (!p) continue;
      if (SERVER.on) { const r = await apiReq('PATCH', './api/admin/users/' + encodeURIComponent(p.id), { role }); if (r.ok) { p.accessRole = r.data.user ? r.data.user.role : role; ok++; } else fail++; }
      else { const prev = L.roleOf(p); p.accessRole = role; logChange('role.change', 'user', p.id, p.name, JSON.stringify({ from: prev, to: role })); ok++; }
    }
    if (!SERVER.on) savePortfolioData(); else await serverRefreshHistory();
    updateWhoUI(); renderSettings(); toast('Updated ' + ok + ' role' + (ok === 1 ? '' : 's') + (fail ? ' · ' + fail + ' refused' : ''));
  });
  const rs = pane.querySelector('#roleSearch');
  if (rs) rs.addEventListener('input', () => {
    const q = rs.value.trim().toLowerCase();
    pane.querySelectorAll('tr[data-role-row]').forEach(tr => { tr.hidden = !!q && !(tr.dataset.roleRow || '').includes(q); });
  });
  const lb = pane.querySelector('#loadAudit');
  if (lb) lb.addEventListener('click', async () => {
    const out = pane.querySelector('#auditOut'); if (out) out.innerHTML = '<p class="q-meta">Loading…</p>';
    const r = await apiReq('GET', './api/audit');
    if (!out) return;
    if (!r.ok) { out.innerHTML = `<p class="q-meta">${esc((r.data && r.data.error) || 'Could not load the audit log')}</p>`; return; }
    const es = r.data.entries || [];
    out.innerHTML = es.length ? `<ul class="audit-list">${es.map(e => `<li><time>${esc(String(e.at).replace('T', ' ').slice(0, 16))}</time><b>${esc(e.user || 'system')}</b><span class="audit-act">${esc(e.action)}</span><span>${esc(e.entity)}${e.entityId ? ' · ' + esc(e.entityId) : ''}</span><code>${esc(e.detail || '')}</code></li>`).join('')}</ul>` : '<p class="q-meta">No audit entries yet.</p>';
  });
}

function securityPaneHTML() {
  return `<section class="d-block" id="securityPane">
    <div class="sec-head"><h2>Security &amp; email</h2><span class="count">IT-owned · Admin only</span></div>
    <p>Single sign-on (Microsoft Entra ID) and outbound email are configured on the server with environment variables. This page shows what the server reports and lets you switch demo sign-in off.</p>
    <div id="securityStatus"><p class="q-meta">Loading server status…</p></div>
    <h3 class="sub-h">Email delivery</h3>
    <div id="emailStatus"></div>
    <div class="people-actions"><button type="button" class="btn small" id="emailRefresh">Refresh outbox</button><button type="button" class="btn small ghost" id="emailTest">Send me a test email</button></div>
    <div id="emailOut"></div>
    <details class="quiet gmail-opt"><summary>Gmail connection (Google sign-in) — optional for later</summary><div id="gmailStatus"><p class="q-meta">Loading Gmail status…</p></div></details>
    <h3 class="sub-h">Scheduled digest email</h3>
    <div id="digestBox"><p class="q-meta">Loading digest settings…</p></div>
  </section>`;
}
function wireSecurityPane(pane) {
  const statusBox = pane.querySelector('#securityStatus'); const emailStatus = pane.querySelector('#emailStatus'); const out = pane.querySelector('#emailOut'); const digestBox = pane.querySelector('#digestBox'); const gmailBox = pane.querySelector('#gmailStatus');
  const drawStatus = (st) => {
    if (!statusBox) return;
    statusBox.innerHTML = `<div class="sec-list">
      <div class="sec-row"><b>Microsoft Entra ID SSO</b><span class="pill ${st.oidcConfigured ? 'good' : 'warn'}">${st.oidcConfigured ? 'Configured' : 'Not configured'}</span><small>${st.oidcConfigured ? 'Sign in with Microsoft is available on the Account sheet. Sign-in uses OIDC authorization code + PKCE, validates the ID token signature, issuer, audience and nonce, and creates a 7-day session.' : 'Set ENTRA_TENANT_ID, ENTRA_CLIENT_ID, ENTRA_CLIENT_SECRET and HELM_BASE_URL on the server, then restart.'}</small></div>
      <div class="sec-row"><b>Redirect URI for the Entra app registration</b><code class="sec-code">${esc(st.redirectUri || '')}</code></div>
      <div class="sec-row"><b>Role mapping from Entra groups</b><span class="pill ${st.oidcGroupMap ? 'good' : 'neutral'}">${st.oidcGroupMap ? 'Configured' : 'Off'}</span><small>${st.oidcGroupMap ? 'Group IDs map to Helm roles from HELM_OIDC_GROUP_ROLES.' : 'Optional: set HELM_OIDC_GROUP_ROLES="group-id=admin,group-id=executive" to set roles from Entra groups at sign-in.'}</small></div>
      <div class="sec-row"><b>New users on first SSO sign-in</b><span class="pill ${st.oidcAutoProvision ? 'good' : 'neutral'}">${st.oidcAutoProvision ? 'Auto-provision' : 'Directory match only'}</span><small>${st.oidcAutoProvision ? 'People without a Helm account are created with the default role from HELM_OIDC_DEFAULT_ROLE (viewer if unset).' : 'Set HELM_OIDC_AUTO_PROVISION=1 to create accounts automatically; otherwise people must exist in the directory.'}</small></div>
      <div class="sec-row"><b>Demo sign-in</b><label class="chk chk-inline"><input type="checkbox" id="secDevLogin" ${st.devLoginEnabled ? 'checked' : ''}><span>${st.devLoginEnabled ? 'On — the Account sheet lists demo people' : 'Off — only Microsoft sign-in is allowed'}</span></label>${st.oidcConfigured ? '' : '<small class="plan-hint">Turning this off is blocked until SSO is configured so nobody gets locked out.</small>'}</div>
      <div class="sec-row"><b>Hardening</b><small>Sessions last ${esc(String(st.sessionDays || 7))} days (HttpOnly, SameSite=Lax, Secure on HTTPS). Expired sessions and sign-in states are swept hourly. Sign-in endpoints are rate limited per IP.${st.smtpUserSet && !st.smtpPassSet ? ' SMTP user is set but HELM_SMTP_PASS is empty — add a mailbox app password (Gmail: Google Account → App passwords) and restart.' : ''}</small></div>
      <div class="sec-row"><b>SSO environment variables</b><code class="sec-code">${esc((st.env || []).join(' · '))}</code></div>
    </div>`;
    const cb = statusBox.querySelector('#secDevLogin');
    if (cb) cb.addEventListener('change', async () => {
      const want = cb.checked; let force = false;
      if (!want && !st.oidcConfigured) { if (!confirm('Microsoft SSO is not configured. Turning off demo sign-in will lock everyone out of this server until ENTRA_* variables are set. Continue anyway?')) { cb.checked = true; return; } force = true; }
      const r = await apiReq('PATCH', './api/admin/security', { devLogin: want, force });
      if (!r.ok) { serverError(r, 'Could not change demo sign-in'); cb.checked = st.devLoginEnabled; return; }
      toast('Demo sign-in ' + (r.data.devLoginEnabled ? 'enabled' : 'disabled')); loadSecurity();
    });
  };
  const drawEmail = (data) => {
    const sm = data.smtp || {};
    const names = { none: 'Not configured — emails are queued in the outbox (demo)', smtp: 'SMTP (STARTTLS or TLS)', msgraph: 'Microsoft Graph sendMail (M365)', gmail: 'Gmail API (Google OAuth)', webhook: 'Webhook', custom: 'Custom' };
    if (emailStatus) emailStatus.innerHTML = `<p class="plan-hint">Transport: <b>${esc(names[data.transport] || data.transport)}</b>. ${data.transport === 'none' ? 'Quickest ad hoc route without a transport: use Open in Gmail or the .eml file on a queued email below. For automatic sending use Microsoft Graph, Gmail OAuth, a webhook, or SMTP below.' : data.transport === 'smtp' ? (sm.user && !sm.passSet ? 'SMTP user is set but no password is saved yet — add an app password below.' : 'STARTTLS is used on port 587; port 465 uses implicit TLS.') : data.transport === 'msgraph' ? 'Mail is sent through Microsoft Graph as the HELM_MSGRAPH_SENDER mailbox.' : data.transport === 'gmail' ? 'Mail is sent through the Gmail API as your connected Google account.' : ''}</p>`;
    if (!out) return;
    const mailtoUrl = (e) => 'mailto:' + String(e.toEmail || '').replace(/[^A-Za-z0-9@._+-]/g, '') + '?subject=' + encodeURIComponent(e.subject || '') + '&body=' + encodeURIComponent(e.body || '');
    const gmailUrl = (e) => 'https://mail.google.com/mail/?extsrc=mailto&url=' + encodeURIComponent(mailtoUrl(e));
    out.innerHTML = `<details class="smtp-setup"${data.transport === 'none' || (sm.user && !sm.passSet) ? ' open' : ''}><summary>SMTP settings — send from your own email</summary><p class="plan-hint">For Gmail: host <b>smtp.gmail.com</b>, port 587, your address, and a 16-character <b>Google App Password</b> (not your normal password). Saved to secrets/helm.env on this server and used immediately. Leave the password blank to keep the saved one.</p><div class="smtp-grid"><label>Host<input id="smtpHost" value="${esc(sm.host || 'smtp.gmail.com')}" autocomplete="off"></label><label>Port<input id="smtpPort" type="number" value="${esc(String(sm.port || '587'))}"></label><label>User<input id="smtpUser" value="${esc(sm.user || '')}" autocomplete="off" placeholder="you@gmail.com"></label><label>Password<input id="smtpPass" type="password" value="" autocomplete="new-password" placeholder="${sm.passSet ? 'Saved — leave blank to keep' : '16-char Google App Password'}"></label><label>From<input id="smtpFrom" value="${esc(sm.from || 'Helm <you@gmail.com>')}" autocomplete="off"></label></div><div class="people-actions"><button type="button" class="btn small primary" id="smtpSave">Save SMTP settings</button><span class="plan-hint">Use Save, then Retry on a queued email (or Send me a test email again).</span></div></details>`;
    const box = out.querySelector('.smtp-setup'); const saveBtn = out.querySelector('#smtpSave');
    if (saveBtn) saveBtn.addEventListener('click', async () => {
      const body = { host: (out.querySelector('#smtpHost') || {}).value || '', port: Number((out.querySelector('#smtpPort') || {}).value || 587), user: (out.querySelector('#smtpUser') || {}).value || '', pass: (out.querySelector('#smtpPass') || {}).value || '', from: (out.querySelector('#smtpFrom') || {}).value || '', secure: Number((out.querySelector('#smtpPort') || {}).value || 587) === 465 };
      const r = await apiReq('POST', './api/admin/email/smtp-config', body);
      if (!r.ok) { serverError(r, 'Could not save SMTP settings'); return; }
      toast('SMTP settings saved' + (r.data.passSet ? ' — try Send me a test email or Retry a queued email' : ' — add the app password to send'));
      loadEmail(); loadSecurity();
    });
    const table = (data.entries && data.entries.length) ? `<div class="dir-wrap"><table class="dir-table"><thead><tr><th>When</th><th>To</th><th>Subject</th><th>Status</th><th></th></tr></thead><tbody>${data.entries.map(e => `<tr><td>${esc(fmtChangeWhen(e.createdAt))}</td><td>${esc(e.toName || '')}<br><small>${esc(e.toEmail || '')}</small></td><td>${esc(e.subject || '')}</td><td><span class="pill ${e.status === 'sent' ? 'good' : e.status === 'failed' ? 'bad' : 'warn'}">${esc(e.status || '')}</span>${e.error ? `<br><small>${esc(e.error)}</small>` : ''}</td><td><div class="out-box-actions"><a class="btn small primary" data-email-gmail="${e.id}" target="_blank" rel="noopener noreferrer" href="${esc(gmailUrl(e))}">Open in Gmail</a><a class="btn small ghost" data-email-mailto="${e.id}" href="${esc(mailtoUrl(e))}">Mail app</a><button type="button" class="btn small ghost" data-email-eml="${e.id}">.eml</button>${e.status === 'sent' ? '' : `<button type="button" class="btn small ghost" data-email-retry="${e.id}">Retry</button>`}</div></td></tr>`).join('')}</tbody></table></div>` : '<p class="q-meta">No emails sent or queued yet.</p>';
    out.insertAdjacentHTML('beforeend', table);
    out.querySelectorAll('[data-email-retry]').forEach(b => b.addEventListener('click', async () => { const r = await apiReq('POST', './api/email-outbox/' + encodeURIComponent(b.dataset.emailRetry) + '/retry'); if (!r.ok) serverError(r, 'Retry failed'); else toast('Email ' + r.data.status + (r.data.error ? ' — ' + r.data.error : '')); loadEmail(); }));
    out.querySelectorAll('[data-email-eml]').forEach(b => b.addEventListener('click', () => {
      const e = (data.entries || []).find(x => String(x.id) === String(b.dataset.emailEml)); if (!e) return;
      const eml = ['From: ' + (sm.from || 'Helm <jeb@example.com>'), 'To: ' + (e.toEmail || ''), 'Subject: ' + (e.subject || ''), 'Date: ' + new Date().toUTCString(), 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', '', String(e.body || '')].join('\r\n');
      try { const blob = new Blob([eml], { type: 'message/rfc822' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'helm-' + (e.kind || 'email') + '-' + (e.toEmail || 'draft') + '.eml'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500); toast('Draft downloaded — open it in your mail app'); } catch { toast('Could not create the .eml file'); }
    }));
  };
  const drawDigest = (d) => {
    if (!digestBox) return; const st = d.settings || {};
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    digestBox.innerHTML = `<div class="sec-list">
      <div class="sec-row"><b>Scheduled digest</b><label class="chk chk-inline"><input type="checkbox" id="dgEnabled" ${st.enabled ? 'checked' : ''}><span>${st.enabled ? 'On — the digest is emailed on schedule' : 'Off — nothing is sent automatically'}</span></label><small>Transport: ${esc(d.transport === 'none' ? 'not configured (digests queue in the outbox)' : d.transport)}. Each person can turn the digest email off in My preferences.</small></div>
      <div class="sec-row sec-digest-row"><b>Schedule</b><div class="dg-controls"><select id="dgCadence" aria-label="Digest cadence"><option value="weekly" ${st.cadence !== 'daily' ? 'selected' : ''}>Weekly</option><option value="daily" ${st.cadence === 'daily' ? 'selected' : ''}>Every day</option></select><select id="dgDay" aria-label="Day of week" ${st.cadence === 'daily' ? 'disabled' : ''}>${days.map((n, i) => `<option value="${i}" ${i === st.day ? 'selected' : ''}>${n}</option>`).join('')}</select><select id="dgHour" aria-label="Hour of day">${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === st.hour ? 'selected' : ''}>${String(h).padStart(2, '0')}:00 server time</option>`).join('')}</select></div><small>${st.lastSentAt ? 'Last digest run: ' + esc(fmtChangeWhen(st.lastSentAt)) : 'No digest has been sent yet.'}</small></div>
      <div class="people-actions"><button type="button" class="btn small primary" id="dgSave">Save schedule</button><button type="button" class="btn small" id="dgTest">Send test digest to me</button><button type="button" class="btn small ghost" id="dgRun">Send digest to everyone now</button></div>
    </div>`;
    const cad = digestBox.querySelector('#dgCadence'); if (cad) cad.addEventListener('change', () => { const dd = digestBox.querySelector('#dgDay'); if (dd) dd.disabled = cad.value === 'daily'; });
    const save = digestBox.querySelector('#dgSave'); if (save) save.addEventListener('click', async () => {
      const body = { enabled: digestBox.querySelector('#dgEnabled').checked, cadence: digestBox.querySelector('#dgCadence').value, day: Number(digestBox.querySelector('#dgDay').value), hour: Number(digestBox.querySelector('#dgHour').value) };
      const r = await apiReq('PATCH', './api/admin/digest', body); if (!r.ok) { serverError(r, 'Could not save digest settings'); return; } drawDigest(r.data); toast('Digest schedule saved' + (body.enabled ? '' : ' — digest is off'));
    });
    const tst = digestBox.querySelector('#dgTest'); if (tst) tst.addEventListener('click', async () => { const r = await apiReq('POST', './api/admin/digest/test'); if (!r.ok) { serverError(r, 'Test digest failed'); return; } toast(r.data.ok ? 'Test digest sent — check your inbox' : 'Test digest ' + r.data.status + (r.data.error ? ' — ' + r.data.error : '')); loadEmail(); });
    const run = digestBox.querySelector('#dgRun'); if (run) run.addEventListener('click', async () => {
      if (!dangerArmed(run, 'Click again to send')) return;
      const r = await apiReq('POST', './api/admin/digest/run'); if (!r.ok) { serverError(r, 'Digest run failed'); return; }
      const x = r.data.results || {}; toast(`Digest: ${x.sent || 0} sent, ${x.queued || 0} queued, ${x.failed || 0} failed, ${x.skipped || 0} skipped`); loadEmail(); loadDigest();
    });
  };
  const drawGmail = (g) => {
    if (!gmailBox) return;
    const redirect = g.redirectUri || '';
    gmailBox.innerHTML = `<div class="sec-list"><div class="sec-row"><b>Send email through Gmail</b><span class="pill ${g.connected ? 'good' : g.configured ? 'warn' : 'neutral'}">${g.connected ? 'Connected' : g.configured ? 'Ready to connect' : 'Not configured'}</span><small>${g.connected ? 'Connected as ' + esc((g.sender || g.email) || 'your Google account') + '. No app password needed. Test it with Send me a test email above.' : g.configured ? 'Click Connect Gmail, sign in with the Google account that should send mail and approve Gmail send access. Helm stores only a refresh token on this server.' : 'Use Google sign-in instead of an app password. In Google Cloud Console: create/select a project, enable the Gmail API, set up the OAuth consent screen (add your Gmail as a test user), then create an OAuth client ID — Web application — with the redirect URI below. Paste the Client ID and Client Secret here and save.'}</small><code class="sec-code">Redirect URI: ${esc(redirect)}</code>${!g.configured ? '<div class="gmail-config"><div class="field-row"><div class="field"><label for="gmClientId">Google OAuth Client ID</label><input id="gmClientId" type="text" autocomplete="off" placeholder="123-abc.apps.googleusercontent.com"></div><div class="field"><label for="gmClientSecret">Client Secret</label><input id="gmClientSecret" type="password" autocomplete="off" placeholder="GOCSPX-..."></div></div><div class="people-actions"><button type="button" class="btn small primary" id="gmSave">Save Gmail client</button><span class="plan-hint">Saved to secrets/helm.env on this server (never shown again).</span></div></div>' : ''}</div>${(g.configured || g.connected) ? '<div class="people-actions">' + (g.connected ? '<button type="button" class="btn small ghost" id="gmailDisconnect">Disconnect Gmail</button>' : '<a class="btn small primary" href="./api/admin/gmail/connect">Connect Gmail</a>') + '</div>' : ''}</div>`;
    const gd = gmailBox.querySelector('#gmailDisconnect');
    if (gd) gd.addEventListener('click', async () => { if (!dangerArmed(gd, 'Click again to disconnect')) return; const r = await apiReq('POST', './api/admin/gmail/disconnect'); if (!r.ok) { serverError(r, 'Could not disconnect Gmail'); return; } toast('Gmail disconnected'); loadGmail(); loadEmail(); });
    const gs = gmailBox.querySelector('#gmSave');
    if (gs) gs.addEventListener('click', async () => {
      const cid = (gmailBox.querySelector('#gmClientId') || {}).value || ''; const csec = (gmailBox.querySelector('#gmClientSecret') || {}).value || '';
      if (!cid.trim() || !csec.trim()) { toast('Paste both the Google Client ID and Client Secret'); return; }
      const r = await apiReq('POST', './api/admin/gmail/config', { clientId: cid.trim(), clientSecret: csec.trim() });
      if (!r.ok) { serverError(r, 'Could not save the Gmail client'); return; }
      toast('Gmail client saved — click Connect Gmail to approve access'); loadGmail(); loadSecurity();
    });
  };
  const loadGmail = async () => { const r = await apiReq('GET', './api/admin/gmail/status'); if (r.ok && r.data) drawGmail(r.data); else if (gmailBox) gmailBox.innerHTML = '<p class="q-meta">' + esc((r.data && r.data.error) || 'Could not load Gmail status') + '</p>'; };
  const loadSecurity = async () => { const r = await apiReq('GET', './api/admin/security'); if (r.ok && r.data) drawStatus(r.data); else if (statusBox) statusBox.innerHTML = `<p class="q-meta">${esc((r.data && r.data.error) || 'Could not load security status')}</p>`; };
  const loadEmail = async () => { const r = await apiReq('GET', './api/email-outbox'); if (r.ok && r.data) drawEmail(r.data); else if (out) out.innerHTML = `<p class="q-meta">${esc((r.data && r.data.error) || 'Could not load email outbox')}</p>`; };
  const loadDigest = async () => { const r = await apiReq('GET', './api/admin/digest'); if (r.ok && r.data) drawDigest(r.data); else if (digestBox) digestBox.innerHTML = `<p class="q-meta">${esc((r.data && r.data.error) || 'Could not load digest settings')}</p>`; };
  const refresh = pane.querySelector('#emailRefresh'); if (refresh) refresh.addEventListener('click', loadEmail);
  const test = pane.querySelector('#emailTest'); if (test) test.addEventListener('click', async () => { const r = await apiReq('POST', './api/admin/email-test'); if (!r.ok) { serverError(r, 'Test email failed'); return; } toast(r.data.ok ? 'Test email sent — check the outbox' : 'Test email ' + r.data.status + (r.data.error ? ' — ' + r.data.error : '')); loadEmail(); });
  loadSecurity(); loadEmail(); loadDigest(); loadGmail();
  try { const gu = new URL(location.href); if (gu.searchParams.get('gmail') === 'connected') { toast('Gmail connected — try Send me a test email'); gu.searchParams.delete('gmail'); history.replaceState(null, '', gu.pathname + gu.search + gu.hash); } } catch { /* ignore */ }
}

function dataPaneHTML() {
  const arch = state.data.archived || [];
  return `<section class="d-block">
    <div class="sec-head"><h2>Data</h2><span class="count">archive · export · import</span></div>
    <h3 class="sub-h">Import initiatives from CSV</h3>
    <p class="plan-hint">Bring a real portfolio in: download the template, one row per initiative with optional plan and result columns, then import. Rows whose Code matches an existing initiative update it; other rows add new initiatives. Admin and Sub Admin only.</p>
    <div class="people-actions"><button type="button" class="btn small" id="csvTemplate">Download CSV template</button>${canAdminAny() ? '<label class="btn small primary" for="importInitCsv">Choose CSV file…</label><input type="file" id="importInitCsv" accept=".csv,text/csv" hidden>' : ''}</div>
    ${state.importReport ? importReportHTML(state.importReport) : ''}
    <h3 class="sub-h">Archived initiatives (${arch.length})</h3>
    ${arch.length ? `<div class="arch-list">${arch.map(i => `<div class="arch-row"><div><b>${esc(i.name)}</b><span>${esc(i.group)} · ${esc(i.status)} · ${esc(L.fmtMoney(i.investment))} committed (demo)</span></div><button type="button" class="btn small" data-restore-init="${esc(i.id)}">Restore</button></div>`).join('')}</div>` : '<p class="q-meta">No archived initiatives. Archiving an initiative from its page moves it here; restoring puts it back in the brief, portfolio and feed.</p>'}
    <h3 class="sub-h">Export &amp; import</h3>
    <p class="plan-hint">Export the full portfolio as JSON or CSV, or import a JSON snapshot — the same tools live under Sources.</p>
    <div class="people-actions"><button type="button" class="btn small" data-go="sources">Open Sources → export &amp; import</button><button type="button" class="btn small ghost" id="resetDemo">Reset demo data</button></div>
    <p class="plan-hint">Reset clears saved edits, posts, comments, preferences, settings and brand for this browser and reloads the shipped demo.</p>
    <p class="plan-hint">Everything else in Settings is saved in this browser for the prototype (production: per-company database, with directory sync from Workday / Teams).</p>
  </section>`;
}

function wireSettingsPane(pane, tab) {
  if (!pane) return;
  const on = (sel, evName, fn) => { const el = pane.querySelector(sel); if (el) el.addEventListener(evName, fn); };
  if (tab === 'preferences') {
    on('#prefFeed', 'change', e => { savePref('feedDefault', e.target.value); state.feedScope = e.target.value; persist(); toast('Saved — default feed updated'); });
    on('#prefAvatarFile', 'change', e => { const f = e.target.files && e.target.files[0]; if (f) resizeAvatarFile(f, dataUrl => saveMyAvatar(dataUrl)); e.target.value = ''; });
    on('#prefAvatarRemove', 'click', () => saveMyAvatar(''));
    on('#prefLanding', 'change', e => { savePref('landing', e.target.value); toast('Saved — start page updated'); });
    on('#prefDensity', 'change', e => { savePref('density', e.target.value); toast('Saved — density updated'); });
    on('#prefMotion', 'change', e => { savePref('motion', e.target.value); toast('Saved — motion updated'); });
    on('#prefWeek', 'change', e => { savePref('weekStart', e.target.value); toast('Saved — week start updated'); });
    on('#prefDigest', 'change', e => { savePref('digest', e.target.checked); toast(e.target.checked ? 'Monday brief digest email on' : 'Monday brief digest email off'); });
    on('#prefWaiting', 'change', e => { savePref('notifyWaiting', e.target.checked); toast(e.target.checked ? 'You will be told when something is waiting on you' : 'Waiting-on-me alerts off'); });
    on('#prefEmailNotes', 'change', e => { savePref('emailNotifications', e.target.checked); toast(e.target.checked ? 'Notification emails on' : 'Notification emails off — in-app notifications still appear in the bell'); });
    for (const [id, key] of [['prefEmailMention', 'mention'], ['prefEmailComment', 'comment'], ['prefEmailTag', 'tag'], ['prefEmailAccess', 'access'], ['prefEmailDigest', 'digest']]) {
      on('#' + id, 'change', e => { const cur = currentPrefs().emailKinds || {}; savePref('emailKinds', { ...cur, [key]: e.target.checked }); toast('Email preference saved'); });
    }
    on('#prefTour', 'click', () => startTour());
    on('#prefClap', 'change', e => { savePref('showApplauds', e.target.checked); toast(e.target.checked ? 'Applause shown on the feed' : 'Applause hidden on the feed'); });
    on('#prefDirVisible', 'change', e => { savePref('directoryVisible', e.target.checked); toast(e.target.checked ? 'You are listed in the Directory' : 'Your profile is hidden from the Directory'); });
    on('#prefShowEmail', 'change', e => { savePref('showEmail', e.target.checked); toast(e.target.checked ? 'Your email is shown on your profile' : 'Your email is hidden on your profile'); });
    on('#prefPreviewDigest', 'click', () => openDigest());
  } else if (tab === 'general') {
    on('#generalForm', 'submit', ev => {
      ev.preventDefault();
      state.config = { ...state.config, completed: true, workspace: pane.querySelector('#admWorkspace').value.trim() || state.config.workspace, execViewWho: pane.querySelector('#admExecWho').value, everythingFeed: pane.querySelector('#admEverything').value, whoCanPost: pane.querySelector('#admWhoCanPost').value, directoryWho: pane.querySelector('#admDirectoryWho').value, applauseWho: pane.querySelector('#admClap').value };
      saveConfig(); updateWhoUI(); renderSettings(); toast('Workspace settings saved');
    });
  } else if (tab === 'measures') {
    on('#measuresForm', 'submit', ev => {
      ev.preventDefault();
      const fl = { OKR: pane.querySelector('#fl_OKR').checked, KPI: pane.querySelector('#fl_KPI').checked, '$': pane.querySelector('#fl_DOLLAR').checked, tasks: pane.querySelector('#fl_tasks').checked };
      if (!Object.values(fl).some(Boolean)) { toast('Keep at least one measure on — pick OKRs, KPIs, Dollars or Milestones'); return; }
      state.config = { ...state.config, completed: true, flavors: fl };
      saveConfig(); renderSettings(); toast('Measures saved — the brief and result cards follow them');
    });
  } else if (tab === 'structure') {
    on('#structureForm', 'submit', ev => {
      ev.preventDefault();
      state.config = { ...state.config, completed: true, lenses: { segment: pane.querySelector('#ln_segment').checked, region: pane.querySelector('#ln_region').checked, theme: pane.querySelector('#ln_theme').checked, program: pane.querySelector('#ln_program').checked } };
      saveConfig(); updateWhoUI(); renderSettings(); toast('Structure saved — the scope selector follows it');
    });
  } else if (tab === 'rules') {
    on('#rulesForm', 'submit', ev => {
      ev.preventDefault();
      const val = (id) => parseFloat(pane.querySelector('#' + id).value) / 100;
      const pace = { ahead: val('pcAhead'), behind: val('pcBehind'), critical: val('pcCrit') };
      if (!(pace.behind > pace.critical) || !(pace.ahead > 1)) { toast('Check the thresholds: at-risk must be below behind, and ahead above 100%'); return; }
      state.config = { ...state.config, completed: true, pace, rules: { R1: pane.querySelector('#rl_R1').checked, R2: pane.querySelector('#rl_R2').checked, R3: pane.querySelector('#rl_R3').checked, R4: pane.querySelector('#rl_R4').checked, R5: pane.querySelector('#rl_R5').checked } };
      saveConfig(); renderSettings(); toast('Rules saved — pace status and exceptions now follow them');
    });
  } else if (tab === 'people') {
    on('#syncWorkday', 'click', () => { state.config = { ...state.config, dirSync: { source: 'Workday', at: '30 Jun 2026 · 06:00', count: directory().length } }; saveConfig(); renderSettings(); toast('Synced from Workday (demo) — reporting lines updated'); });
    on('#syncTeams', 'click', () => { state.config = { ...state.config, dirSync: { source: 'Microsoft Teams org chart', at: '30 Jun 2026 · 06:05', count: directory().length } }; saveConfig(); renderSettings(); toast('Synced from Teams org chart (demo) — reporting lines updated, no titles needed'); });
    on('#useTitles', 'change', e => { state.config = { ...state.config, useTitles: e.target.checked }; saveConfig(); toast(e.target.checked ? 'Titles shown where available' : 'Titles hidden — names and reporting lines only'); });
    on('#dirTemplate', 'click', () => { const ta = pane.querySelector('#dirCsv'); if (ta) { ta.value = directorySampleCSV(16); ta.focus(); } toast('Sample CSV loaded — edit or replace it, then Import'); });
    on('#dirImport', 'click', () => {
      const ta = pane.querySelector('#dirCsv'); const parsed = parseDirectoryCsv(ta ? ta.value : '');
      if (!parsed) { toast('Paste at least two people as CSV rows: Name, Title, Email, Manager, Department'); return; }
      let pmo = parsed.find(p => p.level === 'pmo'); const oldPmo = directory().find(p => p.level === 'pmo');
      if (!pmo && oldPmo) { parsed.push({ ...oldPmo, id: 'p-' + oldPmo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') }); pmo = parsed[parsed.length - 1]; }
      state.data.directory = parsed;
      try { localStorage.setItem(DATA_KEY, JSON.stringify(state.data)); } catch { /* ignore */ }
      state.config = { ...state.config, dirSync: { source: 'CSV import', at: 'just now', count: parsed.length } };
      saveConfig(); resolveSavedUser(); buildSearchIndex(); updateWhoUI(); renderSettings();
      toast('Imported ' + parsed.length + ' people — asks now route by the imported reporting lines');
    });
  } else if (tab === 'data') {
    pane.querySelectorAll('[data-restore-init]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.restoreInit; const arch = state.data.archived || []; const init = arch.find(i => i.id === id); if (!init) return;
      state.data.archived = arch.filter(i => i.id !== id); state.data.initiatives.push(init);
      try { localStorage.setItem(DATA_KEY, JSON.stringify(state.data)); } catch { /* ignore */ }
      buildSearchIndex(); persist(); logChange('initiative.restore', 'initiative', init.id, init.shortName, 'Restored from archive'); broadcast('data'); renderSettings(); toast('Restored ' + init.shortName);
    }));
    const ct = pane.querySelector('#csvTemplate'); if (ct) ct.addEventListener('click', () => { downloadFile('helm-initiatives-template.csv', '\ufeff' + initiativesTemplateCSV(), 'text/csv;charset=utf-8'); toast('CSV template downloaded — replace the EXAMPLE rows with your portfolio'); });
    const ic = pane.querySelector('#importInitCsv'); if (ic) ic.addEventListener('change', () => { const f = ic.files && ic.files[0]; if (!f) return; if (f.size > 2 * 1024 * 1024) { toast('That file is too large (max 2 MB)'); ic.value = ''; return; } const rdi = new FileReader(); rdi.onload = () => { try { const rep = importInitiativesCSV(String(rdi.result), f.name); state.importReport = rep; renderSettings(); toast('Import: ' + rep.added + ' added, ' + rep.updated + ' updated, ' + rep.skipped + ' skipped'); } catch (e) { toast(String(e && e.message || 'Could not import that CSV')); } }; rdi.readAsText(f); });
    const rd = pane.querySelector('#resetDemo'); if (rd) rd.addEventListener('click', () => {
      if (!dangerArmed(rd, 'Click again to reset')) return;
      state.importReport = null;
      try { ['helm.proto.v1', 'helm.data.v1', 'helm.config.v1', 'helm.prefs.v1', 'helm.brand.v1'].forEach(k => localStorage.removeItem(k)); } catch { /* ignore */ }
      location.hash = '#/'; location.reload();
    });
  }
}

// ---------- guided setup wizard (first run) ----------
const WIZ_STEPS = 5;
function openWizard(force) {
  if (!force && state.config.completed) return;
  state.wizard = { open: true, step: 0, draft: JSON.parse(JSON.stringify(state.config)), dirChoice: (state.config.dirSync && /teams/i.test(state.config.dirSync.source || '')) ? 'teams' : 'workday' };
  const ov = $('#wizard'); if (!ov) return; ov.hidden = false; renderWizard();
}
function closeWizard() { state.wizard = { open: false, step: 0, draft: null, dirChoice: 'workday' }; const ov = $('#wizard'); if (ov) ov.hidden = true; }
function wizReadStep() {
  const w = state.wizard; if (!w || !w.draft) return; const d = w.draft;
  const val = (id) => { const e = $('#' + id); return e ? e.value : null; };
  const chk = (id) => { const e = $('#' + id); return e ? e.checked : null; };
  if (w.step === 1) {
    if (val('wizWorkspace') !== null) d.workspace = val('wizWorkspace').trim() || d.workspace;
    const ps = val('wizPreset'); if (ps) { const pr = BRAND_PRESETS.find(x => x.name === ps); if (pr) { brand = { ...DEFAULT_BRAND, ...pr, preset: pr.name }; saveBrand(); applyBrand(); d.preset = pr.name; } }
  } else if (w.step === 2) {
    d.flavors = { OKR: !!chk('wiz_OKR'), KPI: !!chk('wiz_KPI'), '$': !!chk('wiz_DOLLAR'), tasks: !!chk('wiz_tasks') };
    d.lenses = { segment: !!chk('wiz_segment'), region: !!chk('wiz_region'), theme: !!chk('wiz_theme'), program: !!chk('wiz_program') };
  } else if (w.step === 3) {
    d.pace = { ahead: (+val('wizAhead')) / 100, behind: (+val('wizBehind')) / 100, critical: (+val('wizCrit')) / 100 };
    d.rules = { R1: !!chk('wiz_R1'), R2: !!chk('wiz_R2'), R3: !!chk('wiz_R3'), R4: !!chk('wiz_R4'), R5: !!chk('wiz_R5') };
  } else if (w.step === 4) {
    const wd = chk('wiz_WORKDAY'), tm = chk('wiz_TEAMS');
    w.dirChoice = (tm && !wd) ? 'teams' : 'workday';
    d.useTitles = !!chk('wiz_useTitles');
  }
}
function renderWizard() {
  const w = state.wizard; if (!w || !w.open) return;
  const card = $('#wizardCard'); if (!card) return;
  const d = w.draft; const step = w.step;
  const foot = (finish) => `<div class="wiz-foot"><span class="wiz-progress">Step ${step + 1} of ${WIZ_STEPS + 1}</span><div class="wiz-btns">${step > 0 ? '<button type="button" class="btn ghost" id="wizBack">Back</button>' : ''}<button type="button" class="btn ghost" id="wizSkip">Skip for now</button><button type="button" class="btn primary" id="wizNext">${finish ? 'Finish setup' : 'Next →'}</button></div></div>`;
  let body = '';
  if (step === 0) {
    body = `<h2 class="wiz-title">Welcome to Helm. Let's set it up for your team.</h2><p class="wiz-sub">Thirty seconds, five short steps. Choose what you measure, how the workspace is structured, how strict the pace rules are and where your people come from — and change any of it later in Settings. Nothing here is locked in.</p><ul class="wiz-list"><li><b>What you measure</b> — OKRs, KPIs, dollars or milestones — any combination, or one alone.</li><li><b>Structure</b> — domains always, plus segments, regions, strategic themes and programs if you use them.</li><li><b>Rules</b> — pace thresholds and which exceptions reach the brief.</li><li><b>People</b> — connect Workday or Teams; asks route up reporting lines, titles optional.</li></ul>${foot(false)}`;
  } else if (step === 1) {
    const opts = BRAND_PRESETS.map(p => `<option value="${esc(p.name)}" ${(d.preset || brand.preset) === p.name ? 'selected' : ''}>${esc(p.name)} — ${esc(p.display)} · ${esc(p.ui)}</option>`).join('');
    body = `<h2 class="wiz-title">Name it and make it yours</h2><p class="wiz-sub">The workspace name and a starting look. Colors, fonts and the wordmark can be tuned any time in Settings → Brand.</p><div class="field"><label for="wizWorkspace">Workspace name</label><input type="text" id="wizWorkspace" value="${esc(d.workspace)}" maxlength="60"></div><div class="field"><label for="wizPreset">Starting look</label><select id="wizPreset">${opts}</select></div><p class="plan-hint">Seven identity lifts are available: Morning Ledger, Harbor Blue, Evergreen, Slate &amp; Copper, Cobalt Paper, Terracotta Ledger, Sage Boardroom.</p>${foot(false)}`;
  } else if (step === 2) {
    const cb = (id, on, label, hint) => `<label class="chk"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span><b>${label}</b>${hint ? '<em>' + hint + '</em>' : ''}</span></label>`;
    body = `<h2 class="wiz-title">What do your teams measure?</h2><p class="wiz-sub">Pick any combination — OKRs and KPIs together, OKRs alone, KPIs alone. Untick what you don't use; the brief, results band and result cards leave it out.</p><fieldset class="adm-set"><legend>Measures</legend>${cb('wiz_OKR', d.flavors.OKR, 'OKRs', 'Key results against targets')}${cb('wiz_KPI', d.flavors.KPI, 'KPIs', 'Operating measures')}${cb('wiz_DOLLAR', d.flavors['$'], 'Dollars', 'Savings, revenue and spend targets')}${cb('wiz_tasks', d.flavors.tasks, 'Milestones', 'Task completion against the plan')}</fieldset><fieldset class="adm-set"><legend>Structure — how the portfolio can be sliced</legend>${cb('wiz_segment', d.lenses.segment !== false, 'Segments', 'e.g. Climate Systems, Fluid Systems — how each business is doing across domains')}${cb('wiz_region', d.lenses.region !== false, 'Regions', 'North, South, East, West, Central — where initiatives are delivered')}${cb('wiz_theme', d.lenses.theme !== false, 'Strategic themes', 'Customer Experience, Market Growth, Operational Discipline, Digital Foundation')}${cb('wiz_program', d.lenses.program !== false, 'Cross-domain programs', 'Large programs measured on their own')}<p class="plan-hint">Domains (Technology, Sales, Operations…) are always on.</p></fieldset>${foot(false)}`;
  } else if (step === 3) {
    const cb = (id, on, label) => `<label class="chk"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
    body = `<h2 class="wiz-title">How strict should the rules be?</h2><p class="wiz-sub">Pace is measured against the expected line from go-live to target. Defaults work for most teams.</p><fieldset class="adm-set"><legend>Pace thresholds</legend><div class="field-row"><div class="field"><label for="wizAhead">Ahead at (% of expected)</label><input id="wizAhead" type="number" min="100" max="150" value="${Math.round(d.pace.ahead * 100)}"></div><div class="field"><label for="wizBehind">Behind below (%)</label><input id="wizBehind" type="number" min="50" max="99" value="${Math.round(d.pace.behind * 100)}"></div><div class="field"><label for="wizCrit">At risk below (%)</label><input id="wizCrit" type="number" min="20" max="98" value="${Math.round(d.pace.critical * 100)}"></div></div></fieldset><fieldset class="adm-set"><legend>Exceptions that reach the brief</legend>${['R1', 'R2', 'R3', 'R4', 'R5'].map(k => cb('wiz_' + k, d.rules[k], esc((L.RULE_META[k] ? L.RULE_META[k].name : k) + ' (' + k + ')' + (L.RULE_META[k] && L.RULE_META[k].short ? ' — ' + L.RULE_META[k].short : '')))).join('')}</fieldset>${foot(false)}`;
  } else if (step === 4) {
    const dir = directory();
    const sample = dir.slice(0, 3).map(i => `${i.name} (${i.title || 'team'}) → ${(dir.find(m => m.id === i.managerId) || {}).name || '—'}`).join(' · ');
    body = `<h2 class="wiz-title">Where do your people come from?</h2><p class="wiz-sub">Helm doesn't need a hand-kept list of “who answers asks”. It reads reporting lines from the tools you already use, and routes each ask up the owner's line to the executive.</p><fieldset class="adm-set"><legend>Connect a directory — demo switches for now</legend><label class="chk"><input type="checkbox" id="wiz_WORKDAY" ${w.dirChoice !== 'teams' ? 'checked' : ''}><span><b>Workday — HR reports</b><em>Names, managers, departments; job titles optional</em></span></label><label class="chk"><input type="checkbox" id="wiz_TEAMS" ${w.dirChoice === 'teams' ? 'checked' : ''}><span><b>Microsoft Teams — org chart</b><em>Reporting lines only; no titles needed</em></span></label><label class="chk"><input type="checkbox" id="wiz_useTitles" ${d.useTitles !== false ? 'checked' : ''}><span><b>Use job titles where available</b><em>Optional — names and reporting lines are enough</em></span></label></fieldset><p class="plan-hint">The sample directory has ${dir.length} people and reporting lines already, so routing works immediately: ${esc(sample)}. Paste or sync your own later in Settings → People &amp; directory.</p>${foot(true)}`;
  }
  card.innerHTML = body;
  const back = $('#wizBack'); if (back) back.addEventListener('click', () => { wizReadStep(); w.step--; renderWizard(); });
  const skip = $('#wizSkip'); if (skip) skip.addEventListener('click', () => { closeWizard(); toast('Setup skipped — run it any time from Settings'); });
  const next = $('#wizNext'); if (next) next.addEventListener('click', () => {
    wizReadStep();
    if (w.step < WIZ_STEPS - 1) { w.step++; renderWizard(); return; }
    state.config = { ...state.config, ...w.draft, completed: true, dirSync: { source: w.dirChoice === 'teams' ? 'Microsoft Teams org chart' : 'Workday', at: '30 Jun 2026 · 06:00', count: directory().length } };
    if (!state.config.flavors || !Object.values(state.config.flavors).some(Boolean)) state.config.flavors = { ...DEFAULT_CONFIG.flavors };
    saveConfig(); updateWhoUI(); closeWizard(); refreshCurrentView();
    toast('Setup complete — Helm is set up for ' + state.config.workspace);
  });
}

function prefsFor(person) { const all = state.prefsAll || {}; return { ...DEFAULT_PREFS, ...((all && person && all[person.name]) || {}) }; }
function canPostForAny(user) {
  if (!user || user.guest) return false;
  if (L.roleOf(user) === 'admin' || L.roleOf(user) === 'subadmin') return true;
  if (L.roleOf(user) === 'viewer') return false;
  if (state.data.initiatives.some(i => !i.archived && L.worksOnInitiative(i, user))) return true;
  if (!L.hasPerm(user, 'update.post')) return false;
  const who = (state.config && state.config.whoCanPost) || 'owners';
  if (who === 'all') return true;
  return who === 'team' && state.data.initiatives.some(i => !i.archived && (isMyWork(i, user) || L.roleOf(user) === 'executive'));
}
function personLink(name) {
  if (!canViewDirectory()) return esc(name || '—');
  const p = directory().find(x => x.name === name);
  return p ? `<button type="button" class="person-link" data-person="${esc(name)}">${esc(name)}</button>` : esc(name || '—');
}

// ============================================================
// DIRECTORY — a map of people and what they are involved in
// ============================================================
function renderDirectory() {
  updateWhoUI();
  const dir = directory(); const viewer = currentUser();
  const q = (state.directoryQuery || '').trim();
  const ql = q.toLowerCase();
  const listed = dir.filter(p => prefsFor(p).directoryVisible !== false || p.name === viewer.name || isAdmin() || isSubAdmin() || isPmo());
  const hiddenCount = dir.length - listed.length;
  const match = (p) => !ql || [p.name, p.title, p.department, p.email].some(x => (x || '').toLowerCase().includes(ql));
  const list = listed.slice().sort((a, b) => a.name.localeCompare(b.name));
  const involvement = (p) => {
    let inits = 0, leads = 0, blockers = 0, routed = 0;
    for (const i of state.data.initiatives) {
      if (i.owner === p.name || i.sponsor === p.name || i.pgm === p.name || (i.poc && i.poc.name === p.name)) inits++;
      leads += (i.projects || []).filter(pr => pr.lead === p.name).length;
      blockers += (i.blockers || []).filter(b => !b.resolvedOn && (b.owner || '') === p.name).length;
      const plan = state.plans[i.id];
      if (plan && plan.escalate && !(plan.decision && plan.decision.choice && plan.decision.choice !== 'more_info')) { const dd = L.deciderFor(state.data, i, plan); if (dd.known && dd.name === p.name) routed++; }
    }
    return `${inits} initiatives · ${leads} project${leads === 1 ? '' : 's'} · ${blockers} open blocker${blockers === 1 ? '' : 's'}${routed ? ' · ' + routed + ' ask' + (routed === 1 ? '' : 's') : ''}`;
  };
  const card = (p) => `<button type="button" class="dir-card ${p.name === viewer.name ? 'is-me' : ''}" data-person="${esc(p.name)}" data-name="${esc([p.name, p.title, p.department, p.email].filter(Boolean).join(' ').toLowerCase())}" ${match(p) ? '' : 'hidden'}>
      ${avatarHTML(p.name)}
      <span class="dir-card-body"><b>${esc(p.name)}${p.name === viewer.name ? ' <em>· you</em>' : ''}</b><span>${esc(p.title || '')}${p.department ? ' · ' + esc(p.department) : ''}</span><small>${esc(involvement(p))}</small></span>
    </button>`;
  const groups = {};
  for (const p of list) { const k = p.department || 'Other'; (groups[k] = groups[k] || []).push(p); }
  const deptOrder = Object.keys(groups).sort();
  const html = `<div class="view view-enter directory-view">
    <header class="page-head">
      <h1>Directory</h1>
      <p>People and what they are involved in — who owns what, who reports to whom, who can unblock what. Open anyone for their profile: reporting line, initiatives, projects, blockers, asks and updates. Everyone can see the Directory; each person can hide their profile or email in <a class="linkish" href="#/settings/preferences">My preferences</a>.</p>
      <div class="page-head-tools">
        <label class="scope-inline"><span class="sr">Search people</span><input type="search" id="dirSearch" class="dir-search" placeholder="Search name, title, department…" value="${esc(q)}" aria-label="Search the directory"></label>
        <span class="fs-note">${listed.length} people${hiddenCount ? ` · ${hiddenCount} hidden by privacy settings` : ''}</span>
      </div>
    </header>
    ${deptOrder.map(d => `<section class="dir-group" ${groups[d].some(match) ? '' : 'hidden'}><div class="sec-head"><h2>${esc(d)}</h2><span class="count">${groups[d].length}</span></div><div class="dir-list">${groups[d].map(card).join('')}</div></section>`).join('')}
    <p class="q-meta" id="dirNoMatch" style="padding:16px 0" ${list.some(match) ? 'hidden' : ''}>No one matches “${esc(q)}”.</p>
  </div>`;
  const main = $('#main'); main.innerHTML = html; window.scrollTo(0, 0);
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  const inp = $('#dirSearch');
  if (inp) inp.addEventListener('input', () => {
    state.directoryQuery = inp.value; const ql = inp.value.trim().toLowerCase(); let vis = 0;
    document.querySelectorAll('.dir-card').forEach(c => { const ok = !ql || (c.dataset.name || '').includes(ql); c.hidden = !ok; if (ok) vis++; });
    document.querySelectorAll('.dir-group').forEach(g => { g.hidden = ![...g.querySelectorAll('.dir-card')].some(c => !c.hidden); });
    const nm = $('#dirNoMatch'); if (nm) { nm.hidden = vis > 0; if (!vis) nm.textContent = 'No one in the Directory matches “' + inp.value.trim() + '”.'; }
  });
}

function renderPerson(idParam) {
  updateWhoUI();
  const dir = directory(); const viewer = currentUser();
  const id = decodeURIComponent(idParam || '');
  const p = dir.find(x => x.id === id) || dir.find(x => x.name === id);
  const main = $('#main');
  const backHref = canViewDirectory() ? '#/directory' : '#/feed'; const backLabel = canViewDirectory() ? '← Directory' : '← Back';
  if (!p) { main.innerHTML = `<div class="view view-enter"><a class="back" href="${backHref}">${backLabel}</a><p class="q-meta" style="padding:20px 0">That person is not in the directory.</p></div>`; return; }
  const pref = prefsFor(p);
  const isSelf = p.name === viewer.name; const isAdminView = isAdmin() || isSubAdmin() || isPmo();
  const hidden = pref.directoryVisible === false && !isSelf && !isAdminView;
  if (hidden) {
    main.innerHTML = `<div class="view view-enter"><a class="back" href="${backHref}">${backLabel}</a><section class="d-block person-hidden"><div class="poc-head"><span class="poc-avatar" aria-hidden="true">${esc(initials(p.name))}</span><div><div class="poc-name">${esc(p.name)}</div><div class="poc-role">${esc(p.title || '')}</div></div></div><p class="q-meta">This person keeps their profile out of the Directory. Their profile is private; asks can still be routed to them through reporting lines.</p></section></div>`;
    return;
  }
  const manager = dir.find(x => x.id === p.managerId);
  const reports = dir.filter(x => x.managerId === p.id).sort((a, b) => a.name.localeCompare(b.name));
  const chain = L.managerChain(state.data, p);
  const emailShown = isSelf || isAdminView || pref.showEmail !== false;
  const A = asOf();
  const roles = [];
  const seenInit = new Set();
  for (const i of state.data.initiatives) {
    if (i.archived) continue;
    const rl = []; if (i.owner === p.name) rl.push('Owner'); if (i.sponsor === p.name) rl.push('ExCom sponsor'); if (i.pgm === p.name) rl.push('Program manager'); if (i.poc && i.poc.name === p.name) rl.push('POC · ' + (i.poc.role || ''));
    if (rl.length && !seenInit.has(i.id)) { seenInit.add(i.id); roles.push({ init: i, role: rl.join(', ') }); }
  }
  const leads = [];
  for (const i of state.data.initiatives) { if (i.archived) continue; for (const pr of (i.projects || [])) if (pr.lead === p.name) leads.push({ init: i, pr }); }
  const blockersOwned = [];
  for (const i of state.data.initiatives) { if (i.archived) continue; for (const b of (i.blockers || [])) { const o = L.blockerOwner(state.data, i, b); if (o.name !== p.name) continue; if (b.private && !isSelf && !isAdminView) continue; blockersOwned.push({ init: i, b }); } }
  blockersOwned.sort((a, b) => (a.b.resolvedOn ? 1 : 0) - (b.b.resolvedOn ? 1 : 0));
  const asks = []; const followUps = [];
  for (const i of state.data.initiatives) { if (i.archived) continue; const plan = state.plans[i.id]; if (!plan) continue; const dec = plan.decision;
    if (plan.escalate && (plan.ask || '').trim() && !(dec && dec.choice && dec.choice !== 'more_info')) { const rt = L.deciderFor(state.data, i, plan); if (rt.known && rt.name === p.name) asks.push({ init: i, plan, rt }); }
    if (dec && dec.choice && dec.choice !== 'more_info' && dec.assignee === p.name) followUps.push({ init: i, plan, dec });
  }
  const postsAuthored = (state.posts || []).filter(x => x.actor === p.name && visiblePost(x, viewer) && (x.level === 'scope' || (x.initId && initById(x.initId) && !initById(x.initId).archived))).slice(0, 8);
  const commentsAuthored = (state.comments || []).filter(c => c.actor === p.name).slice(-4).reverse();
  const postLine = (x) => {
    const where = x.level === 'scope' ? `Portfolio update · ${x.scopeName}` : x.initId ? ((initById(x.initId) || {}).shortName || '') : 'Workspace';
    const vis = x.visibility === 'exec' ? ' · Executives only' : '';
    return `<li><div class="pp-post-head"><span class="ip-type">${esc(postChanges(x).length > 1 ? 'Update · ' + postChanges(x).length + ' changes' : postTypeMeta((postChanges(x)[0] || {}).type).label)}</span><span>${esc(where)}${esc(vis)} · ${esc(L.fmtDate(x.at || A))}</span></div><p>${esc(x.summary || (postChanges(x)[0] || {}).summary || '')}</p>${x.note ? `<p class="pp-note">${esc(x.note)}</p>` : ''}${x.initId ? `<button type="button" class="linkish" data-open="${esc(x.initId)}">Open initiative →</button>` : ''}</li>`;
  };
  const html = `<div class="view view-enter person-view">
    <a class="back" href="${backHref}">${backLabel}</a>
    <header class="person-head">
      ${avatarHTML(p.name, 'person-avatar')}
      <div class="person-id">
        <div class="crumb">${esc(p.department || '')}${p.level ? ' · ' + esc({ exec: 'Executive', pmo: 'PMO · workspace admin', manager: 'Manager / lead', employee: 'Team member' }[p.level] || p.level) : ''}</div>
        <h1>${esc(p.name)}${isSelf ? ' <span class="you-tag">you</span>' : ''}</h1>
        <p class="person-title">${esc(p.title || '')}</p>
        <p class="person-contact">${emailShown && p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : 'Email hidden by their privacy settings'}${p.source ? ` · <span class="muted-inline">Directory source: ${esc(p.source)}</span>` : ''}</p>
      </div>
      <div class="person-actions">${can('people.manage') ? `<label class="role-inline">Access role <select class="role-select" data-role-person="${esc(p.id)}" aria-label="Role for ${esc(p.name)}">${roleOptionsHTML(L.roleOf(p))}</select></label>` : ''}${isSelf ? '<a class="btn small ghost" href="#/settings/preferences">Privacy in My preferences</a>' : ''}</div>
    </header>
    ${isSelf ? '<p class="plan-hint">This is how others see your profile. You can hide your profile from the Directory or hide your email in My preferences.</p>' : ''}
    <div class="detail-grid">
      <div>
        <section class="d-block">
          <div class="sec-head"><h2>What ${esc(p.name.split(/\s+/)[0])} is responsible for</h2><span class="count">${roles.length} initiative${roles.length === 1 ? '' : 's'} · ${leads.length} project${leads.length === 1 ? '' : 's'} led</span></div>
          ${roles.length ? roles.map(r => { const st = L.tileState(r.init, A); const meta = STATE_META[st]; const w = L.worstPace(r.init.results, A); return `<div class="role-row" data-open="${esc(r.init.id)}" role="link" tabindex="0"><div><b>${esc(r.init.name)}</b><span>${esc(r.role)} · ${esc(r.init.group)}</span></div><div class="role-right">${pill(meta.tone, meta.label)}${w ? `<span class="follow-num">${L.fmtPct(w.ratio)} of pace</span>` : ''}</div></div>`; }).join('') : '<p class="q-meta">No initiative roles — not an owner, sponsor, program manager or POC on any initiative.</p>'}
          ${leads.length ? `<h3 class="sub-h">Projects led</h3><ul class="pp-plain">${leads.map(l => `<li><b>${esc(l.pr.name)}</b> — ${esc(l.init.shortName)} · ${esc(l.pr.status)} · ${l.pr.percent}% <button type="button" class="linkish" data-open="${esc(l.init.id)}">Open →</button></li>`).join('')}</ul>` : ''}
        </section>
        <section class="d-block">
          <div class="sec-head"><h2>Blockers ${esc(p.name.split(/\s+/)[0])} can unblock</h2><span class="count">${blockersOwned.filter(x => !x.b.resolvedOn).length} open · ${blockersOwned.filter(x => x.b.resolvedOn).length} resolved</span></div>
          ${blockersOwned.length ? blockersOwned.map(x => `<div class="role-row ${x.b.resolvedOn ? 'is-done' : ''}" data-open="${esc(x.init.id)}" role="link" tabindex="0"><div><b>${esc(x.b.title)}${x.b.private ? ' <span class="vis-tag">Private</span>' : ''}</b><span>${esc(x.init.shortName)}${x.b.blocks ? ' · Blocks: ' + esc(blockerWhere(x.b)) : ''} · opened ${esc(L.fmtDate(x.b.openedOn))}</span></div><div class="role-right">${x.b.resolvedOn ? pill('good', 'Resolved ' + L.fmtDate(x.b.resolvedOn)) : pill('bad', 'Open · +' + (x.b.estimateImpactDays || 0) + ' days')}</div></div>`).join('') : '<p class="q-meta">No blockers are owned by this person.</p>'}
        </section>
        <section class="d-block" id="personActivity">
          <div class="sec-head"><h2>Recent updates</h2><span class="count">${postsAuthored.length} visible post${postsAuthored.length === 1 ? '' : 's'}</span></div>
          ${postsAuthored.length ? `<ul class="pp-posts">${postsAuthored.map(postLine).join('')}</ul>` : '<p class="q-meta">No updates posted yet (or they are private).</p>'}
          ${commentsAuthored.length ? `<h3 class="sub-h">Recent comments</h3><ul class="pp-plain">${commentsAuthored.map(c => `<li>“${esc(c.text)}”</li>`).join('')}</ul>` : ''}
        </section>
      </div>
      <aside>
        <section class="poc-card">
          <h2>Reporting line</h2>
          ${manager ? `<div class="poc-head"><span class="poc-avatar" aria-hidden="true">${esc(initials(manager.name))}</span><div><div class="poc-name">${personLink(manager.name)}</div><div class="poc-role">Reports to · ${esc(manager.title || '')}</div></div></div>` : '<p class="q-meta">Top of the reporting line.</p>'}
          ${reports.length ? `<div class="pp-reports"><div class="q-ask-label">Direct reports (${reports.length})</div>${reports.map(r => `<button type="button" class="rep-chip" data-person="${esc(r.name)}">${esc(r.name)}</button>`).join(' ')}</div>` : ''}
          ${chain.length > 1 ? `<p class="plan-hint">Line to the top: ${chain.map(x => personLink(x.name)).join(' → ')}</p>` : ''}
        </section>
        <section class="poc-card">
          <h2>Waiting on ${esc(p.name.split(/\s+/)[0])}</h2>
          ${asks.length || followUps.length ? `${asks.map(a => `<div class="pp-wait"><span class="wait-kind">Decision</span><b>${esc(a.init.shortName)}</b><p>${esc(a.plan.ask)}</p></div>`).join('')}${followUps.map(f => `<div class="pp-wait"><span class="wait-kind">Follow-through</span><b>${esc(f.init.shortName)}</b><p>${esc(f.dec.label)}: ${esc(f.plan.ask || '')}</p></div>`).join('')}` : '<p class="q-meta">Nothing routed to this person right now.</p>'}
        </section>
        <section class="rail-block rail-note"><p class="plan-hint">Privacy: ${esc(p.name.split(/\s+/)[0])} controls whether their profile appears in the Directory and whether their email is shown (My preferences). Posts and blockers respect their own visibility rules.</p></section>
      </aside>
    </div>
  </div>`;
  main.innerHTML = html; window.scrollTo(0, 0);
  if (pulseRO) { pulseRO.disconnect(); pulseRO = null; }
  wireRoleSelects(main);
  wireCommentForms(main);
}

// ============================================================
// MONDAY DIGEST preview + notifications badge
// ============================================================
function feedItemLine(it) {
  if (it.type === 'post') { const cs = postChanges(it.post); return cs.map(c => c.summary).join(' · ') || it.post.summary || it.post.text || ''; }
  if (it.type === 'decision') return `Decision waiting: ${it.plan.ask || ''} (${it.init.shortName})`;
  if (it.type === 'decided') return `${it.plan.decision.label} recorded: ${it.init.shortName}`;
  if (it.type === 'win' || it.type === 'progress') return `${it.init.shortName}: ${it.result.label} at ${L.fmtValue(it.result)}`;
  if (it.type === 'celebrate') return `Complete: ${it.init.shortName}`;
  if (it.type === 'plan') return `Recovery plan posted for ${it.init.shortName}`;
  if (it.type === 'risk') return `Risk flagged: ${it.init.shortName}${it.init.why ? ' — ' + it.init.why : ''}`;
  return it.init ? it.init.shortName : '';
}
function openDigest() {
  const card = $('#digestCard'); if (!card) return;
  const u = currentUser(); const A = asOf();
  const waiting = waitingOnUser(u);
  const raw = L.buildFeed(state.data, A, state.plans, state.posts, 'all').filter(it => it.type !== 'post' || visiblePost(it.post, u));
  const mine = raw.filter(it => {
    if (it.type === 'post') { if (!it.init) return it.post.level === 'scope' ? (u.department === it.post.scopeName) : true; return isMyWork(it.init, u) || state.follows.includes(it.init.id); }
    if (!it.init) return true;
    if (it.type === 'decision') { const rt = L.deciderFor(state.data, it.init, it.plan); return (rt.known && rt.name === u.name) || isMyWork(it.init, u); }
    if (it.type === 'decided') return it.plan && it.plan.decision && it.plan.decision.assignee === u.name;
    return isMyWork(it.init, u) || state.follows.includes(it.init.id);
  }).slice(0, 5);
  card.innerHTML = `<div class="signin-head"><b>Monday digest — preview</b><button type="button" class="btn small ghost" id="digestClose">Close</button></div>
    <div class="digest-to"><span class="signin-who"><b>To: ${esc(u.name)} &lt;${esc(u.email || '')}&gt;</b><span>${esc(u.title || '')}${u.department ? ' · ' + esc(u.department) : ''}</span></span><span class="digest-date">Monday · ${esc(L.fmtLongDate(A))} 07:00</span></div>
    <div class="digest-sec"><h3>Waiting on you <span class="wait-count">${waiting.length}</span></h3>${waiting.length ? waiting.map(w => `<div class="digest-row"><span class="wait-kind">${esc({ ask: 'Decision', follow: 'Follow-through', blocker: 'Blocker you own', tag: 'Tagged' }[w.kind])}</span><div><b>${esc(w.title)} — ${esc(w.init ? w.init.shortName : (w.post && w.post.scopeName ? w.post.scopeName + ' portfolio' : 'Workspace'))}</b><p>${esc(w.text)}</p></div></div>`).join('') : '<p class="q-meta">Nothing is waiting on you.</p>'}</div>
    <div class="digest-sec"><h3>Your feed — top ${mine.length}</h3>${mine.length ? `<ul class="digest-feed">${mine.map(it => `<li><span>${esc(it.actor || 'Helm')}</span> ${esc(feedItemLine(it))}</li>`).join('')}</ul>` : '<p class="q-meta">Nothing in your feed yet.</p>'}</div>
    <p class="plan-hint">Demo preview of the Monday 07:00 email${currentPrefs().digest ? ' — currently ON for you' : ' — currently OFF for you'}. Turn it on or off, and alerts when something is waiting on you, in Settings → My preferences.</p>`;
  const ov = $('#digestOverlay'); if (ov) ov.hidden = false;
  const c = $('#digestClose'); if (c) c.addEventListener('click', closeDigest);
}
function closeDigest() { const ov = $('#digestOverlay'); if (ov) ov.hidden = true; }

// ============================================================
// PORTFOLIO ROLL-UP — one update across a whole scope (e.g. all of Sales)
// ============================================================
function scopeRollupCandidates(scopeName) {
  const u = currentUser(); const A = asOf();
  const inits = state.data.initiatives.filter(i => !i.archived && L.inScope(i, scopeName));
  const out = []; const seen = new Set();
  const push = (cat, type, summary) => { const k = cat + '|' + summary; if (seen.has(k)) return; seen.add(k); out.push({ key: 'c' + out.length, cat, type, summary }); };
  for (const i of inits) {
    const st = L.tileState(i, A);
    const posts = (state.posts || []).filter(p => p.initId === i.id && visiblePost(p, u));
    let postAdded = 0;
    for (const p of posts) { for (const c of postChanges(p)) { if (postAdded >= 2) break; const cat = (c.type === 'blocker' || c.type === 'decision') ? 'challenges' : (c.type === 'win' || c.type === 'milestone') ? 'wins' : 'progress'; push(cat, c.type, `${i.shortName}: ${c.summary}`); postAdded++; } if (postAdded >= 2) break; }
    if (st === 'critical' || st === 'behind') push('challenges', st === 'critical' ? 'risk' : 'status', `${st === 'critical' ? 'At risk' : 'Behind pace'} — ${i.shortName}: ${i.why || 'slipping against plan'}`);
    if (st === 'ahead') { const r = bestResult(i); const w = L.worstPace(i.results, A); push('wins', 'win', `Ahead of pace — ${i.shortName}${r ? ': ' + r.label + ' at ' + L.fmtValue(r) : ''}${w ? ' (' + L.fmtPct(w.ratio) + ' of pace)' : ''}`); }
    if (st === 'hit') push('wins', 'win', `Complete — ${i.shortName}`);
    for (const b of (i.blockers || [])) { if (b.resolvedOn || b.private) continue; const bo = L.blockerOwner(state.data, i, b); push('challenges', 'blocker', `Blocker — ${i.shortName}: ${b.title} (owner who can unblock: ${bo.name})`); }
    if (st === 'onpace') { const r = bestResult(i); push('progress', 'status', `On pace — ${i.shortName}${r ? ': ' + r.label + ' at ' + L.fmtValue(r) + ' against ' + L.fmtValue(r, r.target) : ''}`); }
  }
  const order = { wins: 0, progress: 1, challenges: 2 };
  return out.sort((a, b) => order[a.cat] - order[b.cat]);
}
function buildScopeNarrative(scope, picked) {
  const A = asOf();
  const s = L.summarize(state.data, A, state.plans, scope);
  const p = s.pace || {};
  const lines = [];
  lines.push(`${scope} portfolio update — ${L.fmtLongDate(A)}`);
  lines.push(`Where we stand: ${s.initiativeCount || 0} initiatives. ${(p.ahead || 0) + (p.hit || 0) + (p.onpace || 0)} on pace or ahead, ${p.behind || 0} behind pace, ${p.critical || 0} at risk.${(s.escalations || []).length ? ` ${s.escalations.length} decision ask${s.escalations.length === 1 ? '' : 's'} waiting on an executive.` : ''}`);
  const sec = (title, cat) => { const items = picked.filter(c => c.cat === cat); if (!items.length) return; lines.push(title + ':'); for (const c of items) lines.push('• ' + c.summary); };
  sec('Wins', 'wins'); sec('Progress', 'progress'); sec('Challenges and help needed', 'challenges');
  lines.push(picked.filter(c => c.cat === 'challenges').length ? 'What we need: decisions or unblockers on the challenges above, where they are not already owned.' : 'What we need: nothing beyond the current plan.');
  return lines.join('\n');
}
function scopeRollupHTML() {
  if (!(isAdmin() || isExec())) return '';
  const def = state.rollupScope || (state.group && state.group !== 'all' ? state.group : ((state.data.portfolios.find(p => p.kind === 'domain') || {}).name || 'Technology'));
  const opts = state.data.portfolios.map(p => `<option value="${esc(p.name)}" ${p.name === def ? 'selected' : ''}>${esc(p.name)} · ${esc(p.kind)}</option>`).join('');
  const cands = scopeRollupCandidates(def);
  const cats = [['wins', 'Wins', 'Ahead of pace, goal hits and wins'], ['progress', 'Progress', 'Result moves, milestones and on-pace lines'], ['challenges', 'Challenges & help needed', 'Blockers, at-risk and behind-pace initiatives']];
  const blocks = cats.map(([cat, label, hint]) => {
    const items = cands.filter(c => c.cat === cat);
    if (!items.length) return `<div class="rs-cat rs-empty" data-cat="${cat}"><div class="rs-cat-head"><b>${label}</b><span class="count">0</span></div><p class="plan-hint">${hint} — nothing in this bucket right now.</p></div>`;
    return `<div class="rs-cat" data-cat="${cat}"><div class="rs-cat-head"><b>${label}</b><span class="count">${items.length}</span><button type="button" class="linkish" data-rs-cat="${cat}">Select all ${label.split(' ')[0].toLowerCase()}</button></div><p class="plan-hint">${hint}</p>${items.map(c => `<label class="chk"><input type="checkbox" name="rsPick" data-cat="${cat}" data-type="${esc(c.type)}" data-summary="${esc(c.summary)}" value="${esc(c.key)}"><span>${esc(c.summary)}</span></label>`).join('')}</div>`;
  }).join('');
  return `<section class="newinit-card rollup-card" id="scopeRollupCard" aria-label="Portfolio roll-up">
    <div class="sec-head"><h2>Portfolio update — ${esc(def)}</h2><span class="count">wins · progress · challenges, written for executives</span></div>
    <p class="plan-hint">1) Pick the scope. 2) Tick what belongs — or use Select all in a section. 3) Helm drafts the narrative below; edit it freely before posting. It appears in Everything and in the My feed of people in that scope.</p>
    <div class="pf-grid2"><div class="pf-row"><label for="rsScope">Scope</label><select id="rsScope">${opts}</select></div><div class="pf-row"><label for="rsVis">Who sees it</label><select id="rsVis"><option value="workspace">Everyone in the workspace</option><option value="exec">Executives only — private</option></select></div></div>
    <div class="rs-cols">
      <div class="rs-list">${blocks}</div>
      <div class="rs-draft"><div class="rs-draft-head"><label for="rsNarrative">Narrative — drafted from your ticks, edit freely</label><button type="button" class="linkish" id="rsRedraft">Re-draft</button></div><textarea id="rsNarrative" rows="16" class="adm-textarea" placeholder="Tick updates on the left and a narrative draft appears here."></textarea></div>
    </div>
    ${tagPickerHTML('rs')}
    <div class="newinit-actions"><button type="button" class="btn primary" id="rsPost">Post ${esc(def)} update</button><button type="button" class="btn ghost" id="rsClear">Clear ticks</button><button type="button" class="btn ghost" id="rsCancel">Cancel</button></div>
  </section>`;
}
function wireScopeRollup() {
  const sel = $('#rsScope'); if (sel) sel.addEventListener('change', () => { state.rollupScope = sel.value; renderPortfolio(); });
  const c = $('#rsCancel'); if (c) c.addEventListener('click', () => { state.rollupScopeOpen = false; renderPortfolio(); });
  wireTagSearch($('#scopeRollupCard'));
  const ta = $('#rsNarrative'); let dirty = false;
  const picksNow = () => [...document.querySelectorAll('input[name="rsPick"]:checked')].map(x => ({ cat: x.dataset.cat, type: x.dataset.type, summary: x.dataset.summary }));
  const redraft = (force) => { if (!ta) return; if (dirty && !force) return; ta.value = buildScopeNarrative($('#rsScope') ? $('#rsScope').value : (state.rollupScope || ''), picksNow()); dirty = false; };
  if (ta) ta.addEventListener('input', () => { dirty = true; });
  document.querySelectorAll('input[name="rsPick"]').forEach(x => x.addEventListener('change', () => redraft(false)));
  const rd = $('#rsRedraft'); if (rd) rd.addEventListener('click', () => { dirty = false; redraft(true); toast('Narrative re-drafted from the ticks'); });
  document.querySelectorAll('[data-rs-cat]').forEach(b => b.addEventListener('click', () => {
    const cat = b.dataset.rsCat; const boxes = [...document.querySelectorAll('input[name="rsPick"][data-cat="' + cat + '"]')]; if (!boxes.length) return;
    const all = boxes.every(x => x.checked); boxes.forEach(x => { x.checked = !all; }); redraft(false);
  }));
  const clr = $('#rsClear'); if (clr) clr.addEventListener('click', () => { document.querySelectorAll('input[name="rsPick"]').forEach(x => { x.checked = false; }); dirty = false; redraft(true); });
  const b = $('#rsPost'); if (b) b.addEventListener('click', () => {
    const picks = [...document.querySelectorAll('input[name="rsPick"]:checked')];
    if (!picks.length) { toast('Tick at least one update to include — or Select all in a section'); return; }
    const u = currentUser(); const scope = $('#rsScope').value;
    const chosen = picks.map(x => ({ cat: x.dataset.cat, type: x.dataset.type, summary: x.dataset.summary }));
    const changes = chosen.map(c => ({ type: c.type, summary: c.summary }));
    let narrative = ta ? ta.value.trim() : ''; if (!narrative) narrative = buildScopeNarrative(scope, chosen);
    const tags = [...document.querySelectorAll('#scopeRollupCard input[name="rstag"]:checked')].map(x => x.value);
    const post = { id: 'post-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), initId: null, level: 'scope', scopeName: scope, kind: 'rollup', type: 'update', changes, narrative, summary: `${scope} portfolio update`, note: '', actor: u.name, actorRole: u.title || u.role || u.level, actorLevel: u.level, at: asOf(), visibility: $('#rsVis') ? $('#rsVis').value : 'workspace', tags };
    state.posts.unshift(post); persist(); broadcast('post');
    state.rollupScopeOpen = false; state.focusPost = post.id; state.highlightPost = post.id;
    toast(`Posted — ${scope} portfolio update`, () => { state.posts = state.posts.filter(x => x.id !== post.id); persist(); broadcast('post'); refreshCurrentView(); toast('Post removed'); });
    if ((location.hash || '#/') === '#/feed') renderFeed(); else location.hash = '#/feed';
  });
  if (ta) redraft(true);
}
// ============================================================
// EDITING PRESENCE + CONFLICT BANNER
// ============================================================
let presenceTimer = null;
function stopPresence() { if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; } }
function editingIn(initId) {
  const now = Date.now(); const out = [];
  for (const [k, v] of Object.entries(state.editors || {})) {
    if (now - v.at > 10000) { delete state.editors[k]; continue; }
    if (v.initId === initId && v.by !== currentUser().name) out.push(v.by);
  }
  return [...new Set(out)];
}
function refreshPresence(initId) {
  const el = $('#editPresence'); if (!el) return;
  const names = editingIn(initId);
  if (!names.length) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  el.innerHTML = `<b>${esc(names.join(', '))}</b> ${names.length === 1 ? 'is' : 'are'} also posting on this page right now — one owner per update avoids clashes. Your save still goes through.`;
}
function wirePresence(initId) {
  stopPresence(); state.activeForm = null;
  const inForm = (el) => !!(el && el.closest && el.closest('#postForm, #planForm, #initEditForm, .proj-edit-form, .res-detail-form, .blk-add, .blk-resolve, .add-task, .cform'));
  document.addEventListener('focusin', (ev) => {
    if (!inForm(ev.target)) return;
    state.activeForm = initId;
    broadcast('editing', { initId, by: currentUser().name });
    if (!presenceTimer) presenceTimer = setInterval(() => { if (state.view === 'detail' && state.id === initId && state.activeForm === initId) broadcast('editing', { initId, by: currentUser().name }); }, 4000);
  });
  document.addEventListener('focusout', () => { setTimeout(() => { if (!inForm(document.activeElement)) state.activeForm = null; }, 80); });
  refreshPresence(initId);
}
function showConflictBanner(msg) {
  const el = $('#editConflict'); if (!el) return;
  el.hidden = false;
  el.innerHTML = `<b>Changed by someone else while you were editing.</b> ${esc(msg || 'Portfolio data was updated.')} <span>Your form still has what you typed — saving writes your changes on top.</span> <button type="button" class="btn small" id="conflictReload">Load the latest</button>`;
  const b = $('#conflictReload'); if (b) b.addEventListener('click', () => { state.editConflict = null; state.activeForm = null; renderDetail(); });
}

// ============================================================
// BRAND STUDIO — company look: wordmark, colors, fonts
// ============================================================
const BRAND_KEY = 'helm.brand.v1';
const DEFAULT_BRAND = { preset: 'Morning Ledger', wordmark: 'Helm', paper: '#F3EFE6', card: '#FCFAF5', ink: '#0D1A2B', accent: '#2749F5', good: '#0C7A5B', caution: '#F2A93B', cautionText: '#8A5300', bad: '#C93A2B', display: 'Archivo', ui: 'Public Sans' };
const BRAND_PRESETS = [
  { ...DEFAULT_BRAND, name: 'Morning Ledger' },
  { name: 'Harbor Blue', paper: '#F2F4F7', card: '#FFFFFF', ink: '#0C1B2A', accent: '#0B5FFF', good: '#0E8A5F', caution: '#E0A020', cautionText: '#7A5200', bad: '#C8302B', display: 'Libre Franklin', ui: 'Public Sans' },
  { name: 'Evergreen', paper: '#F3F5F0', card: '#FCFDF9', ink: '#10231B', accent: '#146B4A', good: '#1E7B4B', caution: '#D9A33A', cautionText: '#7A5200', bad: '#B23A2E', display: 'Source Serif 4', ui: 'Source Sans 3' },
  { name: 'Slate & Copper', paper: '#F5F2ED', card: '#FFFDF9', ink: '#1E2228', accent: '#B4531F', good: '#2F7D5B', caution: '#D99A16', cautionText: '#7E5300', bad: '#B3261E', display: 'Archivo', ui: 'Source Sans 3' },
  { name: 'Cobalt Paper', paper: '#F2F4FB', card: '#FFFFFF', ink: '#0E1B3D', accent: '#2B59FF', good: '#0F8A63', caution: '#E8A13A', cautionText: '#7A5200', bad: '#D6402C', display: 'Archivo', ui: 'Public Sans' },
  { name: 'Terracotta Ledger', paper: '#F6EFE7', card: '#FFFDF9', ink: '#2A1E17', accent: '#C24E2A', good: '#26735A', caution: '#E0A13A', cautionText: '#7A5200', bad: '#B23A2E', display: 'Source Serif 4', ui: 'Source Sans 3' },
  { name: 'Sage Boardroom', paper: '#F1F3EC', card: '#FCFDF9', ink: '#14261C', accent: '#3D6B4F', good: '#1E7B4B', caution: '#D9A33A', cautionText: '#7A5200', bad: '#B23A2E', display: 'Libre Franklin', ui: 'Public Sans' },
];
const BRAND_FONTS_DISPLAY = ['Archivo', 'Libre Franklin', 'Source Serif 4', 'Georgia'];
const BRAND_FONTS_UI = ['Public Sans', 'Libre Franklin', 'Source Sans 3', 'Segoe UI'];
let brand = { ...DEFAULT_BRAND };
function loadBrand() { try { const s = JSON.parse(localStorage.getItem(BRAND_KEY) || 'null'); if (s && typeof s === 'object') brand = { ...DEFAULT_BRAND, ...s }; } catch { /* ignore */ } }
function saveBrand() { try { localStorage.setItem(BRAND_KEY, JSON.stringify(brand)); } catch { /* ignore */ } if (SERVER.on && SERVER.user && can('settings.manage')) apiReq('PUT', './api/workspace-settings', { brand }).then(r => { if (!r.ok) { serverError(r, 'Brand was not saved'); serverRefreshWorkspace().then(() => { updateWhoUI(); if (state.view === 'settings') renderSettings(); }); } }); }
function applyBrand() {
  const r = document.documentElement.style; const b = brand;
  const mix = (a, pct, c) => `color-mix(in srgb, ${a} ${pct}%, ${c})`;
  r.setProperty('--paper', b.paper); r.setProperty('--card', b.card); r.setProperty('--ink', b.ink);
  r.setProperty('--ink-2', mix(b.ink, 80, b.paper)); r.setProperty('--muted', mix(b.ink, 58, b.paper));
  r.setProperty('--paper-2', mix(b.paper, 92, b.ink)); r.setProperty('--rule', mix(b.paper, 82, b.ink)); r.setProperty('--rule-ink', b.ink);
  r.setProperty('--board', mix(b.ink, 96, '#000'));
  r.setProperty('--cobalt', b.accent); r.setProperty('--cobalt-soft', mix(b.accent, 14, '#fff'));
  r.setProperty('--jade', b.good); r.setProperty('--jade-soft', mix(b.good, 14, '#fff'));
  r.setProperty('--red', b.bad); r.setProperty('--red-soft', mix(b.bad, 12, '#fff'));
  r.setProperty('--amber', b.cautionText); r.setProperty('--amber-bright', b.caution); r.setProperty('--amber-soft', mix(b.caution, 24, '#fff'));
  r.setProperty('--display', `"${b.display}", "Bahnschrift", "Segoe UI", sans-serif`);
  r.setProperty('--ui', `"${b.ui}", "Segoe UI", system-ui, sans-serif`);
  document.querySelectorAll('.wordmark').forEach(w => { w.textContent = b.wordmark || 'Helm'; });
}
function brandPanelHTML() {
  const swatch = (label, key) => `<label class="brand-color"><span>${esc(label)}</span><span class="brand-swatch" style="background:${esc(brand[key])}"><input type="color" value="${esc(brand[key])}" data-brand="${key}" aria-label="${esc(label)}"></span></label>`;
  const opt = (list, cur) => list.map(f => `<option value="${esc(f)}" ${f === cur ? 'selected' : ''}>${esc(f)}</option>`).join('');
  const presets = BRAND_PRESETS.map(p => `<button type="button" class="preset ${brand.preset === p.name ? 'is-on' : ''}" data-preset="${esc(p.name)}"><span class="preset-chips" aria-hidden="true"><i style="background:${p.paper}"></i><i style="background:${p.ink}"></i><i style="background:${p.accent}"></i><i style="background:${p.good}"></i><i style="background:${p.caution}"></i><i style="background:${p.bad}"></i></span><b>${esc(p.name)}</b><span>${esc(p.display)} · ${esc(p.ui)}</span></button>`).join('');
  return `<section class="brand-block">
      <p class="plan-hint">Make Helm look like it belongs to your company: wordmark, colors and fonts. Changes apply live across the deck, feed, portfolio and detail views. In production this is part of workspace settings — an admin sets it once per company.</p>
      <div class="sec-head"><h2>Company presets</h2><span class="count">pick a starting point</span></div>
      <div class="presets">${presets}</div>
    </section>
    <div class="brand-grid">
      <section class="brand-block">
        <div class="sec-head"><h2>Colors</h2><span class="count">live preview</span></div>
        <div class="brand-colors">${swatch('Page ground', 'paper')}${swatch('Card surface', 'card')}${swatch('Ink (text)', 'ink')}${swatch('Accent', 'accent')}${swatch('Good / ahead', 'good')}${swatch('Caution bar', 'caution')}${swatch('Caution text', 'cautionText')}${swatch('Critical', 'bad')}</div>
        <p class="plan-hint">Soft pills, hairlines and hover tints are mixed automatically from these eight values, so a company palette stays coherent without hand-picking 40 shades.</p>
      </section>
      <section class="brand-block">
        <div class="sec-head"><h2>Wordmark and type</h2><span class="count">per company</span></div>
        <div class="field"><label for="brandWordmark">Wordmark</label><input type="text" id="brandWordmark" value="${esc(brand.wordmark)}" maxlength="24"></div>
        <div class="field-row">
          <div class="field"><label for="brandDisplay">Display font</label><select id="brandDisplay">${opt(BRAND_FONTS_DISPLAY, brand.display)}</select></div>
          <div class="field"><label for="brandUi">Body font</label><select id="brandUi">${opt(BRAND_FONTS_UI, brand.ui)}</select></div>
        </div>
        <div class="brand-sample" aria-hidden="true"><span class="bs-display">Results vs targets</span><span class="bs-body">The numbers on the brief are on pace or better.</span></div>
      </section>
    </div>
    <section class="brand-block">
      <div class="sec-head"><h2>Match company colors</h2><span class="count">paste hex codes from your brand guide</span></div>
      <div class="suggest-row"><textarea id="brandSuggestText" placeholder="Paste the color codes from your brand guide, e.g. #0B5FFF #F2F4F7 #0C1B2A"></textarea><button type="button" class="btn primary" id="brandSuggestBtn">Match colors</button></div>
      <p class="plan-hint">Three or more colors: Helm takes the lightest as the page ground, the darkest as ink and the strongest as the accent, then mixes the tints. One or two colors set the accent only.</p>
    </section>
    <div class="brand-actions"><button type="button" class="btn ghost" id="brandReset">Reset to Morning Ledger</button><span class="plan-hint">Saved as this browser's company style.</span></div>`;
}
function wireBrandPanel(pane) {
  const q = (sel) => pane.querySelector(sel);
  pane.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => { const pr = BRAND_PRESETS.find(x => x.name === b.dataset.preset); brand = { ...DEFAULT_BRAND, ...pr, preset: pr.name }; saveBrand(); applyBrand(); renderSettings(); toast('Preset applied · ' + pr.name); }));
  pane.querySelectorAll('[data-brand]').forEach(inp => inp.addEventListener('input', () => { brand[inp.dataset.brand] = inp.value; brand.preset = 'Custom'; saveBrand(); applyBrand(); const sw = inp.closest('.brand-swatch'); if (sw) sw.style.background = inp.value; }));
  const wm = q('#brandWordmark'); if (wm) wm.addEventListener('input', e => { brand.wordmark = e.target.value; saveBrand(); applyBrand(); });
  const df = q('#brandDisplay'); if (df) df.addEventListener('change', e => { brand.display = e.target.value; brand.preset = 'Custom'; saveBrand(); applyBrand(); });
  const uf = q('#brandUi'); if (uf) uf.addEventListener('change', e => { brand.ui = e.target.value; brand.preset = 'Custom'; saveBrand(); applyBrand(); });
  const rs = q('#brandReset'); if (rs) rs.addEventListener('click', () => { brand = { ...DEFAULT_BRAND }; saveBrand(); applyBrand(); renderSettings(); toast('Brand reset to Morning Ledger'); });
  const sb = q('#brandSuggestBtn'); if (sb) sb.addEventListener('click', () => {
    const txt = (q('#brandSuggestText').value || '').trim(); if (!txt) return;
    const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255); };
    const sat = (hex) => { const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return Math.max(r, g, b) - Math.min(r, g, b); };
    const hexes = [...new Set((txt.match(/#[0-9a-f]{6}\b/gi) || []).map(x => x.toLowerCase()))];
    if (hexes.length >= 3) {
      const byLum = hexes.slice().sort((a, b) => lum(a) - lum(b));
      const ink = byLum[0], paper = byLum[byLum.length - 1];
      const accent = hexes.filter(h => h !== ink && h !== paper).sort((a, b) => sat(b) - sat(a))[0];
      brand = { ...brand, paper, card: '#FFFFFF', ink, accent, preset: 'Custom' }; saveBrand(); applyBrand(); renderSettings();
      toast('Look matched from your brand colors: ' + paper + ' ground, ' + ink + ' ink, ' + accent + ' accent');
    } else if (hexes.length) {
      const accent = hexes.slice().sort((a, b) => sat(b) - sat(a))[0];
      brand = { ...brand, accent, preset: 'Custom' }; saveBrand(); applyBrand(); renderSettings();
      toast('Accent set to ' + accent + '. Paste three or more brand colors for a full palette.');
    } else {
      toast('Paste color codes like #0B5FFF from your brand guide — Helm needs at least one hex value.');
    }
  });
}

// ============================================================
// SEARCH — keyword jump to any initiative
// ============================================================
const searchIndex = [];
function buildSearchIndex() {
  searchIndex.length = 0;
  for (const init of state.data.initiatives) {
    const text = [
      init.name, init.code, init.group, ...(init.domains || [init.group]), ...(init.segments || [init.segment || '']), ...(init.tags || []), ...(init.programs || []),
      init.owner, init.sponsor, init.pgm, init.poc && init.poc.name, init.poc && init.poc.email, init.status, init.reportedHealth,
      ...(init.results || []).map(r => r.label + ' ' + (r.flavor === '$' ? 'dollars budget revenue savings' : r.flavor)),
      ...(init.projects || []).map(p => p.name + ' ' + (p.narrative || '') + ' ' + (p.lead || '') + ' tasks projects'),
      init.narrative || '',
      ...init.milestones.map(m => m.name),
    ].join(' ¦ ').toLowerCase();
    searchIndex.push({ init, hay: text });
  }
}
function makeSnippet(init, words) {
  const pool = [init.narrative || '', ...(init.projects || []).map(p => p.name + ' — ' + (p.narrative || '')), ...(init.results || []).map(r => r.label)];
  for (const t of pool) {
    if (!t) continue;
    const low = t.toLowerCase();
    const w = words.find(x => low.includes(x));
    if (!w) continue;
    const i = low.indexOf(w);
    const s = Math.max(0, i - 36);
    const end = Math.min(t.length, s + 112);
    return (s > 0 ? '…' : '') + t.slice(s, end).trim() + (end < t.length - 1 ? '…' : '');
  }
  return '';
}
const SEARCH_FILTERS = [
  { k: 'all', label: 'Everything' },
  { k: 'initiatives', label: 'Initiatives' },
  { k: 'people', label: 'People' },
  { k: 'blocker', label: 'Has blocker' },
  { k: 'risk', label: 'At risk' },
  { k: 'ask', label: 'Needs decision' },
  { k: 'pending', label: 'Not yet live' },
  { k: 'overdue', label: 'Overdue tasks' },
];
function filterHit(init, f) {
  const A = asOf(); if (f === 'initiatives') return true;
  if (f === 'blocker') return (init.blockers || []).some(b => !b.resolvedOn);
  if (f === 'risk') return L.tileState(init, A) === 'critical';
  if (f === 'ask') { const p = state.plans[init.id]; return !!(p && p.escalate && p.what && !(p.decision && p.decision.choice)); }
  if (f === 'pending') return (init.results || []).some(r => L.paceInfo(r, A).state === 'pending');
  if (f === 'overdue') return (init.milestones || []).some(m => m.end && m.end < A && m.state !== 'Completed');
  return true;
}
function filterSnippet(init, f) {
  const A = asOf();
  if (f === 'blocker') { const b = (init.blockers || []).find(x => !x.resolvedOn); return b ? `Blocked: ${b.title} — waiting on ${b.waitingOn || 'a decision'} · adds ${b.estimateImpactDays} days` : ''; }
  if (f === 'ask') { const p = state.plans[init.id]; return p && p.ask ? `Needs a decision: ${p.ask}` : 'Needs a decision'; }
  if (f === 'pending') { const r = (init.results || []).find(x => L.paceInfo(x, A).state === 'pending'); return r && r.driver ? `Waiting on go-live: ${r.driver.task} — ${r.label} is not measured until then` : ''; }
  if (f === 'overdue') { const n = (init.milestones || []).filter(m => m.end && m.end < A && m.state !== 'Completed').length; return `${n} task${n === 1 ? '' : 's'} past due with no completion recorded`; }
  if (f === 'risk') return init.why ? `At risk: ${init.why}` : 'At risk of failure on pace';
  return '';
}
function parseSearch(q) {
  let raw = String(q || '').trim().toLowerCase();
  let implied = null;
  if (/^@\s*/.test(raw)) { implied = 'people'; raw = raw.replace(/^@\s*/, ''); }
  let text = ' ' + raw + ' ';
  const map = [[/\b(has:blockers?|blockers?)\b/, 'blocker'], [/\b(needs?:?decision|needs? decision)\b/, 'ask'], [/\b(at:?risk)\b/, 'risk'], [/\b(not:?live|not yet live|waiting on go-live)\b/, 'pending'], [/\b(overdue|past due)\b/, 'overdue']];
  if (!implied) for (const [re, k] of map) { if (re.test(text)) { implied = implied || k; text = text.replace(re, ' '); } }
  const term = text.replace(/\s+/g, ' ').trim();
  return { term, filter: state.searchFilter !== 'all' ? state.searchFilter : (implied || 'all') };
}
function canSearchPeople() { const u = currentUser(); return !!u && !u.guest; }
function searchPeople(term, explicit) {
  const u = currentUser(); if (!u || u.guest) return [];
  const words = term ? term.split(/\s+/).filter(Boolean) : [];
  if (!words.length && !explicit) return [];
  const out = [];
  for (const p of directory()) {
    if (!p || !p.name) continue;
    const pref = prefsFor(p);
    if (pref.directoryVisible === false && p.name !== u.name) continue;
    const roleKey = L.roleOf(p); const roleLabel = (L.ROLE_DEFS[roleKey] || {}).label || roleKey;
    const emailShown = p.name === u.name || isAdmin() || isSubAdmin() || isPmo() || pref.showEmail !== false;
    const hay = [p.name, p.title || '', p.department || '', roleLabel, emailShown ? (p.email || '') : ''].join(' ').toLowerCase();
    if (words.length && !words.every(w => hay.includes(w))) continue;
    let score = 0;
    const name = p.name.toLowerCase(); const title = (p.title || '').toLowerCase(); const dept = (p.department || '').toLowerCase();
    if (words.length) {
      if (name === term) score += 30;
      else if (name.startsWith(term)) score += 22;
      else if (words.every(w => name.split(/\s+/).some(n => n.startsWith(w)))) score += 18;
      else if (name.includes(term)) score += 14;
      else if (title.includes(term)) score += 7;
      else if (dept.includes(term)) score += 5;
      else if (roleLabel.toLowerCase().includes(term)) score += 4;
      else score += 1;
    }
    out.push({ person: p, hay, roleLabel, score, emailShown });
  }
  out.sort((a, b) => b.score - a.score || a.person.name.localeCompare(b.person.name));
  return out.slice(0, words.length ? 8 : 12);
}
function openPersonFromSearch(name) {
  const p = directory().find(x => x.name === name); if (!p) return;
  closeSearch(); location.hash = '#/directory/' + encodeURIComponent(p.id || p.name);
}
function searchResults(q) {
  const { term, filter } = parseSearch(q);
  if (filter === 'people') return [];
  const words = term.length >= 2 ? term.split(/\s+/).filter(Boolean) : [];
  if (!words.length && filter === 'all') return [];
  const out = [];
  for (const { init, hay } of searchIndex) {
    if (filter !== 'all' && !filterHit(init, filter)) continue;
    if (words.length && !words.every(w => hay.includes(w))) continue;
    let score = 0;
    if (term.length >= 2) {
      if ((init.code || '').toLowerCase() === term) score += 16;
      else if (init.name.toLowerCase().includes(term)) score += 11;
      if (init.shortName.toLowerCase().split(/\s+/).some(w => w.startsWith(words[0]))) score += 4;
      if ((init.results || []).some(r => r.label.toLowerCase().includes(term))) score += 6;
      if ((init.projects || []).some(p => p.name.toLowerCase().includes(term))) score += 3;
      if ((init.milestones || []).some(m => m.name.toLowerCase().includes(words[0]))) score += 1;
      if ((init.narrative || '').toLowerCase().includes(term)) score += 2;
    }
    const snippet = filter !== 'all' ? filterSnippet(init, filter) : (words.length ? makeSnippet(init, words) : '');
    out.push({ init, score, weight: init.investment, snippet });
  }
  out.sort((a, b) => b.score - a.score || b.weight - a.weight);
  return out.slice(0, 10);
}
function renderSearchFilters() {
  const box = $('#searchFilters'); if (!box) return;
  box.innerHTML = SEARCH_FILTERS.map(x => `<button type="button" class="sf-chip ${state.searchFilter === x.k ? 'is-on' : ''}" data-sf="${x.k}">${esc(x.label)}</button>`).join('');
}
function openSearch() {
  rememberOverlayFocus();
  state.searchOpen = true; state.searchQuery = ''; state.searchIndex = 0; state.searchFilter = 'all';
  const ov = $('#searchOverlay'); if (!ov) return;
  ov.hidden = false; const inp = $('#searchInput'); inp.value = '';
  $('#searchResults').innerHTML = `<p class="search-empty">Search an initiative, code, owner, Segment or narrative — or a person by name, title, department or role (or type <b>@name</b>). Typing <b>blocker</b>, <b>needs decision</b>, <b>at risk</b>, <b>not live</b> or <b>overdue</b> works too.</p>`;
  $('#searchCount').textContent = ''; renderSearchFilters(); inp.focus();
}
function closeSearch() { state.searchOpen = false; const ov = $('#searchOverlay'); if (ov) ov.hidden = true; restoreOverlayFocus(); }
function renderSearch() {
  renderSearchFilters();
  const box = $('#searchResults'), cnt = $('#searchCount'); if (!box) return;
  const { term, filter } = parseSearch(state.searchQuery);
  if (term.length < 2 && filter === 'all') { box.innerHTML = `<p class="search-empty">Type at least two characters, or pick a filter above (Initiatives or People narrow the results).</p>`; cnt.textContent = ''; return; }
  if (term.length < 1 && filter === 'people') { box.innerHTML = `<p class="search-empty">Type a name, title, department or role to find people.</p>`; cnt.textContent = ''; return; }
  const inits = searchResults(state.searchQuery);
  const people = (filter === 'all' || filter === 'people') && canSearchPeople() ? searchPeople(term, filter === 'people') : [];
  const total = inits.length + people.length;
  if (!total) { box.innerHTML = `<p class="search-empty">Nothing matches${filter !== 'all' ? ' that filter' : ''}${term.length >= 2 ? ` “${esc(state.searchQuery)}”` : ''}. Try a shorter word or another filter.</p>`; cnt.textContent = '0 results'; return; }
  if (state.searchIndex >= total) state.searchIndex = 0;
  cnt.textContent = `${total} result${total === 1 ? '' : 's'}`;
  let idx = 0; const parts = [];
  if (people.length) {
    parts.push('<div class="search-sec">People</div>');
    for (const r of people) {
      const p = r.person; const on = idx === state.searchIndex;
      parts.push(`<button type="button" class="search-hit person-hit ${on ? 'is-on' : ''}" role="option" aria-selected="${on}" data-person-name="${esc(p.name)}"><span class="sh-who">${avatarHTML(p.name, 'ph-av')}<span class="sh-main"><b>${esc(p.name)}</b><span>${esc(p.title || '')}${p.department ? ' · ' + esc(p.department) : ''} · ${esc(r.roleLabel)}</span></span></span>${pill('neutral', 'Person', 'plain')}</button>`);
      idx++;
    }
  }
  if (inits.length) {
    if (people.length) parts.push('<div class="search-sec">Initiatives</div>');
    for (const r of inits) {
      const st = L.tileState(r.init, asOf()); const meta = STATE_META[st]; const on = idx === state.searchIndex;
      parts.push(`<button type="button" class="search-hit ${on ? 'is-on' : ''}" role="option" aria-selected="${on}" data-open="${r.init.id}"><span class="sh-main"><b>${esc(r.init.name)}</b><span>${esc((r.init.domains || [r.init.group]).join(', '))} · Segment ${esc((r.init.segments || [r.init.segment]).filter(Boolean).join(', ') || '—')}${r.init.tags && r.init.tags.length ? ' · ' + esc(r.init.tags.join(', ')) : ''} · ${esc(r.init.owner || 'No owner')}</span>${r.snippet ? `<span class="sh-snip">${esc(r.snippet)}</span>` : ''}</span>${pill(meta.tone, meta.label)}</button>`);
      idx++;
    }
  }
  box.innerHTML = parts.join('');
  box.querySelectorAll('.search-hit[data-open]').forEach(b => b.addEventListener('click', () => { closeSearch(); location.hash = '#/initiative/' + b.dataset.open; }));
  box.querySelectorAll('.search-hit.person-hit').forEach(b => b.addEventListener('click', () => openPersonFromSearch(b.dataset.personName)));
}

// ============================================================
// LIVE — PMO changes reach an open brief with a notification
// ============================================================
let channel = null;
function initLive() {
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('helm-live');
    channel.onmessage = (e) => {
      const d = e.data; if (!d || d.tabId === state.tabId) return;
      if (d.kind === 'editing') { state.editors = state.editors || {}; state.editors[d.initId + '|' + d.tabId] = { initId: d.initId, by: d.by, at: Date.now() }; if (state.view === 'detail' && state.id === d.initId) refreshPresence(d.initId); return; }
      onExternalUpdate();
    };
  }
  window.addEventListener('storage', (e) => { if (e.key === STORE_KEY) onExternalUpdate(); });
}
function broadcast(kind, extra) { if (channel) { try { channel.postMessage({ tabId: state.tabId, kind, at: Date.now(), ...(extra || {}) }); } catch { /* ignore */ } } }
function snapshotForDiff() {
  const out = { plans: {}, results: {}, posts: state.posts.length };
  for (const init of state.data.initiatives) {
    const p = state.plans[init.id];
    out.plans[init.id] = p ? JSON.stringify({ what: p.what, owner: p.owner, when: p.when, escalate: !!p.escalate, ask: p.ask || '', decision: p.decision || null }) : '';
    for (const r of init.results) out.results[r.id] = r.current;
  }
  return out;
}
function applyResultOverrides() {
  for (const init of state.data.initiatives) for (const r of init.results) {
    const v = state.resultOverrides[r.id];
    if (typeof v === 'number' && !isNaN(v)) r.current = v;
  }
}
function onExternalUpdate() {
  const editingHere = state.view === 'detail' && state.id && state.activeForm === state.id;
  const before = snapshotForDiff();
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { saved = {}; }
  const prevPosts = state.posts.length; const prevComments = (state.comments || []).length;
  state.plans = { ...state.data.demoPlans, ...(saved.plans || {}) };
  state.follows = Array.isArray(saved.follows) ? saved.follows : state.follows;
  state.posts = Array.isArray(saved.posts) ? saved.posts : [];
  if (Array.isArray(saved.comments)) state.comments = saved.comments;
  state.applause = saved.applause || {};
  state.resultOverrides = saved.results && typeof saved.results === 'object' ? saved.results : {};
  try { const sd = JSON.parse(localStorage.getItem(DATA_KEY) || 'null'); if (sd && sd.initiatives && JSON.stringify(sd) !== JSON.stringify(state.data)) { state.data = sd; state.pendingDataNote = 'Portfolio data updated by the PMO — figures refreshed'; } } catch { /* ignore */ }
  applyResultOverrides();
  const after = snapshotForDiff();
  const notes = []; let jumpInit = null;
  for (const init of state.data.initiatives) {
    if (before.plans[init.id] !== after.plans[init.id]) {
      const p = state.plans[init.id] || {};
      const was = before.plans[init.id] ? JSON.parse(before.plans[init.id]) : null;
      const planChanged = !was || was.what !== p.what || was.owner !== p.owner || was.when !== p.when || !!was.escalate !== !!p.escalate || (was.ask || '') !== (p.ask || '');
      const nowDec = p.decision || null, wasDec = (was && was.decision) || null;
      if (nowDec && (!wasDec || wasDec.choice !== nowDec.choice || wasDec.assignee !== nowDec.assignee)) notes.push(`Decision recorded: ${shorten(init.shortName, 34)} — ${nowDec.label} (${nowDec.assignee})`);
      if (planChanged) {
        if (p.escalate && p.what && (!was || !was.escalate)) notes.push(`New decision ask: ${shorten(init.shortName, 34)}`);
        else if (p.what) notes.push(`Recovery plan updated: ${shorten(init.shortName, 34)}`);
        else notes.push(`Recovery plan removed: ${shorten(init.shortName, 34)}`);
      }
      if (!jumpInit) jumpInit = init.id;
    }
    for (const r of init.results) {
      if (before.results[r.id] !== after.results[r.id]) {
        notes.push(`${shorten(init.shortName, 30)}: ${r.label} moved to ${L.fmtValue(r)}`);
        if (!jumpInit) jumpInit = init.id;
      }
    }
  }
  if (state.posts.length > prevPosts) notes.push('A new update was posted to the Feed');
  if ((state.comments || []).length > prevComments) notes.push('A new comment was added');
  if (state.pendingDataNote) { notes.unshift(state.pendingDataNote); state.pendingDataNote = null; }
  state.liveNotes = notes; state.liveJump = jumpInit;
  if (!SERVER.on && !directory().some(p => p.name === state.persona)) { resolveSavedUser(); updateWhoUI(); }
  if (editingHere) { state.editConflict = notes[0] || 'Portfolio data changed'; showConflictBanner(state.editConflict); if (notes.length) toast('Live update while you were editing · ' + notes[0]); return; }
  if (state.view === 'brief') renderBrief();
  else if (state.view === 'detail') renderDetail();
  else if (state.view === 'feed') renderFeed();
  else if (state.view === 'portfolio') renderPortfolio();
  else if (state.view === 'value') renderValue();
  else if (state.view === 'decisions') renderDecisions();
  else if (state.view === 'directory') renderDirectory();
  else if (state.view === 'person') renderPerson(state.personId);
  else if (state.view === 'settings') renderSettings();
  if (notes.length) toast('Live update · ' + notes[0]);
}

// ============================================================
// shell
// ============================================================
function directory() { return L.directoryOf(state.data); }
const GUEST_USER = { id: 'guest', name: 'Not signed in', title: '', role: 'guest', level: 'employee', department: '', email: '', accessRole: 'viewer', guest: true };
function currentUser() {
  if (SERVER.on) {
    const su = SERVER.user;
    if (!su) return GUEST_USER;
    const p = directory().find(x => x.name === su.name || x.id === su.id);
    if (p) { p.accessRole = su.role; return p; }
    return { id: su.id, name: su.name, title: su.title || '', role: su.role, level: su.level || 'employee', department: su.department || '', email: su.email || '', accessRole: su.role };
  }
  const dir = directory();
  let p = dir.find(x => x.name === state.persona);
  if (!p) p = (state.role === 'pmo') ? (dir.find(x => x.level === 'pmo') || dir.find(x => x.level === 'exec')) : dir.find(x => x.level === 'exec');
  if (!p) p = dir[0];
  if (!p) p = { id: 'p-x', name: 'Executive', title: 'Executive', role: 'Executive', level: 'exec', department: '', email: '' };
  return p;
}
function currentPersona() { const u = currentUser(); return { name: u.name, role: u.title || u.role || u.level, level: u.level, department: u.department || '' }; }
function roleKey(u) { return L.roleOf(u || currentUser()); }
/** Does the signed-in person hold this permission? Server mode reads the permissions the server returned; local mode derives them from the person's role record. */
function can(perm, u) {
  if (SERVER.on && !u) { const su = SERVER.user; return !!su && Array.isArray(su.permissions) && su.permissions.includes(perm); }
  return L.hasPerm(u || currentUser(), perm);
}
function isAdmin() { return can('settings.admin'); }
function isExec() { return roleKey() === 'executive'; }
function isPmo() { return roleKey() === 'pmo'; }
function isSubAdmin() { return roleKey() === 'subadmin'; }
function canAdminAny() { return isAdmin() || isSubAdmin(); }
function isSignedIn() { return SERVER.on ? !!SERVER.user : true; }
function canViewExecBrief() {
  const who = (state.config && state.config.execViewWho) || 'pmo';
  if (SERVER.on && !SERVER.user) return who === 'all';
  return true;
}
function briefDataForUser() {
  const full = state.data || { initiatives: [], portfolios: [] }; const u = currentUser();
  const scope = L.briefScopeFor(full, u, state.config, state.follows);
  const total = (full.initiatives || []).filter(i => !i.archived).length;
  if (scope.all) return { data: full, scoped: false, visible: total, total };
  const visible = scope.initiatives || [];
  const groups = new Set(visible.map(i => i.group).filter(Boolean));
  const portfolios = (full.portfolios || []).filter(p => groups.has(p.name));
  return { data: { ...full, initiatives: visible, portfolios }, scoped: true, visible: visible.length, total };
}
function briefGroupOptions(d) {
  const groups = [...new Set((d.initiatives || []).map(i => i.group).filter(Boolean))].sort();
  return `<option value="all">All in my scope (${(d.initiatives || []).length})</option>` + groups.map(g => `<option value="${esc(g)}" ${state.group === g ? 'selected' : ''}>${esc(g)}</option>`).join('');
}
function canSeeEverything() { if (isAdmin() || isSubAdmin() || isPmo() || isExec()) return true; return ((state.config && state.config.everythingFeed) || 'all') === 'all'; }
function canViewDirectory() {
  if (isAdmin() || isSubAdmin() || isPmo()) return true;
  return ((state.config && state.config.directoryWho) || 'pmo') === 'all' && can('directory.view');
}
function isMyWork(init, user) {
  if (!init || !user || user.guest) return false;
  if (init.owner === user.name || init.sponsor === user.name || init.pgm === user.name || (init.poc && init.poc.name === user.name)) return true;
  if (init.updateDelegate === user.name) return true;
  if ((init.editors || []).includes(user.name)) return true;
  if ((init.projects || []).some(p => p.lead === user.name || (p.editors || []).includes(user.name))) return true;
  if ((init.blockers || []).some(b => !b.resolvedOn && b.owner === user.name)) return true;
  if (L.roleOf(user) === 'executive' && user.department && (init.domains || [init.group]).includes(user.department)) return true;
  return false;
}
function canPostFor(init) {
  if (!init) return false;
  const u = currentUser(); if (u.guest) return false;
  if (SERVER.on && !SERVER.user) return false;
  if (canAdminAny() || can('update.editAny')) return true;
  if (L.roleOf(u) === 'viewer') return false;
  if (L.worksOnInitiative(init, u)) return true;
  if (!can('update.post')) return false;
  const who = (state.config && state.config.whoCanPost) || 'owners';
  if (who === 'all') return true;
  if (who === 'team') return isMyWork(init, u) || L.roleOf(u) === 'executive';
  return false;
}
function canEditInitiative(init) { return L.canEditInitiative(init, currentUser()); }
function canEditProject(init, pr) { return L.canEditProject(init, pr, currentUser()); }
function canGrantEditFor(init) { return L.canGrantEdit(init, currentUser()); }
function canGrantProjectEditFor(init, pr) { return L.canGrantProjectEdit(init, pr, currentUser()); }
function resolveSavedUser() {
  if (SERVER.on) {
    state.persona = SERVER.user ? SERVER.user.name : '';
    state.role = SERVER.user ? (SERVER.user.role === 'admin' ? 'pmo' : SERVER.user.role === 'executive' ? 'exec' : 'staff') : 'staff';
    loadPrefs();
    if (!(SERVER.user && state.prefsAll && state.prefsAll[state.persona])) state.feedScope = (isAdmin() || isSubAdmin() || isPmo()) ? 'all' : 'mine';
    applyPrefs();
    return;
  }
  const dir = directory();
  let p = dir.find(x => x.name === state.persona);
  if (!p) { const pmo = dir.find(x => x.level === 'pmo'); const ex = dir.find(x => x.level === 'exec'); p = (state.role === 'pmo' && pmo) ? pmo : (ex || pmo || dir[0]); }
  if (p) { state.persona = p.name; const rk = L.roleOf(p); state.role = rk === 'admin' ? 'pmo' : rk === 'executive' ? 'exec' : 'staff'; }
  loadPrefs();
  if (!(state.prefsAll && state.prefsAll[state.persona])) state.feedScope = (state.role === 'pmo' || L.roleOf(p) === 'pmo' || L.roleOf(p) === 'subadmin') ? 'all' : 'mine';
  applyPrefs();
}
function landingHash() {
  const p = currentPrefs();
  let want = p.landing && p.landing !== 'auto' ? p.landing : 'feed';
  if (want === 'brief' && !canViewExecBrief()) want = 'feed';
  if (want === 'feed') return '#/feed';
  if (want === 'brief') return '#/';
  return '#/' + want;
}
function openSettingsRoute() { location.hash = '#/settings/' + ((isAdmin() || isSubAdmin()) ? (state.settingsTab && !['preferences', 'data'].includes(state.settingsTab) ? state.settingsTab : 'general') : can('audit.view') ? 'history' : 'preferences'); }
function updateWhoUI() {
  const u = currentUser();
  const av = $('#avatarBtn') || $('#avatar');
  if (av) {
    const avImg = !u.guest ? avatarOf(u.name) : '';
    if (avImg) { av.classList.add('has-photo'); av.style.backgroundImage = 'url("' + avImg + '")'; av.textContent = ''; }
    else { av.classList.remove('has-photo'); av.style.backgroundImage = ''; av.textContent = u.guest ? '?' : initials(u.name); }
    av.title = (u.guest ? 'Not signed in' : u.name + ' — ' + (u.title || '') + ' · ' + roleLabelOf(u)) + ' · Account';
    av.setAttribute('aria-label', 'Account: ' + (u.guest ? 'not signed in' : 'signed in as ' + u.name + ' (' + roleLabelOf(u) + ')'));
  }
  if (state.data && av) {
    let n = 0; try { n = !u.guest && currentPrefs().notifyWaiting ? waitingOnUser(u).length : 0; } catch { n = 0; }
    av.classList.toggle('has-wait', n > 0);
    if (n > 0) { av.dataset.count = String(n); av.title = n + ' waiting on you · ' + u.name + ' · ' + roleLabelOf(u) + ' · Account'; } else { delete av.dataset.count; }
  }
  const bell = $('#bellBtn'); const bc = $('#bellCount');
  if (bell) { const unread = bellNotes().filter(n => !n.read).length; bell.hidden = !!u.guest; if (bc) { bc.hidden = !unread; bc.textContent = String(unread); } bell.title = unread ? unread + ' unread notification' + (unread === 1 ? '' : 's') : 'Notifications'; bell.setAttribute('aria-label', bell.title); }
  document.body.dataset.level = u.guest ? '' : (u.level || '');
  document.body.dataset.role = roleKey(u);
  const briefTab = document.querySelector('.tab[data-view="brief"]');
  if (briefTab) briefTab.hidden = !canViewExecBrief();
  const dirTab = document.querySelector('.tab[data-view="directory"]');
  if (dirTab) dirTab.hidden = !canViewDirectory();
  document.querySelectorAll('[data-needs-role]').forEach(el => { el.hidden = !can(el.dataset.needsRole); });
}
function refreshCurrentView() {
  if (state.view === 'detail') renderDetail(); else if (state.view === 'feed') renderFeed(); else if (state.view === 'portfolio') renderPortfolio();
  else if (state.view === 'value') renderValue(); else if (state.view === 'decisions') renderDecisions(); else if (state.view === 'sources') renderFeeds();
  else if (state.view === 'directory') renderDirectory(); else if (state.view === 'person') renderPerson(state.personId);
  else if (state.view === 'settings') renderSettings(); else renderBrief();
}
function roleLabelOf(p) { const r = L.ROLE_DEFS[L.roleOf(p)]; return r ? r.label : 'Contributor'; }
function roleTagOf(p) {
  const k = L.roleOf(p);
  if (k === 'contributor') return '';
  return `<span class="signin-tag">${esc(L.ROLE_DEFS[k] ? L.ROLE_DEFS[k].label : k)}</span>`;
}
async function signInAs(name) {
  if (SERVER.on) {
    if (!SERVER.devLogin) { toast(SERVER.oidc ? 'Demo sign-in is off on this server — use Sign in with Microsoft' : 'Demo sign-in is turned off on this server'); return; }
    const r = await apiReq('POST', './api/auth/dev-login', { name });
    if (!r.ok || !r.data.user) { serverError(r, 'Could not sign in'); return; }
    portfolioReady = false; lastPortfolioSig = null; state.resultOverrides = {};
    await serverRefreshDirectory();
    applyServerUser(r.data.user);
    const me2 = await apiReq('GET', './api/auth/me');
    if (me2.ok && me2.data) applyServerRoles(me2.data.roles);
    await serverRefreshSocial();
    await serverRefreshHistory();
    await serverRefreshPortfolio();
    await serverRefreshWorkspace();
    await serverRefreshPreferences();
    loadPrefs();
    const hasPrefs = !!(state.prefsAll && state.prefsAll[name]);
    let scope = hasPrefs ? currentPrefs().feedDefault : ((isAdmin() || isSubAdmin() || isPmo()) ? 'all' : 'mine');
    if (scope === 'all' && !canSeeEverything()) scope = 'mine';
    state.feedScope = scope;
    updateWhoUI(); closeSignin();
    const target = landingHash();
    if ((location.hash || '#/') !== target) location.hash = target; else route();
    toast('Signed in as ' + name + ' — ' + (SERVER.user.title || roleLabelOf(currentUser())));
    maybeAutoTour();
    return;
  }
  const p = directory().find(x => x.name === name); if (!p) return;
  state.persona = p.name; const rk = L.roleOf(p); state.role = rk === 'admin' ? 'pmo' : rk === 'executive' ? 'exec' : 'staff';
  const hasPrefs = !!(state.prefsAll && state.prefsAll[p.name]);
  const prefs = currentPrefs();
  let scope = hasPrefs ? prefs.feedDefault : (rk === 'admin' || rk === 'subadmin' || rk === 'pmo' ? 'all' : 'mine');
  if (scope === 'all' && !canSeeEverything()) scope = 'mine';
  state.feedScope = scope;
  persist(); updateWhoUI(); closeSignin();
  const target = landingHash();
  if ((location.hash || '#/') !== target) location.hash = target; else refreshCurrentView();
  toast('Signed in as ' + p.name + ' — ' + (p.title || roleLabelOf(p)));
  maybeAutoTour();
}
async function serverSignOut() {
  if (!SERVER.on) { closeSignin(); return; }
  await apiReq('POST', './api/auth/logout');
  SERVER.user = null; state.persona = ''; state.follows = []; state.history = []; state.notifications = [];
  portfolioReady = false; lastPortfolioSig = null; state.resultOverrides = {};
  await serverRefreshSocial();
  await resetPortfolioToSeed();
  await serverRefreshDirectory();
  loadPrefs(); closeSignin(); updateWhoUI();
  const target = '#/feed';
  if ((location.hash || '#/') !== target) location.hash = target; else route();
  toast('Signed out');
}
function renderSignin() {
  const body = $('#signinBody'); if (!body) return;
  const u = currentUser(); const dir = directory();
  const row = (p) => {
    const on = p.name === u.name;
    return `<button type="button" class="signin-row ${on ? 'is-on' : ''}" data-signin="${esc(p.name)}" data-signin-name="${esc([p.name, p.title || '', p.department || '', L.ROLE_DEFS[L.roleOf(p)] ? L.ROLE_DEFS[L.roleOf(p)].label : ''].join(' ').toLowerCase())}">
      ${avatarHTML(p.name)}
      <span class="signin-who"><b>${esc(p.name)}${on ? ' <em>· signed in</em>' : ''}</b><span>${esc(p.title || p.role || '')}${p.department ? ' · ' + esc(p.department) : ''}</span></span>
      ${roleTagOf(p)}
    </button>`;
  };
  const byRole = (k) => dir.filter(p => L.roleOf(p) === k);
  const admins = [...byRole('admin'), ...byRole('subadmin'), ...byRole('pmo')];
  const execs = byRole('executive');
  const others = dir.filter(p => !['executive', 'admin', 'subadmin', 'pmo'].includes(L.roleOf(p))).sort((a, b) => a.name.localeCompare(b.name));
  const signedIn = SERVER.on ? !!SERVER.user : true;
  const devOpen = SERVER.on ? SERVER.devLogin : true;
  const info = SERVER.on
    ? `<p class="signin-note">Signed in through the Helm server. Sessions sit in an HttpOnly cookie backed by SQLite; every post, edit, comment, follow and role change is checked on the server and written to the audit log.${SERVER.oidc ? ' Microsoft Entra ID (SSO) sign-in is available.' : ' Entra ID SSO appears here once the Microsoft app registration is configured.'}</p>`
    : `<p class="signin-note">Demo sign-in. In production each person signs in with company SSO (Microsoft Entra ID) and Helm builds their feed from their reporting line and work. The <b>Exec view</b> is shared by all executives and, by default, PMO.</p>`;
  const sso = SERVER.on && SERVER.oidc ? '<a class="btn small primary" href="./api/auth/oidc/start">Sign in with Microsoft</a>' : '';
  const signout = SERVER.on && SERVER.user ? '<button type="button" class="btn small" data-signout="1">Sign out</button>' : '';
  body.innerHTML = `
    <div class="signin-me">
      ${avatarHTML(u.guest ? '' : u.name)}
      <div><b>${esc(u.name)}</b><span>${esc(u.title || '')}${u.department ? ' · ' + esc(u.department) : ''}</span></div>
      <span class="signin-level">${esc(u.guest ? 'Not signed in' : roleLabelOf(u))}</span>
    </div>
    ${signedIn ? `<div class="signin-links">
      <button type="button" class="btn small" data-signin-go="feed">My feed</button>
      <button type="button" class="btn small ghost" data-signin-prefs="1">My preferences</button>
      <button type="button" class="btn small ghost" data-signin-settings="1">Settings</button>
      <button type="button" class="btn small ghost" data-digest="1">Preview Monday digest</button>
      ${sso}${signout}
    </div>` : `<div class="signin-links"><span class="plan-hint">Sign in to post, comment, follow or open the Exec view.</span>${sso}</div>`}
    ${info}
    ${devOpen ? `<div class="signin-search-wrap"><input type="search" id="signinSearch" class="dir-search" placeholder="Search people by name, title or role…" aria-label="Search people to sign in"></div>
    <p class="q-meta" id="signinNoMatch" hidden style="padding:10px 0">No one matches that search.</p>
    <div class="signin-group"><h3>Executives</h3>${execs.map(row).join('')}</div>
    <div class="signin-group"><h3>IT Admin, Sub Admin &amp; PMO</h3>${admins.map(row).join('')}</div>
    <div class="signin-group"><h3>Managers, owners &amp; contributors</h3><p class="signin-sub">Non-executive accounts get their own My feed: their work, what they follow, and what is waiting on them. Access follows each person's role — IT Admin manages roles under Settings → Access &amp; roles.</p>${others.map(row).join('')}</div>`
      : `<p class="signin-sub" style="padding:10px 0">Demo sign-in is turned off on this server.${SERVER.oidc ? ' Use Sign in with Microsoft above.' : ''}</p>`}`;
  wireSigninSearch();
}
function wireSigninSearch() {
  const inp = $('#signinSearch'); if (!inp) return;
  inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase(); let vis = 0;
    document.querySelectorAll('#signinBody .signin-row').forEach(r => { r.hidden = !!q && !(r.dataset.signinName || '').includes(q); if (!r.hidden) vis++; });
    document.querySelectorAll('#signinBody .signin-group').forEach(g => {
      const any = [...g.querySelectorAll('.signin-row')].some(r => !r.hidden);
      g.hidden = !!q && !any;
    });
    const nm = $('#signinNoMatch'); if (nm) nm.hidden = !q || vis > 0;
  });
  inp.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    const first = [...document.querySelectorAll('#signinBody .signin-row')].find(r => !r.hidden);
    if (first) { ev.preventDefault(); first.click(); }
  });
}
function openSignin() { rememberOverlayFocus(); renderSignin(); const ov = $('#signinOverlay'); if (ov) ov.hidden = false; const si = $('#signinSearch'); if (si) { try { si.focus(); } catch { /* ignore */ } } }
function closeSignin() { const ov = $('#signinOverlay'); if (ov) { const wasOpen = !ov.hidden; ov.hidden = true; if (wasOpen) restoreOverlayFocus(); } }

function route() {
  const h = location.hash || '#/';
  if (h.startsWith('#/snapshot/')) { state.view = 'snapshot'; renderSnapshot(h.slice('#/snapshot/'.length).replace(/[^a-f0-9]/gi, '')); }
  else if (h.startsWith('#/initiative/')) { state.view = 'detail'; state.id = h.slice('#/initiative/'.length); renderDetail(); }
  else if (h.startsWith('#/feed')) { state.view = 'feed'; renderFeed(); }
  else if (h.startsWith('#/portfolio')) { state.view = 'portfolio'; const seg = h.split('/')[2] || 'all'; state.paceFilter = ['critical', 'behind', 'onpace', 'ahead', 'hit', 'none'].includes(seg) ? seg : 'all'; renderPortfolio(); }
  else if (h.startsWith('#/sources')) { state.view = 'sources'; renderFeeds(); }
  else if (h.startsWith('#/value')) { state.view = 'value'; renderValue(); }
  else if (h.startsWith('#/decisions')) { state.view = 'decisions'; renderDecisions(); }
  else if (h.startsWith('#/kudos')) { state.view = 'kudos'; state.kudosQuery = ''; const rest = h.slice('#/kudos'.length); if (rest.startsWith('/i/')) { state.kudosInit = decodeURIComponent(rest.slice(3).replace(/\/+$/, '')) || 'all'; state.kudosGroup = 'all'; } else if (rest.startsWith('/g/')) { state.kudosGroup = decodeURIComponent(rest.slice(3).replace(/\/+$/, '')) || 'all'; state.kudosInit = 'all'; } else { state.kudosInit = 'all'; state.kudosGroup = 'all'; } renderKudos(); }
  else if (h.startsWith('#/directory')) { const seg = h.slice('#/directory'.length).replace(/^\//, ''); if (seg) { if (currentUser().guest) { state.view = 'feed'; renderFeed(); } else { state.view = 'person'; state.personId = decodeURIComponent(seg); renderPerson(state.personId); } } else if (!canViewDirectory()) { state.view = 'feed'; renderFeed(); } else { state.view = 'directory'; renderDirectory(); } }
  else if (h.startsWith('#/settings')) { state.view = 'settings'; const seg = h.split('/')[2] || ''; state.settingsTab = seg || state.settingsTab || ((isAdmin() || isSubAdmin()) ? 'general' : can('audit.view') ? 'history' : 'preferences'); renderSettings(); }
  else if (h.startsWith('#/brand')) { state.view = 'settings'; state.settingsTab = 'brand'; try { history.replaceState(null, '', '#/settings/brand'); } catch { /* ignore */ } renderSettings(); }
  else if (h.startsWith('#/admin')) { state.view = 'settings'; state.settingsTab = 'general'; try { history.replaceState(null, '', '#/settings/general'); } catch { /* ignore */ } renderSettings(); }
  else if (h.startsWith('#/brief')) { const n = parseInt(h.split('/')[2], 10); if (canViewExecBrief()) { if (!isNaN(n)) state.slide = Math.max(0, n - 1); state.view = 'brief'; renderBrief(); } else { state.view = 'feed'; renderFeed(); } }
  else if (canViewExecBrief()) { state.view = 'brief'; renderBrief(); }
  else { state.view = 'feed'; state.feedScope = state.feedScope || 'mine'; renderFeed(); }
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('is-on', t.dataset.view === state.view || (state.view === 'person' && t.dataset.view === 'directory')));
  const moreBtnA = $('#moreBtn'); if (moreBtnA) moreBtnA.classList.toggle('is-on', ['value', 'sources', 'directory'].includes(state.view));
  const f = $('#foot');
  if (f) f.innerHTML = `Helm prototype · ${esc((state.config && state.config.workspace) || state.data.meta.company || 'Halden Supply Group')} · synthetic demo portfolio — invented company, people and data · as of ${esc(L.fmtLongDate(asOf()))} · not a production system`;
  updateWhoUI();
}

let shareCtx = null;
function renderShareSheet() {
  if (!shareCtx) return;
  const A = asOf();
  const scopeKey = shareCtx.scope === 'initiative' ? 'init:' + shareCtx.initId : 'brief';
  const prevWrap = state.shareSnapshots[scopeKey] || null;
  const res = L.shareHighlights(state.data, A, state.plans, prevWrap ? prevWrap.digest : null, { initId: shareCtx.scope === 'initiative' ? shareCtx.initId : null });
  const ranked = res.highlights.slice(0, shareCtx.scope === 'initiative' ? 4 : 5);
  const lines = [];
  lines.push(shareCtx.scope === 'initiative' ? shareCtx.title : 'Helm · Monday brief · ' + L.fmtLongDate(A));
  if (res.baseline && prevWrap) lines.push(`Since you last shared (${L.fmtLongDate(prevWrap.at)}):`);
  else if (prevWrap) lines.push(`No changes since you last shared (${L.fmtLongDate(prevWrap.at)}) — here is where things stand:`);
  else lines.push('Worth sharing right now:');
  for (const h of ranked) lines.push('• ' + h.text);
  lines.push('Link: ' + shareCtx.url);
  const message = lines.join('\n');
  state.shareSheet = { scopeKey, digest: res.digest, message, baseline: res.baseline };
  $('#shareSeen').textContent = prevWrap ? (res.baseline ? `Last shared ${L.fmtLongDate(prevWrap.at)} — only what changed since then is highlighted` : `Last shared ${L.fmtLongDate(prevWrap.at)} — nothing changed yet, so here is where things stand`) : 'First time sharing this — showing what is worth sharing now';
  const urlIn = $('#shareUrl'); if (urlIn) urlIn.value = shareCtx.url;
  $('#shareTitle').textContent = 'Share · ' + (shareCtx.scope === 'initiative' ? shorten(shareCtx.title, 48) : 'Monday brief');
  $('#shareHighlights').innerHTML = ranked.map(h => `<li class="sh-${esc(h.tone || 'neutral')}"><span class="sh-dot" aria-hidden="true"></span>${esc(h.text)}</li>`).join('') || '<li class="sh-neutral"><span class="sh-dot" aria-hidden="true"></span>Nothing to flag yet.</li>';
  $('#sharePreview').textContent = message.length > 420 ? message.slice(0, 420) + '…' : message;
  $('#shareEmail').href = 'mailto:?subject=' + encodeURIComponent(shareCtx.title) + '&body=' + encodeURIComponent(message);
  applyShareMode();
}
function recordShare() {
  const sh = state.shareSheet; if (!sh) return;
  state.shareSnapshots[sh.scopeKey] = { at: asOf(), savedAt: Date.now(), digest: sh.digest };
  const keys = Object.keys(state.shareSnapshots);
  if (keys.length > 40) { keys.sort((a, b) => (state.shareSnapshots[a].savedAt || 0) - (state.shareSnapshots[b].savedAt || 0)); for (const k of keys.slice(0, keys.length - 40)) delete state.shareSnapshots[k]; }
  persist();
}
function openShare(ctx) { shareCtx = ctx; state.shareFormat = ctx && ctx.defaultFormat === 'text' ? 'text' : 'pdf'; const ov = $('#shareOverlay'); if (!ov) return; renderShareSheet(); ov.hidden = false; }
function openShareForInit(initId) {
  const init = initById(initId); if (!init) return;
  const derived = L.derivedHealth(init, asOf());
  const baseUrl = location.origin + location.pathname;
  openShare({ scope: 'initiative', defaultFormat: 'text', initId: init.id, title: init.name, text: `${init.name} (${init.group}) — ${derived.label}. ${init.why ? 'Why: ' + init.why + '. ' : ''}${init.narrative || ''}`.trim(), url: baseUrl + '#/initiative/' + init.id });
}
function closeShare() { shareCtx = null; state.shareSheet = null; const ov = $('#shareOverlay'); if (ov) ov.hidden = true; }
function copyToClipboard(t) { try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t); return true; } } catch { /* fall through */ } try { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.left = '-999px'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch { return false; } }

let toastTimer = null; let pendingUndo = null;
function toast(msg, undoFn) {
  const t = $('#toast'); if (!t) return;
  const lr = $('#liveRegion'); if (lr) lr.textContent = String(msg || '');
  pendingUndo = typeof undoFn === 'function' ? undoFn : null;
  if (pendingUndo) { t.innerHTML = `<span>${esc(msg)}</span><button type="button" class="toast-undo" id="undoBtn">Undo</button>`; }
  else { t.textContent = msg; }
  t.hidden = false; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; pendingUndo = null; }, pendingUndo ? 6000 : 2800);
}

function wireShell() {
  let gPending = false; let gTimer = null;
  document.addEventListener('click', (ev) => {
    const openMenu = document.querySelector('.action-menu:not([hidden])'); if (openMenu && !ev.target.closest('.init-actions')) { openMenu.hidden = true; const mab = $('#initActionsBtn'); if (mab) mab.setAttribute('aria-expanded', 'false'); }
    const accBox = $('#accountMenu'); if (accBox && !accBox.hidden && !ev.target.closest('#accountMenu') && !ev.target.closest('#avatarBtn')) closeAccountMenu();
    const moreP = document.querySelector('.more-panel'); if (moreP && !moreP.hidden && !ev.target.closest('.more-menu')) { moreP.hidden = true; const mb = $('#moreBtn'); if (mb) mb.setAttribute('aria-expanded', 'false'); }
    if (ev.target.closest('#moreBtn')) { const mp = $('#morePanel'), mb = $('#moreBtn'); const op = mp && mp.hidden; if (mp) mp.hidden = !op; if (mb) mb.setAttribute('aria-expanded', op ? 'true' : 'false'); return; }
    const mpItem = ev.target.closest('.more-panel [data-mp]'); if (mpItem) { const mp2 = $('#morePanel'); if (mp2) mp2.hidden = true; const mb2 = $('#moreBtn'); if (mb2) mb2.setAttribute('aria-expanded', 'false'); if (mpItem.dataset.mp === 'jump') openJumpSheet(); else if (mpItem.dataset.mp === 'shortcuts') openShortcuts(); else if (mpItem.dataset.mp === 'settings') openSettingsRoute(); return; }
    if (ev.target.closest('#jumpBtn')) { openJumpSheet(); return; }
    const qb = ev.target.closest('[data-quick-update]'); if (qb) { openQuickUpdateSheet(qb.dataset.quickUpdate); return; }
    const ctog = ev.target.closest('[data-toggle-comments]');
    if (ctog) {
      ev.preventDefault(); ev.stopPropagation();
      const cpid = ctog.dataset.toggleComments;
      const cbody = document.getElementById('c-' + cpid);
      if (cbody) {
        const show = cbody.hidden;
        cbody.hidden = !show;
        ctog.setAttribute('aria-expanded', String(show));
        state.openComments = state.openComments || {};
        if (show) state.openComments[cpid] = true; else delete state.openComments[cpid];
        if (show) { const cinp = cbody.querySelector('input[name="ctext"]'); if (cinp) setTimeout(() => { try { cinp.focus(); } catch { /* ignore */ } }, 30); }
      }
      return;
    }
    if (ev.target.closest('#urToggle')) { const ul = $('#urList'); if (ul) { ul.hidden = !ul.hidden; ev.target.textContent = ul.hidden ? 'Show' : 'Hide'; ev.target.setAttribute('aria-expanded', ul.hidden ? 'false' : 'true'); } return; }
    if (ev.target.closest('#shortcutsBtn')) { openShortcuts(); return; }
    if (ev.target.id === 'shortcutsOverlay' || ev.target.closest('#shortcutsClose')) { closeShortcuts(); return; }
    if (ev.target.closest('#shortcutsTour')) { closeShortcuts(); startTour(); return; }
    if (ev.target.id === 'tourOverlay' || ev.target.closest('#tourSkip')) { closeTour(); return; }
    if (ev.target.closest('#tourBack')) { tourBack(); return; }
    if (ev.target.closest('#tourNext')) { tourNext(); return; }
    const tourGo = ev.target.closest('[data-tour-go]'); if (tourGo) { tourIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, Number(tourGo.dataset.tourGo) || 0)); renderTour(); return; }
    const svSave = ev.target.closest('[data-save-view]'); if (svSave) { saveCurrentView(svSave.dataset.saveView); return; }
    const svApply = ev.target.closest('[data-apply-view]'); if (svApply) { applySavedView(svApply.dataset.kind, svApply.dataset.applyView); return; }
    const svDel = ev.target.closest('[data-del-view]'); if (svDel) { if (!dangerArmed(svDel, 'Click again')) return; deleteSavedView(svDel.dataset.kind, svDel.dataset.delView); return; }
    const ub = ev.target.closest('#undoBtn'); if (ub && pendingUndo) { const fn = pendingUndo; pendingUndo = null; clearTimeout(toastTimer); const tt = $('#toast'); if (tt) tt.hidden = true; fn(); return; }
    const sb = ev.target.closest('#searchBtn'); if (sb) { openSearch(); return; }
    if (ev.target.closest('#bellBtn')) { openBell(); return; }
    if (ev.target.id === 'bellOverlay' || ev.target.closest('#bellClose')) { closeBell(); return; }
    const bOpen = ev.target.closest('[data-bell-open]'); if (bOpen) { closeBell(); openNote(bOpen.dataset.bellOpen); return; }
    const bRead = ev.target.closest('[data-bell-read]'); if (bRead) { markNoteRead(bRead.dataset.bellRead).then(() => renderBell()); return; }
    if (ev.target.closest('#settingsBtn')) { openSettingsRoute(); return; }
    const amBtn = ev.target.closest('#accountMenu [data-am]'); if (amBtn) { const act = amBtn.dataset.am; closeAccountMenu(); if (act === 'feed') { closeSignin(); state.feedScope = 'mine'; persist(); location.hash = '#/feed'; if (state.view === 'feed') renderFeed(); } else if (act === 'prefs') location.hash = '#/settings/preferences'; else if (act === 'settings') openSettingsRoute(); else if (act === 'digest') openDigest(); else if (act === 'signout') serverSignOut(); return; }
    if (ev.target.closest('#avatarBtn')) { const au = currentUser(); if (!au || au.guest) openSignin(); else openAccountMenu(); return; }
    if (ev.target.closest('#feedSignIn')) { openSignin(); return; }
    if (ev.target.id === 'signinOverlay' || ev.target.closest('#signinClose')) { closeSignin(); return; }
    if (ev.target.closest('[data-signout]')) { serverSignOut(); return; }
    const dcb = ev.target.closest('[data-decide]'); if (dcb) { ev.preventDefault(); openDecideSheet(dcb.dataset.decide); return; }
    const signRow = ev.target.closest('[data-signin]'); if (signRow) { signInAs(signRow.dataset.signin); return; }
    if (ev.target.closest('[data-signin-prefs]')) { closeSignin(); location.hash = '#/settings/preferences'; return; }
    if (ev.target.closest('[data-signin-settings]')) { closeSignin(); openSettingsRoute(); return; }
    if (ev.target.closest('[data-signin-go]')) { closeSignin(); state.feedScope = 'mine'; persist(); location.hash = '#/feed'; if (state.view === 'feed') renderFeed(); return; }
    if (ev.target.closest('[data-digest]')) { closeSignin(); openDigest(); return; }
    if (ev.target.id === 'digestOverlay' || ev.target.closest('#digestClose')) { closeDigest(); return; }
    const pl = ev.target.closest('[data-person]'); if (pl) { if (!currentUser().guest) { const per = directory().find(x => x.name === pl.dataset.person); if (per) { location.hash = '#/directory/' + encodeURIComponent(per.id); return; } } return; }
    const nbl = ev.target.closest('[data-nudge-blocker]'); if (nbl) { nudgeBlocker(nbl.dataset.nudgeInit, nbl.dataset.nudgeBlocker); return; }
    const opn = ev.target.closest('[data-open-post]'); if (opn) { openPostFromNotification(opn.dataset.openPost, opn.dataset.openPostInit || ''); return; }
    const epb = ev.target.closest('[data-edit-post]'); if (epb) { openEditPostSheet(epb.dataset.editPost); return; }
    const dpb = ev.target.closest('[data-del-post]'); if (dpb) { if (!dangerArmed(dpb, 'Click again to delete')) return; deletePost(dpb.dataset.delPost); return; }
    if (ev.target.id === 'sheetOverlay') { closeSheet(); return; }
    const rbl = ev.target.closest('[data-resolve-blocker]'); if (rbl) { quickResolveBlocker(rbl.dataset.rbInit, rbl.dataset.resolveBlocker); return; }
    const stab = ev.target.closest('[data-stab]'); if (stab) { state.settingsTab = stab.dataset.stab; try { history.replaceState(null, '', '#/settings/' + state.settingsTab); } catch { /* ignore */ } renderSettings(); return; }
    if (ev.target.id === 'searchOverlay' || ev.target.closest('#searchClose')) { closeSearch(); return; }
    if (ev.target.id === 'shareOverlay' || ev.target.closest('#shareClose')) { closeShare(); return; }
    const shInit = ev.target.closest('[data-share-init]'); if (shInit) { openShareForInit(shInit.dataset.shareInit); return; }
    const shareFmt = ev.target.closest('[data-share-format]'); if (shareFmt && shareCtx) { state.shareFormat = shareFmt.dataset.shareFormat === 'text' ? 'text' : 'pdf'; applyShareMode(); return; }
    const sh = ev.target.closest('[data-share]');
    if (ev.target.closest('#shareEmail') && shareCtx) { recordShare(); closeShare(); return; }
    if (sh && shareCtx) {
      const a = sh.dataset.share; const msg = state.shareSheet ? state.shareSheet.message : (shareCtx.text + '\n' + shareCtx.url);
      if (a === 'copy-link') { copyToClipboard(shareCtx.url); recordShare(); toast('Link copied'); closeShare(); }
      else if (a === 'copy-text') { copyToClipboard(msg); recordShare(); toast('Message copied — with the highlights'); closeShare(); }
      else if (a === 'slack') { recordShare(); toast('Posted to Slack (demo) — production sends the highlighted update'); closeShare(); }
      else if (a === 'teams') { recordShare(); toast('Posted to Teams (demo) — production sends the highlighted update'); closeShare(); }
      else if (a === 'pdf') { const fn = sharePdfFilename(); downloadPdfBytes(sharePdfBytes(), fn); recordShare(); toast('PDF downloaded — ' + fn); closeShare(); }
      else if (a === 'pdf-share') { sharePdfOut(true); }
      return;
    }
    const tab = ev.target.closest('.tab');
    if (tab) { const mp3 = $('#morePanel'); if (mp3) mp3.hidden = true; const mb3 = $('#moreBtn'); if (mb3) mb3.setAttribute('aria-expanded', 'false'); const v = tab.dataset.view; location.hash = v === 'brief' ? '#/' : '#/' + v; return; }
    if (ev.target.closest('a[href^="mailto:"]')) return;
    const go = ev.target.closest('[data-go]');
    if (go) { location.hash = '#/' + go.dataset.go; return; }
    const openEl = ev.target.closest('[data-open]');
    if (openEl) {
      const own = ev.target.closest('button, a, input, select, textarea, summary, label');
      if (ev.target.closest('.fc-comments') && !ev.target.closest('[data-open]')) { /* comment interaction — stay on the card */ }
      else if (!own || own === openEl || own.hasAttribute('data-open') || own === openEl.closest('button, a')) { location.hash = '#/initiative/' + openEl.dataset.open; return; }
    }
    const pm = ev.target.closest('[data-postmortem]'); if (pm) { const t = initById(pm.dataset.postmortem); toast(`Post-mortem requested for ${t ? shortOf(t) : 'the initiative'} · PMO will schedule it with the POC (demo)`); return; }
    const attach = ev.target.closest('[data-attach]');
    if (attach) {
      const target = initById(attach.dataset.attach); const from = attach.dataset.from ? initById(attach.dataset.from) : null;
      if (from && target && from.id !== target.id) { state.replications[from.id] = [...new Set([...(state.replications[from.id] || []), target.id])]; persist(); }
      toast(`Playbook attached to ${target ? shortOf(target) : 'the initiative'}${from && target ? ' — now watched under Value' : ' · demo action'}`);
      return;
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Tab') {
      const ov = ['#searchOverlay', '#signinOverlay', '#bellOverlay', '#sheetOverlay', '#digestOverlay', '#shareOverlay', '#shortcutsOverlay', '#tourOverlay', '#wizard'].map(s => $(s)).find(el => el && !el.hidden);
      if (ov) {
        const f = [...ov.querySelectorAll('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]):not(.select-hidden), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null || el === document.activeElement);
        if (f.length) {
          const first = f[0], last = f[f.length - 1];
          if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
          else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
          else if (!ov.contains(document.activeElement)) { ev.preventDefault(); first.focus(); }
        }
      }
    }
    if (ev.key === 'Escape') { const accEsc = $('#accountMenu'); if (accEsc && !accEsc.hidden) { ev.preventDefault(); closeAccountMenu(); return; } }
    if (ev.key === 'Escape') { const mpEsc = document.querySelector('.more-panel:not([hidden])'); if (mpEsc) { mpEsc.hidden = true; const mbE = $('#moreBtn'); if (mbE) mbE.setAttribute('aria-expanded', 'false'); return; } const amEsc = document.querySelector('.action-menu:not([hidden])'); if (amEsc) { amEsc.hidden = true; const mab2 = $('#initActionsBtn'); if (mab2) mab2.setAttribute('aria-expanded', 'false'); return; } }
    if ($('#tourOverlay') && !$('#tourOverlay').hidden) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeTour(); return; }
      if (ev.key === 'ArrowRight') { ev.preventDefault(); tourNext(); return; }
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); tourBack(); return; }
    }
    if (state.signinOpen || (($('#signinOverlay') && !$('#signinOverlay').hidden) && ev.key === 'Escape')) { closeSignin(); return; }
    if ($('#sheetOverlay') && !$('#sheetOverlay').hidden && ev.key === 'Escape') { closeSheet(); return; }
    if ($('#digestOverlay') && !$('#digestOverlay').hidden && ev.key === 'Escape') { closeDigest(); return; }
    if ($('#bellOverlay') && !$('#bellOverlay').hidden && ev.key === 'Escape') { closeBell(); return; }
    if ($('#shortcutsOverlay') && !$('#shortcutsOverlay').hidden && ev.key === 'Escape') { closeShortcuts(); return; }
    if (shareCtx && ev.key === 'Escape') { closeShare(); return; }
    if (state.presenting && ev.key === 'Escape') { state.presenting = false; document.body.classList.remove('presenting'); renderBrief(); return; }
    if (state.searchOpen) {
      if (ev.key === 'Escape') { closeSearch(); return; }
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        const hits = [...document.querySelectorAll('.search-hit')]; if (!hits.length) return;
        ev.preventDefault(); state.searchIndex = (state.searchIndex + (ev.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
        hits.forEach((h, i) => h.classList.toggle('is-on', i === state.searchIndex)); hits[state.searchIndex].scrollIntoView({ block: 'nearest' }); return;
      }
      if (ev.key === 'Enter') { const hit = document.querySelector('.search-hit.is-on') || document.querySelector('.search-hit'); if (hit) { ev.preventDefault(); if (hit.dataset.personName) openPersonFromSearch(hit.dataset.personName); else { closeSearch(); location.hash = '#/initiative/' + hit.dataset.open; } } return; }
      return;
    }
    const tagNow = (ev.target && ev.target.tagName) || '';
    if ((ev.key === '/' || ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k')) && !/^(INPUT|TEXTAREA|SELECT)$/.test(tagNow)) { ev.preventDefault(); openSearch(); return; }
    if (!/^(INPUT|TEXTAREA|SELECT)$/.test(tagNow) && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      if (ev.key === '?') { ev.preventDefault(); openShortcuts(); return; }
      if (ev.key === 'g') { gPending = true; clearTimeout(gTimer); gTimer = setTimeout(() => { gPending = false; }, 1200); return; }
      if (gPending) { const gmap = { b: '#/brief', f: '#/feed', p: '#/portfolio', v: '#/value', d: '#/decisions', s: '#/sources', y: '#/directory' }; const dest = gmap[ev.key.toLowerCase()]; gPending = false; clearTimeout(gTimer); if (dest) { ev.preventDefault(); location.hash = dest; return; } }
    }
    if (state.view === 'brief' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      const tag = (ev.target && ev.target.tagName) || '';
      if (!/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) {
        if (ev.key === 'ArrowRight') { ev.preventDefault(); deckGo(1); return; }
        if (ev.key === 'ArrowLeft') { ev.preventDefault(); deckGo(-1); return; }
      }
    }
    if (state.view === 'brief' && ev.key === 'Escape' && state.contentsOpen) { state.contentsOpen = false; renderBrief(); return; }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.matches && ev.target.matches('[data-open-post][tabindex]')) { ev.preventDefault(); ev.target.click(); return; }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.matches && ev.target.matches('[data-open][tabindex]')) {
      if (ev.target.tagName !== 'BUTTON' && ev.target.tagName !== 'A') { ev.preventDefault(); location.hash = '#/initiative/' + ev.target.dataset.open; }
    }
  });
  document.addEventListener('change', (ev) => {
    const r = ev.target && ev.target.closest ? ev.target.closest('[data-ask-route]') : null;
    if (r && r.value) setAskRoute(r.dataset.askRoute, r.value);
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', () => { if (state.presenting) applyPresentScale(); });
}

async function boot() {
  const res = await fetch('./data/seed.json');
  let seedData = await res.json();
  try { const sd = JSON.parse(localStorage.getItem(DATA_KEY) || 'null'); if (sd && sd.initiatives && sd.meta && sd.meta.generatedAt === seedData.meta.generatedAt) seedData = sd; } catch { /* ignore */ }
  state.data = seedData;
  loadBrand(); applyBrand(); loadConfig(); load(); loadAvatars(); applyResultOverrides(); buildSearchIndex();
  await serverInit();
  if (new URLSearchParams(location.search).has('demo') && !state.config.completed) { state.config.completed = true; saveConfig(); }
  resolveSavedUser(); wireShell(); initLive(); updateWhoUI();
  const si = $('#searchInput'); if (si) si.addEventListener('input', e => { state.searchQuery = e.target.value; state.searchIndex = 0; renderSearch(); });
  const h0 = location.hash || '#/';
  if (h0 === '#/' || h0 === '#/brief' || h0 === '') { const lh = landingHash(); if (lh !== h0) { try { history.replaceState(null, '', lh); } catch { location.hash = lh; } } }
  route();
  if ('serviceWorker' in navigator && !/[?&]nosw=1/.test(location.search) && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) { try { navigator.serviceWorker.register('./sw.js').catch(() => { /* ignore */ }); } catch { /* ignore */ } }
  if (!state.config.completed) openWizard(false); else if (SERVER.on && !SERVER.user) openSignin();
}
const GATE_ON = !((location.hostname === '127.0.0.1' || location.hostname === 'localhost') && location.port);
const GATE_KEY = 'helm.gate.v2';
const GATE_HASH = '2596ac75abe1687e3f10fd101fc844fcb4300a20e60c6cb060e5cf6666a35de7';
const GATE_SALT = 'helm-gate-v1:';
function startHelm() { boot().catch(err => { $('#main').innerHTML = `<p style="padding:40px 0">Could not load the seeded data. Run <code>node scripts/seed.mjs</code> then reload.</p>`; console.error(err); }); }
async function gateCheck(code) {
  try { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(GATE_SALT + String(code || ''))); const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); return hex === GATE_HASH; } catch { return false; }
}
function initGate() {
  if (!GATE_ON) { startHelm(); return; }
  let unlocked = false; try { unlocked = localStorage.getItem(GATE_KEY) === '1'; } catch { /* ignore */ }
  if (unlocked) { startHelm(); return; }
  const ov = $('#gateOverlay'); if (!ov) { startHelm(); return; }
  ov.hidden = false;
  const form = $('#gateForm'); const inp = $('#gateCode'); const err = $('#gateErr');
  if (inp) setTimeout(() => { try { inp.focus(); } catch { /* ignore */ } }, 60);
  if (form) form.addEventListener('submit', async (ev) => {
    ev.preventDefault(); const code = inp ? inp.value.trim() : '';
    const good = await gateCheck(code);
    if (!good) { if (err) err.hidden = false; if (inp) { try { inp.select(); } catch { /* ignore */ } } return; }
    try { localStorage.setItem(GATE_KEY, '1'); } catch { /* ignore */ }
    ov.hidden = true; startHelm();
  });
}
initGate();
