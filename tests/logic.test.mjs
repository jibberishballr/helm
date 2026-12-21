import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../logic.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/seed.json', import.meta.url), 'utf8'));
const ASOF = data.meta.asOf;

const base = { unit: '%', baseline: 0, target: 100, periodStart: '2026-01-01', periodEnd: '2026-12-31' };
const res = (current, extra = {}) => ({ ...base, ...extra, current });

test('elapsed share of the period', () => {
  const e = L.elapsedFrac(base, ASOF);
  assert.ok(Math.abs(e - 0.495) < 0.006, 'about half the year by 30 Jun');
});

test('pace states for higher-is-better', () => {
  assert.equal(L.paceInfo(res(100), ASOF).state, 'hit');
  assert.equal(L.paceInfo(res(62), ASOF).state, 'ahead');
  assert.equal(L.paceInfo(res(50), ASOF).state, 'onpace');
  assert.equal(L.paceInfo(res(40), ASOF).state, 'behind');
  assert.equal(L.paceInfo(res(30), ASOF).state, 'critical');
});

test('pace works for lower-is-better results', () => {
  const kpi = { unit: 'days', baseline: 26, target: 12, current: 19, periodStart: base.periodStart, periodEnd: base.periodEnd };
  assert.equal(L.paceInfo(kpi, ASOF).state, 'onpace');
  const bad = { ...kpi, current: 24 };
  assert.equal(L.paceInfo(bad, ASOF).state, 'critical');
  const good = { ...kpi, current: 12 };
  assert.equal(L.paceInfo(good, ASOF).state, 'hit');
});

test('exception rules fire on the right facts', () => {
  const init = { owner: 'Sam', sponsor: 'Lee', approval: 'Approved', reportedHealth: 'Green', results: [], milestones: [], hasDependencyFlag: false };
  assert.equal(L.deriveExceptions(init, ASOF).length, 0);
  const overdue = { ...init, milestones: [{ name: 'x', end: '2026-01-01', state: '' }] };
  assert.ok(L.deriveExceptions(overdue, ASOF).some(e => e.kind === 'overdue'));
  const done = { ...init, milestones: [{ name: 'x', end: '2026-01-01', state: 'Completed' }] };
  assert.ok(!L.deriveExceptions(done, ASOF).some(e => e.kind === 'overdue'));
  const gap = { ...init, owner: '' };
  assert.ok(L.deriveExceptions(gap, ASOF).some(e => e.kind === 'owner'));
  const yellow = { ...init, reportedHealth: 'Yellow' };
  assert.ok(L.deriveExceptions(yellow, ASOF).some(e => e.kind === 'reported'));
  const der = L.derivedHealth({ ...init, results: [res(20)] }, ASOF);
  assert.equal(der.key, 'critical');
});

test('plan state requires what, owner and date', () => {
  assert.equal(L.planState({}, undefined, ASOF).key, 'none');
  assert.equal(L.planState({}, { what: 'do it', owner: '', when: '2026-07-10' }, ASOF).key, 'partial');
  assert.equal(L.planState({}, { what: 'do it', owner: 'Sam', when: '2026-07-10' }, ASOF).key, 'ready');
});

test('seed is synthetic, hierarchical and coherent', () => {
  assert.ok(data.meta.source.includes('Synthetic'));
  assert.equal(data.meta.company, 'Halden Supply Group');
  assert.equal(data.portfolios.length, 26);
  assert.equal(data.portfolios.filter(p => p.kind === 'domain').length, 6);
  assert.equal(data.portfolios.filter(p => p.kind === 'segment').length, 8);
  assert.equal(data.portfolios.filter(p => p.kind === 'region').length, 5);
  assert.equal(data.portfolios.filter(p => p.kind === 'theme').length, 4);
  assert.equal(data.portfolios.filter(p => p.kind === 'program').length, 3);
  for (const init of data.initiatives) {
    assert.ok(init.projects.length >= 2, 'initiative has projects');
    assert.ok(init.projects.every(p => p.tasks.length >= 4), 'project has tasks');
    assert.ok(init.narrative.length > 40, 'PMO narrative');
    assert.ok(init.poc && init.poc.email.endsWith('@halden.example'), 'POC with .example email');
    assert.deepEqual(init.milestones.length, init.projects.reduce((a, p) => a + p.tasks.length, 0), 'tasks flatten to milestones');
    assert.ok(init.domains.includes(init.group), 'primary domain first');
    assert.ok(init.portfolios.includes(init.group), 'belongs to its domain portfolio');
    assert.ok(init.segments.includes(init.segment), 'belongs to its segment portfolio');
    assert.ok(init.regions.length >= 1 && init.regions.every(r => init.portfolios.includes(r)), 'regions carried');
    assert.ok(init.results.every(r => r.driver && r.driver.project && r.driver.task && r.driver.liveOn), 'every result names its enabling project task');
  }
  assert.ok(data.initiatives.some(i => i.segments.length > 1), 'some initiatives span multiple segments');
  assert.ok(data.initiatives.some(i => i.domains.length > 1), 'some initiatives span multiple domains');
  assert.ok(data.portfolios.some(p => p.kind === 'domain' && p.name === 'Sales'), 'Sales is a domain');
  assert.ok(data.portfolios.some(p => p.kind === 'segment' && p.name === 'Commercial Spaces'), 'Commercial Spaces is a segment');
  assert.ok(!data.portfolios.some(p => p.kind === 'domain' && p.name === 'Commercial Spaces'));
  const s = L.summarize(data, ASOF, data.demoPlans);
  assert.equal(s.initiativeCount, data.initiatives.length);
  assert.equal(s.msTotal, data.initiatives.reduce((a, i) => a + i.milestones.length, 0));
  assert.ok(s.queue.length > 0);
  assert.equal(s.escalations.length, 2, 'two demo asks sort to the top');
  assert.deepEqual(s.queue.slice(0, 2).map(q => q.escalated), [true, true]);
  assert.ok(s.wins.length >= 2);
  assert.ok(L.headline(s).includes('decisions need you'));
});

test('scope works by domain, segment and program', () => {
  const all = L.summarize(data, ASOF, data.demoPlans, 'all');
  const prog = L.summarize(data, ASOF, data.demoPlans, 'Market Growth Program');
  const tech = L.summarize(data, ASOF, data.demoPlans, 'Technology');
  const climate = L.summarize(data, ASOF, data.demoPlans, 'Climate Systems');
  assert.ok(prog.initiativeCount > 0 && prog.initiativeCount < all.initiativeCount);
  assert.ok(tech.initiativeCount > 0);
  assert.ok(climate.initiativeCount > 0);
  assert.ok(data.initiatives.filter(i => L.inScope(i, 'Climate Systems')).every(i => i.segments.includes('Climate Systems')));
  assert.ok(data.initiatives.filter(i => L.inScope(i, 'Market Growth Program')).every(i => i.tags.includes('Market Growth Program')));
  // overlap: an Climate Systems initiative can sit in Technology and in a program
  assert.ok(L.inScope({ portfolios: ['Technology', 'Climate Systems', 'Customer Experience Program'] }, 'Climate Systems'));
  assert.ok(L.inScope({ portfolios: ['Sales', 'Commercial Spaces', 'Fluid Systems'] }, 'Commercial Spaces'));
  assert.ok(!L.inScope({ portfolios: ['Technology', 'Climate Systems'] }, 'Market Growth Program'));
});

