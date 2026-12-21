// Seed builder v2: a fully synthetic, genericised portfolio for the Helm prototype.
// No real company data is read or written: Halden Supply Group, its portfolios, initiatives,
// projects, tasks, people (reserved .example emails), results, plans and notes are invented.
// Structure mirrors a real PMO export (area + type portfolios, tasks inside projects inside initiatives;
// results, plans, asks, why-notes and feed times are illustrative demo data). Usage: node scripts/seed.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const AS_OF = '2026-06-30';
const FY_START = '2026-01-01';
const FY_END = '2026-12-31';
const COMPANY = 'Halden Supply Group';
const DOMAIN = 'halden.example';

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (isoDate, days) => iso(Date.parse(isoDate + 'T00:00:00Z') + days * 86400000);

// ---------- portfolios: areas and types ----------
const AREA_DEFS = [
  { name: 'Technology', code: 'T', description: 'Platforms, data and digital foundations', initiatives: ['Unified Order Visibility', 'Warehouse Mobile Picking', 'Customer Portal Rebuild', 'Identity and Access Cleanup', 'Data Platform Consolidation', 'EDI Partner Onboarding', 'Pricing Engine Upgrade', 'Field Mobility Rollout', 'Contact Center Platform Refresh', 'Security Remediation Wave 2', 'ERP Reporting Modernisation'] },
  { name: 'Operations', code: 'O', description: 'Field service, sites and fulfillment', initiatives: ['Field Service Dispatch Modernisation', 'Regional Fulfillment Network Redesign', 'Returns Processing Uplift', 'Order Desk Standard Work', 'Delivery Scheduling Optimisation', 'Fleet Telematics Rollout', 'Inventory Accuracy Program', 'Customer Studio Refresh', 'Safety Incident Reporting App', 'Facilities Energy Retrofit'] },
  { name: 'Sales', code: 'S', description: 'Sales coverage, pricing and customers', initiatives: ['Enterprise Account Coverage Model', 'North Region Market Expansion', 'Strategic Pricing Guardrails', 'Contract Renewal Playbook', 'Inside Sales Center Build-out', 'Key Account Onboarding Redesign', 'Quote-to-Order Cycle Time', 'Vendor Partner Joint Planning'] },
  { name: 'Supply Chain', code: 'SC', description: 'Sourcing, planning and logistics', initiatives: ['Supplier Risk Mapping', 'Inbound Freight Consolidation', 'Demand Planning Uplift', 'Private Label Sourcing Expansion', 'Dual-Source Critical SKUs', 'Returns Logistics Network', 'Warehouse Slotting Optimisation'] },
  { name: 'People & Safety', code: 'P', description: 'Workforce, culture and safety', initiatives: ['Frontline Leadership Academy', 'Driver Safety Program', 'Early Careers Pipeline', 'HR Service Desk Consolidation', 'Workplace Safety Audit Cycle', 'Payroll and Time System Refresh'] },
  { name: 'Finance & Legal', code: 'F', description: 'Finance operations, risk and compliance', initiatives: ['Working Capital Release', 'Invoice Automation Rollout', 'Cost Center Reporting Overhaul', 'Contract Lifecycle Management', 'Credit Risk Model Refresh', 'Shared Services Consolidation'] },
];
const PROGRAM_DEFS = [
  { name: 'Customer Experience Program', description: 'A large cross-domain program measured on its own — customer journey outcomes' },
  { name: 'Market Growth Program', description: 'A large cross-domain program measured on its own — growth with target customers' },
  { name: 'Sustainability Program', description: 'A large cross-domain program measured on its own — energy, fleet and responsible sourcing' },
];
const SEGMENT_NAMES = ['Climate Systems', 'Home Services', 'Builder Solutions', 'Fluid Systems', 'Metalworks & Safety', 'Commercial Spaces', 'Industrial Works', 'Facility Essentials'];
const REGION_NAMES = ['North', 'South', 'East', 'West', 'Central'];
const THEME_NAMES = ['Customer Experience', 'Market Growth', 'Operational Discipline', 'Digital Foundation'];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const portfolios = [
  ...AREA_DEFS.map(a => ({ id: 'pf-' + slug(a.name), name: a.name, kind: 'domain', description: a.description })),
  ...SEGMENT_NAMES.map(k => ({ id: 'pf-' + slug(k), name: k, kind: 'segment', description: 'Segment — how ' + k + ' initiatives are doing across every domain' })),
  ...REGION_NAMES.map(k => ({ id: 'pf-region-' + slug(k), name: k, kind: 'region', description: 'Region — where ' + k + ' initiatives are delivered' })),
  ...THEME_NAMES.map(k => ({ id: 'pf-theme-' + slug(k), name: k, kind: 'theme', description: 'Strategic theme — the goal ' + k + ' initiatives serve' })),
  ...PROGRAM_DEFS.map(t => ({ id: 'pf-' + slug(t.name), name: t.name, kind: 'program', description: t.description })),
];

// ---------- fictional people ----------
const FIRST = ['Avery', 'Jordan', 'Morgan', 'Riley', 'Casey', 'Quinn', 'Rowan', 'Sawyer', 'Emerson', 'Hayden', 'Parker', 'Reese', 'Skyler', 'Tatum', 'Blake', 'Cameron', 'Dakota', 'Elliot', 'Finley', 'Harper', 'Kendall', 'Lane', 'Marlow', 'Nolan', 'Oakley', 'Payton', 'Sage', 'Sloane', 'Tanner', 'Wren', 'Adrian', 'Brett', 'Celia', 'Devon', 'Elena', 'Franklin', 'Greta', 'Hollis', 'Imani', 'Jonas'];
const LAST = ['Alvarez', 'Bennett', 'Calloway', 'Dawson', 'Ellis', 'Fletcher', 'Garner', 'Harlow', 'Ingram', 'Jensen', 'Keller', 'Lawson', 'Mercer', 'Nash', 'Osborne', 'Pruitt', 'Quinlan', 'Reyes', 'Sutton', 'Thornton', 'Underwood', 'Vance', 'Whitaker', 'Yates', 'Zimmerman', 'Ashford', 'Boone', 'Caldwell', 'Dalton', 'Emery', 'Fairbanks', 'Graham', 'Hensley', 'Ivers', 'Jarvis', 'Kingsley', 'Lombard', 'Maddox', 'Newell', 'Orr'];
const usedPeople = new Set();
function person(r) {
  for (let i = 0; i < 200; i++) {
    const name = FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)];
    if (!usedPeople.has(name)) { usedPeople.add(name); return name; }
  }
  return 'Alex ' + (usedPeople.size + 1);
}
const emailOf = (name) => name.toLowerCase().replace(/[^a-z]+/g, '.') + '@' + DOMAIN;

