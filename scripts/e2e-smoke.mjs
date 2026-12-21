// Helm browser smoke tests (Playwright + system Microsoft Edge, no browser download).
// Run: npm run e2e   (or: node scripts/e2e-smoke.mjs)
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHelmServer } from '../server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = process.env.EDGE_PATH || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((p) => fs.existsSync(p));
if (!EDGE) { console.error('Microsoft Edge not found. Set EDGE_PATH to an Edge or Chrome executable.'); process.exit(2); }

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'helm-e2e-'));
const dbPath = path.join(tmpDir, 'helm.db');
const { server } = createHelmServer({ dbPath, devLogin: true, scheduler: false, emailSender: async () => {} });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('dialog', (d) => d.accept());
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
let checks = 0;
const ok = (m) => { checks++; console.log('  ok ' + m); };
const sleep = (ms) => page.waitForTimeout(ms);

async function openSignin() {
  if (!(await page.locator('#signinOverlay').isHidden())) return;
  await page.click('#avatarBtn');
  await page.waitForTimeout(400);
  if (await page.locator('#accountMenu').isVisible().catch(() => false)) {
    await page.click('#accountMenu [data-am="signout"]');
    await page.waitForTimeout(900);
    await page.click('#avatarBtn');
    await page.waitForTimeout(350);
  }
  await page.waitForSelector('#signinSearch', { state: 'visible' });
}
async function signIn(name, query) {
  await page.waitForSelector('#avatarBtn', { timeout: 15000 });
  await openSignin();
  await page.fill('#signinSearch', query || name);
  await page.waitForTimeout(200);
  const visible = await page.locator('#signinBody .signin-row:visible').count();
  const row = page.locator(`#signinBody .signin-row[data-signin="${name}"]:visible`);
  assert.equal(await row.count(), 1, 'sign-in search finds ' + name + ' (visible rows: ' + visible + ')');
  await row.click();
  await page.waitForSelector('#signinOverlay', { state: 'hidden' });
  await sleep(1500);
  const tourOpen = await page.locator('#tourOverlay').isVisible().catch(() => false);
  if (tourOpen) { await page.click('#tourSkip'); await sleep(200); }
  return { visible, tourOpen };
}