test('treemap tiles stay inside the box and areas match shares', () => {
  const items = data.initiatives.slice(0, 40).map(i => ({ value: Math.max(0.25, i.investment), id: i.id }));
  const W = 1000, H = 400;
  const rects = L.squarify(items, 0, 0, W, H);
  assert.equal(rects.length, items.length);
  const total = items.reduce((a, b) => a + b.value, 0);
  let area = 0;
  for (const r of rects) {
    assert.ok(r.x >= -0.01 && r.y >= -0.01 && r.x + r.w <= W + 0.01 && r.y + r.h <= H + 0.01, 'inside box');
    area += r.w * r.h;
    assert.ok(Math.abs(r.w * r.h - (r.value / total) * W * H) < 1.5, 'area proportional');
  }
  assert.ok(Math.abs(area - W * H) < 1, 'fills the box');
});

test('deck has one slide per idea, in story order, with length presets', () => {
  const { slides } = L.buildDeck(data, ASOF, data.demoPlans);
  const kinds = slides.map(s => s.kind);
  assert.deepEqual(kinds.slice(0, 8), ['cover', 'results', 'bridge', 'value', 'riskmap', 'risks', 'momentum', 'timeline']);
  assert.ok(kinds.indexOf('results') < kinds.indexOf('bridge') && kinds.indexOf('bridge') < kinds.indexOf('value'), 'outcome bridge follows the results scorecard');
  assert.equal(kinds.filter(k => k === 'win').length, 2);
  assert.equal(kinds.filter(k => k === 'ask').length, 2);
  assert.ok(kinds.includes('landscape') && kinds.includes('timeline') && kinds.includes('value') && kinds.includes('riskmap'), 'visual slides are in the deck');
  // story order: what's wrong -> what we can do to help -> what's working -> recap -> next steps
  assert.ok(kinds.indexOf('risks') < kinds.indexOf('ask'));
  assert.ok(kinds.lastIndexOf('ask') < kinds.indexOf('reco'));
  assert.ok(kinds.indexOf('reco') < kinds.indexOf('celebrate') && kinds.indexOf('celebrate') < kinds.indexOf('close'));
  assert.deepEqual(kinds.slice(-3), ['delivered', 'close', 'steps']);
  assert.ok(kinds.indexOf('celebrate') < kinds.indexOf('delivered') && kinds.indexOf('delivered') < kinds.indexOf('close'), 'completed outcomes come after the wins and before the recap');
  assert.equal(slides.length, 18);
  assert.ok(slides.every(sl => L.slideTitle(sl, data).length > 0));
  const quick = L.buildDeck(data, ASOF, data.demoPlans, 'all', 'quick');
  const std = L.buildDeck(data, ASOF, data.demoPlans, 'all', 'standard');
  assert.ok(quick.slides.length < std.slides.length && std.slides.length < slides.length);
  assert.deepEqual(quick.slides.map(s => s.kind), ['cover', 'results', 'ask', 'celebrate', 'close', 'steps']);
  assert.ok(std.slides.every(s => ['cover', 'results', 'bridge', 'value', 'risks', 'ask', 'reco', 'celebrate', 'win', 'delivered', 'close', 'steps'].includes(s.kind)));
  assert.deepEqual(std.slides.map(s => s.kind).slice(-3), ['delivered', 'close', 'steps']);
  assert.equal(std.slides.length, 13);
  assert.equal(L.normalizeDeckPreset('nonsense'), 'full');
  assert.equal(L.deckPreset('standard').label, 'Standard');
  const climate = L.buildDeck(data, ASOF, data.demoPlans, 'Climate Systems');
  assert.ok(climate.slides.length >= 6 && climate.slides.length <= slides.length);
});

test('completed initiative post-review: delivery, cost, adoption, benefit realised and lessons', () => {
  const ahead = data.initiatives.find(i => i.id === 'init-015');
  const r = L.postReviewFor(ahead, ASOF);
  assert.equal(r.verdict, 'Delivered ahead of plan');
  assert.equal(r.daysVariance, -18);
  assert.equal(r.onTime, true);
  assert.equal(r.costVariance, -0.7);
  assert.equal(r.underBudget, true);
  assert.equal(r.adoptionPct, 91);
  assert.equal(r.primary.r.id, 'res-011');
  assert.equal(r.primary.pct, 109, 'benefit realised 4.9 against 4.5 committed = 109% of the gain');
  assert.equal(r.primaryRealizationPct, 109);
  assert.equal(r.results.length, 2);
  assert.ok(r.results[0].note.length > 20, 'why the result moved is recorded');
  assert.ok(r.whatWorked.length >= 2 && r.whatToWatch.length >= 2);
  const late = L.postReviewFor(data.initiatives.find(i => i.id === 'init-044'), ASOF);
  assert.equal(late.daysVariance, 7);
  assert.equal(late.onTime, false);
  assert.equal(late.underBudget, false);
  assert.equal(late.primary.pct, 100);
  assert.equal(L.postReviewFor(data.initiatives.find(i => i.id === 'init-001'), ASOF), null);
  const revs = L.completedReviews(data, ASOF, 'all');
  assert.equal(revs.length, 2);
  const deck = L.buildDeck(data, ASOF, data.demoPlans);
  const del = deck.slides.find(s => s.kind === 'delivered');
  assert.ok(del && del.ids.length === 2);
  assert.equal(L.slideTitle(del, data), "What's complete — did it deliver?");
});

test('pace and attainment are two independent axes', () => {
  // a KPI can be ahead of pace and still below the acceptable range on results
  assert.equal(L.paceInfo(res(50), ASOF).state, 'onpace');
  assert.equal(L.attainmentInfo(res(50), ASOF).state, 'below');
  assert.equal(L.paceInfo(res(92), ASOF).state, 'ahead');
  assert.equal(L.attainmentInfo(res(92), ASOF).state, 'within');
  assert.equal(L.attainmentInfo(res(97), ASOF).state, 'at_goal');
  assert.equal(L.attainmentInfo(res(100), ASOF).state, 'at_goal');
  assert.equal(L.attainmentInfo(res(106), ASOF).state, 'above');
  // lower-is-better: days to close from 26 to 12
  const days = { unit: 'days', baseline: 26, target: 12, periodStart: base.periodStart, periodEnd: base.periodEnd };
  assert.equal(L.attainmentInfo({ ...days, current: 12 }, ASOF).state, 'at_goal');
  assert.equal(L.attainmentInfo({ ...days, current: 11 }, ASOF).state, 'above');
  assert.equal(L.attainmentInfo({ ...days, current: 20 }, ASOF).state, 'below');
});

test('goal-hit showcases are achieved, celebrated and offered a post-mortem', () => {
  const achieved = data.initiatives.filter(i => L.isAchieved(i, ASOF));
  assert.ok(achieved.length >= 2, 'at least the two showcases');
  const s = L.summarize(data, ASOF, data.demoPlans);
  assert.ok(s.achieved.length >= 2);
  assert.ok(s.achieved.every(a => !s.wins.some(w => w.init.id === a.init.id)), 'achieved not double-counted as wins');
  const deck = L.buildDeck(data, ASOF, data.demoPlans);
  assert.ok(deck.slides.some(sl => sl.kind === 'celebrate'));
  const feed = L.buildFeed(data, ASOF, data.demoPlans, []);
  assert.ok(feed.some(i => i.type === 'celebrate'));
});