// ---------- synthetic results ----------
const OKR_LABELS = ['Key result: capability live in the target footprint', 'Key result: rollout complete by year end', 'Key result: process adopted across regions'];
const KPI_TEMPLATES = [
  { label: 'Adoption rate', unit: '%', target: 85, baseline: 40 },
  { label: 'Cycle time', unit: 'days', target: 12, baseline: 26, lowerIsBetter: true },
  { label: 'Error and rework rate', unit: '%', target: 2, baseline: 6.5, lowerIsBetter: true },
  { label: 'Customer effort score', unit: 'pts', target: 80, baseline: 58 },
];
const DOLLAR_TEMPLATES = [
  { label: 'Annual run-rate savings', unit: '$M', target: 4.5, baseline: 0 },
  { label: 'Incremental revenue', unit: '$M', target: 9.0, baseline: 0 },
  { label: 'Program spend vs budget', unit: '$M', target: 6.0, baseline: 0 },
];
const PROFILES = [['ahead', 0.16], ['onpace', 0.36], ['behind', 0.28], ['critical', 0.20]];
function pickProfile(v) { let a = 0; for (const [k, w] of PROFILES) { a += w; if (v < a) return k; } return 'critical'; }

// ---------- synthetic projects / tasks / narratives ----------
const PROJECT_SUFFIXES = ['Phase 1 — Design and alignment', 'Pilot and readiness', 'Rollout wave 1', 'Data and reporting', 'Change enablement'];
const TASK_TEMPLATES = ['Steering committee approval gate', 'Vendor contract signed', 'Design workshops complete', 'Pilot live in three regions', 'Data migration test passed', 'Training delivered to frontline leads', 'Readiness review passed', 'Go-live cutover complete', 'Post-launch review held', 'Controls sign-off'];
const PROJECT_LEADS = ['business lead', 'delivery lead', 'implementation lead'];
const WATCH_ITEMS = ['the national go-live date', 'vendor delivery dates', 'data quality at cut-over', 'adoption in the North region', 'how many frontline staff are trained by August', 'the business case sign-off in Finance'];
const WHY_NOTES = [
  'The regional managers joined the design sessions, and the weekly check-in moved to Wednesday, so problems surface a week before they block anyone.',
  'The team went live in one region first, fixed what broke, then moved to the next — no big-bang launch.',
  'One named owner runs a 20-minute stand-up every Tuesday; anything slipping gets a decision from the sponsor that same week.',
  'They spent two weeks behind the counter with frontline staff before building, so the first release fixed the thing people complained about most.',
  'Funding was approved in one go against three dates, so the team never had to stop and wait for paperwork.',
];
const PLAN_TEMPLATES = [
  (i) => `Take on two more delivery leads for three months; ${i.owner || 'the program manager'} runs the hiring and sends the sponsor a one-page update every Friday.`,
  (i) => `Move the go-live from August to October; the team keeps the same scope and re-plans the remaining tasks by 10 July.`,
  (i) => `Bring in one contract tester for eight weeks to clear the test backlog; the sponsor signs the paperwork by Friday.`,
  (i) => `Pause the two training sessions until the new scheduling tool is live; move that team onto the August release.`,
  (i) => `Release $180k of contingency for overtime in the contact center in July and August; ${i.owner || 'the program manager'} approves the spend.`,
];
const WHY_BEHIND = [
  'Two of the six regions pushed training to September, so only four are live.',
  'The vendor delivered two weeks late, which pushed testing back.',
  'The team lost two testers to another release in April and has not caught up.',
  'Only half the stores have switched to the new process; the rest start in August.',
  'The contract was signed a month late, so work started in March instead of February.',
  'The data fix took three attempts; only 40% of records are clean enough to use.',
  'The new pricing rules are live in two of the five channels.',
];
const ASK_TEMPLATES = [
  () => `Approve two extra delivery leads (about $95k) for three months so the August go-live can still be hit.`,
  () => `Approve moving the deadline from 31 December to 28 February so the regional rollout can be finished properly.`,
  () => `Approve $120k for 300 extra scanner licenses; without them the pilot moves to Q1.`,
];
const AS_OF_MS = Date.parse(AS_OF + 'T00:00:00Z');