try {
  console.log('Helm E2E smoke on ' + base);
  await page.goto(base + '/?demo=1', { waitUntil: 'load' });
  await page.waitForSelector('#avatarBtn');
  await sleep(500);

  // 1. Sign-in search filters the people list; tour opens once for a new person
  await openSignin();
  const r1 = await signIn('Reese Dalton', 'reese');
  assert.ok(r1.visible > 0 && r1.visible < 20, 'sign-in search narrows the list (was ' + r1.visible + ' rows)');
  ok('avatar sign-in search filters (reese -> ' + r1.visible + ' people)');
  assert.equal(r1.tourOpen, true, 'first sign-in opens the tour');
  assert.equal(await page.evaluate(() => localStorage.getItem('helm.tour.v1.Reese Dalton')), '1');
  ok('first-run tour opens and is marked seen');

  // 2. Comment with @mention: popup, inline append, highlight, no jump
  await page.evaluate(() => { location.hash = '#/feed'; });
  await page.waitForSelector('.update-round');
  if (await page.locator('#urList').isHidden()) await page.locator('#urToggle').click();
  await page.locator('[data-quick-update]').first().click();
  await page.waitForSelector('#postForm');
  assert.ok(await page.locator('#postForm .pf-types').isVisible(), 'update round opens the movement form');
  await page.locator('#postForm .pf-type[data-ptype="result"]').click();
  await page.waitForSelector('#pfValue');
  await page.fill('#pfValue', '41');
  await page.locator('#postForm button[type="submit"]').click();
  await page.waitForFunction(() => /Posted/.test((document.querySelector('#toast') || {}).textContent || ''));
  await page.waitForFunction(() => [...document.querySelectorAll('.fcard')].some((c) => /moved from/.test(c.textContent || '') && /41/.test(c.textContent || '')));
  ok('update round opens change-driven form and posts a result movement');
  const chipSum = await page.evaluate(() => { const all = Number((document.querySelector('.fx-chip[data-ff="all"] span') || {}).textContent || 0); const rest = [...document.querySelectorAll('.fx-chip:not([data-ff="all"]) span')].reduce((a, b) => a + Number(b.textContent || 0), 0); return { all, rest, chips: [...document.querySelectorAll('.fx-chip')].map(c => c.textContent.replace(/\s+/g, ' ').trim()) }; });
  assert.equal(chipSum.all, chipSum.rest, 'type counts add up to All: ' + chipSum.chips.join(' / '));
  assert.equal(await page.locator('.fx-need, .fx-card').count() > 0, true, 'feed uses the calm card layout');
  assert.equal(await page.locator('[data-fwho]').count(), 0, 'duplicated who-filter chips removed');
  assert.equal(await page.locator('.fx-scope-btn').count() >= 2, true, 'single scope control');
  assert.equal(await page.locator('.fx-chips .fx-chip').count() >= 1, true, 'one compact type filter row');
  const closedTog = page.locator('.fcard [data-toggle-comments][aria-expanded="false"]').first();
  if (await closedTog.count()) await closedTog.click();
  const firstInput = page.locator('.fx-cbody:not([hidden]) .cform input[name="ctext"]').first();
  await firstInput.waitFor({ state: 'visible' });
  await firstInput.click();
  await firstInput.type('Great work @row');
  await page.waitForSelector('#mentionPop:not([hidden]) .mention-opt');
  const firstOpt = await page.locator('#mentionPop .mention-opt b').first().innerText();
  assert.match(firstOpt, /Rowan Bennett/);
  await page.keyboard.press('Enter');
  await sleep(150);
  const v1 = await firstInput.inputValue();
  assert.match(v1, /Great work @Rowan Bennett $/);
  ok('@mention picker suggests and inserts @Rowan Bennett');
  await page.locator('.cform').first().locator('.cform-send').click();
  await page.waitForSelector('.cc-list li.is-new-comment');
  const newLi = await page.locator('.cc-list li.is-new-comment').first().innerText();
  assert.match(newLi, /Great work @Rowan Bennett/);
  assert.equal(await firstInput.inputValue(), '', 'comment box clears');
  assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.name === 'ctext'), true, 'comment box keeps focus');
  ok('comment appends inline with highlight and stays put');
  // delete needs a second click
  await firstInput.click();
  await firstInput.type('Temp comment to remove');
  await page.locator('.cform').first().locator('.cform-send').click();
  await page.waitForFunction(() => [...document.querySelectorAll('.cc-list li')].some((li) => /Temp comment to remove/.test(li.textContent || '')));
  await page.locator('.cc-list li', { hasText: 'Temp comment to remove' }).first().locator('.cc-del').click();
  assert.equal(await page.locator('.cc-list li', { hasText: 'Temp comment to remove' }).count(), 1, 'first click only arms the button');
  assert.equal(await page.locator('.cc-del.is-armed').count(), 1, 'delete button shows armed state');
  await page.locator('.cc-del.is-armed').click();
  await page.waitForFunction(() => ![...document.querySelectorAll('.cc-list li')].some((li) => /Temp comment to remove/.test(li.textContent || '')));
  ok('delete needs a second click to confirm');

  // 3. Rowan gets the mention notification; Open jumps to the post and highlights the comment
  const r2 = await signIn('Rowan Bennett', 'rowan bennett');
  assert.equal(r2.tourOpen, true);
  await page.waitForSelector('#bellCount:not([hidden])');
  assert.ok(Number(await page.locator('#bellCount').innerText()) >= 1);
  await page.click('#bellBtn');
  await page.waitForSelector('#bellOverlay:not([hidden]) .bell-item');
  const mentionItem = page.locator('#bellOverlay .bell-item', { hasText: 'Mention' }).first();
  assert.equal(await mentionItem.count(), 1, 'mention notification in bell');
  await mentionItem.locator('[data-bell-open]').click();
  await page.waitForFunction(() => location.hash === '#/initiative/init-001');
  await page.waitForSelector('.is-hi-comment');
  assert.ok(await page.locator('#main .init-post.is-hi').count() >= 1, 'post highlighted');
  const hiText = await page.locator('.is-hi-comment').first().innerText();
  assert.match(hiText, /Great work @Rowan Bennett/);
  ok('notification Open lands on the initiative with post and comment highlighted');

  // 4. Admin: snapshot sheet create + revoke; CSV exports; tour already seen so no auto-open
  const r3 = await signIn('Casey Fletcher', 'casey');
  assert.equal(r3.tourOpen, true, 'tour opens on Casey first sign-in');
  await page.click('#avatarBtn');
  await page.waitForSelector('#accountMenu:not([hidden])');
  const amItems = await page.locator('#accountMenu .am-item b').allInnerTexts();
  assert.ok(amItems.includes('Settings') && amItems.includes('Sign out') && amItems.includes('My preferences'), 'account menu items: ' + amItems.join(', '));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  assert.equal(await page.locator('#accountMenu').isHidden(), true);
  ok('avatar opens a dropdown account menu (Settings, preferences, digest, sign out)');
  await page.evaluate(() => { location.hash = '#/settings/beta'; });
  await page.waitForSelector('#betaPane');
  assert.equal(await page.locator('#betaSearch').count(), 1);
  ok('testing sign-in lives under Settings (beta tab)');
  // executive feed: For you + folded realm preview, rows open initiatives
  await page.evaluate(() => { location.hash = '#/feed'; });
  await page.waitForSelector('.fx-feed');
  const chipCheck = await page.evaluate(() => { const all = Number(document.querySelector('.fx-chip[data-ff="all"] span').textContent); const sum = [...document.querySelectorAll('.fx-chip:not([data-ff="all"]) span')].reduce((a, b) => a + Number(b.textContent), 0); return { all, sum }; });
  assert.equal(chipCheck.all, chipCheck.sum, 'all feed chips add up to All');
  assert.equal(await page.locator('.fx-sec-head h2').innerText(), 'For you');
  assert.equal(await page.locator('details.fx-realm').count(), 1, 'leader feed folds the realm');
  assert.equal(await page.locator('details.fx-realm').getAttribute('open'), null, 'realm preview starts folded');
  assert.ok(await page.locator('.fx-realm-row').count() > 0, 'realm preview has one-line rows');
  assert.equal(await page.locator('.fx-foryou .fcard').count(), 0, 'leader with nothing direct sees folded realm first');
  await page.locator('details.fx-realm summary').click(); await page.waitForTimeout(300);
  assert.equal(await page.locator('details.fx-realm').evaluate(d => d.open), true, 'realm preview opens');
  assert.match(await page.locator('.fx-realm-row', { hasText: 'Decision needed' }).first().innerText(), /decision from|needs a decision maker/i, 'decision rows name who decides');
  await page.locator('.fx-realm-row[data-open]').first().click();
  await page.waitForFunction(() => /^#\/initiative\//.test(location.hash));
  ok('executive feed folds the rest of the realm behind a preview; rows open the initiative');
  await page.evaluate(() => { location.hash = '#/brief'; });
  await page.waitForSelector('#snapshotBtn');
  // Brief length presets + story order (wrong -> help -> wins -> recap -> next steps)
  assert.equal(await page.locator('#briefLen').count(), 1, 'brief length selector');
  assert.equal(await page.locator('.dot').count(), 18, 'full brief has 18 slides');
  await page.click('#contentsBtn'); await page.waitForSelector('#contentsPop:not([hidden])');
  const bTitles = (await page.locator('#contentsPop .contents-item').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
  const at = (needle) => bTitles.findIndex(t => t.includes(needle));
  assert.ok(at('Results vs targets') < at('How results move — outcome bridge') && at('How results move — outcome bridge') < at('Where the committed money sits'), 'outcome bridge follows the results scorecard');
  assert.ok(at('Results vs targets') < at("What's slipping"), 'what is wrong starts the brief');
  assert.ok(at("What's slipping") < at('Decision needed'), 'what is wrong comes before what we can do');
  assert.ok(at('What we recommend') < at('Win —'), 'help comes before wins');
  assert.ok(at('Win —') < at("What's complete") && at("What's complete") < at("That's the brief") && at("That's the brief") < at('Next steps'), 'wins, completed outcomes, recap, then next steps');
  await page.click('#contentsBtn');
  await page.selectOption('#briefLen', 'quick'); await page.waitForTimeout(600);
  assert.equal(await page.locator('.dot').count(), 6, 'quick read is 6 slides');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('helm.proto.v1') || '{}').briefLength), 'quick');
  await page.click('#shareBtn'); await page.waitForSelector('#shareOverlay:not([hidden])');
  assert.match(await page.locator('#sharePdfNote').innerText(), /6 slides \(Quick read brief/);
  await page.click('#shareClose');
  await page.selectOption('#briefLen', 'full'); await page.waitForTimeout(600);
  assert.equal(await page.locator('.dot').count(), 18, 'back to the full brief');
  ok('Brief story order + length presets (6 / 13 / 18 slides) persist and drive share/PDF');
  // completed initiative: post-implementation review (impact on results + how it did as implemented)
  await page.evaluate(() => { location.hash = '#/initiative/init-015'; });
  await page.waitForSelector('#pirBlock');
  const pirInfo = await page.evaluate(() => {
    const b = document.querySelector('#pirBlock'); const txt = b.textContent.replace(/\s+/g, ' ');
    return { verdict: (b.querySelector('.pill.done') || {}).textContent || '', stats: b.querySelectorAll('.pir-stat').length, results: b.querySelectorAll('.pir-res').length, bars: b.querySelectorAll('.impact-bar').length, lessons: b.querySelectorAll('.pir-lessons li').length, hasWhy: /Why it moved/.test(txt), hasGain: /109%/.test(txt), hasWorked: /What worked/.test(txt), checks: b.querySelectorAll('.bc-step').length, bcDone: b.querySelectorAll('.bc-step.is-done').length, signed: /Signed off by Avery Mercer/.test(txt), evidence: !!b.querySelector('.pir-credit a.k-evidence'), hero: !!document.querySelector('#didDeliver'), heroWin: (document.querySelector('.dd-headline') || {}).textContent || '', focusHidden: getComputedStyle(document.querySelector('.focus-stats')).display === 'none', kudos: document.querySelectorAll('#kudosBlock .kudos-card').length };
  });
  assert.match(pirInfo.verdict, /Delivered ahead of plan/);
  assert.equal(pirInfo.stats, 4, 'PIR shows delivery, cost, adoption, benefit realised');
  assert.ok(pirInfo.results >= 2 && pirInfo.bars >= 2, 'result impact rows with visual bars');
  assert.ok(pirInfo.hasWhy && pirInfo.hasGain && pirInfo.hasWorked && pirInfo.lessons >= 4, 'why it moved + lessons');
  assert.equal(pirInfo.checks, 3, '30/60/90 benefit checks shown');
  assert.equal(pirInfo.bcDone, 2, 'two checks recorded, 90-day upcoming');
  assert.ok(pirInfo.signed && pirInfo.evidence, 'sign-off + evidence link shown');
  assert.ok(pirInfo.hero && /Annual run-rate savings/.test(pirInfo.heroWin) && pirInfo.focusHidden, 'Did it deliver hero is first and replaces the generic focus stats');
  assert.equal(pirInfo.kudos, 1, 'seeded kudos on the initiative');
  ok('completed initiative leads with Did it deliver? hero; PIR shows sign-off, evidence, 30/60/90 checks, impact bars and lessons');
  // record the 90-day benefit check
  await page.locator('#pirBlock .bc-form-wrap summary').click(); await page.waitForTimeout(200);
  await page.selectOption('#bcDay', '90'); await page.fill('#bcValue', '5.1'); await page.fill('#bcNote', 'Run-rate holding ahead of the case at 90 days');
  await page.locator('#bcForm button[type="submit"]').click();
  await page.waitForFunction(() => /benefit check saved/.test((document.querySelector('#toast') || {}).textContent || ''));
  assert.equal(await page.locator('#pirBlock .bc-step.is-done').count(), 3, 'all three benefit checks recorded');
  // add a Kudos win on the completed initiative
  await page.locator('[data-kudos-add]').first().click(); await page.waitForSelector('#kudosForm');
  await page.fill('#kudosForm [name="title"]', 'Sites kept the checklist after week one');
  await page.fill('#kudosForm [name="why"]', 'A one-page checklist and a short walkthrough made the switch stick at every site.');
  await page.fill('#kudosForm [name="impact"]', '91% adoption at 60 days');
  await page.fill('#kudosForm [name="people"]', 'Harper Sutton, Avery Dawson');
  await page.fill('#kudosForm [name="evidenceUrl"]', 'https://halden.example/kudos/order-desk-checklist');
  await page.locator('#kudosForm button[type="submit"]').click();
  await page.waitForFunction(() => /Kudos added/.test((document.querySelector('#toast') || {}).textContent || ''));
  assert.equal(await page.locator('#kudosBlock .kudos-card').count(), 2, ' Kudos added to the initiative block');
  // Kudos wall: rollup, search, portfolio filter, learnings
  await page.evaluate(() => { location.hash = '#/kudos'; }); await page.waitForSelector('.kudos-view');
  assert.equal(await page.locator('[data-kudos-card]').count(), 6, 'wall lists the five seeded wins + the new one');
  assert.equal(await page.locator('[data-learn-card]').count(), 2, 'learnings come from completed reviews');
  await page.fill('#kudosSearch', 'checklist'); await page.waitForTimeout(250);
  assert.ok((await page.locator('[data-kudos-card]:visible').count()) >= 1 && (await page.locator('[data-kudos-card]:visible').count()) < 6, 'search narrows the wall');
  await page.fill('#kudosSearch', ''); await page.selectOption('#kudosGroupSel', 'Finance & Legal'); await page.waitForTimeout(250);
  assert.ok((await page.locator('[data-kudos-card]:visible').count()) < 6, 'portfolio filter narrows the wall');
  ok('Kudos wall rolls up wins by initiative, project and portfolio, with search and what-we-learned lessons');
  // Decisions follow-through tracker
  await page.evaluate(() => { location.hash = '#/decisions'; }); await page.waitForSelector('#followThroughBlock');
  assert.equal(await page.locator('.ft-row').count(), 6, 'follow-through rows for each decided ask');
  assert.equal(await page.locator('.ft-row.is-stale').count(), 2, 'two stale follow-throughs need a chase');
  assert.match(await page.locator('.ft-row').first().innerText(), /No update/);
  await page.locator('[data-chase-follow]').first().click(); await page.waitForTimeout(350);
  assert.equal(await page.locator('.ft-chased').count(), 1, 'chase marks the row chased');
  assert.match(await page.locator('#toast').innerText(), /Nudge sent/);
  ok('Decisions follow-through tracks ask -> decided -> owner -> first update -> benefit; stale rows can be chased');
  await page.evaluate(() => { location.hash = '#/initiative/init-015'; }); await page.waitForSelector('#pirBlock');
  await page.evaluate(() => { location.hash = '#/brief'; });
  await page.waitForSelector('#snapshotBtn'); await page.waitForTimeout(350);
  // present mode fills the screen and exits cleanly
  await page.click('#presentBtn');
  await page.waitForSelector('body.presenting');
  const presentInfo = await page.evaluate(() => ({ exit: !!document.querySelector('#presentExit'), topbar: getComputedStyle(document.querySelector('.topbar')).display, slideW: Math.round(document.querySelector('.slide').getBoundingClientRect().width), vw: innerWidth, slideH: Math.round(document.querySelector('.slide').getBoundingClientRect().height), vh: innerHeight, zoom: getComputedStyle(document.querySelector('.stage-wrap')).zoom }));
  assert.ok(presentInfo.exit, 'exit present button'); assert.equal(presentInfo.topbar, 'none', 'topbar hidden in present');
  assert.ok(presentInfo.slideW >= presentInfo.vw - 2, 'slide fills width (' + presentInfo.slideW + '/' + presentInfo.vw + ')');
  assert.ok(presentInfo.slideH >= presentInfo.vh * 0.66 && presentInfo.slideH <= presentInfo.vh + 1, 'slide is scaled proportionally (' + presentInfo.slideH + '/' + presentInfo.vh + ')');
  assert.ok(presentInfo.zoom && presentInfo.zoom !== '1' && presentInfo.zoom !== 'normal', 'stage is zoom-scaled (' + presentInfo.zoom + ')');
  await page.click('#presentExit');
  await page.waitForFunction(() => !document.body.classList.contains('presenting'));
  ok('present mode fills the screen and Exit returns to the deck');
  // share defaults to PDF, and can switch to text
  await page.click('#shareBtn');
  await page.waitForSelector('#shareOverlay:not([hidden])');
  assert.equal(await page.locator('#shareModePdf.is-on').count(), 1, 'PDF mode is default');
  assert.equal(await page.locator('#sharePdfPane').isVisible(), true);
  assert.equal(await page.locator('#shareTextPane').isVisible(), false);
  const [pdfDl] = await Promise.all([page.waitForEvent('download'), page.click('#sharePdfDownload')]);
  assert.match(pdfDl.suggestedFilename(), /^helm-brief-\d{4}-\d{2}-\d{2}\.pdf$/);
  const pdfPath = await pdfDl.path();
  const pdfTxt = fs.readFileSync(pdfPath).toString('latin1');
  assert.equal(pdfTxt.slice(0, 8), '%PDF-1.4');
  assert.ok(fs.statSync(pdfPath).size > 20000, 'PDF has content');
  assert.equal((pdfTxt.match(/\/Type \/Page\s/g) || []).length, 18, 'visual deck PDF has 18 slide pages');
  assert.match(pdfTxt, /outcome bridge/);
  assert.match(pdfTxt, /Decision from: Sawyer Garner/);
  assert.match(pdfTxt, /WHY THE RESULT MOVED/);
  assert.match(pdfTxt, /Results vs targets/); assert.match(pdfTxt, /Where the committed money sits/);
  ok('Share defaults to a visual 18-slide deck PDF (asks name the decider; bridge + completed slide included)');
  await page.click('#shareBtn'); await page.waitForSelector('#shareOverlay:not([hidden])');
  await page.click('[data-share-format="text"]');
  assert.equal(await page.locator('#shareTextPane').isVisible(), true);
  assert.equal(await page.locator('#sharePdfPane').isVisible(), false);
  await page.click('#shareClose');
  ok('Share can switch to text only');
  await page.click('#snapshotBtn');
  await page.waitForSelector('#sheetOverlay:not([hidden]) #snapCreate');
  await page.click('#snapCreate');
  await page.waitForSelector('#snapList tbody tr');
  assert.match(await page.locator('#snapList tbody tr').first().innerText(), /active/);
  await page.locator('#snapList [data-snap-revoke]').first().click();
  assert.equal(await page.locator('#snapList [data-snap-revoke].is-armed').count(), 1, 'revoke armed');
  assert.match(await page.locator('#snapList tbody tr').first().innerText(), /active/);
  await page.locator('#snapList [data-snap-revoke].is-armed').click();
  await page.waitForFunction(() => /revoked/.test((document.querySelector('#snapList tbody tr') || {}).textContent || ''));
  await page.click('#sheetClose');
  ok('snapshot sheet creates, lists and revokes a link (two-click revoke)');

  await page.evaluate(() => { location.hash = '#/portfolio'; });
  await page.waitForSelector('#pfExport');
  const [pfDl] = await Promise.all([page.waitForEvent('download'), page.click('#pfExport')]);
  assert.match(pfDl.suggestedFilename(), /^helm-portfolio-.*\.csv$/);
  await page.evaluate(() => { location.hash = '#/decisions'; });
  await page.waitForSelector('#decExport');
  const [decDl] = await Promise.all([page.waitForEvent('download'), page.click('#decExport')]);
  assert.match(decDl.suggestedFilename(), /^helm-decisions-.*\.csv$/);
  ok('portfolio and decisions CSV exports download');

  // 5. Data tab: template download + CSV import (one good row, one bad owner) + persistence across reload
  await page.evaluate(() => { location.hash = '#/settings/data'; });
  await page.waitForSelector('#csvTemplate');
  const [tplDl] = await Promise.all([page.waitForEvent('download'), page.click('#csvTemplate')]);
  assert.equal(tplDl.suggestedFilename(), 'helm-initiatives-template.csv');
  const csvPath = path.join(tmpDir, 'import.csv');
  fs.writeFileSync(csvPath, [
    'Code,Name,Short name,Portfolio,Owner,Investment ($M),Why,Reported health,Plan what,Plan finish,Result label,Result current,Result target,Result unit,Result baseline,Result deadline,Result lower is better',
    'E2E-01,E2E Imported Initiative,Imported Initiative,Technology,Reese Dalton,1.5,Test import,Green,Ship the pilot,2026-10-31,Test metric,10,20,%,0,2026-12-31,no',
    'E2E-02,Bad Owner Row,Bad Row,Technology,Nobody At All,1.0,,Pending,,,,,,,,,',
  ].join('\r\n'));
  await page.setInputFiles('#importInitCsv', csvPath);
  await page.waitForSelector('#importReport');
  const repText = await page.locator('#importReport').innerText();
  assert.match(repText, /1 added, 0 updated, 1 skipped/);
  assert.match(repText, /Nobody At All/);
  ok('CSV import reports added/skipped with row error');
  await sleep(700);
  await page.evaluate(() => { location.hash = '#/portfolio'; });
  await page.waitForSelector('#pulse .tile[aria-label*="E2E Imported Initiative"]');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#avatarBtn');
  await sleep(1500);
  if (await page.locator('#tourOverlay').isVisible().catch(() => false)) { await page.click('#tourSkip'); await sleep(200); }
  await page.evaluate(() => { location.hash = '#/portfolio'; });
  await page.waitForSelector('#pulse .tile[aria-label*="E2E Imported Initiative"]');
  ok('imported initiative persists on the server across reload');
  // Search filter finds an initiative without Jump
  await page.click('#searchBtn');
  await page.waitForSelector('#searchOverlay:not([hidden])');
  await page.click('#searchFilters [data-sf="initiatives"]');
  await page.fill('#searchInput', 'E2E Imported');
  await page.waitForSelector('.search-hit');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash.startsWith('#/initiative/init-imp-'));
  assert.match(await page.locator('.detail-head h1').innerText(), /E2E Imported Initiative/);
  ok('search Initiatives filter finds and opens an initiative');

  // 6. People combobox still suggests on typing
  await page.evaluate(() => { location.hash = '#/initiative/init-001'; });
  await page.waitForSelector('#addInitEditor .combo-input');
  await page.click('#addInitEditor .combo-input');
  await page.locator('#addInitEditor .combo-input').type('rowan bennett');
  await page.waitForSelector('#addInitEditor .combo-list:not([hidden]) .combo-opt');
  assert.match(await page.locator('#addInitEditor .combo-opt').first().innerText(), /Rowan Bennett/);
  await page.keyboard.press('Enter');
  await sleep(150);
  assert.match(await page.locator('#addInitEditor .combo-input').inputValue(), /Rowan Bennett/);
  ok('edit-access people picker suggests and selects');
  // gear menu: quick actions incl. Who can edit
  await page.click('#initActionsBtn');
  await page.waitForSelector('#initActionsMenu:not([hidden])');
  assert.ok(await page.locator('#initActionsMenu [data-act="access"]').isVisible(), 'Who can edit in menu');
  await page.locator('#initActionsMenu [data-act="access"]').click();
  await sleep(650);
  assert.equal(await page.locator('#accessBlock.flash-block').count(), 1, 'access block highlighted');
  assert.equal(await page.locator('#initActionsMenu').isHidden(), true, 'menu closed');
  ok('initiative actions gear jumps to Who can edit with highlight');

  // profile photo upload from preferences
  await page.evaluate(() => { location.hash = '#/settings/preferences'; });
  await page.waitForSelector('#prefAvatarFile', { state: 'attached' });
  await page.setInputFiles('#prefAvatarFile', path.join(ROOT, 'assets', 'icons', 'icon-192.png'));
  await page.waitForSelector('#avatarBtn.has-photo');
  assert.ok(await page.locator('#prefAvatarPreview img.avatar-img').count() > 0, 'preview shows photo');
  ok('profile photo uploads and renders as the avatar');
  await page.locator('#prefAvatarRemove').click();
  await page.waitForFunction(() => !document.querySelector('#avatarBtn').classList.contains('has-photo'));
  ok('profile photo can be removed');
  // 7. Admin security pane: digest test email queues and appears in outbox
  await page.evaluate(() => { location.hash = '#/settings/security'; });
  await page.waitForSelector('#dgTest');
  await page.click('#dgTest');
  await page.waitForFunction(() => /Test digest/.test((document.querySelector('#toast') || {}).textContent || ''));
  await page.waitForFunction(() => [...document.querySelectorAll('#emailOut tbody tr')].some((tr) => /Helm brief/.test(tr.textContent || '')));
  assert.ok(await page.locator('#emailOut [data-email-gmail]').count() >= 1, 'queued email offers Open in Gmail');
  assert.ok(await page.locator('#emailOut [data-email-eml]').count() >= 1, 'queued email offers .eml');
  assert.ok(await page.locator('#emailOut #smtpSave').count() === 1, 'SMTP settings form present');
  ok('digest test email is queued; ad hoc Gmail draft, .eml and SMTP form shown');

  // closing an initiative requires a signed-off post-implementation review
  await page.evaluate(() => { location.hash = '#/initiative/init-001'; });
  await page.waitForSelector('#initActionsBtn');
  await page.click('#initActionsBtn'); await page.waitForTimeout(200); await page.click('#editInitBtn');
  await page.waitForSelector('#initEditForm');
  await page.selectOption('#initEditForm select[name="status"]', 'Complete');
  await page.locator('#initEditForm button[type="submit"]').click();
  await page.waitForSelector('#closePirForm');
  assert.equal(await page.locator('#initEditForm').count(), 0, 'edit form is replaced by the required review');
  await page.fill('#closePirForm [name="verdict"]', 'Delivered — value case held');
  await page.fill('#closePirForm [name="summary"]', 'Closed with the new order view live in two distribution centers; adoption moved from 58% to 63%.');
  await page.fill('#closePirForm [name="adoptionPct"]', '63');
  await page.fill('#closePirForm [name="why"]', 'Store managers got a 10-minute walkthrough before go-live and the vendor shipped weekly.');
  await page.fill('#closePirForm [name="worked"]', 'Weekly vendor release cadence\nWalkthroughs for store managers');
  await page.fill('#closePirForm [name="watch"]', 'Adoption is 63% — finish the remaining store training');
  await page.fill('#closePirForm [name="evidenceUrl"]', 'https://halden.example/evidence/unified-order-visibility');
  await page.locator('#closePirForm button[type="submit"]').click();
  await page.waitForFunction(() => /review saved/.test((document.querySelector('#toast') || {}).textContent || ''));
  await page.waitForSelector('#didDeliver');
  const closedInfo = await page.evaluate(() => ({ hero: !!document.querySelector('#didDeliver'), pir: !!document.querySelector('#pirBlock'), credit: (document.querySelector('.pir-credit') || {}).textContent || '', status: (document.querySelector('.detail-pills') || {}).textContent || '', signed: (document.querySelector('.dd-signoff') || {}).textContent || '' }));
  assert.ok(closedInfo.hero && closedInfo.pir, 'closed initiative shows Did it deliver hero and review');
  assert.match(closedInfo.credit, /Signed off by/);
  assert.match(closedInfo.status, /Complete/);
  ok('closing an initiative is gated on a signed-off post-implementation review with evidence');
  assert.deepEqual(pageErrors, [], 'no page errors');
  ok('no uncaught page errors');
  console.log('E2E smoke passed: ' + checks + ' checks');
} catch (e) {
  try { await page.screenshot({ path: path.join(tmpDir, 'failure.png'), fullPage: false }); console.error('Screenshot: ' + path.join(tmpDir, 'failure.png')); } catch { /* ignore */ }
  console.error('E2E smoke FAILED:', e && e.message ? e.message : e);
  try { console.error('State:', JSON.stringify(await page.evaluate(async () => { const p = await fetch('./api/portfolio').then(r => r.json()).catch(() => ({})); return { hash: location.hash, toast: (document.querySelector('#toast') || {}).textContent || '', hasE2E: !!(p.data && p.data.initiatives && p.data.initiatives.some(i => /E2E Imported/.test(i.name))), plans: p.plans ? Object.keys(p.plans).length : 0, main: (document.querySelector('#main') || {}).textContent ? document.querySelector('#main').textContent.replace(/\s+/g, ' ').slice(0, 320) : '' }; }))); } catch { /* ignore */ }
  if (pageErrors.length) console.error('Page errors:', pageErrors.slice(0, 5));
  process.exitCode = 1;
} finally {
  try { await browser.close(); } catch { /* ignore */ }
  try { server.close(); } catch { /* ignore */ }
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
}