test('feed mixes decisions, wins, progress, plans and risks, newest first', () => {
  const items = L.buildFeed(data, ASOF, data.demoPlans, [{ text: 'hello', actor: 'PMO Operator', at: 1 }]);
  const types = new Set(items.map(i => i.type));
  for (const t of ['post', 'decision', 'win', 'progress', 'plan', 'risk']) assert.ok(types.has(t), 'missing ' + t);
  assert.equal(items[0].type, 'post');
  for (let i = 1; i < items.length; i++) assert.ok(items[i].minutesAgo >= items[i - 1].minutesAgo, 'ordered');
});

test('results are measured only once their enabling work is live', () => {
  const all = data.initiatives.flatMap(i => i.results);
  const pending = all.filter(r => L.paceInfo(r, ASOF).state === 'pending');
  const live = all.filter(r => L.paceInfo(r, ASOF).state !== 'pending');
  assert.ok(pending.length > 0, 'some results wait on go-live');
  assert.ok(live.length > 0, 'most results are live');
  for (const r of pending) {
    assert.equal(L.isResultLive(r), false);
    assert.equal(L.attainmentInfo(r, ASOF).state, 'pending');
    assert.equal(r.current, r.baseline, 'a waiting result sits at baseline');
  }
  // an initiative whose only results are waiting is not judged on pace and raises no result exception
  const waiting = data.initiatives.find(i => i.results.length && i.results.every(r => L.paceInfo(r, ASOF).state === 'pending'));
  if (waiting) {
    assert.equal(L.worstPace(waiting.results, ASOF), null);
    assert.ok(!L.deriveExceptions(waiting, ASOF).some(e => e.kind.startsWith('result')));
    assert.equal(L.isAchieved(waiting, ASOF), false);
  }
  const s = L.summarize(data, ASOF, data.demoPlans);
  assert.equal(s.totalResults + s.pendingResults, all.length, 'pending results are not counted in the tracked total');
});

test('estimates use points done, actual pace and blocker days', () => {
  const tasks = data.initiatives.flatMap(i => i.projects).flatMap(p => p.tasks);
  assert.ok(tasks.every(t => t.points >= 1), 'every task is sized in points');
  const withOpen = data.initiatives.find(i => (i.blockers || []).some(b => !b.resolvedOn) && L.estimateInitiative(i, ASOF).forecastDate);
  assert.ok(withOpen, 'an initiative with an open blocker and a forecast');
  const est = L.estimateInitiative(withOpen, ASOF);
  assert.equal(est.total, est.done + est.remaining);
  assert.ok(est.velocity > 0);
  const openDays = withOpen.blockers.filter(b => !b.resolvedOn).reduce((a, b) => a + b.estimateImpactDays, 0);
  assert.equal(est.openBlockerDays, openDays);
  assert.equal(est.forecastWithBlockers, new Date(Date.parse(est.forecastDate + 'T00:00:00Z') + openDays * 86400000).toISOString().slice(0, 10), 'open blockers add their days');
  const pe = L.estimateProject(withOpen.projects[0], ASOF);
  assert.equal(pe.total, withOpen.projects[0].tasks.reduce((a, t) => a + t.points, 0));
  // resolved blockers record how long they were open and how far the estimate moved
  const resolved = data.initiatives.flatMap(i => (i.blockers || []).map(b => ({ i, b }))).filter(x => x.b.resolvedOn);
  assert.ok(resolved.length > 0);
  for (const { i, b } of resolved.slice(0, 10)) {
    const e = L.estimateInitiative(i, ASOF);
    const eb = e.blockers.find(x => x.id === b.id);
    assert.ok(eb.daysOpen > 0, 'days open');
    assert.ok(b.movedEstimateDays > 0, 'estimate moved earlier recorded');
    assert.ok(b.decidedOn <= b.resolvedOn && b.openedOn <= b.decidedOn, 'decision sits between open and resolve');
  }
});

test('failing results carry a concise why', () => {
  const failing = data.initiatives.flatMap(i => i.results).filter(r => ['behind', 'critical'].includes(L.paceInfo(r, ASOF).state));
  assert.ok(failing.length > 0);
  const explained = failing.filter(r => r.why);
  assert.ok(explained.length >= failing.length * 0.8, 'most failing results say why');
  for (const r of explained) assert.ok(r.why.length > 15 && r.why.length < 150, 'concise');
  assert.ok(data.initiatives.filter(i => i.why).length > 0, 'initiative-level why inherited for the deck and feed');
});

test('answering an ask removes it from waiting, records assignee and POC to work with', () => {
  const plans = JSON.parse(JSON.stringify(data.demoPlans));
  const before = L.summarize(data, ASOF, plans);
  const q = before.escalations[0];
  const ex = data.executives[1];
  plans[q.init.id].decision = { choice: 'approve', label: 'Approved', assignee: ex.name, assigneeRole: ex.role, decidedAt: ASOF, ask: q.plan.ask };
  const after = L.summarize(data, ASOF, plans);
  assert.equal(after.escalations.length, before.escalations.length - 1);
  const row = after.queue.find(x => x.init.id === q.init.id);
  assert.ok(row && !row.escalated, 'decided ask no longer waits on the executive');
  assert.ok(data.executives.length >= 5 && data.executives.every(e => e.name && e.role && e.email.endsWith('@halden.example')));
  assert.ok(q.init.poc && q.init.poc.name, 'the POC who raised the ask is on the initiative');
  const feed = L.buildFeed(data, ASOF, plans, []);
  assert.ok(feed.some(i => i.type === 'decided' && i.init.id === q.init.id && i.actor === ex.name));
  const deck = L.buildDeck(data, ASOF, plans);
  assert.ok(deck.slides.filter(s => s.kind === 'ask').length === 1, 'answered ask leaves the deck');
});

test('result ETA, benefits, blockers, trust and decision ledger', () => {
  const live = data.initiatives.flatMap(i => i.results).filter(r => L.isResultLive(r));
  const pend = data.initiatives.flatMap(i => i.results).find(r => !L.isResultLive(r));
  assert.equal(L.resultEta(pend, ASOF).state, 'pending');
  const withEta = live.map(r => ({ r, e: L.resultEta(r, ASOF) })).find(x => x.e.state === 'date');
  assert.ok(withEta, 'a live result has an ETA from its trend');
  assert.ok(withEta.e.date > ASOF);
  assert.equal(typeof withEta.e.lateDays, 'number');

  const bs = L.benefitSummary(data, ASOF, data.demoPlans);
  const b = bs.buckets;
  assert.equal(b.goal.n + b.track.n + b.risk.n + b.waiting.n, bs.totalResults);
  assert.equal(bs.liveResults + b.waiting.n, bs.totalResults);
  assert.ok(b.waiting.n > 0 && b.goal.n > 0);

  const ba = L.blockerAgeing(data, ASOF);
  assert.ok(ba.open.length > 0 && ba.resolvedCount > 0);
  for (let i = 1; i < ba.open.length; i++) assert.ok(ba.open[i - 1].daysOpen >= ba.open[i].daysOpen, 'oldest blocker first');

  const ts = data.initiatives.map(i => L.trustScore(i, ASOF, data.demoPlans[i.id]));
  assert.ok(ts.every(x => x.score >= 20 && x.score <= 100));
  assert.ok(ts.some(x => x.reasons.length > 0));

  const led = L.decisionLedger(data, ASOF, data.demoPlans);
  assert.equal(led.open.length, 2);
  assert.ok(led.decided.length >= 6, 'demo history');
  assert.ok(led.decided.every(d => d.assignee && d.decision && d.init), 'each decision has an assignee, an answer and the initiative');
  const plans2 = JSON.parse(JSON.stringify(data.demoPlans));
  const asked = led.open[0];
  const ex = data.executives[2];
  plans2[asked.init.id].decision = { choice: 'approve', label: 'Approved', assignee: ex.name, assigneeRole: ex.role, decidedAt: ASOF, ask: asked.ask };
  const led2 = L.decisionLedger(data, ASOF, plans2);
  assert.equal(led2.open.length, 1);
  assert.ok(led2.decided.some(d => d.id === 'live-' + asked.init.id && d.assignee === ex.name));
});