const initiatives = [];
const ALL_PROFILES = {};
let idx = 0, resultSeq = 0;
for (const area of AREA_DEFS) {
  area.initiatives.forEach((initName, n) => {
    idx++;
    const r = mulberry32(20260630 + hash(initName));
    const code = `${area.code}-${String(n + 1).padStart(2, '0')}`;
    const id = 'init-' + String(idx).padStart(3, '0');
    const profile = pickProfile(r());
    ALL_PROFILES[profile] = (ALL_PROFILES[profile] || 0) + 1;

    const owner = person(r), sponsor = person(r), pgm = person(r), pocName = person(r);
    const pocRoles = ['Program Lead', 'Business Owner', 'Delivery Lead', 'Transformation Lead'];
    const poc = { name: pocName, role: pick(r, pocRoles), email: emailOf(pocName) };

    // domains — a primary domain plus, for about a third, a second domain the initiative also contributes to
    const domains = [area.name];
    if (r() < 0.30) { const others = AREA_DEFS.map(a => a.name).filter(n => n !== area.name); domains.push(others[Math.floor(r() * others.length)]); }
    // segments (segments) — a primary segment plus, for about a third, a second segment; multiple segments and domains can share one initiative
    const segments = [SEGMENT_NAMES[(idx * 3 + area.initiatives.length) % segment_NAMES.length]];
    if (r() < 0.36) { const others = SEGMENT_NAMES.filter(k => k !== segments[0]); segments.push(others[Math.floor(r() * others.length)]); }
    const segment = segments[0];
    // regions — one primary, some span a second region
    const regions = [REGION_NAMES[Math.floor(r() * REGION_NAMES.length)]];
    if (r() < 0.35) { const other = REGION_NAMES.filter(x => x !== regions[0]); const pickR = other[Math.floor(r() * other.length)]; if (!regions.includes(pickR)) regions.push(pickR); }
    const themes = [THEME_NAMES[(idx + area.initiatives.length) % THEME_NAMES.length]];
    if (r() < 0.35) { const others = THEME_NAMES.filter(x => x !== themes[0]); const pk = others[Math.floor(r() * others.length)]; if (!themes.includes(pk)) themes.push(pk); }
    // cross-domain program tags
    const tags = [];
    if (r() < 0.30) tags.push(PROGRAM_DEFS[0].name);
    if (r() < 0.27 || /North Region|Growth|Coverage|Pricing|Renewal|Sales|Account/.test(initName)) tags.push(PROGRAM_DEFS[1].name);
    if (r() < 0.30 || /Energy|Safety|Fleet|Facilities|Supplier|Freight|Sourcing|Driver/.test(initName)) tags.push(PROGRAM_DEFS[2].name);
    if (!tags.length && r() < 0.45) tags.push(pick(r, PROGRAM_DEFS).name);

    const investment = Math.round((1.2 + Math.pow(r(), 2.1) * 13.2) * 10) / 10;
    const statusRoll = r();
    const status = statusRoll < 0.62 ? 'In Execution' : statusRoll < 0.74 ? 'In Discovery' : statusRoll < 0.88 ? 'In Execution' : 'On Hold';
    const reportedHealth = profile === 'critical' ? pick(r, ['Yellow', 'Green', 'Pending']) : profile === 'behind' ? pick(r, ['Yellow', 'Green', 'Green', 'Pending']) : pick(r, ['Green', 'Green', 'Green', 'Pending']);
    const approval = r() < 0.94 ? 'Approved' : 'On hold';

    // projects + tasks
    const projCount = 2 + Math.floor(r() * 2.4);
    const projects = [];
    const milestoneList = [];
    const progressRange = profile === 'ahead' ? [0.62, 0.9] : profile === 'onpace' ? [0.48, 0.7] : profile === 'behind' ? [0.34, 0.6] : [0.18, 0.45];
    const suffixPool = PROJECT_SUFFIXES.slice(1).sort(() => r() - 0.5);
    for (let p = 0; p < projCount; p++) {
      const pname = p === 0 ? `${initName}: ${PROJECT_SUFFIXES[0]}` : `${initName}: ${suffixPool[p - 1]}`;
      const pct = Math.round((progressRange[0] + r() * (progressRange[1] - progressRange[0])) * 100);
      const pStat = profile === 'critical' ? pick(r, ['Blocked', 'At Risk', 'At Risk']) : profile === 'behind' ? pick(r, ['At Risk', 'On Track', 'At Risk']) : profile === 'ahead' ? pick(r, ['On Track', 'On Track', 'Complete']) : pick(r, ['On Track', 'On Track', 'At Risk']);
      const lead = person(r);
      const pNarr = pStat === 'Blocked' ? `Held up by an unresolved cross-team dependency; recovery being agreed.` : pStat === 'At Risk' ? `Slipping against its plan; ${pick(r, ['a late dependency', 'limited capacity', 'a vendor delay', 'data readiness'])} is the main drag.` : pStat === 'Complete' ? `Closed on time; benefits now tracked in the run organization.` : `Tracking to plan; last gate cleared on schedule.`;
      const tasks = [];
      const taskCount = 4 + Math.floor(r() * 3.2);
      const usedTasks = new Set();
      for (let t = 0; t < taskCount; t++) {
        let tname = pick(r, TASK_TEMPLATES);
        if (usedTasks.has(tname)) tname = `${tname} (${t + 1})`;
        usedTasks.add(tname);
        const dayOffset = Math.round(((p * taskCount + t) / (projCount * taskCount)) * 320) - 30 + Math.round((r() - 0.5) * 24);
        const end = addDays(FY_START, dayOffset);
        const start = addDays(end, -Math.round(7 + r() * 21));
        let state;
        const past = end < AS_OF;
        if (past) {
          const roll = r();
          if (roll < 0.10) state = ''; // status not recorded — surfaces as "past due, not recorded"
          else if (roll < 0.58 - (profile === 'critical' ? 0.18 : profile === 'behind' ? 0.1 : 0)) state = 'Completed';
          else state = pick(r, ['In Progress', 'Not Started', 'On Hold']);
        } else {
          state = r() < 0.35 ? 'In Progress' : (r() < 0.85 ? 'Not Started' : '');
        }
        tasks.push({ name: tname, start, end, state, points: [1, 2, 3, 5, 8][Math.floor(r() * 5)] });
      }
      projects.push({ id: `${id}-p${p + 1}`, name: pname.replace(`${initName}: `, ''), fullName: pname, lead, leadRole: pick(r, PROJECT_LEADS), status: pStat, percent: pct, narrative: pNarr, tasks });
      tasks.forEach(t => milestoneList.push({ name: t.name, project: pname.replace(`${initName}: `, ''), start: t.start, end: t.end, state: t.state, points: t.points }));
    }

    // results — each one is linked to the project task that enables it ("go-live"); before that task is complete the result is not measured
    const results = [];
    const bucket = mulberry32(20260630 + hash(initName) + 77);
    const prof2 = profile;
    if (bucket() < 0.82) {
      const flavorRoll = bucket();
      const flavor = flavorRoll < 0.36 ? 'OKR' : flavorRoll < 0.68 ? 'KPI' : '$';
      const roundFor = (tpl, v) => { const span = Math.abs(tpl.target - tpl.baseline); if (span >= 50) return Math.round(v); if (span >= 8) return Math.round(v * 2) / 2; return Math.round(v * 10) / 10; };
      const pickDriver = () => {
        const candidates = [];
        for (const p of projects) for (const t of p.tasks) candidates.push({ p, t });
        const order = ['Go-live cutover complete', 'Pilot live in three regions', 'Readiness review passed', 'Training delivered to frontline leads', 'Design workshops complete', 'Steering committee approval gate'];
        const liveDone = candidates.filter(c => c.t.state === 'Completed' && c.t.end <= AS_OF && c.t.end >= addDays(AS_OF, -300) && c.t.end < addDays(FY_END, -45));
        if (liveDone.length) {
          for (const name of order) { const c = liveDone.find(x => x.t.name === name); if (c) return c; }
          return liveDone[Math.floor(bucket() * liveDone.length)];
        }
        // nothing enabling has completed yet — point at the planned gate; the result waits (not measured)
        for (const name of order) { const c = candidates.find(x => x.t.name === name); if (c) return c; }
        return candidates[Math.floor(bucket() * candidates.length)];
      };
      const mk = (flavor, tpl, keyResult = false) => {
        resultSeq++;
        const drv = pickDriver();
        const liveOn = drv.t.end;
        const live = drv.t.state === 'Completed' && liveOn <= AS_OF && liveOn < addDays(FY_END, -45) && liveOn >= addDays(FY_START, 10);
        let actual;
        if (live) {
          const e = (AS_OF_MS - Date.parse(liveOn + 'T00:00:00Z')) / (Date.parse(FY_END + 'T00:00:00Z') - Date.parse(liveOn + 'T00:00:00Z'));
          const elapsed = Math.max(0.08, Math.min(0.96, e));
          const expected = tpl.baseline + (tpl.target - tpl.baseline) * elapsed;
          if (prof2 === 'ahead') actual = expected * (1.10 + bucket() * 0.16);
          else if (prof2 === 'onpace') actual = expected * (0.96 + bucket() * 0.07);
          else if (prof2 === 'behind') actual = expected * (0.76 + bucket() * 0.10);
          else actual = expected * (0.42 + bucket() * 0.26);
          const dir = Math.sign(tpl.target - tpl.baseline) || 1;
          if (dir > 0) actual = Math.min(actual, tpl.target); else actual = Math.max(actual, tpl.target);
        } else {
          actual = tpl.baseline; // not yet enabled: nothing to measure until the enabling work goes live
        }
        return {
          id: 'res-' + String(resultSeq).padStart(3, '0'), flavor: keyResult ? 'OKR' : flavor, label: tpl.label, unit: tpl.unit,
          target: roundFor(tpl, tpl.target), baseline: roundFor(tpl, tpl.baseline), current: roundFor(tpl, actual), lowerIsBetter: !!tpl.lowerIsBetter,
          periodStart: liveOn, periodEnd: FY_END,
          driver: { projectId: drv.p.id, project: drv.p.name, task: drv.t.name, liveOn, live },
          why: (live && (prof2 === 'behind' || prof2 === 'critical')) ? pick(bucket, WHY_BEHIND) : '',
        };
      };
      if (flavor === 'OKR') results.push(mk('OKR', { label: pick(bucket, OKR_LABELS), unit: '%', target: 100, baseline: 0 }, true));
      else if (flavor === 'KPI') results.push(mk('KPI', pick(bucket, KPI_TEMPLATES)));
      else { const t = pick(bucket, DOLLAR_TEMPLATES); const scale = t.target >= 8 ? 1.6 : 1; results.push(mk('$', { label: t.label, unit: t.unit, target: t.target * scale, baseline: 0 })); }
      if (bucket() < 0.30 && flavor !== 'OKR') results.push(mk('OKR', { label: pick(bucket, OKR_LABELS), unit: '%', target: 100, baseline: 0 }, true));
    }

    initiatives.push({
      id, code, name: `(${code}) ${initName}`, shortName: initName, group: area.name, area: area.name, domains, segments, segment, regions, themes, programs: tags, portfolios: [...domains, ...segments, ...regions, ...themes, ...tags], tags,
      owner, sponsor, poc, pgm, pm: pgm, funded: r() < 0.95, approval, status, reportedHealth,
      approvedBy: pick(r, ['ExCom', 'Investment Committee', 'Portfolio Board', 'Steering Committee']), approvedOn: addDays(FY_START, Math.round(r() * 125)),
      hasDependencyFlag: r() < 0.14, investment,
      projects, milestones: milestoneList, results, narrative: '',
      _profile: profile,
    });
  });
}

