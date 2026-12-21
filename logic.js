// Pure logic for Helm's prototype: pacing, derived exceptions, queue ranking, summaries.
// No DOM access here so node tests can import it directly.

export const DAY = 86400000;
export const RULES = {
  behind: 0.90,   // below 90% of expected pace = Behind
  critical: 0.75, // below 75% of expected pace = Critical
  ahead: 1.06,    // above 106% of expected pace = Ahead
};
/** Workspace admin can tune the pace thresholds (prototype settings). */
export function setPaceRules(p = {}) {
  if (typeof p.behind === 'number' && p.behind > 0.5 && p.behind < 0.99) RULES.behind = p.behind;
  if (typeof p.critical === 'number' && p.critical > 0.2 && p.critical < RULES.behind) RULES.critical = p.critical;
  if (typeof p.ahead === 'number' && p.ahead > 1 && p.ahead < 1.5) RULES.ahead = p.ahead;
}
/** Which starter exception rules are switched on (R1–R5). */
let activeRules = { R1: true, R2: true, R3: true, R4: true, R5: true };
export function setActiveRules(r = {}) { activeRules = { ...activeRules, ...r }; }
export function getActiveRules() { return { ...activeRules }; }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(iso, withYear = true) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00Z');
  if (isNaN(d)) return '—';
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${withYear ? ' ' + d.getUTCFullYear() : ''}`;
}
export function fmtLongDate(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function fmtMoney(v) {
  if (v >= 100) return '$' + Math.round(v) + 'M';
  return '$' + (Math.round(v * 10) / 10) + 'M';
}
export function fmtValue(result, v = result.current) {
  const n = Math.round(v * 10) / 10;
  const s = Number.isInteger(n) ? String(n) : n.toFixed(1);
  if (result.unit === '%') return s + '%';
  if (result.unit === '$M') return '$' + s + 'M';
  if (result.unit === 'days') return s + ' days';
  if (result.unit === 'pts') return s + ' pts';
  return s + (result.unit ? ' ' + result.unit : '');
}
export function fmtPct(x) { return Math.round(x * 100) + '%'; }

// ---------- results vs targets: pace-based evaluation ----------
export function elapsedFrac(result, asOf) {
  const s = Date.parse(result.periodStart + 'T00:00:00Z');
  const e = Date.parse(result.periodEnd + 'T00:00:00Z');
  const t = Date.parse(asOf + 'T00:00:00Z');
  if (!(t > s)) return 0;
  if (t >= e) return 1;
  return (t - s) / (e - s);
}

/**
 * progress = how far the result has moved from baseline to target (0..1, can overshoot).
 * expected = elapsed share of the period. ratio = progress / expected.
 * states: hit | ahead | onpace | behind | critical
 */
export function paceInfo(result, asOf) {
  if (!isResultLive(result)) return { state: 'pending', progress: 0, expected: 0, ratio: 0, expectedValue: result.baseline, onTrack: false };
  const span = result.target - result.baseline;
  const dir = Math.sign(span) || 1;
  const progress = span === 0 ? 1 : (result.current - result.baseline) / span;
  const expected = elapsedFrac(result, asOf);
  const ratio = expected <= 0 ? (progress >= 1 ? 2 : 1) : progress / expected;
  let state;
  if (dir * (result.current - result.target) >= 0) state = 'hit';
  else if (ratio >= RULES.ahead) state = 'ahead';
  else if (ratio >= RULES.behind) state = 'onpace';
  else if (ratio >= RULES.critical) state = 'behind';
  else state = 'critical';
  const expectedValue = result.baseline + span * expected;
  return {
    state, progress: Math.max(0, progress), expected, ratio, expectedValue,
    onTrack: state === 'hit' || state === 'ahead' || state === 'onpace',
  };
}

export const PACE_RANK = { critical: 4, behind: 3, onpace: 2, ahead: 1, hit: 0 };
export const PACE_LABEL = { critical: 'At risk', behind: 'Behind pace', onpace: 'On pace', ahead: 'Ahead of pace', hit: 'Target reached', pending: 'Not yet live' };

// Results-based status (absolute position against target, independent of trajectory)
export const ATTAIN_LABEL = { above: 'Above goal', at_goal: 'At goal', within: 'Within acceptable range', below: 'Below acceptable range', none: 'No result yet', pending: 'Not yet live' };

/** A result is measured only once the work that enables it has gone live (its driver task is complete). */
export function isResultLive(result) {
  return !(result && result.driver && result.driver.live === false);
}

/**
 * Attainment = where the result stands against its target today.
 * progress = (current - baseline) / (target - baseline)  (works for lower-is-better too)
 * above: >= 105% of goal · at_goal: 95-105% · within: 85-95% · below: < 85%
 */
export function attainmentInfo(result, asOf) {
  if (!result) return { state: 'none', label: ATTAIN_LABEL.none, progress: 0, tone: 'neutral' };
  if (!isResultLive(result)) return { state: 'pending', label: ATTAIN_LABEL.pending, progress: 0, tone: 'neutral' };
  const span = result.target - result.baseline;
  const progress = span === 0 ? 1 : (result.current - result.baseline) / span;
  let state;
  if (progress >= 1.05) state = 'above';
  else if (progress >= 0.95) state = 'at_goal';
  else if (progress >= 0.85) state = 'within';
  else state = 'below';
  const tone = state === 'above' || state === 'at_goal' ? 'good' : state === 'within' ? 'pace' : 'warn';
  return { state, label: ATTAIN_LABEL[state], progress, tone };
}

/** A goal hit: every result is at/above goal, trajectory is not behind, no critical/behind/approval exceptions. */
export function isAchieved(init, asOf) {
  if (!init.results || !init.results.length) return false;
  const ws = worstPace(init.results, asOf);
  if (!ws || !(ws.state === 'hit' || ws.state === 'ahead')) return false;
  const ex = deriveExceptions(init, asOf);
  if (ex.some(e => ['result-critical', 'result-behind', 'approval'].includes(e.kind))) return false;
  return init.results.every(r => { const a = attainmentInfo(r, asOf); return a.state === 'above' || a.state === 'at_goal'; });
}

export function worstPace(results, asOf) {
  if (!results || !results.length) return null;
  let worst = null;
  for (const r of results) {
    const p = paceInfo(r, asOf);
    if (p.state === 'pending') continue;
    if (!worst || PACE_RANK[p.state] > PACE_RANK[worst.state]) worst = p;
  }
  return worst;
}

// ---------- derived exceptions (starter rules R1–R5) ----------
export const RULE_META = {
  R1: { name: 'Milestone overdue', short: 'Overdue milestone' },
  R2: { name: 'Reported yellow or red', short: 'Reported yellow' },
  R3: { name: 'Results vs target pace', short: 'Results pace' },
  R4: { name: 'Accountability gap', short: 'Accountability gap' },
  R5: { name: 'Dependency flagged', short: 'Dependency' },
};

export function inScope(init, scope) {
  if (!scope || scope === 'all') return true;
  return Array.isArray(init.portfolios) ? init.portfolios.includes(scope) : init.group === scope;
}

export function deriveExceptions(init, asOf) {
  const ex = [];
  // R3 — results vs target pace
  if (activeRules.R3) for (const r of init.results || []) {
    const p = paceInfo(r, asOf);
    if (p.state === 'critical') {
      ex.push({
        rule: 'R3', kind: 'result-critical', weight: 92, resultId: r.id,
        text: `“${r.label}” is at risk of failure: ${fmtValue(r)} against a ${fmtValue(r, r.target)} target — ${fmtPct(p.ratio)} of the pace expected by now.`,
      });
    } else if (p.state === 'behind') {
      ex.push({
        rule: 'R3', kind: 'result-behind', weight: 58, resultId: r.id,
        text: `“${r.label}” is behind pace: ${fmtValue(r)} against a ${fmtValue(r, r.target)} target — ${fmtPct(p.ratio)} of the pace expected by now.`,
      });
    }
  }
  // R2 — reported health
  const rh = (init.reportedHealth || '').toLowerCase();
  if (activeRules.R2 && (rh === 'yellow' || rh === 'red')) {
    ex.push({ rule: 'R2', kind: 'reported', weight: rh === 'red' ? 70 : 48, text: `Reported ${init.reportedHealth} at initiative level.` });
  }
  // R1 — milestone past end date without completion recorded
  const overdue = (init.milestones || []).filter(m => m.end && m.end < asOf && m.state !== 'Completed');
  if (activeRules.R1 && overdue.length) {
    const first = overdue.slice().sort((a, b) => a.end.localeCompare(b.end))[0];
    ex.push({
      rule: 'R1', kind: 'overdue', weight: Math.min(46, 26 + overdue.length), count: overdue.length,
      text: `${overdue.length} milestone${overdue.length > 1 ? 's' : ''} past the end date with no completion recorded. Oldest: “${first.name}”, due ${fmtDate(first.end)}.`,
    });
  }
  // R4 — accountability gaps
  if (activeRules.R4 && !init.owner) ex.push({ rule: 'R4', kind: 'owner', weight: 34, text: 'No owner named on the initiative.' });
  if (activeRules.R4 && !init.sponsor) ex.push({ rule: 'R4', kind: 'sponsor', weight: 22, text: 'No ExCom sponsor named.' });
  if (activeRules.R4 && /hold/i.test(init.approval || '')) ex.push({ rule: 'R4', kind: 'approval', weight: 52, text: 'ExCom approval is on hold.' });
  // R5 — dependency flag
  if (activeRules.R5 && init.hasDependencyFlag) ex.push({ rule: 'R5', kind: 'dependency', weight: 28, text: 'Interdependency flagged on a milestone.' });
  return ex;
}

export function derivedHealth(init, asOf) {
  const ex = deriveExceptions(init, asOf);
  if (ex.some(e => e.kind === 'result-critical')) return { key: 'critical', label: 'At risk', tone: 'bad' };
  if (ex.some(e => e.kind === 'result-behind')) return { key: 'behind', label: 'Behind pace', tone: 'warn' };
  if (ex.some(e => e.kind === 'approval' || e.kind === 'reported')) return { key: 'watch', label: 'Watch', tone: 'warn' };
  if (ex.length) return { key: 'gaps', label: 'Data gaps', tone: 'neutral' };
  const worst = worstPace(init.results, asOf);
  if (worst && worst.state === 'hit') return { key: 'hit', label: 'Complete', tone: 'done' };
  if (worst && worst.state === 'ahead') return { key: 'ahead', label: 'Ahead of pace', tone: 'good' };
  if (worst) return { key: 'onpace', label: 'On pace', tone: 'pace' };
  return { key: 'none', label: 'No results yet', tone: 'neutral' };
}

// pace state used for the pulse-grid tile color (worst result, else neutral)
export function tileState(init, asOf) {
  const worst = worstPace(init.results, asOf);
  return worst ? worst.state : 'none';
}

// ---------- plans (user overrides merged with demo defaults) ----------
export function planState(init, plan, asOf) {
  // plan = {what, owner, when, escalate, ask} | undefined
  if (!plan || !(plan.what || '').trim()) return { key: 'none', label: 'No recovery plan' };
  const missing = [];
  if (!(plan.owner || '').trim()) missing.push('owner');
  if (!(plan.when || '').trim()) missing.push('date');
  if (missing.length) return { key: 'partial', label: 'Recovery plan missing ' + missing.join(' & ') };
  return { key: 'ready', label: 'Recovery plan in place' };
}

// ---------- queue ranking ----------
export function exceptionTotal(init, asOf) {
  const ex = deriveExceptions(init, asOf);
  return ex.reduce((a, e) => a + e.weight, 0);
}
export function buildQueue(data, asOf, plans = {}, group = 'all') {
  const asOfRef = asOf;
  const items = [];
  for (const init of data.initiatives) {
    if (!inScope(init, group)) continue;
    const ex = deriveExceptions(init, asOfRef);
    if (!ex.length) continue;
    const score = ex.reduce((a, e) => a + e.weight, 0);
    // an escalation is the single most important thing on the brief
    const plan = plans[init.id];
    const escalated = !!(plan && plan.escalate && ((plan.what || '').trim() || (plan.ask || '').trim())) && !(plan.decision && plan.decision.choice && plan.decision.choice !== 'more_info');
    const decider = escalated ? deciderFor(data, init, plan) : null;
    items.push({ init, ex, score, escalated, plan, decider, execAsk: !!(escalated && decider && decider.known && isExecDecider(decider)) });
  }
  items.sort((a, b) => (b.escalated - a.escalated) || (b.score - a.score) || (b.init.investment - a.init.investment));
  return items;
}

export function needsDecision(init, ex, plan) {
  return !!(plan && plan.escalate && ex.length);
}

// ---------- summaries for the masthead, lede and results band ----------
export function summarize(data, asOf, plans = {}, group = 'all') {
  const inits = data.initiatives.filter(i => inScope(i, group));
  const byFlavor = { OKR: { on: 0, at: 0, total: 0 }, KPI: { on: 0, at: 0, total: 0 }, '$': { on: 0, at: 0, cur: 0, tgt: 0, total: 0 } };
  const pace = { critical: 0, behind: 0, onpace: 0, ahead: 0, hit: 0, none: 0 };
  let investment = 0, pendingResults = 0;
  const groupPressure = new Map();
  for (const init of inits) {
    investment += init.investment || 0;
    const ws = tileState(init, asOf);
    pace[ws] = (pace[ws] || 0) + 1;
    if (ws === 'critical' || ws === 'behind') groupPressure.set(init.group, (groupPressure.get(init.group) || 0) + (init.investment || 0));
    if (init.results.length) {
      const w = worstPace(init.results, asOf);
      if (w && (w.state === 'critical' || w.state === 'behind')) { /* counted via worst pace */ }
      for (const r of init.results) {
        const p = paceInfo(r, asOf);
        if (p.state === 'pending') { pendingResults++; continue; }
        const att = attainmentInfo(r, asOf);
        const atGoal = att.state === 'above' || att.state === 'at_goal';
        if (r.flavor === 'OKR') { byFlavor.OKR.total++; if (p.onTrack) byFlavor.OKR.on++; if (atGoal) byFlavor.OKR.at++; }
        else if (r.flavor === 'KPI') { byFlavor.KPI.total++; if (p.onTrack) byFlavor.KPI.on++; if (atGoal) byFlavor.KPI.at++; }
        else if (r.flavor === '$') { byFlavor.$.total++; byFlavor.$.cur += r.current; byFlavor.$.tgt += r.target; if (p.onTrack) byFlavor.$.on++; if (atGoal) byFlavor.$.at++; }
      }
    }
  }
  // milestones recorded
  let msDone = 0, msRecorded = 0, msTotal = 0;
  for (const init of inits) for (const m of init.milestones) {
    msTotal++;
    if (m.state) { msRecorded++; if (m.state === 'Completed') msDone++; }
  }
  const queue = buildQueue(data, asOf, plans, group);
  const escalations = queue.filter(q => q.escalated);
  const execEscalations = escalations.filter(q => q.execAsk);
  const unroutedAsks = escalations.filter(q => q.decider && !q.decider.known);
  const otherAsks = escalations.filter(q => q.decider && q.decider.known && !q.execAsk);
  const topPressure = [...groupPressure.entries()].sort((a, b) => b[1] - a[1])[0];
  const totalResults = byFlavor.OKR.total + byFlavor.KPI.total + byFlavor.$.total;
  const onTrackResults = byFlavor.OKR.on + byFlavor.KPI.on + byFlavor.$.on;
  const behindOrCritical = pace.behind + pace.critical;
  // achieved = goal hit (celebrate + post-mortem); wins = ahead of pace but not yet at goal
  const achieved = [], wins = [];
  for (const init of inits) {
    const ws = worstPace(init.results, asOf);
    if (!ws) continue;
    const ex = deriveExceptions(init, asOf);
    if (ex.some(e => ['result-critical', 'result-behind', 'approval'].includes(e.kind))) continue;
    if (isAchieved(init, asOf)) achieved.push({ init, ws });
    else if (ws.state === 'ahead' || ws.state === 'hit') wins.push({ init, ws });
  }
  achieved.sort((a, b) => b.init.investment - a.init.investment);
  wins.sort((a, b) => b.init.investment - a.init.investment);
  return {
    initiativeCount: inits.length, investment, byFlavor, pace, msDone, msRecorded, msTotal,
    queue, escalations, execEscalations, unroutedAsks, otherAsks, wins, achieved, topPressure, totalResults, onTrackResults, pendingResults, behindOrCritical,
    groupCount: (data.portfolios || []).length,
    noPlanCount: queue.filter(q => planState(q.init, plans[q.init.id], asOf).key !== 'ready').length,
  };
}

export function headline(s) {
  const parts = [];
  const xa = s.execEscalations || s.escalations || [];
  if (xa.length) parts.push(`${xa.length === 1 ? 'One decision needs you' : xa.length + ' decisions need you'}`);
  else if (s.noPlanCount) parts.push(`${s.noPlanCount} risk${s.noPlanCount === 1 ? ' has' : 's have'} no recovery plan`);
  const behind = s.behindOrCritical;
  if (behind) parts.push(`${behind} initiative${behind === 1 ? ' is' : 's are'} behind pace`);
  else parts.push('the portfolio is on pace');
  return parts.join('. ') + '.';
}

export function lede(s) {
  const a = `${s.onTrackResults} of ${s.totalResults} tracked results are on pace or better`;
  const b = s.topPressure ? ` the heaviest pressure sits in ${s.topPressure[0]}` : '';
  const xa = s.execEscalations || s.escalations || [];
  const c = xa.length ? `, and ${xa.length === 1 ? 'one ask is waiting' : xa.length + ' asks are waiting'} on your decision` : '';
  return `${a};${b}${c}.`;
}

// ---------- the feed ("social" stream of updates) ----------
export const WHY_NOTES = [
  'The regional managers joined the design sessions, and the weekly check-in moved to Wednesday, so problems surface a week before they block anyone.',
  'The team went live in one region first, fixed what broke, then moved to the next — no big-bang launch.',
  'One named owner runs a 20-minute stand-up every Tuesday; anything slipping gets a decision from the sponsor that same week.',
  'They spent two weeks behind the counter with frontline staff before building, so the first release fixed the thing people complained about most.',
  'Funding was approved in one go against three dates, so the team never had to stop and wait for paperwork.',
];
export function hashOf(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function whyNote(init) { return WHY_NOTES[hashOf(init.id) % WHY_NOTES.length]; }

export function ago(minutes) {
  if (minutes < 60) return minutes + 'm ago';
  if (minutes < 60 * 24) return Math.round(minutes / 60) + 'h ago';
  const d = Math.round(minutes / (60 * 24));
  return d === 1 ? 'Yesterday' : d + 'd ago';
}

/**
 * The feed mixes: exec posts, asks waiting on the exec, wins, progress updates, plans posted,
 * and critical risks still without a plan. Most recent first (synthetic relative times, demo data).
 */
export function buildFeed(data, asOf, plans = {}, posts = [], group = 'all') {
  const items = [];
  (posts || []).forEach((p, i) => {
    const init = p.initId ? data.initiatives.find(x => x.id === p.initId) : null;
    if (p.initId && !init) return;
    if (p.initId && init && init.archived) return;
    if (init && group && group !== 'all' && !inScope(init, group)) return;
    items.push({ id: p.id || ('post-' + i), type: 'post', init, post: p, actor: p.actor || 'PMO Operator', text: p.text || p.summary || '', minutesAgo: p.minutesAgo != null ? p.minutesAgo : 2 + i * 4 });
  });
  const s = summarize(data, asOf, plans, group);
  let m = 30;
  const top = (init, worst) => init.results.slice().sort((a, b) => paceInfo(b, asOf).ratio - paceInfo(a, asOf).ratio)[0];
  for (const a of (s.achieved || []).slice(0, 1)) {
    const r = a.init.results.slice().sort((x, y) => attainmentInfo(y, asOf).progress - attainmentInfo(x, asOf).progress)[0];
    items.push({ id: 'cel-' + a.init.id, type: 'celebrate', init: a.init, result: r, pace: paceInfo(r, asOf), actor: a.init.owner || 'PMO Operator', minutesAgo: (m += 35) });
  }
  for (const init of data.initiatives) {
    const p = plans[init.id];
    if (p && p.decision && p.decision.choice && p.decision.choice !== 'more_info') {
      items.push({ id: 'decided-' + init.id, type: 'decided', init, plan: p, actor: p.decision.assignee || 'Executive', minutesAgo: (m += 22) });
    }
  }
  for (const q of s.queue.filter(q => q.escalated)) {
    items.push({ id: 'dec-' + q.init.id, type: 'decision', init: q.init, plan: q.plan, actor: q.init.owner || q.init.sponsor || 'PMO Operator', minutesAgo: (m += 60) });
  }
  for (const w of s.wins.slice(0, 4)) {
    const r = top(w.init);
    items.push({ id: 'win-' + w.init.id, type: 'win', init: w.init, result: r, pace: paceInfo(r, asOf), actor: w.init.owner || 'PMO Operator', minutesAgo: (m += 190) });
  }
  const onpace = data.initiatives
    .filter(i => inScope(i, group) && (() => { const w = worstPace(i.results, asOf); return w && w.state === 'onpace' && i.results.length; })())
    .sort((a, b) => b.investment - a.investment).slice(0, 2);
  for (const init of onpace) {
    const r = init.results[0];
    items.push({ id: 'prog-' + init.id, type: 'progress', init, result: r, pace: paceInfo(r, asOf), actor: init.owner || 'PMO Operator', minutesAgo: (m += 120) });
  }
  for (const q of s.queue.filter(q => !q.escalated && q.plan && planState(q.init, q.plan, asOf).key === 'ready').slice(0, 4)) {
    items.push({ id: 'plan-' + q.init.id, type: 'plan', init: q.init, plan: q.plan, actor: q.plan.owner || q.init.owner || 'PMO Operator', minutesAgo: (m += 150) });
  }
  for (const q of s.queue.filter(q => !q.escalated && planState(q.init, q.plan, asOf).key === 'none' && q.ex.some(e => e.kind === 'result-critical')).slice(0, 3)) {
    items.push({ id: 'risk-' + q.init.id, type: 'risk', init: q.init, ex: q.ex, actor: 'Helm rules', minutesAgo: (m += 210) });
  }
  return items.sort((a, b) => a.minutesAgo - b.minutesAgo);
}

// ---------- post-implementation review: what a completed initiative actually changed ----------
/** Numbers and notes for a completed initiative (status Complete): delivery vs plan, cost vs approved, adoption, and how it moved its results. */
function safeHttpUrl(u) {
  if (typeof u !== 'string') return '';
  const t = u.trim().slice(0, 400);
  return /^https?:\/\/[^\s]+$/i.test(t) ? t : '';
}
function isoAddDays(iso, days) {
  const t = Date.parse(String(iso || '').slice(0, 10) + 'T00:00:00Z');
  if (isNaN(t)) return null;
  return new Date(t + days * 86400000).toISOString().slice(0, 10);
}
export function postReviewFor(init, asOf) {
  if (!init || init.status !== 'Complete') return null;
  const pr = (init.postReview && typeof init.postReview === 'object') ? init.postReview : {};
  const num = (x) => (typeof x === 'number' && isFinite(x)) ? x : null;
  const results = [];
  for (const r of (init.results || [])) {
    const p = paceInfo(r, asOf);
    if (p.state === 'pending') continue;
    const before = num(r.baseline) == null ? 0 : r.baseline;
    const after = num(r.current) == null ? 0 : r.current;
    const target = num(r.target) == null ? 0 : r.target;
    let raw;
    if (r.lowerIsBetter) raw = before === target ? (after <= target ? 1 : 0) : (before - after) / (before - target);
    else raw = target === before ? (after === target ? 1 : 0) : (after - before) / (target - before);
    const realization = Math.max(0, Math.min(1.5, raw));
    const att = attainmentInfo(r, asOf);
    results.push({
      r, before, after, target, delta: Math.round((after - before) * 100) / 100,
      realization, pct: Math.round(realization * 100), pace: p, att,
      note: (pr.resultNotes && typeof pr.resultNotes[r.id] === 'string') ? pr.resultNotes[r.id].trim().slice(0, 480) : '',
    });
  }
  const primary = results.find(x => x.r.flavor === '$') || results[0] || null;
  const committedCost = num(init.investment) || 0;
  const actualCost = num(pr.actualCost);
  const plannedFinish = typeof pr.plannedFinish === 'string' ? pr.plannedFinish.slice(0, 10) : null;
  const actualFinish = typeof pr.actualFinish === 'string' ? pr.actualFinish.slice(0, 10) : null;
  let daysVariance = null;
  if (plannedFinish && actualFinish) {
    const a = Date.parse(plannedFinish + 'T00:00:00Z'), b = Date.parse(actualFinish + 'T00:00:00Z');
    if (!isNaN(a) && !isNaN(b)) daysVariance = Math.round((b - a) / 86400000);
  }
  const costVariance = actualCost != null ? Math.round((actualCost - committedCost) * 10) / 10 : null;
  const costVariancePct = actualCost != null && committedCost ? Math.round((actualCost - committedCost) / committedCost * 1000) / 10 : null;
  const list = (v) => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()).slice(0, 5).map(x => x.trim().slice(0, 320)) : [];
  const signoffRaw = (pr.signoff && typeof pr.signoff === 'object') ? pr.signoff : null;
  const signoff = signoffRaw && typeof signoffRaw.by === 'string' && signoffRaw.by.trim()
    ? { by: signoffRaw.by.trim().slice(0, 120), role: typeof signoffRaw.role === 'string' ? signoffRaw.role.trim().slice(0, 80) : '', at: typeof signoffRaw.at === 'string' ? signoffRaw.at.slice(0, 10) : null }
    : null;
  const evidenceUrl = safeHttpUrl(pr.evidenceUrl);
  const benefitAnchor = (typeof pr.benefitAnchor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pr.benefitAnchor)) ? pr.benefitAnchor : (actualFinish || plannedFinish || null);
  const rawChecks = (pr.benefitChecks && typeof pr.benefitChecks === 'object') ? pr.benefitChecks : {};
  const today = String(asOf || '').slice(0, 10);
  const checks = [30, 60, 90].map(day => {
    const c = rawChecks[String(day)] && typeof rawChecks[String(day)] === 'object' ? rawChecks[String(day)] : null;
    const due = benefitAnchor ? isoAddDays(benefitAnchor, day) : null;
    const value = c && typeof c.value === 'number' && isFinite(c.value) ? c.value : null;
    const recordedOn = c && typeof c.recordedOn === 'string' ? c.recordedOn.slice(0, 10) : null;
    let state = 'upcoming';
    if (value != null || recordedOn) state = 'done';
    else if (due && today && due <= today) state = 'due';
    const dueInDays = due && today ? Math.round((Date.parse(due + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000) : null;
    return { day, label: day + '-day check', due, dueInDays, state, value, recordedOn, note: c && typeof c.note === 'string' ? c.note.trim().slice(0, 240) : '' };
  });
  return {
    init, completed: true,
    reviewedOn: typeof pr.reviewedOn === 'string' ? pr.reviewedOn.slice(0, 10) : (actualFinish || null),
    plannedFinish, actualFinish, daysVariance, onTime: daysVariance == null ? null : daysVariance <= 0,
    committedCost, actualCost, costVariance, costVariancePct, underBudget: costVariance == null ? null : costVariance <= 0,
    adoptionPct: num(pr.adoptionPct),
    verdict: (typeof pr.verdict === 'string' && pr.verdict.trim() ? pr.verdict.trim() : 'Delivered').slice(0, 90),
    summary: (typeof pr.summary === 'string' && pr.summary.trim() ? pr.summary.trim() : (init.narrative || '')).slice(0, 800),
    whatWorked: list(pr.whatWorked), whatToWatch: list(pr.whatToWatch),
    results, primary,
    primaryRealizationPct: primary ? primary.pct : null,
    evidenceUrl, signoff,
    benefitAnchor, checks,
    hasWhy: results.some(x => !!x.note),
  };
}
/** What a completed initiative's review still needs before it counts as signed off (the close gate uses this). */
export function pirRequirements(init, asOf) {
  const rev = postReviewFor(init, asOf);
  if (!rev) return { ok: false, missing: ['Post-implementation review'] };
  const missing = [];
  if (!rev.summary) missing.push('What did it deliver');
  if (!rev.plannedFinish || !rev.actualFinish) missing.push('Planned and actual finish');
  if (rev.actualCost == null) missing.push('Actual cost');
  if (rev.adoptionPct == null) missing.push('Adoption %');
  if (rev.primary && !rev.results.some(x => x.note)) missing.push('Why the results moved');
  if (!rev.whatWorked.length) missing.push('What worked');
  if (!rev.whatToWatch.length) missing.push('What to watch');
  if (!rev.evidenceUrl) missing.push('Evidence link');
  if (!rev.signoff || !rev.signoff.by) missing.push('Sponsor or PMO sign-off');
  return { ok: missing.length === 0, missing };
}
/** Completed initiatives in scope (status Complete) with their post-implementation review, newest completion first. */
export function completedReviews(data, asOf, group = 'all') {
  return ((data && data.initiatives) || [])
    .filter(i => !i.archived && i.status === 'Complete' && inScope(i, group))
    .map(i => postReviewFor(i, asOf)).filter(Boolean)
    .sort((a, b) => String(b.actualFinish || '').localeCompare(String(a.actualFinish || '')))
    .slice(0, 4);
}

// ---------- outcome bridge: baseline -> completed work -> in-flight work -> today -> gap to target (dollar results) ----------
export function outcomeBridge(data, asOf, plans = {}, group = 'all') {
  const inits = ((data && data.initiatives) || []).filter(i => !i.archived && inScope(i, group));
  let baseline = 0, delivered = 0, inflight = 0, current = 0, target = 0, pending = 0;
  const deliveredItems = [], inflightItems = [];
  for (const init of inits) {
    for (const r of (init.results || [])) {
      if (r.flavor !== '$') continue;
      const p = paceInfo(r, asOf);
      if (p.state === 'pending') { pending++; continue; }
      const before = Number(r.baseline) || 0, after = Number(r.current) || 0, tgt = Number(r.target) || 0;
      const delta = Math.round((after - before) * 100) / 100;
      baseline += before; current += after; target += tgt;
      const row = { init, r, delta: Math.round(delta * 100) / 100, pace: p };
      if (init.status === 'Complete') { delivered += delta; deliveredItems.push(row); }
      else { inflight += delta; inflightItems.push(row); }
    }
  }
  const gap = Math.max(0, Math.round((target - current) * 100) / 100);
  const over = Math.max(0, Math.round((current - target) * 100) / 100);
  const total = Math.max(target, current, 1);
  deliveredItems.sort((a, b) => b.delta - a.delta);
  inflightItems.sort((a, b) => b.delta - a.delta);
  return {
    baseline: Math.round(baseline * 100) / 100, delivered: Math.round(delivered * 100) / 100, inflight: Math.round(inflight * 100) / 100,
    current: Math.round(current * 100) / 100, target: Math.round(target * 100) / 100, gap, over, total,
    deliveredItems, inflightItems, pending,
    count: deliveredItems.length + inflightItems.length,
    deliveredShare: current > 0 ? Math.round(delivered / current * 100) : 0,
  };
}

// ---------- decision follow-through: ask -> decision -> owner -> first update -> benefit ----------
export function decisionFollowThrough(data, asOf, plans = {}, posts = [], group = 'all') {
  const led = decisionLedger(data, asOf, plans, group);
  const A = String(asOf || '').slice(0, 10);
  const dayNum = (d) => { const t = Date.parse(String(d || '').slice(0, 10) + 'T00:00:00Z'); return isNaN(t) ? null : t; };
  const diff = (a, b) => { const x = dayNum(a), y = dayNum(b); return x == null || y == null ? null : Math.round((y - x) / 86400000); };
  const PACE_LABEL = { critical: 'At risk', behind: 'Behind pace', onpace: 'On pace', ahead: 'Ahead of pace', hit: 'Complete', none: 'No live results' };
  const rows = led.decided.map(x => {
    const init = x.init || null;
    const decidedOn = x.decidedOn ? String(x.decidedOn).slice(0, 10) : null;
    const askedOn = x.askedOn ? String(x.askedOn).slice(0, 10) : null;
    const decTxt = x.decision || '';
    const moreInfo = /more\s*info/i.test(decTxt);
    const declined = /declin/i.test(decTxt);
    const finished = /done|closed/i.test(x.followThrough || '') || declined;
    const loggedFirst = (typeof x.firstUpdateOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.firstUpdateOn)) ? x.firstUpdateOn : null;
    const postDates = (posts || []).filter(p => p && init && p.initId === init.id && p.at && (!decidedOn || String(p.at).slice(0, 10) >= decidedOn)).map(p => String(p.at).slice(0, 10)).sort();
    const firstUpdateOn = [loggedFirst, ...postDates].filter(Boolean).sort()[0] || null;
    const updateDays = firstUpdateOn && decidedOn ? diff(decidedOn, firstUpdateOn) : null;
    const sinceDecision = decidedOn ? diff(decidedOn, A) : null;
    const stale = !moreInfo && !finished && !firstUpdateOn && sinceDecision != null && sinceDecision >= 7;
    const waiting = !moreInfo && !finished && !firstUpdateOn && !stale;
    const ts = init ? tileState(init, asOf) : '';
    const pr = init ? postReviewFor(init, asOf) : null;
    const wp = init ? worstPace(init.results, asOf) : null;
    return {
      id: x.id || (init && init.id) || '', init, initCode: x.initCode || '', initName: init ? init.name : (x.initCode || 'Initiative'),
      ask: x.ask || '', decision: decTxt, askedOn, decidedOn, daysToDecide: x.daysToDecide != null ? x.daysToDecide : null,
      assignee: x.assignee || 'Executive', assigneeRole: x.assigneeRole || 'executive', followThrough: x.followThrough || '', note: x.note || '',
      moreInfo, declined, finished, firstUpdateOn, updateDays, sinceDecision, stale, waiting,
      benefit: init ? { key: ts, label: PACE_LABEL[ts] || ts, ratio: wp ? wp.ratio : null, pirPct: pr ? pr.primaryRealizationPct : null } : null,
    };
  });
  const rank = (r) => r.stale ? 0 : r.waiting ? 1 : r.moreInfo ? 2 : 3;
  rows.sort((a, b) => (rank(a) - rank(b)) || String(b.decidedOn || '').localeCompare(String(a.decidedOn || '')));
  const withUpdate = rows.filter(r => r.firstUpdateOn);
  const days = withUpdate.map(r => r.updateDays).filter(n => typeof n === 'number').sort((a, b) => a - b);
  return {
    rows,
    metrics: {
      total: rows.length, withUpdate: withUpdate.length,
      medianUpdateDays: days.length ? days[Math.floor(days.length / 2)] : null,
      stale: rows.filter(r => r.stale).length, finished: rows.filter(r => r.finished).length, moreInfo: rows.filter(r => r.moreInfo).length,
    },
  };
}

// ---------- the Brief as an auto-generated slide deck (one idea per slide) ----------
// Story order: the headline -> what's wrong -> what we can do to help -> what's working -> recap & next steps.
// Presets adjust the length for the audience / goal: quick (60-second scan), standard (weekly exec review), full (board / deep dive).
export const DECK_PRESETS = [
  { key: 'quick', label: 'Quick read', short: 'Quick', use: '60-second scan or 1:1' },
  { key: 'standard', label: 'Standard', short: 'Standard', use: 'weekly exec review' },
  { key: 'full', label: 'Full', short: 'Full', use: 'board or deep-dive' },
];
export function deckPreset(key) { return DECK_PRESETS.find(p => p.key === key) || DECK_PRESETS[2]; }
export function normalizeDeckPreset(key) { return ['quick', 'standard', 'full'].includes(key) ? key : 'full'; }

export function buildDeck(data, asOf, plans = {}, group = 'all', preset = 'full') {
  const s = summarize(data, asOf, plans, group);
  const full = [{ kind: 'cover' }];

  // 1 — WHAT'S WRONG
  if (s.totalResults || s.msTotal) full.push({ kind: 'results' });
  const bridge = outcomeBridge(data, asOf, plans, group);
  if (bridge && bridge.target > 0) full.push({ kind: 'bridge' });
  if (s.initiativeCount) full.push({ kind: 'value' });
  if (s.initiativeCount) full.push({ kind: 'riskmap' });
  const risks = s.queue.filter(q => !q.escalated).slice(0, 3);
  if (risks.length) full.push({ kind: 'risks', ids: risks.map(q => q.init.id) });
  if (s.initiativeCount) full.push({ kind: 'momentum' });
  if (s.initiativeCount) full.push({ kind: 'timeline' });

  // 2 — WHAT WE CAN DO TO HELP
  for (const q of (s.execEscalations || s.escalations || []).slice(0, 2)) full.push({ kind: 'ask', initId: q.init.id });
  full.push({ kind: 'reco' });

  // 3 — WHAT'S WORKING
  if (s.initiativeCount) full.push({ kind: 'landscape' });
  for (const a of (s.achieved || []).slice(0, 1)) {
    const r = a.init.results.slice().sort((x, y) => attainmentInfo(y, asOf).progress - attainmentInfo(x, asOf).progress)[0];
    if (r) full.push({ kind: 'celebrate', initId: a.init.id, resultId: r.id });
  }
  for (const w of s.wins.slice(0, 2)) {
    const r = w.init.results.slice().sort((a, b) => paceInfo(b, asOf).ratio - paceInfo(a, asOf).ratio)[0];
    if (r) full.push({ kind: 'win', initId: w.init.id, resultId: r.id });
  }
  // finished work: what completion actually delivered, as implemented
  const completed = completedReviews(data, asOf, group);
  if (completed.length) full.push({ kind: 'delivered', ids: completed.map(x => x.init.id) });

  // 4 — RECAP & NEXT STEPS
  full.push({ kind: 'close' });
  full.push({ kind: 'steps' });

  const key = normalizeDeckPreset(preset);
  if (key === 'full') return { summary: s, slides: full, preset: key };

  if (key === 'quick') {
    const quick = [];
    const take = (pred) => { const x = full.find(pred); if (x && !quick.includes(x)) { quick.push(x); return x; } return null; };
    take(x => x.kind === 'cover');
    take(x => ['results', 'riskmap', 'risks', 'value'].includes(x.kind));
    if (!take(x => x.kind === 'ask')) take(x => x.kind === 'reco');
    if (!take(x => x.kind === 'win' || x.kind === 'celebrate')) take(x => x.kind === 'landscape');
    take(x => x.kind === 'close');
    take(x => x.kind === 'steps');
    return { summary: s, slides: quick, preset: key };
  }

  // standard — weekly executive review: the wrong stuff, asks + recommendation, the top win(s), completed outcomes, recap, next steps
  const std = [];
  const allowed = new Set(['cover', 'results', 'bridge', 'value', 'risks', 'ask', 'reco', 'celebrate', 'win', 'delivered', 'close', 'steps']);
  let asks = 0, wins = 0;
  for (const sl of full) {
    if (!allowed.has(sl.kind)) continue;
    if (sl.kind === 'ask') { if (asks >= 2) continue; asks++; }
    if (sl.kind === 'win' || sl.kind === 'celebrate') { if (wins >= 2) continue; wins++; }
    std.push(sl);
  }
  return { summary: s, slides: std, preset: key };
}

export function slideTitle(slide, data) {
  const nm = (id) => { const i = data.initiatives.find(x => x.id === id); return i ? i.shortName : ''; };
  switch (slide.kind) {
    case 'cover': return 'The headline';
    case 'results': return 'Results vs targets';
    case 'bridge': return 'How results move — outcome bridge';
    case 'value': return 'Where the committed money sits';
    case 'riskmap': return 'Where to look first';
    case 'momentum': return 'Portfolio momentum';
    case 'landscape': return 'Portfolio at a glance';
    case 'timeline': return 'When it lands — plan vs projected';
    case 'celebrate': return 'Complete — celebrate — ' + nm(slide.initId);
    case 'win': return 'Win — ' + nm(slide.initId);
    case 'ask': return 'Decision needed — ' + nm(slide.initId);
    case 'risks': return "What's slipping";
    case 'reco': return 'What we recommend';
    case 'delivered': return "What's complete — did it deliver?";
    case 'steps': return 'Next steps';
    case 'close': return "That's the brief";
    default: return '';
  }
}

// ---------- squarified treemap (returns layout rects in a W x H box) ----------
export function squarify(items, x, y, w, h) {
  // items: [{value,...}] sorted by value desc. Returns [{...item, x, y, w, h}]
  const list = items.slice().sort((a, b) => b.value - a.value);
  const total = list.reduce((a, b) => a + b.value, 0) || 1;
  const scale = (w * h) / total;
  const out = [];
  function worst(row, side) {
    const s = row.reduce((a, b) => a + b.value, 0) * scale;
    const rmax = Math.max(...row.map(i => i.value * scale)), rmin = Math.min(...row.map(i => i.value * scale));
    return Math.max((side * side * rmax) / (s * s), (s * s) / (side * side * rmin));
  }
  function layoutRow(row, x0, y0, w0, h0) {
    const s = row.reduce((a, b) => a + b.value, 0) * scale;
    if (w0 >= h0) {
      // column
      const colW = s / h0; let yy = y0;
      for (const it of row) { const ih = (it.value * scale) / colW; out.push({ ...it, x: x0, y: yy, w: colW, h: ih }); yy += ih; }
      return { x: x0 + colW, y: y0, w: w0 - colW, h: h0 };
    } else {
      const rowH = s / w0; let xx = x0;
      for (const it of row) { const iw = (it.value * scale) / rowH; out.push({ ...it, x: xx, y: y0, w: iw, h: rowH }); xx += iw; }
      return { x: x0, y: y0 + rowH, w: w0, h: h0 - rowH };
    }
  }
  let rect = { x, y, w, h };
  let row = [];
  for (const it of list) {
    const side = Math.min(rect.w, rect.h);
    if (row.length === 0) { row.push(it); continue; }
    if (worst([...row, it], side) <= worst(row, side)) row.push(it);
    else { rect = layoutRow(row, rect.x, rect.y, rect.w, rect.h); row = [it]; }
  }
  if (row.length) layoutRow(row, rect.x, rect.y, rect.w, rect.h);
  return out;
}

// ---------- estimates: story points, actual pace, blockers ----------
function addIsoDays(isoDate, days) { return new Date(Date.parse(isoDate + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10); }

/**
 * Forecast from what actually happened: points finished so far, divided by the weeks worked, gives points per week.
 * Points left ÷ points per week = weeks left → added to asOf. Open blockers add their estimated days.
 * Resolved blockers keep how many days the estimate moved earlier when they were removed.
 */
export function estimateScope(projects, blockers, asOf) {
  const tasks = (projects || []).flatMap(p => p.tasks || []);
  const pts = (t) => t.points || 0;
  const total = tasks.reduce((a, t) => a + pts(t), 0);
  const done = tasks.filter(t => t.state === 'Completed').reduce((a, t) => a + pts(t), 0);
  const remaining = total - done;
  const starts = tasks.map(t => t.start).filter(Boolean).sort();
  const firstStart = starts[0] || asOf;
  const weeksElapsed = Math.max(3, (Date.parse(asOf + 'T00:00:00Z') - Date.parse(firstStart + 'T00:00:00Z')) / (7 * 86400000));
  // pace changes over time: the last 8 weeks drive the forecast, earlier weeks show the trend
  const RECENT_WEEKS = 8;
  const windowStart = addIsoDays(asOf, -RECENT_WEEKS * 7);
  const recentDone = tasks.filter(t => t.state === 'Completed' && t.end && t.end >= windowStart && t.end <= asOf).reduce((a, t) => a + pts(t), 0);
  const recentVelocity = recentDone > 0 ? Math.round((recentDone / RECENT_WEEKS) * 10) / 10 : 0;
  const earlierDone = Math.max(0, done - recentDone);
  const earlierWeeks = Math.max(1, weeksElapsed - RECENT_WEEKS);
  const earlierVelocity = earlierDone > 0 ? Math.round((earlierDone / earlierWeeks) * 10) / 10 : 0;
  const velocity = recentDone > 0 ? recentVelocity : (done > 0 ? Math.round((done / weeksElapsed) * 10) / 10 : 0);
  const ends = tasks.filter(t => t.state !== 'Completed' && t.end).map(t => t.end).sort();
  const plannedFinish = ends.length ? ends[ends.length - 1] : (tasks.map(t => t.end).filter(Boolean).sort().pop() || null);
  const openList = (blockers || []).filter(b => !b.resolvedOn);
  const openBlockerDays = openList.reduce((a, b) => a + (b.estimateImpactDays || 0), 0);
  let forecastDate = null;
  if (total > 0 && remaining <= 0) forecastDate = asOf;
  else if (velocity > 0) {
    const weeksLeft = remaining / velocity;
    forecastDate = new Date(Date.parse(asOf + 'T00:00:00Z') + weeksLeft * 7 * 86400000).toISOString().slice(0, 10);
  }
  const forecastWithBlockers = forecastDate ? addIsoDays(forecastDate, openBlockerDays) : null;
  const varianceDays = (d) => (d && plannedFinish) ? Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(plannedFinish + 'T00:00:00Z')) / 86400000) : null;
  const enriched = (blockers || []).map(b => ({
    ...b,
    daysOpen: b.resolvedOn
      ? Math.round((Date.parse(b.resolvedOn + 'T00:00:00Z') - Date.parse(b.openedOn + 'T00:00:00Z')) / 86400000)
      : Math.max(0, Math.round((Date.parse(asOf + 'T00:00:00Z') - Date.parse(b.openedOn + 'T00:00:00Z')) / 86400000)),
  }));
  const horizon = addIsoDays(asOf, 365);
  const beyondHorizon = !!(forecastWithBlockers && remaining > 0 && forecastWithBlockers > horizon);
  const monthsAtPace = velocity > 0 && remaining > 0 ? Math.round((remaining / velocity) / 4.33) : null;
  return {
    total, done, remaining, donePct: total ? Math.round(done / total * 100) : 0,
    velocity, velocityRecent: recentVelocity, velocityEarlier: earlierVelocity, recentDone, recentWeeks: RECENT_WEEKS,
    slowed: recentDone > 0 && earlierDone > 0 && recentVelocity < earlierVelocity * 0.85,
    spedUp: recentDone > 0 && earlierDone > 0 && recentVelocity > earlierVelocity * 1.15,
    weeksElapsed: Math.round(weeksElapsed * 10) / 10,
    plannedFinish, forecastDate, forecastWithBlockers, beyondHorizon, monthsAtPace,
    varianceDays: varianceDays(forecastWithBlockers), baseVarianceDays: varianceDays(forecastDate),
    openBlockerDays, blockers: enriched,
  };
}
export function estimateProject(project, asOf) { return estimateScope([project], [], asOf); }
export function estimateInitiative(init, asOf) { return estimateScope(init.projects || [], init.blockers || [], asOf); }

/**
 * What-if: move a share of weekly delivery capacity from one project to another (shared resource).
 * Velocity comes from recent completed story points; each project keeps its own open blockers.
 * Nothing is mutated — this returns the before/after dates so the impact on both projects is visible.
 */
export function simulateShift(init, asOf, fromId, toId, pct) {
  const projects = init.projects || [];
  const from = projects.find(p => p.id === fromId); const to = projects.find(p => p.id === toId);
  if (!from || !to || from.id === to.id) return null;
  const f = Math.max(0.05, Math.min(0.9, (Number(pct) || 0) / 100));
  const blockerDays = (pid) => (init.blockers || []).filter(b => !b.resolvedOn && !b.private && b.blocks && b.blocks.projectId === pid).reduce((a, b) => a + (b.estimateImpactDays || 0), 0);
  const day = (d, extra) => d ? addIsoDays(d, extra || 0) : null;
  const finishAt = (est, v, extraDays) => {
    if (est.remaining <= 0) return asOf;
    if (!(v > 0)) return null;
    return day(addIsoDays(asOf, Math.round((est.remaining / v) * 7)), extraDays);
  };
  const ef = estimateProject(from, asOf), et = estimateProject(to, asOf);
  const bf = blockerDays(from.id), bt = blockerDays(to.id);
  const vf = ef.velocity, vt = et.velocity;
  const moved = vf * f;
  const vf2 = vf - moved, vt2 = vt + moved;
  const round1 = (n) => Math.round(n * 10) / 10;
  const beforeFrom = finishAt(ef, vf, bf), beforeTo = finishAt(et, vt, bt);
  const afterFrom = finishAt(ef, vf2, bf), afterTo = finishAt(et, vt2, bt);
  const diffDays = (a, b) => (a && b) ? Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000) : null;
  const vsPlan = (d, plan) => (d && plan) ? Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(plan + 'T00:00:00Z')) / 86400000) : null;
  const side = (p, est, bDays, v0, v1, b0, a0) => ({
    id: p.id, name: p.name, lead: p.lead || '', done: est.done, total: est.total, remaining: est.remaining, donePct: est.donePct,
    velocityBefore: round1(v0), velocityAfter: round1(v1), blockerDays: bDays,
    plan: est.plannedFinish, before: b0, after: a0, deltaDays: diffDays(a0, b0), vsPlanAfterDays: vsPlan(a0, est.plannedFinish), vsPlanBeforeDays: vsPlan(b0, est.plannedFinish),
  });
  return {
    pct: Math.round(f * 100), movedPointsPerWeek: round1(moved),
    from: side(from, ef, bf, vf, vf2, beforeFrom, afterFrom),
    to: side(to, et, bt, vt, vt2, beforeTo, afterTo),
    lostToOther: vf > 0 && vt === 0,
  };
}


/**
 * What-if at portfolio level: move a share of weekly capacity from one project (and its initiative)
 * to a project in another initiative. Returns before/after projections for both projects and both
 * initiatives, with variance against approved plan. Never mutates anything.
 */
export function simulatePortfolioShift(fromInit, toInit, asOf, fromProjectId, toProjectId, pct) {
  const fp = (fromInit.projects || []).find(p => p.id === fromProjectId);
  const tp = (toInit.projects || []).find(p => p.id === toProjectId);
  if (!fp || !tp) return null;
  const f = Math.max(0.05, Math.min(0.9, (Number(pct) || 0) / 100));
  const D = 86400000;
  const diffDays = (a, b) => (a && b) ? Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / D) : null;
  const vsPlan = (d, plan) => (d && plan) ? Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(plan + 'T00:00:00Z')) / D) : null;
  const round1 = (n) => Math.round(n * 10) / 10;
  const ef = estimateProject(fp, asOf), et = estimateProject(tp, asOf);
  const moved = ef.velocity * f;
  if (!(moved > 0)) return { moved: 0, pct: Math.round(f * 100), error: 'donor-no-velocity' };
  const projAfter = (init, pid, est, v) => {
    const bDays = (init.blockers || []).filter(b => !b.resolvedOn && b.blocks && b.blocks.projectId === pid).reduce((a, b) => a + (b.estimateImpactDays || 0), 0);
    if (est.remaining <= 0) return asOf;
    if (!(v > 0)) return null;
    return addIsoDays(asOf, Math.round((est.remaining / v) * 7) + bDays);
  };
  const projSide = (init, p, est, v0, v1) => {
    const before = projAfter(init, p.id, est, v0), after = projAfter(init, p.id, est, v1);
    return { name: p.name, initName: init.shortName, velocityBefore: round1(v0), velocityAfter: round1(v1), plan: est.plannedFinish, before, after, deltaDays: diffDays(after, before), vsPlanBeforeDays: vsPlan(before, est.plannedFinish), vsPlanAfterDays: vsPlan(after, est.plannedFinish) };
  };
  const sameInit = fromInit.id === toInit.id;
  const initSide = (init, est, deltaV) => {
    const dV = sameInit ? 0 : deltaV;
    const before = est.remaining <= 0 ? asOf : est.forecastWithBlockers;
    let after = before;
    if (est.remaining > 0) {
      const nv = est.velocity + dV;
      if (nv > 0) after = addIsoDays(asOf, Math.round((est.remaining / nv) * 7) + est.openBlockerDays);
      else after = null;
    }
    return { name: init.shortName, remaining: est.remaining, done: est.done, total: est.total, velocityBefore: est.velocity, velocityAfter: Math.max(0, round1(est.velocity + dV)), plan: est.plannedFinish, before, after, deltaDays: diffDays(after, before), vsPlanAfterDays: vsPlan(after, est.plannedFinish) };
  };
  return {
    pct: Math.round(f * 100), moved: round1(moved), sameInit,
    fromProj: projSide(fromInit, fp, ef, ef.velocity, ef.velocity - moved),
    toProj: projSide(toInit, tp, et, et.velocity, et.velocity + moved),
    fromInit: initSide(fromInit, estimateInitiative(fromInit, asOf), -moved),
    toInit: initSide(toInit, estimateInitiative(toInit, asOf), moved),
  };
}

// ---------- result ETA (from the live trend since go-live), trust, benefits, blockers, decisions ----------
export function resultEta(result, asOf) {
  if (!result) return { state: 'none' };
  if (!isResultLive(result)) return { state: 'pending' };
  const span = result.target - result.baseline;
  const remaining = result.target - result.current;
  const reached = span === 0 ? true : (remaining === 0 || Math.sign(remaining) !== Math.sign(span));
  if (reached) return { state: 'hit', date: asOf };
  const elapsedDays = Math.max(14, (Date.parse(asOf + 'T00:00:00Z') - Date.parse(result.periodStart + 'T00:00:00Z')) / 86400000);
  const gained = result.current - result.baseline;
  if (gained === 0 || Math.sign(gained) !== Math.sign(span)) return { state: 'none' };
  const perDay = Math.abs(gained / elapsedDays);
  const daysLeft = Math.abs(remaining) / perDay;
  const date = new Date(Date.parse(asOf + 'T00:00:00Z') + daysLeft * 86400000).toISOString().slice(0, 10);
  const lateDays = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(result.periodEnd + 'T00:00:00Z')) / 86400000);
  return { state: daysLeft > 730 ? 'beyond' : 'date', date, days: Math.round(daysLeft), lateDays, targetDate: result.periodEnd };
}

export function trustScore(init, asOf, plan) {
  const reasons = []; let score = 100;
  const ms = init.milestones || [];
  const recorded = ms.filter(m => m.state).length;
  const cov = ms.length ? recorded / ms.length : 1;
  if (cov < 0.85) { score -= Math.round((0.85 - cov) * 50); reasons.push(`${ms.length - recorded} of ${ms.length} tasks have no recorded status`); }
  if (!init.owner) { score -= 12; reasons.push('no owner named'); }
  if (!init.sponsor) { score -= 8; reasons.push('no sponsor named'); }
  if (!init.poc || !init.poc.email) { score -= 5; reasons.push('no POC contact'); }
  if (!init.narrative || init.narrative.length < 60) { score -= 6; reasons.push('thin PMO narrative'); }
  const ex = deriveExceptions(init, asOf);
  const ps = planState(init, plan, asOf);
  if (ex.length && ps.key !== 'ready') { score -= 12; reasons.push('open exception with ' + (ps.key === 'none' ? 'no recovery plan' : 'an incomplete recovery plan')); }
  return { score: Math.max(20, Math.min(100, score)), reasons, level: score >= 85 ? 'High' : score >= 65 ? 'Fair' : 'Low' };
}

export function benefitSummary(data, asOf, plans = {}, group = 'all') {
  const inits = data.initiatives.filter(i => inScope(i, group));
  const buckets = { goal: { n: 0, cur: 0, tgt: 0 }, track: { n: 0, cur: 0, tgt: 0 }, risk: { n: 0, cur: 0, tgt: 0 }, waiting: { n: 0, tgt: 0 } };
  const rows = [];
  for (const init of inits) for (const r of init.results || []) {
    if (!isResultLive(r)) { buckets.waiting.n++; if (r.flavor === '$') buckets.waiting.tgt += r.target; rows.push({ init, result: r, state: 'waiting' }); continue; }
    const att = attainmentInfo(r, asOf); const p = paceInfo(r, asOf);
    const st = (att.state === 'above' || att.state === 'at_goal') ? 'goal' : p.onTrack ? 'track' : 'risk';
    buckets[st].n++; if (r.flavor === '$') { buckets[st].cur += r.current; buckets[st].tgt += r.target; }
    rows.push({ init, result: r, state: st, pace: p.state, att: att.state });
  }
  return { buckets, rows, totalResults: rows.length, liveResults: rows.filter(r => r.state !== 'waiting').length };
}

export function blockerAgeing(data, asOf) {
  const open = [];
  let resolvedCount = 0, resolvedDays = 0, movedDays = 0;
  for (const init of data.initiatives) for (const b of init.blockers || []) {
    if (b.resolvedOn) { resolvedCount++; resolvedDays += Math.max(1, Math.round((Date.parse(b.resolvedOn) - Date.parse(b.openedOn)) / 86400000)); movedDays += b.movedEstimateDays || 0; continue; }
    const daysOpen = Math.max(0, Math.round((Date.parse(asOf + 'T00:00:00Z') - Date.parse(b.openedOn + 'T00:00:00Z')) / 86400000));
    open.push({ init, blocker: b, daysOpen });
  }
  open.sort((a, b) => b.daysOpen - a.daysOpen);
  return { open, resolvedCount, avgResolvedDays: resolvedCount ? Math.round(resolvedDays / resolvedCount) : 0, totalMovedDays: movedDays };
}

export function decisionLedger(data, asOf, plans = {}, group = 'all') {
  const s = summarize(data, asOf, plans, group);
  const open = s.escalations.map(q => ({ init: q.init, plan: q.plan, ask: (q.plan && q.plan.ask) || 'Decision needed.', decider: q.decider || deciderFor(data, q.init, q.plan), execAsk: !!q.execAsk, moreInfoOn: (q.plan && q.plan.decision && q.plan.decision.choice === 'more_info') ? q.plan.decision.decidedAt : null }));
  const decided = (data.decisionLog || []).map(d => ({ ...d, fromLog: true }));
  for (const init of data.initiatives) {
    if (group !== 'all' && !inScope(init, group)) continue;
    const p = plans[init.id];
    if (p && p.decision && p.decision.choice && p.decision.choice !== 'more_info') decided.push({ id: 'live-' + init.id, initId: init.id, init, ask: p.decision.ask || p.ask || '', decision: p.decision.label, askedOn: null, decidedOn: p.decision.decidedAt, assignee: p.decision.assignee, assigneeRole: p.decision.assigneeRole, decidedBy: p.decision.decidedBy || 'Executive', followThrough: 'Starting', note: 'Recorded live on the brief.', fromLog: false });
  }
  for (const d of decided) if (d.fromLog) d.init = data.initiatives.find(i => i.code === d.initCode) || null;
  decided.sort((a, b) => String(b.decidedOn).localeCompare(String(a.decidedOn)));
  const days = decided.map(d => d.daysToDecide).filter(n => typeof n === 'number').sort((a, b) => a - b);
  return { open, decided, unrouted: open.filter(o => !o.decider.known).length, waitingExec: open.filter(o => o.execAsk).length, waitingOther: open.filter(o => o.decider.known && !o.execAsk).length, medianDays: days.length ? days[Math.floor(days.length / 2)] : null };
}

// ---------- share digests: what changed since this person last saw it ----------
export function buildDigest(data, asOf, plans = {}) {
  const inits = {};
  for (const init of data.initiatives) {
    const p = plans[init.id] || {};
    const d = p.decision || null;
    const est = estimateInitiative(init, asOf);
    const wp = worstPace(init.results, asOf);
    const ps = planState(init, p, asOf);
    const ex = deriveExceptions(init, asOf);
    inits[init.id] = {
      pace: tileState(init, asOf), worst: wp ? wp.state : '',
      openBlockers: (init.blockers || []).filter(b => !b.resolvedOn).length,
      forecast: est.forecastWithBlockers || '', late: est.varianceDays,
      why: init.why || '', status: init.status, health: init.reportedHealth,
      plan: ps.key, escalated: !!(p.escalate && p.what && !(d && d.choice && d.choice !== 'more_info')),
      decision: d ? d.choice : '', decisionLabel: d ? (d.label || '') : '', assignee: d ? (d.assignee || '') : '',
      exceptions: ex.length,
    };
  }
  const s = summarize(data, asOf, plans);
  return {
    inits, headline: headline(s), askCount: s.escalations.length,
    achieved: (s.achieved || []).length, wins: (s.wins || []).length,
    results: { total: s.totalResults, onTrack: s.onTrackResults, pending: s.pendingResults, behind: s.behindOrCritical },
  };
}

export function diffDigest(prev, next, data, asOf, onlyInitId = null) {
  const out = [];
  if (!prev || !prev.inits) return out;
  const PACE_TO = {
    critical: ['bad', 'is at risk now'], behind: ['warn', 'slipped to behind pace'], onpace: ['pace', 'is back on pace'],
    ahead: ['good', 'is now ahead of pace'], hit: ['good', 'hit its goal'], none: ['neutral', 'has no live results yet'],
  };
  for (const init of data.initiatives) {
    if (onlyInitId && init.id !== onlyInitId) continue;
    const a = prev.inits[init.id], b = next.inits[init.id];
    if (!b) continue;
    const nm = init.shortName;
    if (!a) { out.push({ kind: 'new', initId: init.id, tone: 'neutral', weight: 25, text: `New on the list: ${init.name}` }); continue; }
    if (a.decision !== b.decision && (b.decision || a.decision)) {
      if (b.decision) out.push({ kind: 'decision', initId: init.id, tone: 'good', weight: 96, text: `Decision recorded — ${nm}: ${b.decisionLabel}${b.assignee ? ' · ' + b.assignee + ' makes it happen' : ''}` });
      else out.push({ kind: 'decision', initId: init.id, tone: 'warn', weight: 58, text: `Decision reset — ${nm} is waiting again` });
    } else if (b.escalated && !a.escalated) {
      out.push({ kind: 'ask', initId: init.id, tone: 'cobalt', weight: 90, text: `New ask waiting on an executive — ${nm}${b.why ? ': ' + b.why : ''}` });
    } else if (!b.escalated && a.escalated) {
      out.push({ kind: 'ask', initId: init.id, tone: 'neutral', weight: 40, text: `Ask closed — ${nm}${b.decisionLabel ? ': ' + b.decisionLabel : ''}` });
    }
    if (a.pace !== b.pace) {
      const [tone, verb] = PACE_TO[b.pace] || ['neutral', 'changed pace'];
      if (!(a.decision !== b.decision && b.decision)) out.push({ kind: 'pace', initId: init.id, tone, weight: b.pace === 'critical' ? 88 : b.pace === 'behind' ? 72 : (b.pace === 'hit' || b.pace === 'ahead') ? 64 : 36, text: `${nm} ${verb}${b.why && (b.pace === 'critical' || b.pace === 'behind') ? ' — ' + b.why : ''}` });
    }
    if (a.plan !== b.plan && b.plan === 'ready') out.push({ kind: 'plan', initId: init.id, tone: 'good', weight: 52, text: `Recovery plan now in place — ${nm}` });
    if (a.openBlockers !== b.openBlockers) out.push({ kind: 'blocker', initId: init.id, tone: b.openBlockers > a.openBlockers ? 'warn' : 'good', weight: 54, text: b.openBlockers > a.openBlockers ? `New blocker — ${nm}${b.why ? ': ' + b.why : ''}` : `Blocker cleared — ${nm}; forecast moves earlier` });
    if (a.forecast !== b.forecast && a.forecast && b.forecast) {
      const diffDays = (Date.parse(b.forecast) - Date.parse(a.forecast)) / 86400000;
      if (Math.abs(diffDays) > 10) out.push({ kind: 'forecast', initId: init.id, tone: diffDays > 0 ? 'warn' : 'good', weight: 46, text: `Forecast moved ${Math.abs(Math.round(diffDays / 7))}w ${diffDays > 0 ? 'later' : 'earlier'} — ${nm}` });
    }
    if (a.status !== b.status) out.push({ kind: 'status', initId: init.id, tone: b.status === 'Complete' ? 'good' : 'neutral', weight: 44, text: `${nm}: status ${a.status} → ${b.status}` });
    if (a.health !== b.health) out.push({ kind: 'health', initId: init.id, tone: 'neutral', weight: 22, text: `${nm}: reported health ${a.health} → ${b.health}` });
  }
  out.sort((x, y) => y.weight - x.weight);
  return out;
}

// ---------- people directory: reporting lines decide who answers an ask ----------
export function directoryOf(data) {
  if (data && Array.isArray(data.directory) && data.directory.length) return data.directory;
  return ((data && data.executives) || []).map(e => ({ id: 'p-' + e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: e.name, title: e.role, role: e.role, email: e.email, level: 'exec', department: '' }));
}
let _dirCache = { ref: null, byName: null, byId: null };
function dirIndex(data) {
  const dir = directoryOf(data);
  if (_dirCache.ref !== dir) {
    const byName = new Map(), byId = new Map();
    for (const p of dir) { if (p && p.name) byName.set(p.name, p); if (p && p.id) byId.set(p.id, p); }
    _dirCache = { ref: dir, byId, byName };
  }
  return _dirCache;
}
export function personByName(data, name) { return dirIndex(data).byName.get(name) || null; }
export function personById(data, id) { return dirIndex(data).byId.get(id) || null; }
export function managerChain(data, person) {
  const out = []; const seen = new Set(); let cur = person; let guard = 0;
  while (cur && cur.managerId && !seen.has(cur.managerId) && guard++ < 12) {
    const m = personById(data, cur.managerId); if (!m) break;
    out.push(m); seen.add(m.id); cur = m;
  }
  return out;
}
/** Who answers an ask raised on this initiative: the first executive up the owner's reporting line. */
export function answererForInitiative(data, init) {
  const people = directoryOf(data);
  const owner = personByName(data, init.owner);
  if (owner) {
    const chain = managerChain(data, owner);
    const ex = chain.find(p => p.level === 'exec');
    if (ex) return ex;
  }
  const dept = (init.domains && init.domains[0]) || init.group;
  return people.find(p => p.level === 'exec' && p.department === dept) || people.find(p => p.level === 'exec') || { name: 'Executive', title: 'Executive', role: 'Executive', level: 'exec', department: '' };
}
/** People who could actually decide an ask on this initiative: the owner and their reporting line, the sponsor, the program manager, the department executive and the PMO. Suggestions only — the raiser can name anyone. */
export function suggestedDeciders(data, init) {
  const people = directoryOf(data);
  const out = []; const seen = new Set();
  const add = (p, why) => { if (!p || !p.name || seen.has(p.name)) return; seen.add(p.name); out.push({ name: p.name, title: p.title || p.role || '', level: p.level || 'employee', department: p.department || '', email: p.email || '', why: why || '', roleKey: roleOf(p) }); };
  const owner = personByName(data, init.owner);
  if (owner) { add(owner, 'Initiative owner'); for (const m of managerChain(data, owner)) add(m, roleOf(m) === 'executive' ? 'Executive in the reporting line' : 'Manager in the reporting line'); }
  if (init.sponsor) add(personByName(data, init.sponsor), 'Initiative sponsor');
  if (init.pgm) add(personByName(data, init.pgm), 'Program manager');
  const dept = (init.domains && init.domains[0]) || init.group;
  add(people.find(p => p.level === 'exec' && p.department === dept), 'Department executive');
  add(people.find(p => p.level === 'pmo'), 'PMO');
  return out.slice(0, 10);
}
/**
 * Who decides an open ask.
 * - plan.askTo is a person's name: that person decides (a director or manager is fine, not only an executive).
 * - plan.askTo === 'unknown': nobody has been named yet — PMO (or whoever knows) must route it, or escalate it up.
 * - plan.askTo is unset (older plans): the executive up the owner's reporting line, as before.
 */
export function deciderFor(data, init, plan) {
  const to = plan && typeof plan.askTo === 'string' ? plan.askTo : undefined;
  if (to === 'unknown') return { known: false, route: 'unknown', name: '', title: '', level: '', department: '', roleKey: '', email: '', id: null, label: 'Needs a decision maker — route it' };
  if (to) {
    const p = personByName(data, to);
    if (p) return { known: true, route: 'named', name: p.name, title: p.title || p.role || '', level: p.level || 'employee', department: p.department || '', roleKey: roleOf(p), email: p.email || '', id: p.id || null };
    return { known: true, route: 'named', name: to, title: '', level: 'manager', department: '', roleKey: 'manager', email: '', id: null };
  }
  const a = answererForInitiative(data, init) || {};
  return { known: true, route: 'suggested', name: a.name || 'Executive', title: a.title || a.role || '', level: a.level || 'exec', department: a.department || '', roleKey: roleOf(a), email: a.email || '', id: a.id || null };
}
export function isExecDecider(dec) { return !!(dec && dec.known && (dec.roleKey === 'executive' || dec.level === 'exec')); }
export function deciderLabel(dec) {
  if (!dec || !dec.known) return 'Needs a decision maker — route it';
  return dec.name + (dec.title ? ' · ' + dec.title : '');
}

/** Who can unblock this blocker: an explicit owner if set, otherwise derived from the legacy "waiting on" label. */
export function blockerOwner(data, init, b) {
  const people = directoryOf(data);
  if (b && b.owner) { const p = people.find(x => x.name === b.owner); if (p) return p; return { name: b.owner, title: '', department: init.group || '', level: 'manager', id: null }; }
  const w = (b && b.waitingOn) || '';
  const dept = (init.domains && init.domains[0]) || init.group;
  const exec = (d) => people.find(p => p.level === 'exec' && p.department === d);
  if (/ExCom/.test(w)) return answererForInitiative(data, init);
  if (/Sponsor/.test(w) && init.sponsor) { const s = people.find(p => p.name === init.sponsor); if (s) return s; }
  if (/Legal/.test(w)) { const s = exec('Finance & Legal'); if (s) return s; }
  if (/Platform/.test(w)) { const s = exec('Technology'); if (s) return s; }
  if (/PMO/.test(w)) { const s = people.find(p => p.level === 'pmo'); if (s) return s; }
  const own = people.find(p => p.name === (b && b.owner) || p.name === init.owner);
  if (own) return own;
  return exec(dept) || people.find(p => p.level === 'exec') || { name: 'Unassigned', title: '', department: '', level: 'manager' };
}

export function shareHighlights(data, asOf, plans = {}, prevDigest = null, opts = {}) {
  const next = buildDigest(data, asOf, plans);
  const onlyInitId = opts.initId || null;
  if (prevDigest && prevDigest.inits) {
    const changes = diffDigest(prevDigest, next, data, asOf, onlyInitId);
    if (changes.length) return { baseline: true, digest: next, changes, highlights: changes.slice(0, 6) };
  }
  const s = summarize(data, asOf, plans);
  const hl = [];
  const add = (o) => { if (!onlyInitId || o.initId === onlyInitId) hl.push(o); };
  if (onlyInitId) {
    const init = data.initiatives.find(i => i.id === onlyInitId);
    if (init) {
      const dw = worstPace(init.results, asOf); const est = estimateInitiative(init, asOf);
      add({ kind: 'status', initId: init.id, tone: dw && dw.state === 'critical' ? 'bad' : dw && dw.state === 'behind' ? 'warn' : 'neutral', weight: 80, text: `Status — ${init.shortName}: ${dw ? ({ critical: 'at risk', behind: 'behind pace', onpace: 'on pace', ahead: 'ahead of pace', hit: 'goal hit' }[dw.state] || '') : 'no live results'} · ${init.status}${init.why ? ' · ' + init.why : ''}` });
      const plan = plans[init.id];
      if (plan && plan.decision && plan.decision.choice && plan.decision.choice !== 'more_info') add({ kind: 'decision', initId: init.id, tone: 'good', weight: 95, text: `Decision — ${plan.decision.label}: ${plan.decision.assignee || 'Executive'} makes it happen with ${init.poc ? init.poc.name : 'the POC'}` });
      if (plan && plan.what) add({ kind: 'plan', initId: init.id, tone: 'good', weight: 70, text: `Recovery plan — ${plan.what.replace(/\s+/g, ' ').slice(0, 150)}${plan.owner ? ' (' + plan.owner + ')' : ''}` });
      if (est.forecastWithBlockers) add({ kind: 'forecast', initId: init.id, tone: 'neutral', weight: 60, text: `Forecast — ${est.beyondHorizon ? 'not on course this year' : 'finishes about ' + est.forecastWithBlockers} · ${est.done}/${est.total} pts done` });
      add({ kind: 'narrative', initId: init.id, tone: 'neutral', weight: 50, text: `Narrative — ${init.narrative || ''}` });
    }
  } else {
    for (const q of (s.execEscalations || s.escalations || []).slice(0, 2)) add({ kind: 'ask', initId: q.init.id, tone: 'cobalt', weight: 95, text: `Decision waiting — ${q.init.shortName}${q.plan && q.plan.ask ? ': ' + q.plan.ask : ''}` });
    for (const a of (s.achieved || []).slice(0, 1)) add({ kind: 'win', initId: a.init.id, tone: 'good', weight: 85, text: `Goal hit, celebrate — ${a.init.name}` });
    for (const w of s.wins.slice(0, 2)) add({ kind: 'win', initId: w.init.id, tone: 'good', weight: 75, text: `Ahead of pace — ${w.init.shortName}${w.init.why ? ': ' + w.init.why : ''}` });
    const crit = s.queue.filter(q => q.ex.some(e => e.kind === 'result-critical')).slice(0, 2);
    for (const q of crit) add({ kind: 'risk', initId: q.init.id, tone: 'bad', weight: 80, text: `At risk — ${q.init.shortName}: ${q.init.why || 'behind pace'}` });
    const bs = benefitSummary(data, asOf, plans);
    hl.push({ kind: 'value', tone: 'neutral', weight: 40, text: `Value — ${bs.buckets.goal.n} at goal · ${bs.buckets.track.n} on track · ${bs.buckets.risk.n} behind or at risk · ${bs.buckets.waiting.n} waiting on go-live` });
  }
  hl.sort((a, b) => (b.weight || 0) - (a.weight || 0));
  return { baseline: false, digest: next, changes: hl, highlights: hl.slice(0, onlyInitId ? 4 : 5) };
}


// ---------- storage hardening: validate and bound everything read back from localStorage ----------
export function clampStr(v, max) { return typeof v === 'string' ? (v.length > max ? v.slice(0, max) : v) : ''; }
const SAFE_KEY = /^[A-Za-z0-9_.:-]{1,80}$/;
function safeKey(k) { return typeof k === 'string' && SAFE_KEY.test(k) && k !== '__proto__' && k !== 'constructor' && k !== 'prototype'; }
function dateStr(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }
export function sanitizeSeenMap(raw, maxKeys = 500, maxIds = 400) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for (const k of Object.keys(raw)) {
    if (n++ >= maxKeys) break;
    if (!k || k.length > 120 || !safeKey(k.replace(/ /g, '_'))) continue;
    const v = raw[k];
    if (Array.isArray(v)) out[k] = v.filter(x => typeof x === 'string' && x.length <= 64).slice(-maxIds);
  }
  return out;
}
export function sanitizeBoolMap(raw, maxKeys = 2000) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for (const k of Object.keys(raw)) {
    if (n++ >= maxKeys) break;
    if (safeKey(k) && typeof raw[k] === 'boolean') out[k] = raw[k];
  }
  return out;
}
export function sanitizeNumMap(raw, maxKeys = 1000) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for (const k of Object.keys(raw)) {
    if (n++ >= maxKeys) break;
    const v = raw[k];
    if (safeKey(k) && typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e12) out[k] = v;
  }
  return out;
}
export function sanitizeNotifications(list, max = 200) {
  const out = []; if (!Array.isArray(list)) return out;
  for (const n of list) {
    if (out.length >= max) break;
    if (!n || typeof n !== 'object' || Array.isArray(n)) continue;
    const id = (typeof n.id === 'number' && Number.isFinite(n.id)) ? String(n.id) : clampStr(n.id, 80); const at = clampStr(n.at, 40); const text = clampStr(n.text, 300);
    if (!id || !text) continue;
    out.push({ id, at, user: clampStr(n.user, 120), by: clampStr(n.by, 120), kind: clampStr(n.kind, 30), initId: clampStr(n.initId, 64), projectId: clampStr(n.projectId, 64), postId: clampStr(n.postId, 64), commentId: clampStr(n.commentId, 64), text, read: n.read === true, emailed: n.emailed === true });
  }
  return out;
}
export function sanitizeChangeLog(list, max = 500) {
  const out = []; if (!Array.isArray(list)) return out;
  for (const c of list) {
    if (out.length >= max) break;
    if (!c || typeof c !== 'object' || Array.isArray(c)) continue;
    const id = (typeof c.id === 'number' && Number.isFinite(c.id)) ? String(c.id) : clampStr(c.id, 80); const at = clampStr(c.at, 40); const action = clampStr(c.action, 60);
    if (!at || !action) continue;
    out.push({ id, at, user: clampStr(c.user, 120), userRole: clampStr(c.userRole, 80), action, entity: clampStr(c.entity, 40), entityId: clampStr(c.entityId, 64), entityName: clampStr(c.entityName, 160), detail: clampStr(c.detail, 600) });
  }
  return out;
}
export function sanitizePlans(raw, maxKeys = 400) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for (const k of Object.keys(raw)) {
    if (n++ >= maxKeys) break;
    const v = raw[k];
    if (!safeKey(k) || !v || typeof v !== 'object' || Array.isArray(v)) continue;
    const plan = { what: clampStr(v.what, 2000), owner: clampStr(v.owner, 120), when: dateStr(v.when), escalate: v.escalate === true, ask: clampStr(v.ask, 1000) };
    if (v.askTo === 'unknown') plan.askTo = 'unknown'; else if (typeof v.askTo === 'string' && v.askTo.trim()) plan.askTo = clampStr(v.askTo, 120);
    if (v.decision && typeof v.decision === 'object' && !Array.isArray(v.decision)) {
      const d = v.decision;
      plan.decision = {
        choice: ['approve', 'decline', 'more_info'].includes(d.choice) ? d.choice : '',
        label: clampStr(d.label, 40), assignee: clampStr(d.assignee, 120), assigneeRole: clampStr(d.assigneeRole, 120),
        assigneeEmail: clampStr(d.assigneeEmail, 160), decidedBy: clampStr(d.decidedBy, 60), decidedAt: dateStr(d.decidedAt), ask: clampStr(d.ask, 1000),
      };
      if (!plan.decision.choice) delete plan.decision;
    }
    out[k] = plan;
  }
  return out;
}
export function sanitizePosts(list, max = 500) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const raw of list.slice(0, max)) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const id = clampStr(raw.id, 64); if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) continue;
    const changes = Array.isArray(raw.changes) ? raw.changes.slice(0, 12).map(c => c && typeof c === 'object' ? { type: clampStr(c.type, 20) || 'status', summary: clampStr(c.summary, 600) } : null).filter(Boolean) : [];
    const p = {
      id, initId: clampStr(raw.initId, 64), projectId: clampStr(raw.projectId, 64) || null,
      level: ['initiative', 'project', 'scope'].includes(raw.level) ? raw.level : 'initiative',
      kind: ['rollup', 'update'].includes(raw.kind) ? raw.kind : '', type: clampStr(raw.type, 20) || 'update',
      scopeName: clampStr(raw.scopeName, 80), changes, summary: clampStr(raw.summary, 600), narrative: clampStr(raw.narrative, 4000),
      note: clampStr(raw.note, 600), text: clampStr(raw.text, 600), actor: clampStr(raw.actor, 120), actorRole: clampStr(raw.actorRole, 120),
      actorLevel: clampStr(raw.actorLevel, 20), at: dateStr(raw.at) || dateStr(raw.at || '') || '', visibility: ['workspace', 'team', 'exec'].includes(raw.visibility) ? raw.visibility : 'workspace',
      tags: Array.isArray(raw.tags) ? raw.tags.filter(t => typeof t === 'string' && t.length <= 80).slice(0, 20) : [],
      rolls: Array.isArray(raw.rolls) ? raw.rolls.filter(r => typeof r === 'string' && r.length <= 64).slice(0, 30) : [],
      editedAt: raw.editedAt ? (dateStr(raw.editedAt) || clampStr(raw.editedAt, 30)) : undefined,
    };
    if (raw.at && !p.at) p.at = clampStr(raw.at, 30);
    if (p.projectId) p.projectId = p.projectId || null;
    out.push(p);
  }
  return out;
}
export function sanitizeComments(list, max = 2000) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const raw of list.slice(0, max)) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const id = clampStr(raw.id, 64); const postId = clampStr(raw.postId, 64);
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !postId) continue;
    out.push({ id, postId, actor: clampStr(raw.actor, 120), actorRole: clampStr(raw.actorRole, 120), text: clampStr(raw.text, 1000), at: dateStr(raw.at) || clampStr(raw.at, 30) });
  }
  return out;
}


// ---------- permission-based roles (shared by the browser and the API server) ----------
export const PERMISSIONS = {
  'brief.view': 'Open the Exec brief (shared executive view)',
  'portfolio.view': 'View portfolio, value, decisions and feed',
  'kudos.add': 'Add Kudos wins to initiatives',
  'directory.view': 'Open the Directory (when enabled for the workspace)',
  'update.post': 'Post updates on initiatives they work on',
  'update.postScope': 'Compose portfolio roll-ups (all-Sales style updates)',
  'update.editOwn': 'Edit or delete their own posts',
  'update.editAny': 'Edit or delete any post (moderation)',
  'comment.create': 'Comment on visible posts',
  'comment.deleteOwn': 'Delete their own comments',
  'comment.deleteAny': 'Delete any comment',
  'ask.answer': 'Answer decision asks routed to them',
  'ask.route': 'Route a decision with no owner (or re-route one) to the person who can decide',
  'initiative.editOwn': 'Edit initiatives and plans they own',
  'initiative.editAny': 'Edit any initiative or recovery plan',
  'blocker.resolveOwn': 'Mark blockers they own as unblocked',
  'blocker.resolveAny': 'Resolve any blocker',
  'settings.admin': 'Admin-only controls (IT-owned): roles, directory sync/import and workspace data reset/restore/import',
  'settings.manage': 'Change workspace settings, measures, structure, rules and brand',
  'people.manage': 'Edit people, roles and directory sync',
  'audit.view': 'View the audit log',
  'data.manage': 'Archive/restore, export/import and reset demo data',
};
export const ROLE_DEFS = {
  creator: { label: 'Creator', description: 'Workspace owner: every Admin power, plus the only role that can grant or change the Creator role itself. Keeps the workspace recoverable.', perms: Object.keys(PERMISSIONS) },
  admin: { label: 'Admin', description: 'IT system administrator: sees and edits everything, including the IT-owned controls (role and people management, directory sync/import and data reset/restore/import).', perms: Object.keys(PERMISSIONS) },
  subadmin: { label: 'Sub Admin', description: 'PMO sub-administrator: can do everything an Admin can except IT-owned controls (roles and people management, directory sync/import and data reset/restore/import). Edits every initiative, plan and post, manages workspace settings and brand, sees all history and audit.', perms: Object.keys(PERMISSIONS).filter(p => !['settings.admin', 'people.manage', 'data.manage'].includes(p)) },
  pmo: { label: 'PMO', description: 'All seeing, not all editing: sees the brief, portfolio, directory, change history and audit log, routes unowned decisions and comments. Edits only initiatives or projects they own, manage or are granted edit on.', perms: ['brief.view', 'portfolio.view', 'directory.view', 'audit.view', 'ask.route', 'kudos.add', 'comment.create', 'comment.deleteOwn'] },
  executive: { label: 'Executive', description: 'Shared Exec view, answers asks routed to them, routes unowned asks, posts portfolio roll-ups, nudges and comments on what they can see; edits initiatives they own or are granted.', perms: ['brief.view', 'portfolio.view', 'directory.view', 'update.post', 'update.postScope', 'update.editOwn', 'comment.create', 'comment.deleteOwn', 'ask.answer', 'ask.route', 'initiative.editOwn', 'kudos.add', 'blocker.resolveOwn'] },
  manager: { label: 'Manager / lead', description: 'Owners, project leads and directors: edit initiatives and projects they own or are granted, post updates on their work, comment and route decisions.', perms: ['portfolio.view', 'directory.view', 'update.post', 'update.editOwn', 'comment.create', 'comment.deleteOwn', 'ask.route', 'initiative.editOwn', 'kudos.add', 'blocker.resolveOwn'] },
  contributor: { label: 'Contributor', description: 'Team members: edit what they own or are granted, post updates on the initiatives they work on, comment, resolve their own blockers and say who decides a decision (or mark it unknown).', perms: ['portfolio.view', 'directory.view', 'update.post', 'update.editOwn', 'comment.create', 'comment.deleteOwn', 'ask.route', 'kudos.add', 'blocker.resolveOwn'] },
  viewer: { label: 'Viewer', description: 'Read-only: sees the portfolio and workspace posts; cannot post, comment, edit or change anything (even if named on an initiative).', perms: ['portfolio.view', 'directory.view'] },
};
export const ROLE_LIST = [
  { key: 'creator', label: ROLE_DEFS.creator.label }, { key: 'admin', label: ROLE_DEFS.admin.label }, { key: 'subadmin', label: ROLE_DEFS.subadmin.label }, { key: 'pmo', label: ROLE_DEFS.pmo.label }, { key: 'executive', label: ROLE_DEFS.executive.label },
  { key: 'manager', label: ROLE_DEFS.manager.label }, { key: 'contributor', label: ROLE_DEFS.contributor.label }, { key: 'viewer', label: ROLE_DEFS.viewer.label },
];
/** Default workspace role from the HR level/title (before any explicit override). PMO level defaults to PMO (all-seeing view); the PMO director / leads may be given Sub Admin explicitly. */
export function derivedRole(person) {
  if (!person) return 'contributor';
  if (person.level === 'pmo') return 'pmo';
  if (person.level === 'exec') return 'executive';
  if (person.level === 'manager') return 'manager';
  if (person.level === 'employee') return 'contributor';
  if (/chief|vice president|\bvp\b|president|C[EFOT]O|CEO|CFO|CTO|COO/i.test(person.title || '')) return 'executive';
  return 'contributor';
}
function own(obj, key) { return !!obj && typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key); }
export function roleOf(person) {
  if (!person) return 'contributor';
  const explicit = person.accessRole || person.role;
  if (explicit && own(ROLE_DEFS, explicit)) return explicit;
  return derivedRole(person);
}
export function permissionsFor(person) {
  const role = roleOf(person);
  const base = own(ROLE_DEFS, role) ? ROLE_DEFS[role].perms : [];
  const set = new Set(base);
  if (Array.isArray(person && person.grants)) person.grants.forEach(p => { if (own(PERMISSIONS, p)) set.add(p); });
  if (Array.isArray(person && person.denies)) person.denies.forEach(p => set.delete(p));
  return set;
}
export function hasPerm(person, perm) { return permissionsFor(person).has(perm); }
export function permissionsList(person) { return [...permissionsFor(person)]; }

/** Everyone can open the Brief. Leaders/Admin/PMO see the whole portfolio; others see initiatives they own, edit, follow or share a department/portfolio with. */
export function briefScopeFor(data, user, config, follows) {
  const u = user || null; const allInits = ((data && data.initiatives) || []).filter(i => !i.archived);
  const role = u ? roleOf(u) : '';
  const who = (config && config.execViewWho) || 'pmo';
  let all = false;
  if (!u || u.guest) all = who === 'all';
  else if (role === 'admin' || role === 'subadmin') all = true;
  else if (who === 'all') all = true;
  else if (role === 'executive') all = true;
  else if (role === 'pmo' && who !== 'exec') all = true;
  if (all) return { all: true, initiatives: allInits };
  if (!u || !u.name) return { all: false, initiatives: [] };
  const name = u.name; const fset = new Set(Array.isArray(follows) ? follows : []);
  const dept = String(u.department || '').trim().toLowerCase();
  const visible = allInits.filter(i => {
    if (i.owner === name || i.sponsor === name || i.pgm === name || i.pm === name || i.updateDelegate === name || (i.poc && i.poc.name === name)) return true;
    if ((i.editors || []).includes(name)) return true;
    if ((i.projects || []).some(p => p.lead === name || (p.editors || []).includes(name) || (p.tasks || []).some(t => t.owner === name || t.assignee === name))) return true;
    if ((i.blockers || []).some(b => b.owner === name)) return true;
    if (fset.has(i.id)) return true;
    if (dept) { const scopes = [i.group, i.area, ...(i.domains || []), ...(i.portfolios || [])].filter(Boolean).map(x => String(x).toLowerCase()); if (scopes.includes(dept)) return true; }
    return false;
  });
  return { all: false, initiatives: visible };
}

// ---------- ownership & edit rights: owners edit their things and grant edit to others; admin edits everything ----------
function nameOfUser(user) { return user && !user.guest ? (user.name || '') : ''; }
export function ownsInitiative(init, user) {
  const n = nameOfUser(user); if (!init || !n) return false;
  if (init.owner === n || init.pgm === n) return true;
  return Array.isArray(init.editors) && init.editors.includes(n);
}
export function ownsProject(init, project, user) {
  const n = nameOfUser(user); if (!project || !n) return false;
  if (ownsInitiative(init, user)) return true;
  if (project.lead === n) return true;
  return Array.isArray(project.editors) && project.editors.includes(n);
}
/** Owns or works on the initiative: owner, program manager, granted editor, delegate, POC, project lead/editor, open blocker owner. */
export function worksOnInitiative(init, user) {
  const n = nameOfUser(user); if (!init || !n) return false;
  if (ownsInitiative(init, user)) return true;
  if (init.updateDelegate === n) return true;
  if (init.poc && init.poc.name === n) return true;
  if ((init.projects || []).some(p => p.lead === n || (Array.isArray(p.editors) && p.editors.includes(n)))) return true;
  if ((init.blockers || []).some(b => !b.resolvedOn && b.owner === n)) return true;
  return false;
}
export function canEditInitiative(init, user) {
  if (!init || !user || user.guest) return false;
  const r = roleOf(user);
  if (r === 'admin' || r === 'subadmin') return true;
  if (r === 'viewer') return false;
  return ownsInitiative(init, user);
}
export function canEditProject(init, project, user) {
  if (!init || !project || !user || user.guest) return false;
  const r = roleOf(user);
  if (r === 'admin' || r === 'subadmin') return true;
  if (r === 'viewer') return false;
  return ownsProject(init, project, user);
}
export function canGrantEdit(init, user) {
  if (!init || !user || user.guest) return false;
  const r = roleOf(user);
  if (r === 'admin' || r === 'subadmin') return true;
  if (r === 'viewer') return false;
  return init.owner === user.name || init.pgm === user.name;
}
export function canGrantProjectEdit(init, project, user) {
  if (!init || !project || !user || user.guest) return false;
  if (canGrantEdit(init, user)) return true;
  if (roleOf(user) === 'viewer') return false;
  return project.lead === user.name;
}

// ---------- workspace settings, brand & user preferences (shared by client cache and server storage) ----------
export const DEFAULT_WORKSPACE_CONFIG = { completed: false, workspace: 'Halden Supply Group', flavors: { OKR: true, KPI: true, '$': true, tasks: true }, lenses: { segment: true, region: true, theme: true, program: true }, rules: { R1: true, R2: true, R3: true, R4: true, R5: true }, pace: { ahead: 1.06, behind: 0.90, critical: 0.75 }, execViewWho: 'pmo', everythingFeed: 'all', applauseWho: 'all', whoCanPost: 'owners', directoryWho: 'pmo', dirSync: null, useTitles: true };
export const DEFAULT_BRAND_SETTINGS = { preset: 'Morning Ledger', wordmark: 'Helm', paper: '#F3EFE6', card: '#FCFAF5', ink: '#0D1A2B', accent: '#2749F5', good: '#0C7A5B', caution: '#F2A93B', cautionText: '#8A5300', bad: '#C93A2B', display: 'Archivo', ui: 'Public Sans' };
export const DEFAULT_USER_PREFS = { feedDefault: 'mine', landing: 'auto', density: 'comfortable', motion: 'full', digest: true, notifyWaiting: true, weekStart: 'mon', showApplauds: true, directoryVisible: true, showEmail: true, emailNotifications: true, emailKinds: { mention: true, comment: true, tag: true, access: true, digest: true } };
export function sanitizeWorkspaceConfig(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const bool = (v, d) => typeof v === 'boolean' ? v : d;
  const num = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const str = (v, d, max) => typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : d;
  const oneOf = (v, list, d) => list.includes(v) ? v : d;
  const fl = s.flavors && typeof s.flavors === 'object' && !Array.isArray(s.flavors) ? s.flavors : {};
  const ln = s.lenses && typeof s.lenses === 'object' && !Array.isArray(s.lenses) ? s.lenses : {};
  const rl = s.rules && typeof s.rules === 'object' && !Array.isArray(s.rules) ? s.rules : {};
  const pc = s.pace && typeof s.pace === 'object' && !Array.isArray(s.pace) ? s.pace : {};
  const behind = num(pc.behind, 0.90, 0.5, 0.995);
  return {
    completed: s.completed === true, workspace: str(s.workspace, 'Halden Supply Group', 60),
    flavors: { OKR: bool(fl.OKR, true), KPI: bool(fl.KPI, true), '$': bool(fl['$'], true), tasks: bool(fl.tasks, true) },
    lenses: { segment: bool(ln.segment, true), region: bool(ln.region, true), theme: bool(ln.theme, true), program: bool(ln.program, true) },
    rules: { R1: bool(rl.R1, true), R2: bool(rl.R2, true), R3: bool(rl.R3, true), R4: bool(rl.R4, true), R5: bool(rl.R5, true) },
    pace: { ahead: num(pc.ahead, 1.06, 1.001, 1.5), behind, critical: Math.min(num(pc.critical, 0.75, 0.2, 0.98), behind - 0.01) },
    execViewWho: oneOf(s.execViewWho, ['pmo', 'exec', 'all'], 'pmo'), everythingFeed: oneOf(s.everythingFeed, ['all', 'leaders'], 'all'),
    applauseWho: oneOf(s.applauseWho, ['all', 'exec'], 'all'), whoCanPost: oneOf(s.whoCanPost, ['owners', 'team', 'all'], 'owners'),
    directoryWho: oneOf(s.directoryWho, ['pmo', 'all'], 'pmo'), useTitles: bool(s.useTitles, true),
    dirSync: s.dirSync && typeof s.dirSync === 'object' && !Array.isArray(s.dirSync) ? { source: str(s.dirSync.source, 'Directory', 60), at: str(s.dirSync.at, '', 60), count: Math.max(0, Math.floor(num(s.dirSync.count, 0, 0, 100000))) } : null,
  };
}
export function sanitizeBrandSettings(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const d = DEFAULT_BRAND_SETTINGS; const out = { ...d };
  const hex = /^#[0-9a-fA-F]{3,8}$/;
  for (const k of ['paper', 'card', 'ink', 'accent', 'good', 'caution', 'cautionText', 'bad']) if (typeof s[k] === 'string' && hex.test(s[k])) out[k] = s[k];
  for (const k of ['preset', 'wordmark', 'display', 'ui']) if (typeof s[k] === 'string' && s[k].trim()) out[k] = s[k].trim().slice(0, 60);
  return out;
}
export function sanitizeUserPrefs(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const d = DEFAULT_USER_PREFS; const out = { ...d };
  for (const [k, list] of Object.entries({ feedDefault: ['mine', 'following', 'all'], landing: ['auto', 'feed', 'brief', 'portfolio', 'value'], density: ['comfortable', 'compact'], motion: ['full', 'reduced'], weekStart: ['mon', 'sun'] })) if (list.includes(s[k])) out[k] = s[k];
  for (const k of ['digest', 'notifyWaiting', 'showApplauds', 'directoryVisible', 'showEmail', 'emailNotifications']) if (typeof s[k] === 'boolean') out[k] = s[k];
  const ek = s.emailKinds && typeof s.emailKinds === 'object' && !Array.isArray(s.emailKinds) ? s.emailKinds : {};
  out.emailKinds = { mention: ek.mention !== false, comment: ek.comment !== false, tag: ek.tag !== false, access: ek.access !== false, digest: ek.digest !== false };
  return out;
}

/** Names mentioned with @ in text: full names always, or a first name when it is unique in the directory. */
export function mentionedNames(text, people) {
  const t = String(text || ''); if (!t.includes('@')) return [];
  const dir = Array.isArray(people) ? people : [];
  const names = dir.map(p => String(p && p.name || '')).filter(Boolean);
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lower = t.toLowerCase(); const out = new Set();
  for (const name of names.slice().sort((a, b) => b.length - a.length)) {
    if (new RegExp('@' + escRe(name.toLowerCase()) + '(?![a-z0-9])', 'i').test(lower)) out.add(name);
  }
  const firstCount = new Map(); for (const name of names) { const f = name.split(/\s+/)[0].toLowerCase(); firstCount.set(f, (firstCount.get(f) || 0) + 1); }
  for (const name of names) {
    if (out.has(name)) continue;
    const f = name.split(/\s+/)[0].toLowerCase();
    if (firstCount.get(f) === 1 && new RegExp('@' + escRe(f) + '(?![a-z0-9])', 'i').test(lower)) out.add(name);
  }
  return [...out];
}