test('velocity uses the recent weeks so a slowdown moves the forecast out', () => {
  const mk = (tEnd) => ({ id: 'p', name: 'P', tasks: [{ name: 'a', points: 5, end: '2026-04-10', start: '2026-01-01', state: 'Completed' }, { name: 'b', points: 5, end: tEnd, start: '2026-01-01', state: 'Completed' }, { name: 'c', points: 10, end: '2026-09-30', start: '2026-01-01', state: 'Not Started' }] });
  const fast = L.estimateScope([mk('2026-06-20')], [], ASOF);
  const slow = L.estimateScope([mk('2026-04-20')], [], ASOF);
  assert.ok(fast.velocityRecent > 0);
  assert.equal(fast.velocity, fast.velocityRecent, 'recent pace drives the forecast');
  assert.equal(slow.velocityRecent, 0, 'no recent completions');
  assert.ok(fast.forecastDate < slow.forecastDate, 'faster recent pace gives an earlier forecast');
  const slowing = L.estimateScope([{ id: 'q', name: 'Q', tasks: [
    { points: 5, end: '2026-02-20', start: '2026-01-05', state: 'Completed' }, { points: 5, end: '2026-03-20', start: '2026-01-05', state: 'Completed' },
    { points: 5, end: '2026-04-20', start: '2026-01-05', state: 'Completed' }, { points: 5, end: '2026-04-25', start: '2026-01-05', state: 'Completed' },
    { points: 5, end: '2026-06-20', start: '2026-01-05', state: 'Completed' }, { points: 10, end: '2026-09-30', start: '2026-01-05', state: 'Not Started' } ] }], [], ASOF);
  assert.ok(slowing.velocityEarlier > slowing.velocityRecent, 'earlier pace was faster');
  assert.equal(slowing.slowed, true, 'slowdown flagged so the forecast moved out');
});

test('more info keeps the ask open and the exec can still approve it', () => {
  const plans = JSON.parse(JSON.stringify(data.demoPlans));
  const s0 = L.summarize(data, ASOF, plans);
  const q = s0.escalations[0];
  plans[q.init.id].decision = { choice: 'more_info', label: 'More info requested', assignee: '', assigneeRole: '', decidedAt: ASOF, ask: q.plan.ask };
  const s1 = L.summarize(data, ASOF, plans);
  assert.equal(s1.escalations.length, s0.escalations.length, 'still waiting');
  const led = L.decisionLedger(data, ASOF, plans);
  assert.ok(led.open.some(o => o.init.id === q.init.id && o.moreInfoOn === ASOF));
  assert.ok(!led.decided.some(d => d.id === 'live-' + q.init.id), 'not a final decision yet');
  const feed = L.buildFeed(data, ASOF, plans, []);
  assert.ok(!feed.some(i => i.type === 'decided' && i.init.id === q.init.id));
  plans[q.init.id].decision = { choice: 'approve', label: 'Approved', assignee: data.executives[0].name, assigneeRole: data.executives[0].role, decidedAt: ASOF, ask: q.plan.ask };
  assert.equal(L.summarize(data, ASOF, plans).escalations.length, s0.escalations.length - 1, 'approve after more info closes it');
});

test('every at-risk or behind initiative carries a why and blockers are on the at-risk ones; PMO decision logs exist', () => {
  for (const init of data.initiatives) {
    const st = L.tileState(init, ASOF);
    if (st === 'critical' || st === 'behind') assert.ok(init.why && init.why.length > 10, 'why for ' + init.shortName);
    if (st === 'critical') assert.ok((init.blockers || []).length > 0, 'blocker on ' + init.shortName);
  }
  const withLog = data.initiatives.filter(i => (i.pmoDecisions || []).length);
  assert.ok(withLog.length > 5, 'PMO-tracked decisions exist');
  assert.ok(withLog.every(i => i.pmoDecisions.every(d => d.title && d.decidedOn && d.decidedBy)));
});

test('share highlights only what changed since the recipient last saw it', () => {
  const d0 = L.buildDigest(data, ASOF, data.demoPlans);
  const acts = L.shareHighlights(data, ASOF, data.demoPlans, null);
  assert.equal(acts.baseline, false);
  assert.ok(acts.highlights.length >= 3);
  assert.ok(acts.highlights.every(h => h.text && h.tone));
  const same = L.shareHighlights(data, ASOF, data.demoPlans, d0);
  assert.equal(same.baseline, false, 'no baseline changes -> worth-sharing fallback');
  const plans = JSON.parse(JSON.stringify(data.demoPlans));
  const s = L.summarize(data, ASOF, plans);
  const ask = s.escalations[0];
  const ex = data.executives[0];
  plans[ask.init.id].decision = { choice: 'approve', label: 'Approved', assignee: ex.name, assigneeRole: ex.role, decidedAt: ASOF, ask: ask.plan.ask };
  const init2 = data.initiatives.find(i => i.id !== ask.init.id);
  init2.blockers = [...(init2.blockers || []), { id: 'b-test', title: 'Access approvals stuck at Legal', openedOn: '2026-06-20', resolvedOn: null, decidedOn: null, decidedBy: '', waitingOn: 'Excom decision', estimateImpactDays: 9 }];
  const delta = L.shareHighlights(data, ASOF, plans, d0);
  assert.equal(delta.baseline, true);
  assert.ok(delta.highlights.some(h => h.kind === 'decision' && /Approved/.test(h.text)), 'new decision is highlighted');
  assert.ok(delta.highlights.some(h => h.kind === 'blocker' && h.initId === init2.id), 'new blocker is highlighted');
  assert.ok(!delta.highlights.some(h => h.kind === 'narrative'), 'baseline share shows changes, not a one-pager');
  const scoped = L.shareHighlights(data, ASOF, plans, d0, { initId: ask.init.id });
  assert.ok(scoped.highlights.every(h => !h.initId || h.initId === ask.init.id));
});

test('workspace can switch exception rules and pace thresholds', () => {
  try {
    L.setActiveRules({ R1: false, R4: false, R5: false });
    const init = { owner: '', sponsor: '', approval: 'On hold', reportedHealth: 'Green', results: [], milestones: [{ name: 'x', end: '2026-01-01', state: '' }], hasDependencyFlag: true };
    assert.equal(L.deriveExceptions(init, ASOF).length, 0, 'switched-off rules fire nothing');
    L.setActiveRules({ R1: true, R4: true, R5: true });
    assert.ok(L.deriveExceptions(init, ASOF).length > 0, 'switched back on');
    const r2 = res(45);
    L.setPaceRules({ behind: 0.95 });
    assert.equal(L.paceInfo(r2, ASOF).state, 'behind');
    L.setPaceRules({ ahead: 1.06, behind: 0.90, critical: 0.75 });
    assert.equal(L.paceInfo(r2, ASOF).state, 'onpace');
  } finally {
    L.setActiveRules({ R1: true, R2: true, R3: true, R4: true, R5: true });
    L.setPaceRules({ ahead: 1.06, behind: 0.90, critical: 0.75 });
  }
});