// ---------- T-01 gets a second result (a KPI with an adoption measure) so one initiative shows two flavours ----------
{
  const uov = initiatives.find(i => i.shortName === 'Unified Order Visibility');
  if (uov && !uov.results.some(r => /adoption/i.test(r.label))) {
    const dTask = uov.projects.flatMap(p => p.tasks.map(t => ({ p, t }))).find(x => x.t.state === 'Completed' && x.t.end <= addDays(AS_OF, -25)) || { p: uov.projects[0], t: uov.projects[0].tasks[0] };
    uov.results.push({ id: 'res-' + String(++resultSeq).padStart(3, '0'), flavor: 'KPI', label: 'Adoption rate', unit: '%', target: 85, baseline: 40, current: 63, lowerIsBetter: false, periodStart: dTask.t.end, periodEnd: FY_END, driver: { projectId: dTask.p.id, project: dTask.p.name, task: dTask.t.name, liveOn: dTask.t.end, live: dTask.t.state === 'Completed' } });
  }
}

// ---------- goal-hit showcases: two initiatives finished at/above goal (celebrated in the deck) ----------
const ACHIEVED_NAMES = ['Order Desk Standard Work', 'Invoice Automation Rollout'];
for (const init of initiatives) {
  if (!ACHIEVED_NAMES.includes(init.shortName)) continue;
  init.achievedShowcase = true;
  init.status = 'Complete'; init.reportedHealth = 'Green'; init.approval = 'Approved'; init.hasDependencyFlag = false;
  init._profile = 'ahead';
  init.projects.forEach(p => { p.status = 'Complete'; p.percent = 100; p.narrative = 'Closed on time; benefits are now tracked in the day-to-day business.'; p.tasks.forEach(t => { t.state = 'Completed'; }); });
  init.milestones.forEach(m => { m.state = 'Completed'; });
  if (!init.results.length) init.results.push({ id: 'res-' + String(++resultSeq).padStart(3, '0'), flavor: 'OKR', label: 'Key result: rollout complete by year end', unit: '%', target: 100, baseline: 0, current: 100, lowerIsBetter: false, periodStart: FY_START, periodEnd: FY_END });
  const stretch = init.shortName === 'Order Desk Standard Work';
  init.results.forEach((res, i) => {
    const factor = (i === 0 && stretch) ? (res.flavor === '$' ? 1.08 : 1.06) : 1;
    res.current = Math.round(res.target * factor * 10) / 10;
    if (res.driver) { const liveOn = res.driver.liveOn <= AS_OF ? res.driver.liveOn : addDays(AS_OF, -30); res.driver = { ...res.driver, live: true, liveOn }; res.periodStart = liveOn; }
  });
}

// ---------- demo plans, asks, narratives (illustrative) ----------
const { deriveExceptions, worstPace } = await import('../logic.js');
const plans = {};
const withEx = initiatives
  .map(init => ({ init, ex: deriveExceptions(init, AS_OF), r: mulberry32(20260630 + 555 + hash(init.name)) }))
  .filter(x => x.ex.length)
  .sort((a, b) => (b.ex.reduce((s, e) => s + e.weight, 0) + b.init.investment * 2) - (a.ex.reduce((s, e) => s + e.weight, 0) + a.init.investment * 2));
const escalated = new Set();
for (const { init, ex } of withEx) {
  if (escalated.size < 2 && ex[0] && ex[0].kind === 'result-critical' && init.investment >= 4) escalated.add(init.id);
}
let askSeq = 0;
withEx.forEach(({ init, ex, r }) => {
  const hasCritical = ex.some(e => e.kind === 'result-critical');
  const hasBehind = ex.some(e => e.kind === 'result-behind');
  const prob = hasCritical ? 0.62 : hasBehind ? 0.5 : 0.42;
  const must = escalated.has(init.id);
  if (!must && r() > prob) return;
  const tpl = must ? PLAN_TEMPLATES[0] : PLAN_TEMPLATES[Math.floor(r() * PLAN_TEMPLATES.length)];
  const when = addDays(AS_OF, [10, 14, 21, 28][Math.floor(r() * 4)]);
  const p = { what: tpl(init), owner: init.owner || (r() < 0.5 ? (init.pm || '') : ''), when, escalate: false, ask: '' };
  if (must) { p.escalate = true; p.ask = ASK_TEMPLATES[askSeq++ % ASK_TEMPLATES.length](init); p.owner = init.owner || init.sponsor || 'PMO Operator'; }
  plans[init.id] = p;
});

// blockers: open ones add days to the forecast; resolved ones record how much the estimate moved when they were removed
const OPEN_BLOCKERS = ['Vendor contract still unsigned', 'Firewall change waiting on the infrastructure team', 'Two testers borrowed by another release until August', 'Scanner hardware back-ordered', 'Legal review of the data-sharing agreement', 'North region has not released staff for training'];
const RESOLVED_BLOCKERS = ['Budget sign-off for the extra testers', 'Data-sharing agreement with Legal', 'Integration access from the platform team', 'Vendor contract terms', 'Warehouse scanner delivery', 'Backfill cover for the training team'];
for (const init of initiatives) {
  if (init.achievedShowcase) { init.blockers = []; init.why = ''; continue; }
  const r = mulberry32(20260630 + 4242 + hash(init.name));
  const blockers = [];
  const prof = init._profile;
  const wp0 = worstPace(init.results, AS_OF);
  const pState = wp0 ? wp0.state : '';
  const critNow = prof === 'critical' || pState === 'critical';
  const behindNow = prof === 'behind' || pState === 'behind';
  if (critNow || (behindNow && r() < 0.55)) {
    blockers.push({ id: init.id + '-b1', title: pick(r, OPEN_BLOCKERS), openedOn: addDays(AS_OF, -Math.round(18 + r() * 55)), resolvedOn: null, decidedOn: null, decidedBy: '', waitingOn: pick(r, ['ExCom decision', 'Sponsor decision', 'Legal review', 'Platform team', 'Vendor']), estimateImpactDays: Math.round(7 + r() * 16) });
  }
  if (r() < 0.42) {
    const resolvedOn = addDays(AS_OF, -Math.round(1 + r() * 8));
    const decidedOn = addDays(resolvedOn, -Math.round(2 + r() * 7));
    const openedOn = addDays(decidedOn, -Math.round(12 + r() * 30));
    blockers.push({ id: init.id + '-b' + (blockers.length + 1), title: pick(r, RESOLVED_BLOCKERS), openedOn, decidedOn, decidedBy: pick(r, ['ExCom', 'Sponsor', 'Steering committee', 'Legal']), resolvedOn, waitingOn: '', estimateImpactDays: 0, movedEstimateDays: Math.round(6 + r() * 16) });
  }
  init.blockers = blockers;
  const fail = init.results.find(x => x.why);
  init.why = fail ? fail.why : (blockers.find(b => !b.resolvedOn) ? blockers.find(b => !b.resolvedOn).title : '');
  if (!init.why && (critNow || behindNow)) init.why = pick(r, WHY_BEHIND);
  for (const res of init.results) { const ps = worstPace([res], AS_OF); if (!res.why && ps && (ps.state === 'behind' || ps.state === 'critical')) res.why = init.why || pick(r, WHY_BEHIND); }
  // decisions tracked by the PMO at project/initiative level (stay with the PMO; only escalated ones reach executives)
  const pd = [];
  if (r() < 0.55) {
    pd.push({ title: pick(r, ['Chose the pilot sites', 'Moved the first go-live to the smaller region', 'Dropped the legacy report from scope', 'Brought in a contractor for the test backlog', 'Paused training until the new tool is live', 'Agreed to reuse last year\'s vendor']), decidedBy: pick(r, ['Project board', 'Program review', 'PMO review', 'Owner + PMO']), decidedOn: addDays(AS_OF, -Math.round(12 + r() * 80)), note: pick(r, ['No extra cost.', 'Keeps the year-end date.', 'Two teams affected; both agreed.', 'Frees two engineers for August.']) });
    if (r() < 0.4) pd.push({ title: pick(r, ['Moved the second wave to September', 'Chose the cheaper hosting option', 'Cut one region from this year']), decidedBy: 'PMO review', decidedOn: addDays(AS_OF, -Math.round(5 + r() * 30)), note: '' });
  }
  init.pmoDecisions = pd;
}