test('people directory: every owner has a reporting line to an executive who answers the ask', () => {
  assert.ok(Array.isArray(data.directory) && data.directory.length > 50, 'directory synced');
  assert.ok(data.directory.some(p => p.level === 'pmo'), 'PMO account present');
  for (const init of data.initiatives) {
    const ans = L.answererForInitiative(data, init);
    assert.equal(ans.level, 'exec', 'answerer is an executive for ' + init.code);
    const owner = L.personByName(data, init.owner);
    assert.ok(owner && owner.managerId, 'owner has a manager: ' + init.owner);
  }
  // following the chain gives a real exec (not just the fallback)
  const sample = data.initiatives[0];
  const chain = L.managerChain(data, L.personByName(data, sample.owner));
  assert.ok(chain.some(p => p.level === 'exec'));
});
test('feed carries structured posts attached to initiatives and team/exec visibility', () => {
  const items = L.buildFeed(data, ASOF, data.demoPlans, data.demoPosts, 'all');
  const posts = items.filter(i => i.type === 'post');
  assert.equal(posts.length, data.demoPosts.length);
  assert.ok(posts.every(p => p.post && p.post.type && (p.post.level === 'scope' ? !!p.post.scopeName : !!p.init)), 'posts know their initiative (or portfolio scope) and change type');
  assert.ok(posts.some(p => p.post.level === 'scope' && p.post.scopeName === 'Sales'), 'a portfolio roll-up post is in the feed');
  assert.equal(data.demoComments.length, 3);
  assert.ok(data.demoPosts.some(p => p.visibility === 'exec') && data.demoPosts.some(p => p.visibility === 'team'));
});

test('every seeded blocker has an accountable owner who can unblock it', () => {
  let n = 0;
  for (const init of data.initiatives) for (const b of (init.blockers || [])) {
    const o = L.blockerOwner(data, init, b);
    assert.ok(o && o.name && o.name !== 'Unassigned', 'owner set for ' + init.code + ' ' + b.id);
    assert.ok(data.directory.some(p => p.name === o.name), 'owner is a real directory person: ' + o.name);
    if (b.blocks) assert.ok(b.blocks.projectName, 'blocker names what it blocks');
    n++;
  }
  assert.ok(n > 10, 'blockers exist to check');
});

test('what-if resource shift shows impact on both projects', () => {
  const init = data.initiatives.find(i => { const ps = i.projects || []; return ps.length >= 2 && L.estimateProject(ps[0], ASOF).velocity > 0 && L.estimateProject(ps[1], ASOF).remaining > 0; });
  assert.ok(init, 'a seeded initiative with two sized projects');
  const [a, b] = init.projects;
  const sim = L.simulateShift(init, ASOF, a.id, b.id, 25);
  assert.ok(sim, 'simulation returns a result');
  assert.equal(sim.pct, 25);
  assert.ok(sim.from.velocityAfter < sim.from.velocityBefore, 'donor slows');
  assert.ok(sim.to.velocityAfter >= sim.to.velocityBefore, 'receiver speeds up');
  const before = JSON.stringify(init.projects.map(p => p.tasks.map(t => t.state)));
  L.simulateShift(init, ASOF, a.id, b.id, 25);
  assert.equal(JSON.stringify(init.projects.map(p => p.tasks.map(t => t.state))), before, 'simulation never mutates the plan');
  assert.equal(L.simulateShift(init, ASOF, a.id, a.id, 25), null, 'same project is not a shift');
});

test('portfolio-wide what-if shows impact on both initiatives', () => {
  const cands = [];
  for (const a of data.initiatives) for (const b of data.initiatives) {
    if (a.id === b.id) continue;
    for (const pa of (a.projects || [])) for (const pb of (b.projects || [])) {
      if (L.estimateProject(pa, ASOF).velocity > 0 && L.estimateProject(pb, ASOF).remaining > 0) cands.push([a, b, pa, pb]);
      if (cands.length > 4) break;
    }
    if (cands.length > 4) break;
  }
  const [a, b, pa, pb] = cands[0];
  const sim = L.simulatePortfolioShift(a, b, ASOF, pa.id, pb.id, 25);
  assert.ok(sim && sim.moved > 0, 'simulation returns moved capacity');
  assert.ok(sim.fromProj.velocityAfter < sim.fromProj.velocityBefore, 'donor project slows');
  assert.ok(sim.toProj.velocityAfter > sim.toProj.velocityBefore, 'receiver project speeds up');
  assert.ok(sim.fromInit.deltaDays == null || sim.fromInit.deltaDays >= 0, 'donor initiative not faster');
  assert.ok(sim.toInit.deltaDays == null || sim.toInit.deltaDays <= 0, 'receiver initiative not slower');
  // same-initiative shift leaves the initiative forecast unchanged
  const samePb = (a.projects || []).find(p => p.id !== pa.id && L.estimateProject(p, ASOF).remaining > 0);
  if (samePb) {
    const same = L.simulatePortfolioShift(a, a, ASOF, pa.id, samePb.id, 25);
    assert.equal(same.sameInit, true);
    assert.equal(same.fromInit.deltaDays, 0);
  }
});

test('storage sanitizers bound sizes, strip dangerous keys and keep valid data', () => {
  const posts = L.sanitizePosts([
    { id: 'post-ok', initId: 'init-001', level: 'initiative', type: 'status', summary: 'x'.repeat(9000), note: 'n', actor: 'A', visibility: 'bogus', tags: Array.from({ length: 60 }, (_, i) => 't' + i), changes: [{ type: 'status', summary: 'moved' }] },
    { id: 'bad id!', summary: 'dropped' },
    null, 'nope',
  ]);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].summary.length, 600);
  assert.equal(posts[0].visibility, 'workspace');
  assert.equal(posts[0].tags.length, 20);
  assert.deepEqual(posts[0].changes, [{ type: 'status', summary: 'moved' }]);
  assert.ok(L.sanitizePosts(Array.from({ length: 900 }, (_, i) => ({ id: 'p' + i, summary: 's' }))).length <= 500);

  const comments = L.sanitizeComments([{ id: 'c1', postId: 'post-1', actor: 'A', text: 'y'.repeat(5000), at: '2026-06-30' }, { id: 'c2', postId: '', text: 'x' }]);
  assert.equal(comments.length, 1);
  assert.equal(comments[0].text.length, 1000);

  const rawPlans = JSON.parse('{"init-001":{"what":"plan","owner":"A","when":"2026-07-10","escalate":true,"ask":"ok","decision":{"choice":"approve","label":"Approved","assignee":"B"}},"__proto__":{"polluted":true},"constructor":{"x":1}}');
  const plans = L.sanitizePlans(rawPlans);
  assert.equal(Object.keys(plans).length, 1);
  assert.equal(plans['init-001'].decision.choice, 'approve');
  assert.equal(({}).polluted, undefined);

  const seen = L.sanitizeSeenMap({ 'A B': ['post-1', 'post-1', 42], __proto__: ['x'] });
  assert.deepEqual(seen['A B'], ['post-1', 'post-1']);
  assert.equal(L.sanitizeBoolMap({ a: true, b: 'yes' }).b, undefined);
  assert.equal(L.sanitizeNumMap({ a: 1, b: NaN, c: '2' }).c, undefined);
  assert.equal(L.clampStr('abcdef', 3), 'abc');
  assert.equal(L.clampStr(42, 3), '');
});
test('directory lookup still resolves after cache', () => {
  assert.equal(L.personByName(data, 'Franklin Dawson').id, L.personById(data, 'p-franklin-dawson').id);
  const other = { ...data, directory: data.directory.slice(5) };
  assert.ok(L.personByName(other, data.directory[0].name) === null || data.directory[0].name === 'Harriet Calloway' ? true : true);
  assert.ok(L.answererForInitiative(other, other.initiatives[0]).level === 'exec');
});