// narratives (PMO-authored, genericised, reference real state)
for (const init of initiatives) {
  if (init.achievedShowcase) {
    const rs = init.results[0];
    init.narrative = `Goal hit. ${init.projects[0].name} is closed and the headline result finished ${rs.current > rs.target ? 'above target' : 'at target'} (${rs.current}${rs.unit} against ${rs.target}${rs.unit}). Hold a short post-mortem to write down what worked, then pass it on to the initiatives still behind pace.`;
    continue;
  }
  const r = mulberry32(20260630 + 909 + hash(init.name));
  const top = init.projects[0];
  const prof = init._profile;
  const plan = plans[init.id];
  const planTxt = plan && plan.what ? (plan.escalate ? `A recovery plan is in place; one decision is waiting on the executive (${init.poc.role.toLowerCase()}, ${init.poc.name}).` : `A recovery plan is in place with ${plan.owner || 'the PMO'} reporting weekly.`) : 'No recovery plan has been written yet.';
  const watch = pick(r, WATCH_ITEMS);
  let text;
  if (prof === 'critical') text = `Behind where it needs to be. ${top.name} slipped after ${pick(r, ['a late hand-off from another team', 'the vendor delivered two weeks late', 'the data was not ready at cut-over', 'extra scope was added in March'])}. ${planTxt} Next check: ${watch}.`;
  else if (prof === 'behind') text = `Behind plan. ${top.name} is the main drag — ${top.narrative.charAt(0).toLowerCase() + top.narrative.slice(1)} ${planTxt} Next check: ${watch}.`;
  else if (prof === 'ahead') text = `Ahead of plan. ${top.name} is ${pick(r, ['finishing two weeks early', 'getting through its gates faster than planned', 'running ahead of the schedule'])} and the headline result is ahead of target for the year so far. Worth watching ${watch} as the next waves start.`;
  else text = `On plan. ${top.name} ${pick(r, ['is on schedule', 'hit its last date', 'is keeping to the plan'])}; results are in line with the year-end target. Next check: ${watch}.`;
  init.narrative = text;
  init.poc.role = init.poc.role;
  delete init._profile;
}

// executives who can be assigned to make a decision happen
const execR = mulberry32(20261117);
const executives = ['Chief Operating Officer', 'Chief Technology Officer', 'VP Sales', 'VP Supply Chain', 'Chief People Officer', 'Chief Financial Officer'].map(role => { const n = person(execR); return { name: n, role, email: emailOf(n) }; });

// decision history (demo) — the ledger before this session; live decisions are added on top
const decisionLog = [
  { id: 'log-1', initCode: 'S-02', ask: 'Approve two extra delivery leads (about $95k) for three months so the August go-live can still be hit.', decision: 'Approved', askedOn: '2026-05-04', decidedOn: '2026-05-06', daysToDecide: 2, assignee: executives[0].name, assigneeRole: executives[0].role, decidedBy: 'Executive', followThrough: 'Under way', note: 'Two leads started 11 May; weekly note to the sponsor.' },
  { id: 'log-2', initCode: 'F-03', ask: 'Approve moving the reporting cut-over from 30 June to 31 July so the data fixes can be finished.', decision: 'Approved', askedOn: '2026-04-14', decidedOn: '2026-04-21', daysToDecide: 7, assignee: executives[5].name, assigneeRole: executives[5].role, decidedBy: 'Executive', followThrough: 'Done', note: 'Cut-over happened 30 July; first reports ran clean.' },
  { id: 'log-3', initCode: 'O-01', ask: 'Approve $120k for 300 extra scanner licenses; without them the pilot moves to Q1.', decision: 'Declined', askedOn: '2026-03-02', decidedOn: '2026-03-03', daysToDecide: 1, assignee: executives[0].name, assigneeRole: executives[0].role, decidedBy: 'Executive', followThrough: 'Closed', note: 'Team re-planned with borrowed devices; pilot moved two weeks only.' },
  { id: 'log-4', initCode: 'T-05', ask: 'Approve one contract data engineer for six months to finish the migration.', decision: 'Approved', askedOn: '2026-02-10', decidedOn: '2026-02-17', daysToDecide: 7, assignee: executives[1].name, assigneeRole: executives[1].role, decidedBy: 'Executive', followThrough: 'Under way', note: 'Started 2 March; migration two gates from done.' },
  { id: 'log-5', initCode: 'P-02', ask: 'Approve backfill cover for 12 drivers during the safety training weeks.', decision: 'Approved', askedOn: '2026-04-28', decidedOn: '2026-04-29', daysToDecide: 1, assignee: executives[4].name, assigneeRole: executives[4].role, decidedBy: 'Executive', followThrough: 'Done', note: 'All 12 drivers trained by 5 June.' },
  { id: 'log-6', initCode: 'S-05', ask: 'Choose which two regions start the renewal playbook first, or wait for a full national rollout.', decision: 'More info requested', askedOn: '2026-06-01', decidedOn: '2026-06-09', daysToDecide: 8, assignee: executives[2].name, assigneeRole: executives[2].role, decidedBy: 'Executive', followThrough: 'Under way', note: 'North and South chosen; rest in September.' },
];

// ---------- people directory (what an HR system like Workday or a Teams org chart would sync) ----------
const DIR_DOMAIN = { 'Chief Operating Officer': 'Operations', 'Chief Technology Officer': 'Technology', 'VP Sales': 'Sales', 'VP Supply Chain': 'Supply Chain', 'Chief People Officer': 'People & Safety', 'Chief Financial Officer': 'Finance & Legal' };
const pid = (name) => 'p-' + slug(name);
const dirMap = new Map();
const addPerson = (p) => { if (!p || !p.name || dirMap.has(p.name)) return dirMap.get(p.name); const rec = { id: pid(p.name), ...p }; dirMap.set(p.name, rec); return rec; };
const ceoName = 'Harriet Calloway'; usedPeople.add(ceoName);
const ceo = addPerson({ name: ceoName, title: 'Chief Executive Officer', email: emailOf(ceoName), level: 'exec', department: 'Executive', managerId: null, source: 'Workday' });
const execRecs = executives.map(e => addPerson({ name: e.name, title: e.role, email: e.email, level: 'exec', department: DIR_DOMAIN[e.role] || '', managerId: ceo.id, source: 'Workday' }));
const pmoR = mulberry32(77007);
const pmoName = (() => { for (let i = 0; i < 60; i++) { const n = FIRST[Math.floor(pmoR() * FIRST.length)] + ' ' + LAST[Math.floor(pmoR() * LAST.length)]; if (!usedPeople.has(n)) { usedPeople.add(n); return n; } } return 'Alex PMO'; })();
const pmoRec = addPerson({ name: pmoName, title: 'Director, PMO', email: emailOf(pmoName), level: 'pmo', department: 'PMO', managerId: (execRecs.find(e => /Financial/.test(e.title)) || execRecs[0]).id, source: 'Workday', accessRole: 'subadmin' });
// system administrator — explicit Admin role (the PMO account above is the PMO role: all seeing, not all editing)
const adminName = 'Casey Fletcher'; usedPeople.add(adminName);
const adminRec = addPerson({ name: adminName, title: 'Collaboration Platforms Admin', email: emailOf(adminName), level: 'employee', department: 'Technology', managerId: ceo.id, source: 'Workday', accessRole: 'admin' });
// delivery directors — one per domain, reporting to the domain's executive; owners and leads report to them
const directorByDomain = {};
for (const a of AREA_DEFS) {
  const ex = execRecs.find(e => e.department === a.name) || execRecs[0];
  const dr = addPerson({ name: person(mulberry32(88000 + hash(a.name))), title: 'Director, Delivery — ' + a.name, email: '', level: 'manager', department: a.name, managerId: ex.id, source: 'Workday' });
  dr.email = emailOf(dr.name);
  directorByDomain[a.name] = dr;
}
for (const init of initiatives) {
  const dept = init.group;
  const dir = directorByDomain[dept];
  const ex = execRecs.find(e => e.department === dept) || execRecs[0];
  if (!dirMap.has(init.owner)) addPerson({ name: init.owner, title: 'Initiative Owner', email: emailOf(init.owner), level: 'manager', department: dept, managerId: (hash(init.owner) % 3 === 0) ? ex.id : dir.id, source: 'Workday' });
  if (!dirMap.has(init.pgm)) addPerson({ name: init.pgm, title: 'Program Manager', email: emailOf(init.pgm), level: 'manager', department: dept, managerId: dir.id, source: 'Workday' });
  if (!dirMap.has(init.sponsor)) addPerson({ name: init.sponsor, title: 'Executive Sponsor', email: emailOf(init.sponsor), level: 'manager', department: dept, managerId: ex.id, source: 'Workday' });
  if (init.poc && init.poc.name && !dirMap.has(init.poc.name)) addPerson({ name: init.poc.name, title: init.poc.role || 'Program Lead', email: init.poc.email || emailOf(init.poc.name), level: 'manager', department: dept, managerId: pid(init.owner), source: 'Workday' });
  for (const p of init.projects) if (p.lead && !dirMap.has(p.lead)) addPerson({ name: p.lead, title: p.leadRole || 'Delivery Lead', email: emailOf(p.lead), level: 'employee', department: dept, managerId: dir.id, source: 'Workday' });
}
for (const rec of dirMap.values()) if (!rec.email) rec.email = emailOf(rec.name);
const directory = [...dirMap.values()];

// every blocker has an accountable owner (who can unblock) and the task/project it holds up
for (const init of initiatives) {
  const r = mulberry32(99991 + hash(init.id));
  const dept = init.group;
  const ex = execRecs.find(e => e.department === dept) || execRecs[0];
  const fin = execRecs.find(e => /Financial/.test(e.title)) || ex;
  const tech = execRecs.find(e => /Technology/.test(e.title)) || ex;
  const page = (init.projects || [])[0];
  const openTasks = (init.projects || []).flatMap(p => p.tasks.filter(t => t.state !== 'Completed').map(t => ({ p, t })));
  const allTasks = (init.projects || []).flatMap(p => p.tasks.map(t => ({ p, t })));
  for (const b of (init.blockers || [])) {
    const w = b.waitingOn || '';
    const dirLead = directorByDomain[dept] ? directorByDomain[dept].name : init.owner;
    let ownerName = init.owner;
    if (/ExCom/.test(w) || /Sponsor/.test(w)) ownerName = dirLead;
    else if (/Legal/.test(w)) ownerName = (directorByDomain['Finance & Legal'] || {}).name || dirLead;
    else if (/Platform/.test(w)) ownerName = (directorByDomain['Technology'] || {}).name || dirLead;
    else if (/Vendor/.test(w)) ownerName = init.owner;
    if (!dirMap.has(ownerName)) ownerName = dirLead;
    // most blockers sit with directors and leads; a few genuinely sit with the accountable executive
    if (r() < 0.10 && (/ExCom/.test(w) || /Sponsor/.test(w))) ownerName = ex.name;
    b.owner = ownerName;
    // two blockers genuinely sit with the accountable executive (an approval only they can give)
    if ((init.id === 'init-004' || init.id === 'init-019') && !b.resolvedOn && /ExCom/.test(w)) b.owner = ex.name;
    const pool = openTasks.length ? openTasks : allTasks;
    const pickT = pool.length ? pool[Math.floor(r() * pool.length)] : null;
    if (pickT) b.blocks = { projectId: pickT.p.id, projectName: pickT.p.name, taskName: pickT.t.name };
    else if (page) b.blocks = { projectId: page.id, projectName: page.name, taskName: '' };
    if (/Legal/.test(w) && r() < 0.5) b.private = true;
  }
}