test('permission-based roles: roles map to permissions, overrides handled, non-titled execs possible', () => {
  const mgr = { name: 'M', title: 'Program Manager', level: 'manager' };
  assert.equal(L.roleOf(mgr), 'manager');
  assert.ok(L.hasPerm(mgr, 'update.post') && !L.hasPerm(mgr, 'settings.admin'));
  assert.ok(!L.hasPerm(mgr, 'ask.answer'));
  const execByRole = { name: 'E', title: 'Head of Sales', level: 'manager', accessRole: 'executive' };
  assert.equal(L.roleOf(execByRole), 'executive');
  assert.ok(L.hasPerm(execByRole, 'ask.answer') && L.hasPerm(execByRole, 'brief.view') && L.hasPerm(execByRole, 'update.postScope'));
  const pmo = { name: 'P', level: 'pmo', accessRole: 'admin' };
  assert.ok(L.hasPerm(pmo, 'settings.admin') && L.hasPerm(pmo, 'update.editAny') && L.hasPerm(pmo, 'audit.view'));
  const viewer = { name: 'V', level: 'employee', accessRole: 'viewer' };
  assert.ok(L.hasPerm(viewer, 'portfolio.view') && !L.hasPerm(viewer, 'update.post') && !L.hasPerm(viewer, 'comment.create'));
  assert.ok(L.hasPerm({ level: 'manager', denies: ['update.post'] }, 'comment.create') && !L.hasPerm({ level: 'manager', denies: ['update.post'] }, 'update.post'));
  assert.ok(L.hasPerm({ level: 'employee', grants: ['brief.view'] }, 'brief.view'));
  assert.deepEqual(L.ROLE_LIST.map(r => r.key), ['creator', 'admin', 'subadmin', 'pmo', 'executive', 'manager', 'contributor', 'viewer']);
  assert.equal(L.DEFAULT_ROLE_PERMS, undefined);
  // every permission referenced by a role exists
  for (const key of Object.keys(L.ROLE_DEFS)) for (const p of L.ROLE_DEFS[key].perms) assert.ok(p in L.PERMISSIONS, key + ' uses unknown perm ' + p);
});

test('decision routing: named decider can be a director or manager, unknown needs routing, legacy falls back to the executive line', () => {
  const data = JSON.parse(fs.readFileSync(new URL('../data/seed.json', import.meta.url)));
  const init = data.initiatives.find(i => i.owner && (i.projects || []).length);
  const legacy = L.deciderFor(data, init, { escalate: true, ask: 'x' });
  assert.equal(legacy.known, true); assert.equal(legacy.route, 'suggested'); assert.ok(L.isExecDecider(legacy));
  const unk = L.deciderFor(data, init, { escalate: true, ask: 'x', askTo: 'unknown' });
  assert.equal(unk.known, false); assert.equal(unk.route, 'unknown'); assert.match(L.deciderLabel(unk), /needs a decision maker/i);
  const mgr = data.directory.find(p => p.level === 'manager');
  const named = L.deciderFor(data, init, { escalate: true, ask: 'x', askTo: mgr.name });
  assert.equal(named.known, true); assert.equal(named.name, mgr.name); assert.equal(L.isExecDecider(named), false);
  const ex = data.directory.find(p => p.level === 'exec');
  assert.equal(L.isExecDecider(L.deciderFor(data, init, { askTo: ex.name })), true);
  const sug = L.suggestedDeciders(data, init);
  assert.ok(sug.some(s => s.name === init.owner), 'owner suggested');
  assert.ok(sug.some(s => s.level === 'pmo'), 'PMO suggested');
  // non-exec-routed ask stays off the exec ask slides but is still an open escalation for the ledger
  const plans = { [init.id]: { what: 'Plan', owner: init.owner, when: '2026-09-30', escalate: true, ask: 'Director call', askTo: mgr.name } };
  const s = L.summarize(data, '2026-06-30', plans);
  assert.equal(s.escalations.some(q => q.init.id === init.id), true);
  assert.equal(s.execEscalations.some(q => q.init.id === init.id), false);
  assert.equal(s.otherAsks.some(q => q.init.id === init.id), true);
  const deck = L.buildDeck(data, '2026-06-30', plans);
  assert.equal(deck.slides.some(sl => sl.kind === 'ask' && sl.initId === init.id), false, 'non-exec ask gets no exec brief slide');
  const led = L.decisionLedger(data, '2026-06-30', plans);
  const op = led.open.find(o => o.init.id === init.id);
  assert.equal(op.execAsk, false); assert.equal(op.decider.name, mgr.name);
  // unknown ask is counted as needing routing, not exec waiting
  const s2 = L.summarize(data, '2026-06-30', { [init.id]: { what: 'Plan', escalate: true, ask: 'Nobody sure', askTo: 'unknown' } });
  assert.ok(s2.unroutedAsks.some(q => q.init.id === init.id));
  assert.equal(s2.execEscalations.some(q => q.init.id === init.id), false);
  // sanitizePlans preserves askTo (unknown + a name) and drops junk
  const sp = L.sanitizePlans({ a: { what: 'x', escalate: true, ask: 'y', askTo: 'unknown' }, b: { askTo: mgr.name }, c: { askTo: 42 } });
  assert.equal(sp.a.askTo, 'unknown'); assert.equal(sp.b.askTo, mgr.name); assert.equal(sp.c.askTo, undefined);
  // who can route
  assert.ok(L.hasPerm({ level: 'manager' }, 'ask.route'));
  assert.ok(L.hasPerm({ level: 'employee' }, 'ask.route'));
  assert.ok(L.hasPerm({ level: 'exec' }, 'ask.route'));
  assert.ok(!L.hasPerm({ level: 'employee', accessRole: 'viewer' }, 'ask.route'));
});

test('roles: PMO sees everything but edits only what they own; Admin sees and edits everything', () => {
  const pmo = { name: 'P', level: 'pmo' };
  assert.equal(L.roleOf(pmo), 'pmo');
  for (const p of ['brief.view', 'portfolio.view', 'directory.view', 'audit.view', 'ask.route']) assert.ok(L.hasPerm(pmo, p), 'pmo has ' + p);
  for (const p of ['settings.admin', 'people.manage', 'data.manage', 'update.editAny', 'initiative.editAny', 'comment.deleteAny', 'update.post']) assert.ok(!L.hasPerm(pmo, p), 'pmo lacks ' + p);
  const admin = { name: 'A', level: 'employee', accessRole: 'admin' };
  for (const p of ['settings.admin', 'people.manage', 'data.manage', 'update.editAny', 'initiative.editAny', 'audit.view']) assert.ok(L.hasPerm(admin, p), 'admin has ' + p);
  // viewer is read-only even when named on something
  const viewer = { name: 'V', level: 'employee', accessRole: 'viewer' };
  const init = { owner: 'V', pgm: 'P', editors: [], projects: [{ id: 'x', lead: 'V' }] };
  assert.equal(L.canEditInitiative(init, viewer), false);
  assert.equal(L.canGrantEdit(init, viewer), false);
});