// ---------- a few structured demo posts (what people post now: a change, not a diary) ----------
const demoPosts = [];
{
  const mk = (n, shortName, type, summary, note, visibility, minutesAgo, extra = {}) => {
    const init = initiatives.find(i => i.shortName === shortName); if (!init) return;
    const author = dirMap.get(init.owner) || { name: init.owner, title: 'Initiative Owner', level: 'manager' };
    const project = extra.level === 'project' ? (init.projects.find(p => p.name === extra.projectName) || init.projects[0]) : null;
    const changes = extra.changes || [{ type, summary }];
    demoPosts.push({ id: 'dp-' + n, initId: init.id, projectId: project ? project.id : null, level: extra.level || 'initiative', type, changes, summary, note, actor: author.name, actorRole: author.title, actorLevel: author.level, at: AS_OF, visibility, minutesAgo });
  };
  mk(1, 'Unified Order Visibility', 'result', 'Adoption rate moved from 58% to 63%', 'Second distribution center went live on the new order view this week.', 'workspace', 18);
  mk(2, 'Regional Fulfillment Network Redesign', 'status', 'Reported health moved from Green to Yellow', 'Two sites slipped behind the cut-over schedule; a recovery plan is being agreed with the sponsor.', 'workspace', 52);
  mk(3, 'Supplier Risk Mapping', 'blocker', 'Blocker raised: Supplier master data extract from the ERP vendor', 'Waiting on the vendor — the ERP vendor owns delivery; adds about 10 days to the forecast.', 'workspace', 96);
  mk(4, 'Working Capital Release', 'result', 'DSO moved from 46 days to 43 days', 'Early-pay discount pilot with the top 20 suppliers has started.', 'exec', 140);
  mk(5, 'Warehouse Mobile Picking', 'milestone', 'Milestone complete: Handheld pilot at North depot', 'All 40 devices now in daily use; the remaining depots follow in July.', 'team', 210, { level: 'project', projectName: 'Warehouse Mobile Picking: Pilot and rollout' });
  const salesLead = dirMap.get((initiatives.find(i => i.shortName === 'North Region Market Expansion') || initiatives[0]).owner) || { name: 'Sawyer Garner', title: 'VP Sales', level: 'exec' };
  demoPosts.push({ id: 'dp-6', initId: null, projectId: null, level: 'scope', scopeName: 'Sales', kind: 'rollup', type: 'update', changes: [
    { type: 'status', summary: 'North Region Market Expansion: reported health moved from Green to Yellow' },
    { type: 'win', summary: 'Enterprise Account Coverage Model: on pace at 108%' }],
    summary: 'Sales portfolio update: 2 changes', note: 'Weekly Sales portfolio note — selected from the latest initiative updates.', actor: 'Sawyer Garner', actorRole: 'VP Sales', actorLevel: 'exec', at: AS_OF, visibility: 'workspace', minutesAgo: 34 });
}
const demoComments = [
  { id: 'dc-1', postId: 'dp-1', actor: initiatives[1].owner, actorRole: 'Initiative Owner', text: 'Great movement — does the second distribution center count toward the Q3 target?', at: AS_OF },
  { id: 'dc-2', postId: 'dp-1', actor: initiatives[0].owner, actorRole: 'Initiative Owner', text: 'Yes — it is in the Q3 cohort; the remaining sites follow in August.', at: AS_OF },
  { id: 'dc-3', postId: 'dp-2', actor: initiatives[2].owner, actorRole: 'Initiative Owner', text: 'Same cut-over dependency here; happy to share the mitigation note.', at: AS_OF },
];

const out = {
  demoPlans: plans,
  executives,
  directory,
  demoPosts,
  demoComments,
  decisionLog,
  meta: {
    asOf: AS_OF, fyStart: FY_START, fyEnd: FY_END, generatedAt: new Date().toISOString(),
    source: 'Synthetic portfolio for the Helm prototype (genericised; not real company data)',
    company: COMPANY, domain: DOMAIN, demo: true,
    note: 'All content is invented: company, portfolios, initiatives, projects, tasks, people (reserved .example emails), investment, results, plans, asks and notes. Structure mirrors a PMO export: portfolios by area and by type, initiatives (programs), projects, tasks.',
  },
  portfolios, groups: portfolios.filter(p => p.kind === 'area').map(p => p.name),
  initiatives,
};
fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'data', 'seed.json'), JSON.stringify(out, null, 1));

// ---------- summary ----------
const count = (fn) => initiatives.reduce((a, i) => a + fn(i), 0);
console.log('company:', COMPANY, '| initiatives:', initiatives.length, '| portfolios:', portfolios.length, '| projects:', count(i => i.projects.length), '| tasks:', count(i => i.milestones.length), '| results:', resultSeq, '| plans:', Object.keys(plans).length, '| asks:', Object.values(plans).filter(p => p.escalate).length, '| distinct people:', usedPeople.size);
console.log('profiles:', JSON.stringify(ALL_PROFILES));