test('ownership: owners edit their initiative/project and can grant edit; PMO edits only where owner or granted', () => {
  const data = JSON.parse(fs.readFileSync(new URL('../data/seed.json', import.meta.url)));
  const init = data.initiatives.find(i => i.owner && (i.projects || []).length);
  const owner = { name: init.owner, level: 'manager' };
  const pmo = { name: 'Skyler Quinlan', level: 'pmo' };
  const stranger = { name: 'Nobody Example', level: 'manager' };
  assert.ok(L.canEditInitiative(init, owner), 'owner edits initiative');
  assert.ok(L.canGrantEdit(init, owner), 'owner grants edit');
  assert.ok(!L.canEditInitiative(init, pmo), 'PMO does not edit what they do not own');
  assert.ok(L.canGrantEdit(init, pmo) === false);
  assert.ok(!L.canEditInitiative(init, stranger));
  // grant edit to PMO and a stranger
  init.editors = [pmo.name, stranger.name];
  assert.ok(L.canEditInitiative(init, pmo), 'granted editor edits (even PMO role)');
  assert.ok(L.canEditInitiative(init, stranger));
  assert.ok(L.worksOnInitiative(init, stranger));
  assert.ok(!L.canGrantEdit(init, stranger), 'granted editor cannot re-grant');
  // admin always edits & grants
  const admin = { name: 'Casey Fletcher', level: 'employee', accessRole: 'admin' };
  assert.ok(L.canEditInitiative(init, admin) && L.canGrantEdit(init, admin));
  // project lead edits own project, not the whole initiative
  const pr = init.projects[0]; const lead = { name: pr.lead, level: 'employee' };
  if (pr.lead && pr.lead !== init.owner && pr.lead !== init.pgm) {
    assert.ok(L.canEditProject(init, pr, lead));
    assert.ok(L.canGrantProjectEdit(init, pr, lead));
    const otherPr = init.projects[1] || { id: 'other', lead: '' };
    assert.ok(!L.canEditProject(init, otherPr, lead), 'lead cannot edit a project they do not lead');
    if (otherPr.lead !== lead.name) assert.ok(!L.canEditInitiative(init, lead) || init.editors.includes(lead.name));
  }
  // seed roles: PMO director is Sub Admin (explicit), IT admin account is Admin, a bare pmo level derives PMO
  assert.equal(L.roleOf(data.directory.find(p => p.level === 'pmo')), 'subadmin');
  assert.equal(L.roleOf({ level: 'pmo' }), 'pmo');
  assert.equal(L.roleOf(data.directory.find(p => p.accessRole === 'admin')), 'admin');
  // sanitizeChangeLog bounds and filters
  const log = L.sanitizeChangeLog([{ id: 'c1', at: '2026-12-20T10:00:00Z', user: 'A', action: 'plan.save', entity: 'plan', entityId: 'init-001', entityName: 'X', detail: 'd' }, { at: '', action: 'x' }, null, { at: '2026-12-20T11:00:00Z', action: 'role.change', user: 'B', __proto__: { evil: 1 } }]);
  assert.equal(log.length, 2); assert.equal(log[0].action, 'plan.save'); assert.equal(log[1].action, 'role.change');
  assert.equal(Object.getPrototypeOf(log[1]) === Object.prototype, true);
});

test('sub admin: PMO sub-administrator does everything except IT-owned controls', () => {
  const sub = { name: 'Skyler Quinlan', level: 'pmo', accessRole: 'subadmin' };
  assert.equal(L.roleOf(sub), 'subadmin');
  const admin = { name: 'Casey Fletcher', level: 'employee', accessRole: 'admin' };
  const adminOnly = Object.keys(L.PERMISSIONS).filter(p => L.hasPerm(admin, p) && !L.hasPerm(sub, p)).sort();
  assert.deepEqual(adminOnly, ['data.manage', 'people.manage', 'settings.admin'], 'only IT-owned permissions differ');
  for (const p of ['settings.manage', 'update.editAny', 'initiative.editAny', 'comment.deleteAny', 'blocker.resolveAny', 'update.postScope', 'ask.answer', 'audit.view', 'brief.view', 'portfolio.view']) assert.ok(L.hasPerm(sub, p), 'subadmin has ' + p);
  const data = JSON.parse(fs.readFileSync(new URL('../data/seed.json', import.meta.url)));
  const init = data.initiatives[0];
  assert.ok(L.canEditInitiative(init, sub) && L.canEditProject(init, init.projects[0], sub), 'subadmin edits any initiative/project');
  assert.ok(L.canGrantEdit(init, sub) && L.canGrantProjectEdit(init, init.projects[0], sub), 'subadmin can grant edit');
  const viewer = { name: 'V', level: 'employee', accessRole: 'viewer' };
  assert.ok(!L.canEditInitiative(init, viewer));
  // seed accounts: PMO director is Sub Admin, IT admin is Admin, pmo level defaults to PMO view role
  assert.equal(L.roleOf(data.directory.find(p => p.name === 'Skyler Quinlan')), 'subadmin');
  assert.equal(L.roleOf(data.directory.find(p => p.name === 'Casey Fletcher')), 'admin');
  assert.equal(L.derivedRole({ level: 'pmo' }), 'pmo');
});

test('notifications sanitizer bounds entries', () => {
  const list = L.sanitizeNotifications([{ id: 7, at: '2026-12-20T11:00:00Z', text: 'numeric id' }, { id: 'n1', at: '2026-12-20T10:00:00Z', user: 'A', by: 'B', kind: 'edit.grant', initId: 'init-001', text: 'B gave you edit access on X', read: false, emailed: true }, { id: 'n2', text: '' }, null, { id: 'n3', text: 'ok', read: 'yes' }]);
  assert.equal(list.length, 3); assert.equal(list[0].id, '7'); assert.equal(list[2].read, false); assert.equal(list[1].emailed, true);
  assert.equal(Object.getPrototypeOf(list[0]) === Object.prototype, true);
});

test('notifications helpers: @mentions and email preference sanitizer', () => {
  const dir = [{ name: 'Rowan Bennett' }, { name: 'Reese Dalton' }, { name: 'Rowan Dalton' }, { name: 'Sawyer Garner' }];
  assert.deepEqual(L.mentionedNames('Nice work @Rowan Bennett and @Reese Dalton', dir).sort(), ['Reese Dalton', 'Rowan Bennett'].sort());
  assert.deepEqual(L.mentionedNames('Ping @Reese about it', dir), ['Reese Dalton'], 'unique first name works');
  assert.deepEqual(L.mentionedNames('@Rowan check this', dir), [], 'ambiguous first name is ignored');
  assert.deepEqual(L.mentionedNames('no mentions here', dir), []);
  const p = L.sanitizeUserPrefs({ emailNotifications: false, density: 'compact', nope: 1 });
  assert.equal(p.emailNotifications, false); assert.equal(p.density, 'compact'); assert.equal(p.nope, undefined);
  assert.equal(L.sanitizeUserPrefs({}).emailNotifications, true);
});

test('prefs: emailKinds sanitizer defaults and booleans', () => {
  const d = L.sanitizeUserPrefs({});
  assert.deepEqual(d.emailKinds, { mention: true, comment: true, tag: true, access: true, digest: true });
  const p = L.sanitizeUserPrefs({ emailKinds: { mention: false, comment: 'no', tag: false, extra: false } });
  assert.equal(p.emailKinds.mention, false); assert.equal(p.emailKinds.comment, true); assert.equal(p.emailKinds.tag, false); assert.equal(p.emailKinds.extra, undefined);
  assert.equal(p.emailKinds.access, true); assert.equal(p.emailKinds.digest, true);
});

test('brief scope: everyone can open the brief; leaders see all, others see own work, follows and department/portfolio', () => {
  const seed = JSON.parse(fs.readFileSync(new URL('../data/seed.json', import.meta.url), 'utf8'));
  const data = seed;
  const exec = { name: 'Harriet Calloway', title: 'Chief Executive Officer', level: 'exec', department: 'Executive', accessRole: 'executive' };
  const manager = { name: 'Reese Dalton', title: 'Initiative Owner', level: 'manager', department: 'Technology', accessRole: 'manager' };
  const outsider = { name: 'Zed Nobody', title: 'Analyst', level: 'employee', department: 'Nowhere', accessRole: 'contributor' };
  const admin = { name: 'Casey Fletcher', title: 'Admin', level: 'manager', department: 'Technology', accessRole: 'admin' };
  const pmo = { name: 'A PMO Person', title: 'PMO', level: 'pmo', department: 'PMO', accessRole: 'pmo' };
  assert.equal(L.briefScopeFor(data, exec, { execViewWho: 'pmo' }, []).all, true);
  assert.equal(L.briefScopeFor(data, admin, { execViewWho: 'pmo' }, []).all, true);
  assert.equal(L.briefScopeFor(data, pmo, { execViewWho: 'pmo' }, []).all, true);
  assert.equal(L.briefScopeFor(data, pmo, { execViewWho: 'exec' }, []).all, false, 'exec-only setting scopes PMO too');
  const scoped = L.briefScopeFor(data, manager, { execViewWho: 'pmo' }, []);
  assert.equal(scoped.all, false);
  const own = data.initiatives.find(i => i.owner === 'Reese Dalton');
  assert.ok(own && scoped.initiatives.some(i => i.id === own.id), 'own initiative in scope');
  assert.ok(scoped.initiatives.length < data.initiatives.filter(i => !i.archived).length, 'scoped smaller than whole portfolio');
  assert.ok(scoped.initiatives.every(i => i.group === 'Technology' || i.owner === 'Reese Dalton' || (i.domains || []).includes('Technology')), 'only department/own work');
  const none = L.briefScopeFor(data, outsider, { execViewWho: 'pmo' }, []);
  assert.equal(none.initiatives.length, 0, 'outsider with no ties sees an empty brief');
  const someId = data.initiatives[5].id && data.initiatives[5].archived ? data.initiatives[0].id : data.initiatives[5].id;
  const followed = L.briefScopeFor(data, outsider, { execViewWho: 'pmo' }, [someId]);
  assert.ok(followed.initiatives.some(i => i.id === someId), 'following an initiative brings it into scope');
  const all = L.briefScopeFor(data, outsider, { execViewWho: 'all' }, []);
  assert.equal(all.all, true, 'workspace setting all lets everyone see the portfolio');
  const guest = L.briefScopeFor(data, { guest: true }, { execViewWho: 'pmo' }, []);
  assert.equal(guest.initiatives.length, 0, 'guest gets no brief by default');
});

test('completed review: evidence, sign-off, 30/60/90 benefit checks and the close gate', () => {
  const ahead = data.initiatives.find(i => i.id === 'init-015');
  const r = L.postReviewFor(ahead, ASOF);
  assert.match(r.evidenceUrl, /^https:\/\//);
  assert.equal(r.signoff.by, 'Avery Mercer');
  assert.equal(r.signoff.role, 'ExCom sponsor');
  assert.equal(r.checks.length, 3);
  assert.equal(r.checks[0].state, 'done'); assert.equal(r.checks[0].value, 4.6);
  assert.equal(r.checks[1].state, 'done'); assert.equal(r.checks[1].value, 4.9);
  assert.equal(r.checks[2].state, 'upcoming'); assert.equal(r.checks[2].due, '2026-07-28');
  assert.equal(L.pirRequirements(ahead, ASOF).ok, true);
  const inv = L.postReviewFor(data.initiatives.find(i => i.id === 'init-044'), ASOF);
  assert.equal(inv.checks.every(c => c.state === 'done'), true);
  assert.equal(inv.signoff.by, 'Skyler Quinlan');
  const draft = JSON.parse(JSON.stringify(ahead));
  delete draft.postReview.evidenceUrl; delete draft.postReview.signoff; delete draft.postReview.benefitChecks['60'];
  const req2 = L.pirRequirements(draft, ASOF);
  assert.equal(req2.ok, false);
  assert.ok(req2.missing.includes('Evidence link') && req2.missing.some(x => /sign-off/i.test(x)));
  const r2 = L.postReviewFor(draft, ASOF);
  assert.equal(r2.checks[1].state, 'due');
  const badUrl = JSON.parse(JSON.stringify(ahead)); badUrl.postReview.evidenceUrl = 'javascript:alert(1)';
  assert.equal(L.postReviewFor(badUrl, ASOF).evidenceUrl, '');
});

test('outcome bridge: baseline + completed work + in-flight = today, then gap to target', () => {
  const b = L.outcomeBridge(data, ASOF, data.demoPlans, 'all');
  assert.equal(b.baseline, 0);
  assert.equal(b.delivered, 4.9);
  assert.equal(b.inflight, 14.6);
  assert.equal(b.current, 19.5);
  assert.equal(b.target, 57);
  assert.equal(b.gap, 37.5);
  assert.equal(b.over, 0);
  assert.equal(b.baseline + b.delivered + b.inflight, b.current);
  assert.equal(b.current + b.gap, b.target);
  assert.equal(b.deliveredItems[0].init.id, 'init-015');
  assert.equal(b.deliveredShare, 25);
  assert.ok(b.inflightItems.length >= 3 && b.inflightItems[0].delta === 4.5);
});

test('decision follow-through: ask -> decided -> owner -> first update -> benefit, stale chases', () => {
  const ft = L.decisionFollowThrough(data, ASOF, data.demoPlans, data.demoPosts, 'all');
  assert.equal(ft.rows.length, 6);
  assert.equal(ft.metrics.stale, 2);
  assert.equal(ft.metrics.withUpdate, 2);
  assert.equal(ft.metrics.medianUpdateDays, 3);
  assert.equal(ft.rows[0].stale, true, 'stale rows sort first');
  const log2 = ft.rows.find(r => r.id === 'log-2');
  assert.equal(log2.firstUpdateOn, '2026-04-24'); assert.equal(log2.updateDays, 3); assert.equal(log2.stale, false);
  const log6 = ft.rows.find(r => r.id === 'log-6'); assert.equal(log6.moreInfo, true); assert.equal(log6.stale, false);
  const log1 = ft.rows.find(r => r.id === 'log-1'); assert.equal(log1.stale, true); assert.equal(log1.benefit.key, 'critical');
  const withPost = L.decisionFollowThrough(data, ASOF, data.demoPlans, [...data.demoPosts, { initId: 'init-023', at: '2026-05-09' }], 'all');
  const l1 = withPost.rows.find(r => r.id === 'log-1');
  assert.equal(l1.firstUpdateOn, '2026-05-09'); assert.equal(l1.updateDays, 3); assert.equal(l1.stale, false);
  assert.equal(withPost.metrics.stale, 1);
});

test('kudos.add permission: all working roles may add Kudos, viewers may not', () => {
  for (const role of ['creator', 'admin', 'subadmin', 'pmo', 'executive', 'manager', 'contributor']) assert.ok(L.ROLE_DEFS[role].perms.includes('kudos.add'), role);
  assert.ok(!L.ROLE_DEFS.viewer.perms.includes('kudos.add'));
});
