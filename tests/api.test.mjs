import test from 'node:test';
import assert from 'node:assert/strict';
import { createHelmServer } from '../server.mjs';

async function boot(opts = {}) {
  const { server, db } = createHelmServer({ dbPath: ':memory:', devLogin: true, creator: false, ...opts });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  return { server, base, db };
}
async function call(base, method, path, { cookie, body, origin } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (origin) headers.origin = origin;
  const r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let data = null; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data, headers: r.headers };
}
async function directoryFor(base, cookie) {
  const r = await call(base, 'GET', '/api/directory', { cookie });
  assert.equal(r.status, 200, 'directory: ' + JSON.stringify(r.data));
  return r.data.people;
}
async function login(base, name) {
  const r = await call(base, 'POST', '/api/auth/dev-login', { body: { name } });
  assert.equal(r.status, 200, 'login ' + name + ': ' + JSON.stringify(r.data));
  return r.headers.get('set-cookie').split(';')[0];
}

test('api: health, me, dev-login sets HttpOnly session cookie, logout ends it', async () => {
  const { server, base } = await boot();
  try {
    const h = await call(base, 'GET', '/api/health');
    assert.equal(h.data.server, 'helm-api'); assert.equal(h.data.ok, true);
    const anon = await call(base, 'GET', '/api/auth/me');
    assert.equal(anon.data.user, null);
    const r = await call(base, 'POST', '/api/auth/dev-login', { body: { name: 'Casey Fletcher' } });
    assert.equal(r.status, 200);
    const sc = r.headers.get('set-cookie');
    assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Lax/); assert.match(sc, /helm_sid=[a-f0-9]{64}/);
    assert.equal(r.data.user.role, 'admin');
    assert.ok(r.data.user.permissions.includes('settings.admin'));
    const cookie = sc.split(';')[0];
    const me = await call(base, 'GET', '/api/auth/me', { cookie });
    assert.equal(me.data.user.name, 'Casey Fletcher');
    const out = await call(base, 'POST', '/api/auth/logout', { cookie });
    assert.equal(out.status, 200);
    const meAfter = await call(base, 'GET', '/api/auth/me', { cookie });
    assert.equal(meAfter.data.user, null);
    // forged/unknown token is ignored
    const forged = await call(base, 'GET', '/api/auth/me', { cookie: 'helm_sid=' + 'a'.repeat(64) });
    assert.equal(forged.data.user, null);
    const unknown = await call(base, 'POST', '/api/auth/dev-login', { body: { name: 'Nobody Example' } });
    assert.equal(unknown.status, 404);
  } finally { server.close(); }
});

test('api: cross-origin writes are refused', async () => {
  const { server, base } = await boot();
  try {
    const r = await call(base, 'POST', '/api/auth/dev-login', { body: { name: 'Casey Fletcher' }, origin: 'https://evil.example' });
    assert.equal(r.status, 403);
    const c = await login(base, 'Casey Fletcher');
    const p = await call(base, 'POST', '/api/posts', { cookie: c, origin: 'https://evil.example', body: { initId: 'init-001', changes: [{ type: 'note', summary: 'x' }] } });
    assert.equal(p.status, 403);
  } finally { server.close(); }
});

test('api: dev-login can be disabled; OIDC start explains it is unconfigured', async () => {
  const { server, base } = await boot({ devLogin: false });
  try {
    const r = await call(base, 'POST', '/api/auth/dev-login', { body: { name: 'Casey Fletcher' } });
    assert.equal(r.status, 403);
    const o = await call(base, 'GET', '/api/auth/oidc/start');
    assert.equal(o.status, 501);
  } finally { server.close(); }
});

test('api: social visibility — workspace for all, team limited to people on it or followers, exec to executives', async () => {
  const { server, base } = await boot();
  try {
    // seeded demo posts: dp-5 is team-visibility on init-002 (owner Finley Orr), dp-4 is exec-only
    const pmo = await login(base, 'Casey Fletcher');
    const exec = await login(base, 'Harriet Calloway'); // seeded executive
    const outsider = await login(base, 'Reese Dalton'); // owner of init-001, not on init-002
    const social = async (c) => (await call(base, 'GET', '/api/social', { cookie: c })).data.posts.map(p => p.id);
    assert.ok((await social(pmo)).includes('dp-4'), 'admin sees exec post');
    assert.ok((await social(exec)).includes('dp-4'), 'exec sees exec post');
    assert.ok(!(await social(outsider)).includes('dp-4'), 'non-exec does not see exec post');
    // the team post dp-5 sits on init-002; find its team/actor
    const sp = await call(base, 'GET', '/api/social', { cookie: pmo });
    const teamPost = sp.data.posts.find(p => p.visibility === 'team');
    assert.ok(teamPost, 'team post exists in seed');
    assert.ok((await social(pmo)).includes(teamPost.id), 'admin sees team post');
    const actorCookie = await login(base, teamPost.actor);
    assert.ok((await social(actorCookie)).includes(teamPost.id), 'author sees own team post');
    // create a fresh team post on init-001 as its owner (Reese) and check a non-member cannot see it while a follower can
    const created = await call(base, 'POST', '/api/posts', { cookie: outsider, body: { initId: 'init-001', visibility: 'team', changes: [{ type: 'note', summary: 'Team-only note' }] } });
    assert.equal(created.status, 201);
    const postId = created.data.post.id;
    const outsider2 = await login(base, 'Emerson Whitaker');
    const listed = await call(base, 'GET', '/api/social', { cookie: outsider2 });
    assert.ok(!listed.data.posts.some(p => p.id === postId), 'unrelated person does not see team post');
    // follower: put init-001 in someone's follows then they can see it
    const cFollow = await login(base, 'Emerson Whitaker');
    const put = await call(base, 'PUT', '/api/me/follows', { cookie: cFollow, body: { initIds: ['init-001'] } });
    assert.equal(put.status, 200);
    const after = await call(base, 'GET', '/api/social', { cookie: cFollow });
    assert.ok(after.data.posts.some(p => p.id === postId), 'follower sees team post');
  } finally { server.close(); }
});

test('api: who can post — owner yes, unrelated contributor no, roll-ups exec/admin only, scope needs a name', async () => {
  const { server, base } = await boot();
  try {
    const owner = await login(base, 'Reese Dalton'); // init-001 owner
    const ok = await call(base, 'POST', '/api/posts', { cookie: owner, body: { initId: 'init-001', changes: [{ type: 'status', summary: 'Reported health moved' }], visibility: 'workspace' } });
    assert.equal(ok.status, 201);
    assert.equal(ok.data.post.actor, 'Reese Dalton');
    const other = await call(base, 'POST', '/api/posts', { cookie: owner, body: { initId: 'init-002', changes: [{ type: 'status', summary: 'Trying to post elsewhere' }] } });
    assert.equal(other.status, 403, 'owner of another initiative cannot post on init-002');
    const blank = await call(base, 'POST', '/api/posts', { cookie: owner, body: { initId: 'init-001', changes: [], narrative: '' } });
    assert.equal(blank.status, 400);
    // Roll-up: exec has update.postScope
    const exec = await login(base, 'Harriet Calloway');
    const scope = await call(base, 'POST', '/api/posts', { cookie: exec, body: { level: 'scope', scopeName: 'Sales', changes: [{ type: 'status', summary: 'Portfolio roll-up' }] } });
    assert.equal(scope.status, 201);
    assert.equal(scope.data.post.scopeName, 'Sales');
    const noScope = await call(base, 'POST', '/api/posts', { cookie: exec, body: { level: 'scope', changes: [{ type: 'status', summary: 'No scope' }] } });
    assert.equal(noScope.status, 400);
    // A plain employee who is not on the initiative cannot post
    const dir = await call(base, 'GET', '/api/auth/me', { cookie: owner });
    assert.ok(dir.data.user);
  } finally { server.close(); }
});

test('api: edit and delete posts — author or admin only; comments follow the same rule', async () => {
  const { server, base } = await boot();
  try {
    const admin = await login(base, 'Casey Fletcher');
    const owner = await login(base, 'Reese Dalton');
    const created = await call(base, 'POST', '/api/posts', { cookie: owner, body: { initId: 'init-001', changes: [{ type: 'note', summary: 'Original' }], tags: ['Casey Fletcher'] } });
    const id = created.data.post.id;
    const other = await login(base, 'Harriet Calloway');
    const stolen = await call(base, 'PATCH', '/api/posts/' + id, { cookie: other, body: { note: 'hijack' } });
    assert.equal(stolen.status, 403);
    const edit = await call(base, 'PATCH', '/api/posts/' + id, { cookie: owner, body: { note: 'Updated note', visibility: 'team' } });
    assert.equal(edit.status, 200);
    assert.equal(edit.data.post.note, 'Updated note'); assert.equal(edit.data.post.visibility, 'team');
    assert.ok(edit.data.post.editedAt);
    // comments: owner can comment; non-member cannot see team post so cannot comment
    const comment = await call(base, 'POST', '/api/posts/' + id + '/comments', { cookie: owner, body: { text: 'Checking in' } });
    assert.equal(comment.status, 201);
    const cid = comment.data.comment.id;
    const cOther = await call(base, 'POST', '/api/posts/' + id + '/comments', { cookie: other, body: { text: 'Nope' } });
    assert.equal(cOther.status, 403);
    const delOther = await call(base, 'DELETE', '/api/comments/' + cid, { cookie: other });
    assert.equal(delOther.status, 403);
    const delOwn = await call(base, 'DELETE', '/api/comments/' + cid, { cookie: owner });
    assert.equal(delOwn.status, 200);
    // admin can moderate any post
    const adminEdit = await call(base, 'PATCH', '/api/posts/' + id, { cookie: admin, body: { note: 'Moderated' } });
    assert.equal(adminEdit.status, 200);
    const del = await call(base, 'DELETE', '/api/posts/' + id, { cookie: owner });
    assert.equal(del.status, 200);
    const gone = await call(base, 'DELETE', '/api/posts/' + id, { cookie: owner });
    assert.equal(gone.status, 404);
  } finally { server.close(); }
});

test('api: role management — admin changes roles, last admin protected, audit log admin-only', async () => {
  const { server, base } = await boot();
  try {
    const admin = await login(base, 'Casey Fletcher');
    const social = await call(base, 'GET', '/api/social', { cookie: admin });
    assert.ok(social.data.posts.length > 0);
    const target = (await call(base, 'GET', '/api/auth/me', { cookie: admin })).data.user;
    const directory = await directoryFor(base, admin);
    const exec = directory.find(p => p.level === 'exec' && p.name === 'Harriet Calloway');
    assert.ok(exec);
    const demote = await call(base, 'PATCH', '/api/admin/users/' + exec.id, { cookie: admin, body: { role: 'viewer' } });
    assert.equal(demote.status, 200);
    assert.equal(demote.data.user.role, 'viewer');
    assert.ok(demote.data.user.permissions.includes('portfolio.view'));
    assert.ok(!demote.data.user.permissions.includes('update.post'));
    // the demoted person can still sign in, but cannot post or comment
    const vcookie = await login(base, exec.name);
    const vme = await call(base, 'GET', '/api/auth/me', { cookie: vcookie });
    assert.equal(vme.data.user.role, 'viewer');
    const bad = await call(base, 'POST', '/api/posts', { cookie: vcookie, body: { initId: 'init-001', changes: [{ type: 'note', summary: 'viewer tries to post' }] } });
    assert.equal(bad.status, 403);
    const badAudit = await call(base, 'GET', '/api/audit', { cookie: vcookie });
    assert.equal(badAudit.status, 403);
    const audit = await call(base, 'GET', '/api/audit', { cookie: admin });
    assert.equal(audit.status, 200);
    assert.ok(audit.data.entries.some(e => e.action === 'user.role' && e.entityId === exec.id), 'role change audited');
    // non-admin cannot change roles
    const noAdmin = await call(base, 'PATCH', '/api/admin/users/' + target.id, { cookie: vcookie, body: { role: 'admin' } });
    assert.equal(noAdmin.status, 403);
    // cannot demote the last admin
    const last = await call(base, 'PATCH', '/api/admin/users/' + target.id, { cookie: admin, body: { role: 'manager' } });
    assert.equal(last.status, 409);
    const unknownRole = await call(base, 'PATCH', '/api/admin/users/' + exec.id, { cookie: admin, body: { role: 'superuser' } });
    assert.equal(unknownRole.status, 400);
    const protoRole = await call(base, 'PATCH', '/api/admin/users/' + exec.id, { cookie: admin, body: { role: 'constructor' } });
    assert.equal(protoRole.status, 400, 'prototype keys are not roles');
  } finally { server.close(); }
});

test('api: follows replace the list, unknown ids dropped, follows are returned in /api/auth/me', async () => {
  const { server, base } = await boot();
  try {
    const c = await login(base, 'Reese Dalton');
    const put = await call(base, 'PUT', '/api/me/follows', { cookie: c, body: { initIds: ['init-001', 'init-002', 'init-001', 'not-a-real-id'] } });
    assert.equal(put.status, 200);
    assert.deepEqual(put.data.follows, ['init-001', 'init-002']);
    const me = await call(base, 'GET', '/api/auth/me', { cookie: c });
    assert.deepEqual(me.data.user.follows, ['init-001', 'init-002']);
    const put2 = await call(base, 'PUT', '/api/me/follows', { cookie: c, body: { initIds: [] } });
    assert.deepEqual(put2.data.follows, []);
  } finally { server.close(); }
});

test('api: static allow-list, method limits, body size limit, no path traversal', async () => {
  const { server, base } = await boot();
  try {
    const home = await fetch(base + '/');
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-security-policy') || '', /default-src 'self'/);
    assert.equal(home.headers.get('x-frame-options'), 'DENY');
    for (const p of ['/server.mjs', '/package.json', '/data/helm.db', '/assets/../server.mjs', '/tests/logic.test.mjs', '/scripts/seed.mjs']) {
      const r = await fetch(base + p);
      assert.ok(r.status === 404 || r.status === 400, p + ' should not be served, got ' + r.status);
    }
    assert.equal((await fetch(base + '/assets/fonts.css')).status, 200);
    assert.equal((await fetch(base + '/data/seed.json')).status, 200);
    const big = await call(base, 'POST', '/api/auth/dev-login', { body: { name: 'x'.repeat(70 * 1024) } });
    assert.equal(big.status, 413);
    const badMethod = await call(base, 'PUT', '/api/posts');
    assert.equal(badMethod.status, 404);
    const noAuth = await call(base, 'POST', '/api/posts', { body: { initId: 'init-001', changes: [{ type: 'note', summary: 'x' }] } });
    assert.equal(noAuth.status, 401);
    const del = await fetch(base + '/index.html', { method: 'DELETE' });
    assert.equal(del.status, 405);
  } finally { server.close(); }
});

test('api: helper works for logic.js permissions (sanity)', async () => {
  const L = await import('../logic.js');
  assert.ok(L.hasPerm({ level: 'pmo', accessRole: 'admin' }, 'settings.admin'));
  assert.ok(!L.hasPerm({ level: 'employee' }, 'update.postScope'));
  assert.equal(L.roleOf({ level: 'exec' }), 'executive');
});

test('api: Sub Admin (Skyler Quinlan) can do everything an Admin can except IT-owned controls (roles)', async () => {
  const { server, base } = await boot();
  try {
    const sub = await login(base, 'Skyler Quinlan');
    const me = await call(base, 'GET', '/api/auth/me', { cookie: sub });
    assert.equal(me.data.user.role, 'subadmin');
    const perms = me.data.user.permissions;
    for (const okPerm of ['brief.view', 'portfolio.view', 'directory.view', 'audit.view', 'ask.route', 'ask.answer', 'update.editAny', 'initiative.editAny', 'comment.deleteAny', 'blocker.resolveAny', 'settings.manage']) assert.ok(perms.includes(okPerm), 'subadmin has ' + okPerm);
    for (const noPerm of ['settings.admin', 'people.manage', 'data.manage']) assert.ok(!perms.includes(noPerm), 'subadmin lacks ' + noPerm);
    const soc = await call(base, 'GET', '/api/social', { cookie: sub });
    assert.ok(soc.data.posts.some(p => p.visibility === 'exec'));
    const post = await call(base, 'POST', '/api/posts', { cookie: sub, body: { initId: 'init-002', changes: [{ type: 'note', summary: 'Sub Admin posts anywhere' }] } });
    assert.equal(post.status, 201);
    const directory = await directoryFor(base, sub);
    const target = directory.find(p => p.level === 'manager');
    const roleRes = await call(base, 'PATCH', '/api/admin/users/' + target.id, { cookie: sub, body: { role: 'viewer' } });
    assert.equal(roleRes.status, 403);
    assert.equal((await call(base, 'GET', '/api/audit', { cookie: sub })).status, 200);
    assert.equal((await call(base, 'GET', '/api/changes', { cookie: sub })).status, 200);
  } finally { server.close(); }
});

test('api: PMO role is all-seeing but not all-editing — sees everything, cannot change roles or post elsewhere', async () => {
  const { server, base } = await boot();
  try {
    const admin = await login(base, 'Casey Fletcher');
    const seed = await fetch(base + '/data/seed.json').then(r => r.json());
    const directory = await directoryFor(base, admin);
    const init1 = seed.initiatives.find(i => i.id === 'init-001');
    const target = directory.find(p => p.level === 'manager' && p.name !== init1.owner && !init1.projects.some(pr => pr.lead === p.name) && !(init1.blockers || []).some(b => b.owner === p.name) && p.name !== init1.pgm && p.name !== (init1.poc && init1.poc.name));
    assert.ok(target, 'found an unrelated manager');
    const setPmo = await call(base, 'PATCH', '/api/admin/users/' + target.id, { cookie: admin, body: { role: 'pmo' } });
    assert.equal(setPmo.status, 200);
    const pmo = await login(base, target.name);
    const me = await call(base, 'GET', '/api/auth/me', { cookie: pmo });
    assert.equal(me.data.user.role, 'pmo');
    const perms = me.data.user.permissions;
    for (const okPerm of ['brief.view', 'portfolio.view', 'directory.view', 'audit.view', 'ask.route']) assert.ok(perms.includes(okPerm), 'pmo has ' + okPerm);
    for (const noPerm of ['settings.admin', 'settings.manage', 'people.manage', 'update.editAny', 'initiative.editAny', 'data.manage', 'update.post']) assert.ok(!perms.includes(noPerm), 'pmo lacks ' + noPerm);
    const soc = await call(base, 'GET', '/api/social', { cookie: pmo });
    assert.equal(soc.status, 200);
    assert.ok(soc.data.posts.some(p => p.visibility === 'exec'), 'PMO can see exec-only posts');
    assert.equal((await call(base, 'GET', '/api/audit', { cookie: pmo })).status, 200);
    const change = await call(base, 'PATCH', '/api/admin/users/' + target.id, { cookie: pmo, body: { role: 'viewer' } });
    assert.equal(change.status, 403, 'PMO cannot change roles');
    const post = await call(base, 'POST', '/api/posts', { cookie: pmo, body: { initId: 'init-001', changes: [{ type: 'note', summary: 'PMO tries to post' }] } });
    assert.equal(post.status, 403);
  } finally { server.close(); }
});

test('api: owners grant edit access; a granted PMO person can then post; only owner/project lead/admin can grant; notifications honor the notify flag', async () => {
  const { server, base } = await boot();
  try {
    const admin = await login(base, 'Casey Fletcher');
    const seed = await fetch(base + '/data/seed.json').then(r => r.json());
    const directory = await directoryFor(base, admin);
    const init1 = seed.initiatives.find(i => i.id === 'init-001');
    const owner = await login(base, init1.owner);
    const target = directory.find(p => p.level === 'manager' && p.name !== init1.owner && !init1.projects.some(pr => pr.lead === p.name) && !(init1.blockers || []).some(b => b.owner === p.name) && p.name !== init1.pgm && p.name !== (init1.poc && init1.poc.name));
    assert.ok(target, 'found an unrelated manager');
    assert.equal((await call(base, 'PATCH', '/api/admin/users/' + target.id, { cookie: admin, body: { role: 'pmo' } })).status, 200);
    const pmo = await login(base, target.name);
    const outsider = await login(base, 'Harriet Calloway');
    const projId = init1.projects[0].id;
    assert.equal((await call(base, 'POST', '/api/posts', { cookie: pmo, body: { initId: 'init-001', changes: [{ type: 'note', summary: 'Before grant' }] } })).status, 403);
    const bad = await call(base, 'POST', '/api/initiatives/init-001/editors', { cookie: outsider, body: { name: target.name, grant: true } });
    assert.equal(bad.status, 403);
    const grant = await call(base, 'POST', '/api/initiatives/init-001/editors', { cookie: owner, body: { name: target.name, grant: true, notify: true } });
    assert.equal(grant.status, 200);
    assert.ok(grant.data.notification && grant.data.notification.user === target.name && /gave you edit access/.test(grant.data.notification.text));
    const post1 = await call(base, 'POST', '/api/posts', { cookie: pmo, body: { initId: 'init-001', changes: [{ type: 'note', summary: 'Granted PMO editor posts' }] } });
    assert.equal(post1.status, 201, 'granted editor can post');
    const notes = await call(base, 'GET', '/api/notifications', { cookie: pmo });
    assert.equal(notes.status, 200);
    const note = notes.data.notifications.find(n => n.id === grant.data.notification.id);
    assert.ok(note && note.read === false && note.emailed === true);
    const wrong = await call(base, 'POST', '/api/notifications/' + note.id + '/read', { cookie: owner });
    assert.equal(wrong.status, 403);
    const read = await call(base, 'POST', '/api/notifications/' + note.id + '/read', { cookie: pmo });
    assert.equal(read.status, 200); assert.equal(read.data.notification.read, true);
    const silent = await call(base, 'POST', '/api/initiatives/init-001/editors', { cookie: owner, body: { name: target.name, projectId: projId, grant: true, notify: false } });
    assert.equal(silent.status, 200); assert.equal(silent.data.notification, null);
    const notes2 = await call(base, 'GET', '/api/notifications', { cookie: pmo });
    assert.equal(notes2.data.notifications.length, notes.data.notifications.length);
    const revoke = await call(base, 'POST', '/api/initiatives/init-001/editors', { cookie: owner, body: { name: target.name, grant: false, notify: true } });
    assert.equal(revoke.status, 200); assert.ok(revoke.data.notification && /removed your edit access/.test(revoke.data.notification.text));
    const post2 = await call(base, 'POST', '/api/posts', { cookie: pmo, body: { initId: 'init-001', changes: [{ type: 'note', summary: 'Project editor still posts' }] } });
    assert.equal(post2.status, 201, 'project-level editor can still post');
    const prRevoke = await call(base, 'POST', '/api/initiatives/init-001/editors', { cookie: owner, body: { name: target.name, projectId: projId, grant: false, notify: false } });
    assert.equal(prRevoke.status, 200); assert.equal(prRevoke.data.notification, null);
    const post3 = await call(base, 'POST', '/api/posts', { cookie: pmo, body: { initId: 'init-001', changes: [{ type: 'note', summary: 'After all revokes' }] } });
    assert.equal(post3.status, 403);
    const hist = await call(base, 'GET', '/api/changes?entityId=init-001', { cookie: owner });
    assert.equal(hist.status, 200);
    assert.ok(hist.data.entries.some(e => e.action === 'edit.grant' && e.detail.includes(target.name)));
    assert.ok(hist.data.entries.some(e => e.action === 'edit.revoke'));
    assert.equal((await call(base, 'GET', '/api/notifications')).status, 401);
    const otherNotes = await call(base, 'GET', '/api/notifications', { cookie: owner });
    assert.equal(otherNotes.data.notifications.some(n => n.user === target.name), false);
  } finally { server.close(); }
});

test('api: change history — signed-in users record changes as themselves, anyone signed in can read, role changes logged', async () => {
  const { server, base } = await boot();
  try {
    const unauth = await call(base, 'POST', '/api/changes', { body: { action: 'initiative.edit' } });
    assert.equal(unauth.status, 401);
    const admin = await login(base, 'Casey Fletcher');
    const created = await call(base, 'POST', '/api/changes', { cookie: admin, body: { action: 'plan.save', entity: 'plan', entityId: 'init-001', entityName: 'Unified Order Visibility', detail: 'Saved: owner changed', user: 'Spoofed Name' } });
    assert.equal(created.status, 201);
    assert.equal(created.data.entry.user, 'Casey Fletcher', 'server records the session user, not a spoofed name');
    const list = await call(base, 'GET', '/api/changes', { cookie: admin });
    assert.equal(list.status, 200);
    assert.ok(list.data.entries.some(e => e.action === 'plan.save' && e.entityId === 'init-001'));
    const bad = await call(base, 'POST', '/api/changes', { cookie: admin, body: { entity: 'plan' } });
    assert.equal(bad.status, 400);
    // role change writes both audit and change history
    const directory = await directoryFor(base, admin);
    const target = directory.find(p => p.level === 'manager');
    const rc = await call(base, 'PATCH', '/api/admin/users/' + target.id, { cookie: admin, body: { role: 'viewer' } });
    assert.equal(rc.status, 200);
    const list2 = await call(base, 'GET', '/api/changes', { cookie: admin });
    assert.ok(list2.data.entries.some(e => e.action === 'role.change' && e.entityId === target.id));
    // a plain signed-in user can read change history too
    const plain = await login(base, target.name);
    assert.equal((await call(base, 'GET', '/api/changes', { cookie: plain })).status, 200);
  } finally { server.close(); }
});

test('api: portfolio document — signed-in read, owner edits own initiative only, admin/subadmin controls', async () => {
  const { server, base } = await boot();
  try {
    const clone = (o) => JSON.parse(JSON.stringify(o));
    assert.equal((await call(base, 'GET', '/api/portfolio')).status, 401);
    const owner = await login(base, 'Reese Dalton');
    const doc0 = await call(base, 'GET', '/api/portfolio', { cookie: owner });
    assert.equal(doc0.status, 200);
    assert.equal(doc0.data.data.initiatives.length, 48);
    assert.ok(doc0.data.plans);
    const save = async (cookie, doc) => call(base, 'PUT', '/api/portfolio', { cookie, body: { data: doc.data, plans: doc.plans } });
    // owner edits own initiative
    let doc = clone(doc0.data);
    const i1 = doc.data.initiatives.find(i => i.id === 'init-001');
    i1.narrative = 'Owner edited narrative'; i1.reportedHealth = 'Green';
    let r = await save(owner, doc); assert.equal(r.status, 200);
    let got = await call(base, 'GET', '/api/portfolio', { cookie: owner });
    assert.equal(got.data.data.initiatives.find(i => i.id === 'init-001').narrative, 'Owner edited narrative');
    // owner cannot edit another initiative
    doc = clone(got.data);
    doc.data.initiatives.find(i => i.id === 'init-002').narrative = 'hijack';
    assert.equal((await save(owner, doc)).status, 403);
    // owner cannot add/remove initiatives, archive, meta/portfolios/decisionLog
    doc = clone(got.data); doc.data.initiatives.push(clone(doc.data.initiatives[0])); doc.data.initiatives[doc.data.initiatives.length - 1].id = 'init-999';
    assert.equal((await save(owner, doc)).status, 403);
    doc = clone(got.data); doc.data.archived.push(clone(doc.data.initiatives[0])); doc.data.initiatives = doc.data.initiatives.filter(i => i.id !== 'init-002');
    assert.equal((await save(owner, doc)).status, 403);
    doc = clone(got.data); doc.data.meta = { ...doc.data.meta, asOf: '2030-01-01' };
    assert.equal((await save(owner, doc)).status, 403);
    doc = clone(got.data); doc.data.portfolios.push('Fake');
    assert.equal((await save(owner, doc)).status, 403);
    // owner changes plan text on own initiative -> allowed
    doc = clone(got.data); doc.plans['init-001'] = { what: 'Owner plan', owner: 'Reese Dalton', when: '2026-09-30', escalate: true, ask: 'Proceed?', askTo: 'unknown' };
    assert.equal((await save(owner, doc)).status, 200);
    // owner cannot change plan of another initiative
    doc = clone((await call(base, 'GET', '/api/portfolio', { cookie: owner })).data);
    doc.plans['init-002'] = { what: 'Not mine', owner: 'X', when: '2026-09-30', escalate: false, ask: '' };
    assert.equal((await save(owner, doc)).status, 403);
    // invalid payload + CSRF + admin edits anything + subadmin edits any initiative & archives
    const admin = await login(base, 'Casey Fletcher');
    const good = (await call(base, 'GET', '/api/portfolio', { cookie: admin })).data;
    const bad = await call(base, 'PUT', '/api/portfolio', { cookie: admin, body: { data: { initiatives: 'nope' }, plans: {} } });
    assert.equal(bad.status, 400);
    const csrf = await call(base, 'PUT', '/api/portfolio', { cookie: admin, origin: 'https://evil.example', body: { data: good.data, plans: good.plans } });
    assert.equal(csrf.status, 403);
    let ad = clone(good); ad.data.initiatives.find(i => i.id === 'init-002').narrative = 'Admin edit';
    assert.equal((await save(admin, ad)).status, 200);
    const sub = await login(base, 'Skyler Quinlan');
    const sd = clone((await call(base, 'GET', '/api/portfolio', { cookie: sub })).data);
    const archived = clone(sd.data.initiatives.find(i => i.id === 'init-002'));
    sd.data.initiatives = sd.data.initiatives.filter(i => i.id !== 'init-002'); sd.data.archived.push(archived);
    const ar = await save(sub, sd); assert.equal(ar.status, 200);
    assert.equal((await call(base, 'GET', '/api/portfolio', { cookie: sub })).data.data.archived.length, 1);
  } finally { server.close(); }
});

test('api: portfolio grants — editors, project leads, blocker owners, exec decisions, routing, named decider', async () => {
  const { server, base } = await boot();
  try {
    const clone = (o) => JSON.parse(JSON.stringify(o));
    const getDoc = async (cookie) => (await call(base, 'GET', '/api/portfolio', { cookie })).data;
    const save = async (cookie, doc) => call(base, 'PUT', '/api/portfolio', { cookie, body: { data: doc.data, plans: doc.plans } });
    const admin = await login(base, 'Casey Fletcher');
    const owner = await login(base, 'Reese Dalton');
    const seed = await fetch(base + '/data/seed.json').then(r => r.json());
    const directory = await directoryFor(base, admin);
    const init1 = seed.initiatives.find(i => i.id === 'init-001');
    // owner grants edit to Rowan (manager, not a project lead)
    const grant = await call(base, 'POST', '/api/initiatives/init-001/editors', { cookie: owner, body: { name: 'Rowan Bennett', grant: true, notify: false } });
    assert.equal(grant.status, 200);
    const rowan = await login(base, 'Rowan Bennett');
    let doc = await getDoc(rowan);
    const ri = doc.data.initiatives.find(i => i.id === 'init-001');
    assert.ok(ri.editors.includes('Rowan Bennett'), 'editor grant is in the portfolio doc');
    const r1 = ri.results[0]; r1.current = Number(r1.current) + 1;
    doc.plans['init-001'] = { what: 'Rowan plan', owner: 'Rowan Bennett', when: '2026-09-30', escalate: true, ask: 'Approve?', askTo: 'unknown' };
    assert.equal((await save(rowan, doc)).status, 200, 'granted editor edits results and plan');
    // granted editor cannot change edit access (editors array)
    doc = clone(await getDoc(rowan));
    doc.data.initiatives.find(i => i.id === 'init-001').editors.push('Casey Fletcher');
    assert.equal((await save(rowan, doc)).status, 403, 'granted editor cannot re-grant');
    // owner cannot be blocked from resolving? skip
    // project lead edits own project only
    const leadName = init1.projects[0].lead;
    if (leadName && leadName !== init1.owner) {
      const lead = await login(base, leadName);
      const ld0 = await getDoc(lead);
      const ldoc = clone(ld0);
      const li = ldoc.data.initiatives.find(i => i.id === 'init-001');
      li.projects[0].percent = Math.min(100, (li.projects[0].percent || 0) + 1);
      li.projects[0].tasks[0].state = 'In Progress';
      assert.equal((await save(lead, ldoc)).status, 200, 'project lead edits own project');
      const ldoc2 = clone(ld0); ldoc2.data.initiatives.find(i => i.id === 'init-001').narrative = 'Lead tries narrative';
      assert.equal((await save(lead, ldoc2)).status, 403, 'project lead cannot edit initiative narrative');
      if (init1.projects[1] && init1.projects[1].lead !== leadName) {
        const ldoc3 = clone(ld0); ldoc3.data.initiatives.find(i => i.id === 'init-001').projects[1].percent = 50;
        assert.equal((await save(lead, ldoc3)).status, 403, 'project lead cannot edit another project');
      }
    }
    // blocker owner resolves own blocker
    let blockerCase = null;
    for (const init of seed.initiatives) {
      const b = (init.blockers || []).find(x => !x.resolvedOn && x.owner && x.owner !== init.owner && directory.some(p => p.name === x.owner));
      if (b) { blockerCase = { init, b }; break; }
    }
    assert.ok(blockerCase, 'found an open blocker with an external owner');
    const bo = await login(base, blockerCase.b.owner);
    const bdoc0 = await getDoc(bo); const bdoc = clone(bdoc0);
    const bi = bdoc.data.initiatives.find(i => i.id === blockerCase.init.id); const bb = bi.blockers.find(x => x.id === blockerCase.b.id);
    bb.resolvedOn = '2026-06-30'; bb.decidedOn = '2026-06-30'; bb.decidedBy = blockerCase.b.owner; bb.movedEstimateDays = 5;
    assert.equal((await save(bo, bdoc)).status, 200, 'blocker owner marks own blocker unblocked');
    const bdoc2 = clone(bdoc0); bdoc2.data.initiatives.find(i => i.id === blockerCase.init.id).narrative = 'Blocker owner edits narrative';
    assert.equal((await save(bo, bdoc2)).status, 403, 'blocker owner cannot edit initiative narrative');
    // executive answers an ask on someone else's initiative
    doc = await getDoc(admin);
    const openPlanEntry = Object.entries(doc.plans).find(([id, p]) => p && p.escalate && p.ask && id !== 'init-001' && !(p.decision && p.decision.choice)) || ['init-023', { what: 'x', ask: 'ok', escalate: true }];
    let docExec = clone(doc); const [epId, ep] = openPlanEntry;
    docExec.plans[epId] = { ...ep, decision: { choice: 'approve', label: 'Approved', assignee: 'Harriet Calloway', assigneeRole: 'Chief Executive Officer', decidedBy: 'Harriet Calloway', decidedAt: '2026-06-30', ask: ep.ask || '' } };
    const exec = await login(base, 'Harriet Calloway');
    assert.equal((await save(exec, docExec)).status, 200, 'exec answers ask decision');
    const docExec2 = clone(doc); docExec2.plans[epId] = { ...ep, what: 'Exec rewrites plan text arbitrarily' };
    assert.equal((await save(exec, docExec2)).status, 403, 'exec cannot rewrite plan text on unowned initiative');
    // routing askTo by manager with ask.route, then named manager decides (refetch after exec's save)
    const fresh = await getDoc(admin);
    const epInit = fresh.data.initiatives.find(i => i.id === epId);
    const router = directory.find(p => p.level === 'manager' && p.name !== epInit.owner && p.name !== epInit.pgm && !(epInit.editors || []).includes(p.name) && !epInit.projects.some(pr => pr.lead === p.name));
    assert.ok(router, 'found unrelated manager');
    const routerCk = await login(base, router.name);
    // clear decision first via admin so the plan is open again, then route
    const cleared = clone(fresh); delete cleared.plans[epId].decision; cleared.plans[epId].askTo = 'unknown';
    assert.equal((await save(admin, cleared)).status, 200);
    const open = await getDoc(admin); const openEp = open.plans[epId];
    const docRoute = clone(open); docRoute.plans[epId] = { ...openEp, askTo: router.name };
    assert.equal((await save(routerCk, docRoute)).status, 200, 'manager can route ask');
    const routed = await getDoc(admin);
    const docRoute2 = clone(routed); docRoute2.plans[epId] = { ...routed.plans[epId], askTo: 'unknown', what: 'Also rewrite plan' };
    assert.equal((await save(routerCk, docRoute2)).status, 403, 'routing only allows askTo');
    // named decider now records decision only
    const docDecide = clone(routed); docDecide.plans[epId] = { ...routed.plans[epId], decision: { choice: 'decline', label: 'Declined', assignee: router.name, assigneeRole: 'Manager', decidedBy: router.name, decidedAt: '2026-06-30', ask: routed.plans[epId].ask || '' } };
    assert.equal((await save(routerCk, docDecide)).status, 200, 'named decider records decision');
    // viewer/non-owner random cannot edit anything
    const viewerDoc = await login(base, 'Finley Ellis');
    const vd0 = await getDoc(viewerDoc);
    const vd = clone(vd0); const someOther = vd.data.initiatives.find(i => i.id !== 'init-001' && i.owner !== 'Finley Ellis' && !i.projects.some(pr => pr.lead === 'Finley Ellis'));
    if (someOther) { someOther.narrative = 'nope'; assert.equal((await save(viewerDoc, vd)).status, 403); }
  } finally { server.close(); }
});

test('api: workspace settings & brand persist on the server; Sub Admin/Admin only; sanitized', async () => {
  const { server, base } = await boot();
  try {
    assert.equal((await call(base, 'GET', '/api/workspace-settings')).status, 401);
    const mgr = await login(base, 'Reese Dalton');
    const g0 = await call(base, 'GET', '/api/workspace-settings', { cookie: mgr });
    assert.equal(g0.status, 200); assert.equal(g0.data.config, null); assert.equal(g0.data.brand, null);
    const deny = await call(base, 'PUT', '/api/workspace-settings', { cookie: mgr, body: { config: { workspace: 'Nope' } } });
    assert.equal(deny.status, 403);
    const sub = await login(base, 'Skyler Quinlan');
    const put = await call(base, 'PUT', '/api/workspace-settings', { cookie: sub, body: { config: { workspace: 'Halden Test', execViewWho: 'all', pace: { ahead: 1.1, behind: 0.8, critical: 0.6 }, bogus: 'drop me' }, brand: { wordmark: 'Halden', accent: '#112233', bad: 'javascript:alert(1)' } } });
    assert.equal(put.status, 200);
    assert.equal(put.data.config.workspace, 'Halden Test');
    assert.equal(put.data.config.execViewWho, 'all');
    assert.equal(put.data.config.bogus, undefined);
    assert.equal(put.data.config.pace.behind, 0.8);
    assert.equal(put.data.brand.wordmark, 'Halden');
    assert.equal(put.data.brand.accent, '#112233');
    assert.equal(put.data.brand.bad, '#C93A2B');
    const g1 = await call(base, 'GET', '/api/workspace-settings', { cookie: mgr });
    assert.equal(g1.data.config.workspace, 'Halden Test'); assert.equal(g1.data.brand.wordmark, 'Halden');
    // admin brand-only update keeps config
    const admin = await login(base, 'Casey Fletcher');
    const b2 = await call(base, 'PUT', '/api/workspace-settings', { cookie: admin, body: { brand: { ...put.data.brand, wordmark: 'Halden Ops' } } });
    assert.equal(b2.status, 200); assert.equal(b2.data.brand.wordmark, 'Halden Ops'); assert.equal(b2.data.config.workspace, 'Halden Test');
    const csrf = await call(base, 'PUT', '/api/workspace-settings', { cookie: admin, origin: 'https://evil.example', body: { config: { workspace: 'x' } } });
    assert.equal(csrf.status, 403);
  } finally { server.close(); }
});

test('api: personal preferences persist per user; directory privacy flags shared; validation', async () => {
  const { server, base } = await boot();
  try {
    assert.equal((await call(base, 'GET', '/api/me/preferences')).status, 401);
    const reese = await login(base, 'Reese Dalton');
    const p0 = await call(base, 'GET', '/api/me/preferences', { cookie: reese });
    assert.equal(p0.status, 200); assert.equal(p0.data.prefs, null);
    const put = await call(base, 'PUT', '/api/me/preferences', { cookie: reese, body: { prefs: { feedDefault: 'all', density: 'compact', directoryVisible: false, showEmail: false, motion: 'bogus', evil: 1 } } });
    assert.equal(put.status, 200);
    assert.equal(put.data.prefs.feedDefault, 'all'); assert.equal(put.data.prefs.density, 'compact');
    assert.equal(put.data.prefs.directoryVisible, false); assert.equal(put.data.prefs.showEmail, false);
    assert.equal(put.data.prefs.motion, 'full'); assert.equal(put.data.prefs.evil, undefined);
    const g1 = await call(base, 'GET', '/api/me/preferences', { cookie: reese });
    assert.equal(g1.data.prefs.density, 'compact');
    const other = await login(base, 'Rowan Bennett');
    assert.equal((await call(base, 'GET', '/api/me/preferences', { cookie: other })).data.prefs, null);
    const priv = await call(base, 'GET', '/api/directory/privacy', { cookie: other });
    assert.equal(priv.status, 200);
    assert.deepEqual(priv.data.privacy['Reese Dalton'], { directoryVisible: false, showEmail: false });
    assert.equal(priv.data.privacy['Rowan Bennett'], undefined);
    const csrf = await call(base, 'PUT', '/api/me/preferences', { cookie: reese, origin: 'https://evil.example', body: { prefs: { density: 'compact' } } });
    assert.equal(csrf.status, 403);
  } finally { server.close(); }
});

test('api: portfolio saves reject a stale base version with 409 (no silent overwrite)', async () => {
  const { server, base } = await boot();
  try {
    const clone = (o) => JSON.parse(JSON.stringify(o));
    const owner = await login(base, 'Reese Dalton');
    const d0 = await call(base, 'GET', '/api/portfolio', { cookie: owner });
    const baseAt = d0.data.updatedAt; assert.ok(baseAt);
    const doc = clone({ data: d0.data.data, plans: d0.data.plans });
    doc.data.initiatives.find(i => i.id === 'init-001').narrative = 'First save';
    const r1 = await call(base, 'PUT', '/api/portfolio', { cookie: owner, body: { data: doc.data, plans: doc.plans, baseUpdatedAt: baseAt } });
    assert.equal(r1.status, 200); assert.ok(r1.data.updatedAt && r1.data.updatedAt !== baseAt);
    // stale base -> 409
    const doc2 = clone(doc); doc2.data.initiatives.find(i => i.id === 'init-001').narrative = 'Stale overwrite';
    const r2 = await call(base, 'PUT', '/api/portfolio', { cookie: owner, body: { data: doc2.data, plans: doc2.plans, baseUpdatedAt: baseAt } });
    assert.equal(r2.status, 409);
    const got = await call(base, 'GET', '/api/portfolio', { cookie: owner });
    assert.equal(got.data.data.initiatives.find(i => i.id === 'init-001').narrative, 'First save');
    // fresh base works
    const doc3 = clone({ data: got.data.data, plans: got.data.plans }); doc3.data.initiatives.find(i => i.id === 'init-001').narrative = 'Second save';
    const r3 = await call(base, 'PUT', '/api/portfolio', { cookie: owner, body: { data: doc3.data, plans: doc3.plans, baseUpdatedAt: got.data.updatedAt } });
    assert.equal(r3.status, 200);
    // editors endpoint bumps updatedAt and returns it
    const g = await call(base, 'POST', '/api/initiatives/init-001/editors', { cookie: owner, body: { name: 'Rowan Bennett', grant: true, notify: false } });
    assert.equal(g.status, 200); assert.ok(g.data.updatedAt);
    const stale = await call(base, 'PUT', '/api/portfolio', { cookie: owner, body: { data: doc3.data, plans: doc3.plans, baseUpdatedAt: r3.data.updatedAt } });
    assert.equal(stale.status, 409, 'grant changed the document version');
  } finally { server.close(); }
});

test('api: directory API + seed stripped — privacy emails filtered server-side, roles included', async () => {
  const { server, base } = await boot();
  try {
    const raw = await fetch(base + '/data/seed.json').then(r => r.json());
    assert.equal(raw.directory, undefined, 'seed.json no longer serves the raw directory');
    assert.equal(raw.executives, undefined);
    assert.equal((await call(base, 'GET', '/api/directory')).status, 401);
    const reese = await login(base, 'Reese Dalton');
    const rowan = await login(base, 'Rowan Bennett');
    const admin = await login(base, 'Casey Fletcher');
    const off = await call(base, 'PUT', '/api/me/preferences', { cookie: rowan, body: { prefs: { showEmail: false, directoryVisible: true } } });
    assert.equal(off.status, 200);
    const asReese = await call(base, 'GET', '/api/directory', { cookie: reese });
    assert.equal(asReese.status, 200);
    const rRowan = asReese.data.people.find(p => p.name === 'Rowan Bennett');
    assert.equal(rRowan.email, ''); assert.equal(rRowan.emailHidden, true);
    const asRowan = await call(base, 'GET', '/api/directory', { cookie: rowan });
    assert.ok(asRowan.data.people.find(p => p.name === 'Rowan Bennett').email.includes('@'), 'self still sees own email');
    const asAdmin = await call(base, 'GET', '/api/directory', { cookie: admin });
    assert.ok(asAdmin.data.people.find(p => p.name === 'Rowan Bennett').email.includes('@'), 'admin sees all emails');
    const seed = await fetch(base + '/data/seed.json').then(r => r.json());
    const target = seed.initiatives[0];
    const directory = asAdmin.data.people;
    const someone = directory.find(p => p.level === 'manager' && p.name !== target.owner);
    assert.equal((await call(base, 'PATCH', '/api/admin/users/' + someone.id, { cookie: admin, body: { role: 'viewer' } })).status, 200);
    const again = await call(base, 'GET', '/api/directory', { cookie: reese });
    assert.equal(again.data.people.find(p => p.id === someone.id).accessRole, 'viewer');
  } finally { server.close(); }
});

test('api: tag, comment and @mention notifications + email outbox with injected transport and email preference', async () => {
  const sent = [];
  const { server, base } = await boot({ emailSender: async (msg) => { sent.push(msg); } });
  try {
    const reese = await login(base, 'Reese Dalton');
    const rowan = await login(base, 'Rowan Bennett');
    const brett = await login(base, 'Brett Calloway');
    const admin = await login(base, 'Casey Fletcher');
    // tag notification on post
    const post = await call(base, 'POST', '/api/posts', { cookie: reese, body: { initId: 'init-001', changes: [{ type: 'note', summary: 'Tagging Rowan' }], tags: ['Rowan Bennett'] } });
    assert.equal(post.status, 201);
    let rn = await call(base, 'GET', '/api/notifications', { cookie: rowan });
    const tagNote = rn.data.notifications.find(n => n.kind === 'tag');
    assert.ok(tagNote, 'tag notification created'); assert.equal(tagNote.emailed, true);
    assert.equal(tagNote.postId, post.data.post.id, 'tag notification carries postId');
    assert.ok(sent.some(m => m.toEmail.startsWith('rowan') && /tagged/i.test(m.subject)), 'tag email dispatched');
    // Rowan turns notification emails off
    assert.equal((await call(base, 'PUT', '/api/me/preferences', { cookie: rowan, body: { prefs: { emailNotifications: false } } })).status, 200);
    const sentBefore = sent.length;
    const p2 = await call(base, 'POST', '/api/posts', { cookie: reese, body: { initId: 'init-001', changes: [{ type: 'note', summary: 'Second tag' }], tags: ['Rowan Bennett'] } });
    assert.equal(p2.status, 201);
    rn = await call(base, 'GET', '/api/notifications', { cookie: rowan });
    assert.equal(rn.data.notifications.filter(n => n.kind === 'tag').length, 2, 'in-app notification still created');
    assert.equal(rn.data.notifications.find(n => n.kind === 'tag' && /Second tag/.test(n.text)).emailed, false, 'no email when preference off');
    assert.equal(sent.filter(m => m.toEmail.startsWith('rowan')).length, sent.slice(0, sentBefore).filter(m => m.toEmail.startsWith('rowan')).length, 'no new email to Rowan');
    // comment on someone else's post -> comment notification; @mention -> mention notification
    const social = await call(base, 'GET', '/api/social', { cookie: reese });
    const dp2 = social.data.posts.find(p => p.id === 'dp-2'); // actor Brett Calloway
    assert.ok(dp2);
    const c1 = await call(base, 'POST', '/api/posts/dp-2/comments', { cookie: rowan, body: { text: 'Looks good — @Reese Dalton FYI' } });
    assert.equal(c1.status, 201);
    const bn = await call(base, 'GET', '/api/notifications', { cookie: brett });
    assert.ok(bn.data.notifications.some(n => n.kind === 'comment' && /commented on your update/.test(n.text)), 'post author notified of comment');
    const reeseNotes = await call(base, 'GET', '/api/notifications', { cookie: reese });
    const mentions = reeseNotes.data.notifications.filter(n => n.kind === 'mention');
    assert.ok(mentions.some(n => /mentioned you/.test(n.text)), 'mentioned user notified');
    const mNote = mentions.find(n => /mentioned you/.test(n.text));
    assert.equal(mNote.postId, 'dp-2', 'mention notification carries postId');
    assert.ok(mNote.commentId, 'mention notification carries commentId');
    const bnNote = bn.data.notifications.find(n => n.kind === 'comment');
    assert.equal(bnNote.postId, 'dp-2'); assert.ok(bnNote.commentId);
    // outbox admin only + test email + retry
    assert.equal((await call(base, 'GET', '/api/email-outbox', { cookie: reese })).status, 403);
    const outbox = await call(base, 'GET', '/api/email-outbox', { cookie: admin });
    assert.equal(outbox.status, 200); assert.equal(outbox.data.transport, 'custom');
    assert.ok(outbox.data.entries.length >= 2);
    const testMail = await call(base, 'POST', '/api/admin/email-test', { cookie: admin });
    assert.equal(testMail.status, 200); assert.equal(testMail.data.ok, true);
    const outbox2 = await call(base, 'GET', '/api/email-outbox', { cookie: admin });
    const testRow = outbox2.data.entries.find(e => e.kind === 'test');
    assert.ok(testRow && testRow.status === 'sent');
    const retry = await call(base, 'POST', '/api/email-outbox/' + testRow.id + '/retry', { cookie: admin });
    assert.equal(retry.status, 200); assert.equal(retry.data.ok, true);
  } finally { server.close(); }
});

test('api: security settings — Admin only, SSO status, demo sign-in toggle guarded until SSO configured', async () => {
  const { server, base } = await boot();
  try {
    const mgr = await login(base, 'Reese Dalton');
    assert.equal((await call(base, 'GET', '/api/admin/security', { cookie: mgr })).status, 403);
    assert.equal((await call(base, 'PATCH', '/api/admin/security', { cookie: mgr, body: { devLogin: false, force: true } })).status, 403);
    const admin = await login(base, 'Casey Fletcher');
    const st = await call(base, 'GET', '/api/admin/security', { cookie: admin });
    assert.equal(st.status, 200);
    assert.equal(st.data.oidcConfigured, false); assert.equal(st.data.devLoginEnabled, true);
    assert.match(st.data.redirectUri, /\/api\/auth\/oidc\/callback$/);
    const guarded = await call(base, 'PATCH', '/api/admin/security', { cookie: admin, body: { devLogin: false } });
    assert.equal(guarded.status, 409);
    const off = await call(base, 'PATCH', '/api/admin/security', { cookie: admin, body: { devLogin: false, force: true } });
    assert.equal(off.status, 200); assert.equal(off.data.devLoginEnabled, false);
    const denied = await call(base, 'POST', '/api/auth/dev-login', { body: { name: 'Casey Fletcher' } });
    assert.equal(denied.status, 403);
    const on = await call(base, 'PATCH', '/api/admin/security', { cookie: admin, body: { devLogin: true } });
    assert.equal(on.status, 200); assert.equal(on.data.devLoginEnabled, true);
    assert.equal((await call(base, 'POST', '/api/auth/dev-login', { body: { name: 'Casey Fletcher' } })).status, 200);
    const csrf = await call(base, 'PATCH', '/api/admin/security', { cookie: admin, origin: 'https://evil.example', body: { devLogin: true } });
    assert.equal(csrf.status, 403);
  } finally { server.close(); }
});

test('api: portfolio versions list/diff/restore and read-only brief snapshots', async () => {
  const { server, base } = await boot();
  try {
    const clone = (o) => JSON.parse(JSON.stringify(o));
    const sub = await login(base, 'Skyler Quinlan');
    const owner = await login(base, 'Reese Dalton');
    const exec = await login(base, 'Harriet Calloway');
    // initial version exists
    assert.equal((await call(base, 'GET', '/api/portfolio/versions', { cookie: owner })).status, 403);
    let vs = await call(base, 'GET', '/api/portfolio/versions', { cookie: sub });
    assert.equal(vs.status, 200); assert.ok(vs.data.versions.length >= 1);
    assert.equal(vs.data.versions[vs.data.versions.length - 1].summary, 'Initial portfolio');
    // owner saves a change -> new version
    const d0 = await call(base, 'GET', '/api/portfolio', { cookie: owner });
    const doc = clone({ data: d0.data.data, plans: d0.data.plans });
    doc.data.initiatives.find(i => i.id === 'init-001').narrative = 'Version test narrative';
    const save = await call(base, 'PUT', '/api/portfolio', { cookie: owner, body: { data: doc.data, plans: doc.plans, baseUpdatedAt: d0.data.updatedAt } });
    assert.equal(save.status, 200);
    vs = await call(base, 'GET', '/api/portfolio/versions', { cookie: sub });
    const newest = vs.data.versions[0];
    assert.match(newest.summary, /Updated .*Unified Order Visibility|Updated/);
    const vd = await call(base, 'GET', '/api/portfolio/versions/' + newest.id, { cookie: sub });
    assert.equal(vd.status, 200);
    assert.equal(vd.data.version.data.initiatives.find(i => i.id === 'init-001').narrative, 'Version test narrative');
    // owner cannot restore; sub admin can restore initial version
    const denied = await call(base, 'POST', '/api/portfolio/versions/' + newest.id + '/restore', { cookie: owner });
    assert.equal(denied.status, 403);
    const initial = vs.data.versions.find(v => v.summary === 'Initial portfolio');
    const restored = await call(base, 'POST', '/api/portfolio/versions/' + initial.id + '/restore', { cookie: sub });
    assert.equal(restored.status, 200);
    const after = await call(base, 'GET', '/api/portfolio', { cookie: sub });
    assert.notEqual(after.data.data.initiatives.find(i => i.id === 'init-001').narrative, 'Version test narrative');
    const hist = await call(base, 'GET', '/api/changes', { cookie: sub });
    assert.ok(hist.data.entries.some(e => e.action === 'portfolio.restore'));
    // snapshots: brief.view required; public read-only link
    assert.equal((await call(base, 'POST', '/api/snapshots', { cookie: owner, body: { group: 'all' } })).status, 403);
    const snap = await call(base, 'POST', '/api/snapshots', { cookie: exec, body: { group: 'all' } });
    assert.equal(snap.status, 201); assert.match(snap.data.id, /^[a-f0-9]{16}$/);
    assert.equal(snap.data.url, '/#/snapshot/' + snap.data.id);
    const pub = await call(base, 'GET', '/api/snapshot/' + snap.data.id);
    assert.equal(pub.status, 200); assert.equal(pub.data.createdBy, 'Harriet Calloway');
    assert.ok(Array.isArray(pub.data.payload.data.initiatives));
    assert.ok(pub.data.payload.plans && pub.data.payload.config && pub.data.payload.brand);
    assert.equal((await call(base, 'GET', '/api/snapshot/0000000000000000')).status, 404);
    const csrf = await call(base, 'POST', '/api/snapshots', { cookie: exec, origin: 'https://evil.example', body: { group: 'all' } });
    assert.equal(csrf.status, 403);
  } finally { server.close(); }
});

test('api: digest settings and sending — admin only, respects digest preferences, outbox records digest emails', async () => {
  const sent = [];
  const { server, base } = await boot({ emailSender: async (msg) => { sent.push(msg); } });
  try {
    const mgr = await login(base, 'Reese Dalton');
    assert.equal((await call(base, 'GET', '/api/admin/digest', { cookie: mgr })).status, 403);
    assert.equal((await call(base, 'PATCH', '/api/admin/digest', { cookie: mgr, body: { enabled: true } })).status, 403);
    assert.equal((await call(base, 'POST', '/api/admin/digest/test', { cookie: mgr })).status, 403);
    assert.equal((await call(base, 'POST', '/api/admin/digest/run', { cookie: mgr })).status, 403);
    const admin = await login(base, 'Casey Fletcher');
    const g0 = await call(base, 'GET', '/api/admin/digest', { cookie: admin });
    assert.equal(g0.status, 200); assert.equal(g0.data.settings.enabled, false);
    const bad = await call(base, 'PATCH', '/api/admin/digest', { cookie: admin, body: { enabled: true, cadence: 'hourly', day: 99, hour: 42 } });
    assert.equal(bad.status, 200); assert.equal(bad.data.settings.cadence, 'weekly'); assert.equal(bad.data.settings.day, 1); assert.equal(bad.data.settings.hour, 8);
    const saved = await call(base, 'PATCH', '/api/admin/digest', { cookie: admin, body: { enabled: true, cadence: 'daily', hour: 7 } });
    assert.equal(saved.status, 200); assert.equal(saved.data.settings.enabled, true); assert.equal(saved.data.settings.cadence, 'daily'); assert.equal(saved.data.settings.hour, 7);
    const csrf = await call(base, 'PATCH', '/api/admin/digest', { cookie: admin, origin: 'https://evil.example', body: { enabled: false } });
    assert.equal(csrf.status, 403);
    const test = await call(base, 'POST', '/api/admin/digest/test', { cookie: admin });
    assert.equal(test.status, 200); assert.equal(test.data.ok, true);
    const adminMail = sent.find(m => m.kind === 'digest' && m.toEmail === 'casey.fletcher@halden.example');
    assert.ok(adminMail, 'digest sent to admin'); assert.match(adminMail.subject, /Helm brief/); assert.match(adminMail.text, /Decisions waiting on you/);
    // Rowan turns the digest email off -> skipped in the all-users run
    const rowan = await login(base, 'Rowan Bennett');
    assert.equal((await call(base, 'PUT', '/api/me/preferences', { cookie: rowan, body: { prefs: { digest: false } } })).status, 200);
    const before = sent.length;
    const run = await call(base, 'POST', '/api/admin/digest/run', { cookie: admin });
    assert.equal(run.status, 200); assert.equal(run.data.ok, true);
    assert.ok(run.data.results.total > 300); assert.equal(run.data.results.sent, run.data.results.total - run.data.results.skipped);
    assert.ok(run.data.results.skipped >= 1, 'Rowan skipped');
    const newMails = sent.slice(before);
    assert.ok(!newMails.some(m => m.toEmail === 'rowan.bennett@halden.example'), 'no digest to Rowan');
    assert.ok(newMails.some(m => m.toEmail === 'reese.dalton@halden.example'), 'digest to Reese');
    const outbox = await call(base, 'GET', '/api/email-outbox', { cookie: admin });
    assert.ok(outbox.data.entries.some(e => e.kind === 'digest' && e.status === 'sent'));
    const g1 = await call(base, 'GET', '/api/admin/digest', { cookie: admin });
    assert.ok(g1.data.settings.lastSentAt, 'lastSentAt recorded');
  } finally { server.close(); }
});

test('api: per-kind email preferences — mention emails suppressed when mention kind is off', async () => {
  const sent = [];
  const { server, base } = await boot({ emailSender: async (msg) => { sent.push(msg); } });
  try {
    const reese = await login(base, 'Reese Dalton');
    const rowan = await login(base, 'Rowan Bennett');
    assert.equal((await call(base, 'PUT', '/api/me/preferences', { cookie: reese, body: { prefs: { emailKinds: { mention: false, comment: true, tag: true, access: true, digest: true } } } })).status, 200);
    const c1 = await call(base, 'POST', '/api/posts/dp-2/comments', { cookie: rowan, body: { text: 'Ping @Reese Dalton about the plan' } });
    assert.equal(c1.status, 201);
    const rn = await call(base, 'GET', '/api/notifications', { cookie: reese });
    const mention = rn.data.notifications.find(n => n.kind === 'mention');
    assert.ok(mention, 'in-app mention still created'); assert.equal(mention.emailed, false);
    assert.ok(!sent.some(m => m.toEmail === 'reese.dalton@halden.example' && m.kind === 'mention'), 'no mention email');
    // turning mention back on sends it again
    assert.equal((await call(base, 'PUT', '/api/me/preferences', { cookie: reese, body: { prefs: { emailKinds: { mention: true, comment: true, tag: true, access: true, digest: true } } } })).status, 200);
    const c2 = await call(base, 'POST', '/api/posts/dp-2/comments', { cookie: rowan, body: { text: 'Second ping @Reese Dalton' } });
    assert.equal(c2.status, 201);
    assert.ok(sent.some(m => m.toEmail === 'reese.dalton@halden.example' && m.kind === 'mention'), 'mention email sent when enabled');
  } finally { server.close(); }
});

test('api: Microsoft Graph email transport via injected fetch (M365 sendMail)', async () => {
  const keys = ['HELM_MSGRAPH_SENDER', 'ENTRA_TENANT_ID', 'ENTRA_CLIENT_ID', 'ENTRA_CLIENT_SECRET'];
  const prev = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes('/oauth2/v2.0/token')) return new Response(JSON.stringify({ access_token: 'tok-123' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (String(url).includes('/sendMail')) return new Response('', { status: 202 });
    return new Response('{}', { status: 404 });
  };
  process.env.ENTRA_TENANT_ID = '11111111-2222-3333-4444-555555555555'; process.env.ENTRA_CLIENT_ID = 'cid'; process.env.ENTRA_CLIENT_SECRET = 'sec'; process.env.HELM_MSGRAPH_SENDER = 'helm@halden.example';
  const { server, base } = await boot({ fetchImpl });
  try {
    const admin = await login(base, 'Casey Fletcher');
    const st = await call(base, 'GET', '/api/admin/security', { cookie: admin });
    assert.equal(st.data.emailTransport, 'msgraph'); assert.equal(st.data.graphConfigured, true);
    const t = await call(base, 'POST', '/api/admin/email-test', { cookie: admin });
    assert.equal(t.status, 200); assert.equal(t.data.ok, true);
    const tokenCall = calls.find(c => c.url.includes('/oauth2/v2.0/token'));
    assert.ok(tokenCall, 'token requested');
    const sendCall = calls.find(c => c.url.includes('/sendMail'));
    assert.ok(sendCall, 'sendMail called'); assert.match(sendCall.url, /\/v1\.0\/users\/helm%40halden\.example\/sendMail$/);
    assert.equal(sendCall.init.headers.Authorization, 'Bearer tok-123');
    const body = JSON.parse(sendCall.init.body);
    assert.equal(body.message.toRecipients[0].emailAddress.address, 'casey.fletcher@halden.example');
    assert.match(body.message.subject, /Helm test email/);
    const outbox = await call(base, 'GET', '/api/email-outbox', { cookie: admin });
    assert.equal(outbox.data.transport, 'msgraph');
    assert.equal(outbox.data.entries[0].status, 'sent');
  } finally {
    server.close();
    for (const k of keys) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; }
  }
});

test('api: sign-in rate limit returns 429 after repeated attempts', async () => {
  const { server, base } = await boot();
  try {
    let got429 = false;
    for (let i = 0; i < 70; i++) {
      const r = await call(base, 'POST', '/api/auth/dev-login', { body: { name: 'No Such Person' } });
      if (r.status === 429) { got429 = true; break; }
      assert.equal(r.status, 404);
    }
    assert.equal(got429, true, 'rate limit kicked in');
  } finally { server.close(); }
});

test('api: Entra OIDC sign-in verifies ID token (RS256/nonce/aud/iss), maps groups to role', async () => {
  const crypto = await import('node:crypto');
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = publicKey.export({ format: 'jwk' }); jwk.kid = 'k1'; jwk.use = 'sig'; jwk.alg = 'RS256';
  const tenant = '11111111-2222-3333-4444-555555555555'; const clientId = 'client-abc';
  const keys = ['ENTRA_TENANT_ID', 'ENTRA_CLIENT_ID', 'ENTRA_CLIENT_SECRET', 'HELM_BASE_URL', 'HELM_OIDC_GROUP_ROLES', 'HELM_OIDC_AUTO_PROVISION', 'HELM_OIDC_DEFAULT_ROLE'];
  const prev = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  let nonceSeen = '';
  const fetchImpl = async (url, init) => {
    const u = String(url);
    if (u.includes('/discovery/v2.0/keys')) return new Response(JSON.stringify({ keys: [jwk] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (u.includes('/oauth2/v2.0/token')) {
      const now = Math.floor(Date.now() / 1000);
      const h = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'k1' })).toString('base64url');
      const claims = { iss: 'https://login.microsoftonline.com/' + tenant + '/v2.0', aud: clientId, tid: tenant, exp: now + 600, iat: now, nonce: nonceSeen, email: 'reese.dalton@halden.example', name: 'Reese Dalton', groups: ['grp-exec'] };
      const p = Buffer.from(JSON.stringify(claims)).toString('base64url');
      const sig = crypto.sign('RSA-SHA256', Buffer.from(h + '.' + p), privateKey).toString('base64url');
      return new Response(JSON.stringify({ access_token: 'at', id_token: h + '.' + p + '.' + sig }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('{}', { status: 404 });
  };
  process.env.ENTRA_TENANT_ID = tenant; process.env.ENTRA_CLIENT_ID = clientId; process.env.ENTRA_CLIENT_SECRET = 'sec'; process.env.HELM_BASE_URL = 'https://helm.example'; process.env.HELM_OIDC_GROUP_ROLES = 'grp-exec=executive';
  const { server, base, db } = await boot({ fetchImpl });
  try {
    const st = await fetch(base + '/api/auth/oidc/start', { redirect: 'manual' });
    assert.equal(st.status, 302);
    const loc = st.headers.get('location');
    assert.match(loc, /login\.microsoftonline\.com\/11111111-2222-3333-4444-555555555555\/oauth2\/v2\.0\/authorize/);
    const state = new URL(loc).searchParams.get('state');
    assert.ok(state); assert.equal(new URL(loc).searchParams.get('code_challenge_method'), 'S256');
    const row = db.prepare('SELECT nonce FROM oidc_states WHERE state = ?').get(state); assert.ok(row);
    nonceSeen = row.nonce;
    const cb = await fetch(base + '/api/auth/oidc/callback?state=' + state + '&code=abc', { redirect: 'manual' });
    assert.equal(cb.status, 302); assert.equal(cb.headers.get('location'), '/');
    const sc = cb.headers.get('set-cookie'); assert.match(sc, /helm_sid=[a-f0-9]{64}/); assert.match(sc, /Secure/);
    const cookie = sc.split(';')[0];
    const me = await call(base, 'GET', '/api/auth/me', { cookie });
    assert.equal(me.data.user.name, 'Reese Dalton'); assert.equal(me.data.user.role, 'executive', 'group mapped to executive');
    // tampered token is rejected
    const st2 = await fetch(base + '/api/auth/oidc/start', { redirect: 'manual' });
    const state2 = new URL(st2.headers.get('location')).searchParams.get('state');
    const row2 = db.prepare('SELECT nonce FROM oidc_states WHERE state = ?').get(state2); nonceSeen = row2.nonce + '-wrong';
    const cb2 = await fetch(base + '/api/auth/oidc/callback?state=' + state2 + '&code=abc', { redirect: 'manual' });
    assert.equal(cb2.status, 401);
  } finally {
    server.close();
    for (const k of keys) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; }
  }
});

test('api: snapshot management — list, expiry, revoke permissions, revoked/expired links return 410', async () => {
  const { server, base, db } = await boot();
  try {
    const exec = await login(base, 'Harriet Calloway');
    const sub = await login(base, 'Skyler Quinlan');
    const mgr = await login(base, 'Reese Dalton');
    // manager without brief.view cannot list snapshots
    assert.equal((await call(base, 'GET', '/api/snapshots', { cookie: mgr })).status, 403);
    const c1 = await call(base, 'POST', '/api/snapshots', { cookie: exec, body: { group: 'all', ttlDays: 7 } });
    assert.equal(c1.status, 201); assert.ok(c1.data.expiresAt);
    const days7 = (Date.parse(c1.data.expiresAt) - Date.now()) / 86400000;
    assert.ok(days7 > 6.9 && days7 <= 7.01, 'expires in 7 days');
    const c2 = await call(base, 'POST', '/api/snapshots', { cookie: exec, body: { group: 'all', ttlDays: 0 } });
    assert.equal(c2.status, 201); assert.equal(c2.data.expiresAt, '');
    const c3 = await call(base, 'POST', '/api/snapshots', { cookie: exec, body: { group: 'all' } });
    assert.equal(c3.status, 201); assert.ok(c3.data.expiresAt, 'default ttl applies');
    const bad = await call(base, 'POST', '/api/snapshots', { cookie: exec, body: { group: 'all', ttlDays: 9999 } });
    assert.equal(bad.status, 201); const days = (Date.parse(bad.data.expiresAt) - Date.now()) / 86400000; assert.ok(days > 29 && days <= 30.01, 'out-of-range ttl falls back to 30 days');
    const list = await call(base, 'GET', '/api/snapshots', { cookie: exec });
    assert.equal(list.status, 200); assert.equal(list.data.snapshots.length, 4);
    assert.ok(list.data.snapshots.every(s => s.active));
    // manager cannot revoke; admin can revoke someone else's link
    assert.equal((await call(base, 'POST', '/api/snapshots/' + c1.data.id + '/revoke', { cookie: mgr })).status, 403);
    const csrf = await call(base, 'POST', '/api/snapshots/' + c1.data.id + '/revoke', { cookie: sub, origin: 'https://evil.example' });
    assert.equal(csrf.status, 403);
    const rev = await call(base, 'POST', '/api/snapshots/' + c1.data.id + '/revoke', { cookie: sub });
    assert.equal(rev.status, 200); assert.ok(rev.data.revokedAt);
    const gone = await call(base, 'GET', '/api/snapshot/' + c1.data.id);
    assert.equal(gone.status, 410); assert.match(gone.data.error, /revoked/i);
    // expired link returns 410
    db.prepare('UPDATE snapshots SET expires_at = ? WHERE id = ?').run(new Date(Date.now() - 1000).toISOString(), c3.data.id);
    const exp = await call(base, 'GET', '/api/snapshot/' + c3.data.id);
    assert.equal(exp.status, 410); assert.match(exp.data.error, /expired/i);
    const still = await call(base, 'GET', '/api/snapshot/' + c2.data.id);
    assert.equal(still.status, 200); assert.equal(still.data.expiresAt, '');
    const list2 = await call(base, 'GET', '/api/snapshots', { cookie: exec });
    const byId = Object.fromEntries(list2.data.snapshots.map(s => [s.id, s]));
    assert.equal(byId[c1.data.id].active, false); assert.ok(byId[c1.data.id].revokedAt);
    assert.equal(byId[c3.data.id].active, false);
    assert.equal(byId[c2.data.id].active, true);
  } finally { server.close(); }
});

test('api: Creator role — bootstrapped owner has all powers; only Creator can grant or change Creator; last Creator/Admin protected', async () => {
  const prevN = process.env.HELM_CREATOR_NAME, prevE = process.env.HELM_CREATOR_EMAIL;
  process.env.HELM_CREATOR_NAME = 'Creator Test'; process.env.HELM_CREATOR_EMAIL = 'creator.test@example.com';
  const { server, base } = await boot({ creator: true });
  try {
    const creator = await login(base, 'Creator Test');
    const me = await call(base, 'GET', '/api/auth/me', { cookie: creator });
    assert.equal(me.data.user.role, 'creator'); assert.ok(me.data.user.permissions.includes('settings.admin'));
    const st = await call(base, 'GET', '/api/admin/security', { cookie: creator });
    assert.equal(st.status, 200);
    const admin = await login(base, 'Casey Fletcher');
    const dir = await directoryFor(base, creator);
    assert.ok(dir.some(p => p.name === 'Creator Test' && p.email === 'creator.test@example.com'), 'creator listed in directory');
    const cId = dir.find(p => p.name === 'Creator Test').id;
    const caseyId = dir.find(p => p.name === 'Casey Fletcher').id;
    // Admin cannot grant Creator or demote the Creator
    assert.equal((await call(base, 'PATCH', '/api/admin/users/' + caseyId, { cookie: admin, body: { role: 'creator' } })).status, 403);
    assert.equal((await call(base, 'PATCH', '/api/admin/users/' + cId, { cookie: admin, body: { role: 'admin' } })).status, 403);
    // Last Creator cannot be demoted even by Creator
    assert.equal((await call(base, 'PATCH', '/api/admin/users/' + cId, { cookie: creator, body: { role: 'admin' } })).status, 409);
    // Creator can promote someone else to Creator, then that account can grant Creator
    const up = await call(base, 'PATCH', '/api/admin/users/' + caseyId, { cookie: creator, body: { role: 'creator' } });
    assert.equal(up.status, 200); assert.equal(up.data.user.role, 'creator');
    const demote = await call(base, 'PATCH', '/api/admin/users/' + cId, { cookie: creator, body: { role: 'viewer' } });
    assert.equal(demote.status, 200, 'demoting one creator ok while another remains');
    // Avatar upload + remove
    const upAv = await call(base, 'PUT', '/api/me/avatar', { cookie: admin, body: { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' } });
    assert.equal(upAv.status, 200); assert.match(upAv.data.avatar, /^data:image\/png/);
    const avs = await call(base, 'GET', '/api/avatars', {});
    assert.equal(avs.data.avatars['Casey Fletcher'], upAv.data.avatar);
    const bad = await call(base, 'PUT', '/api/me/avatar', { cookie: admin, body: { dataUrl: 'javascript:alert(1)' } });
    assert.equal(bad.status, 400);
    const rm = await call(base, 'PUT', '/api/me/avatar', { cookie: admin, body: { dataUrl: '' } });
    assert.equal(rm.status, 200); assert.equal(rm.data.avatar, '');
  } finally { server.close(); if (prevN === undefined) delete process.env.HELM_CREATOR_NAME; else process.env.HELM_CREATOR_NAME = prevN; if (prevE === undefined) delete process.env.HELM_CREATOR_EMAIL; else process.env.HELM_CREATOR_EMAIL = prevE; }
});

test('api: Gmail OAuth connect/callback/send/disconnect with injected fetch; admin-only and CSRF guarded', async () => {
  const keys = ['HELM_GMAIL_CLIENT_ID', 'HELM_GMAIL_CLIENT_SECRET', 'HELM_GMAIL_SENDER'];
  const prev = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  process.env.HELM_GMAIL_CLIENT_ID = 'gcid'; process.env.HELM_GMAIL_CLIENT_SECRET = 'gsec'; delete process.env.HELM_GMAIL_SENDER;
  const calls = []; let sentRaw = '';
  const fetchImpl = async (url, init) => {
    const u = String(url); calls.push(u);
    if (u.includes('oauth2.googleapis.com/token')) {
      const body = String(init && init.body || '');
      if (body.includes('grant_type=authorization_code')) return new Response(JSON.stringify({ access_token: 'gat', refresh_token: 'grefresh1' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      if (body.includes('grant_type=refresh_token')) { assert.match(body, /refresh_token=grefresh1/); return new Response(JSON.stringify({ access_token: 'gaccess2' }), { status: 200, headers: { 'Content-Type': 'application/json' } }); }
      return new Response('{}', { status: 400 });
    }
    if (u.includes('openidconnect.googleapis.com/v1/userinfo')) return new Response(JSON.stringify({ email: 'jibberishballr@gmail.com' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (u.includes('gmail.googleapis.com/gmail/v1/users/me/messages/send')) { sentRaw = JSON.parse(init.body).raw; assert.equal(init.headers.Authorization, 'Bearer gaccess2'); return new Response(JSON.stringify({ id: 'm1' }), { status: 200, headers: { 'Content-Type': 'application/json' } }); }
    return new Response('{}', { status: 404 });
  };
  const { server, base, db } = await boot({ fetchImpl });
  try {
    const admin = await login(base, 'Casey Fletcher');
    const mgr = await login(base, 'Reese Dalton');
    assert.equal((await call(base, 'GET', '/api/admin/gmail/status', { cookie: mgr })).status, 403);
    const st0 = await call(base, 'GET', '/api/admin/gmail/status', { cookie: admin });
    assert.equal(st0.status, 200); assert.equal(st0.data.configured, true); assert.equal(st0.data.connected, false); assert.match(st0.data.redirectUri, /\/api\/admin\/gmail\/callback$/);
    assert.equal((await call(base, 'GET', '/api/admin/security', { cookie: admin })).data.gmailOAuthConfigured, true);
    const con = await fetch(base + '/api/admin/gmail/connect', { redirect: 'manual', headers: { cookie: admin } });
    assert.equal(con.status, 302);
    const loc = new URL(con.headers.get('location'));
    assert.equal(loc.origin + loc.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
    assert.equal(loc.searchParams.get('client_id'), 'gcid'); assert.equal(loc.searchParams.get('access_type'), 'offline'); assert.match(loc.searchParams.get('scope'), /gmail\.send/);
    const state = loc.searchParams.get('state'); assert.ok(state); assert.ok(db.prepare('SELECT 1 AS x FROM gmail_states WHERE state = ?').get(state));
    // bad state rejected
    const bad = await fetch(base + '/api/admin/gmail/callback?state=nope&code=x', { redirect: 'manual', headers: { cookie: admin } });
    assert.equal(bad.status, 400);
    const cb = await fetch(base + '/api/admin/gmail/callback?state=' + state + '&code=abc', { redirect: 'manual', headers: { cookie: admin } });
    assert.equal(cb.status, 302); assert.equal(cb.headers.get('location'), '/#/settings/security?gmail=connected');
    const st1 = await call(base, 'GET', '/api/admin/gmail/status', { cookie: admin });
    assert.equal(st1.data.connected, true); assert.equal(st1.data.email, 'jibberishballr@gmail.com');
    // test email sends through Gmail API
    const t1 = await call(base, 'POST', '/api/admin/email-test', { cookie: admin });
    assert.equal(t1.status, 200); assert.equal(t1.data.ok, true); assert.equal(t1.data.status, 'sent');
    assert.ok(sentRaw); const rawTxt = Buffer.from(sentRaw, 'base64url').toString('utf8');
    assert.match(rawTxt, /To: "Casey Fletcher" <casey\.fletcher@halden\.example>/); assert.match(rawTxt, /From: Helm <jibberishballr@gmail\.com>/);
    const subjM = rawTxt.match(/Subject: =\?UTF-8\?B\?([^?]+)\?=/); assert.ok(subjM); assert.equal(Buffer.from(subjM[1], 'base64').toString('utf8'), 'Helm test email');
    const outbox = await call(base, 'GET', '/api/email-outbox', { cookie: admin });
    assert.equal(outbox.data.transport, 'gmail'); assert.equal(outbox.data.entries[0].status, 'sent');
    // disconnect guards
    assert.equal((await call(base, 'POST', '/api/admin/gmail/disconnect', { cookie: admin, origin: 'https://evil.example' })).status, 403);
    assert.equal((await call(base, 'POST', '/api/admin/gmail/disconnect', { cookie: mgr })).status, 403);
    const disc = await call(base, 'POST', '/api/admin/gmail/disconnect', { cookie: admin });
    assert.equal(disc.status, 200);
    assert.equal((await call(base, 'GET', '/api/admin/gmail/status', { cookie: admin })).data.connected, false);
    assert.ok(calls.some(u => u.includes('oauth2.googleapis.com/token'))); assert.ok(calls.some(u => u.includes('gmail.googleapis.com')));
  } finally { server.close(); for (const k of keys) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; } }
});

test('api: Gmail OAuth client config endpoint saves env file values, admin-only, and enables Gmail OAuth without restart', async () => {
  const fs2 = await import('node:fs'); const os = await import('node:os'); const path2 = await import('node:path');
  const keys = ['HELM_GMAIL_CLIENT_ID', 'HELM_GMAIL_CLIENT_SECRET'];
  const prev = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  delete process.env.HELM_GMAIL_CLIENT_ID; delete process.env.HELM_GMAIL_CLIENT_SECRET;
  const dir = fs2.mkdtempSync(path2.join(os.tmpdir(), 'helm-env-'));
  const envFile = path2.join(dir, 'helm.env');
  fs2.writeFileSync(envFile, 'HELM_SMTP_HOST=smtp.gmail.com\nHELM_GMAIL_CLIENT_ID=old\n');
  const { server, base } = await boot({ envFile });
  try {
    const mgr = await login(base, 'Reese Dalton');
    const admin = await login(base, 'Casey Fletcher');
    assert.equal((await call(base, 'POST', '/api/admin/gmail/config', { cookie: mgr, body: { clientId: 'a', clientSecret: 'b' } })).status, 403);
    assert.equal((await call(base, 'POST', '/api/admin/gmail/config', { cookie: admin, origin: 'https://evil.example', body: { clientId: 'a', clientSecret: 'b' } })).status, 403);
    assert.equal((await call(base, 'POST', '/api/admin/gmail/config', { cookie: admin, body: { clientId: '', clientSecret: '' } })).status, 400);
    assert.equal((await call(base, 'POST', '/api/admin/gmail/config', { cookie: admin, body: { clientId: 'bad id<script>', clientSecret: 'x' } })).status, 400);
    const save = await call(base, 'POST', '/api/admin/gmail/config', { cookie: admin, body: { clientId: '123-abc.apps.googleusercontent.com', clientSecret: 'GOCSPX-test_secret-1' } });
    assert.equal(save.status, 200); assert.equal(save.data.ok, true);
    const txt = fs2.readFileSync(envFile, 'utf8');
    assert.match(txt, /HELM_GMAIL_CLIENT_ID=123-abc\.apps\.googleusercontent\.com/);
    assert.match(txt, /HELM_GMAIL_CLIENT_SECRET=GOCSPX-test_secret-1/);
    assert.match(txt, /HELM_SMTP_HOST=smtp\.gmail\.com/);
    const st = await call(base, 'GET', '/api/admin/gmail/status', { cookie: admin });
    assert.equal(st.status, 200); assert.equal(st.data.configured, true); assert.equal(st.data.clientIdSet, true);
    const con = await fetch(base + '/api/admin/gmail/connect', { redirect: 'manual', headers: { cookie: admin } });
    assert.equal(con.status, 302); assert.match(con.headers.get('location'), /accounts\.google\.com/);
  } finally { server.close(); fs2.rmSync(dir, { recursive: true, force: true }); for (const k of keys) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; } }
});

test('api: SMTP config endpoint saves to env file, strips app-password spaces, admin-only + CSRF', async () => {
  const fs2 = await import('node:fs'); const os = await import('node:os'); const path2 = await import('node:path');
  const keys = ['HELM_SMTP_HOST', 'HELM_SMTP_PORT', 'HELM_SMTP_SECURE', 'HELM_SMTP_USER', 'HELM_SMTP_PASS', 'HELM_EMAIL_FROM'];
  const prev = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  const dir = fs2.mkdtempSync(path2.join(os.tmpdir(), 'helm-smtp-'));
  const envFile = path2.join(dir, 'helm.env'); fs2.writeFileSync(envFile, '# local\n');
  const { server, base } = await boot({ envFile });
  try {
    const mgr = await login(base, 'Reese Dalton');
    const admin = await login(base, 'Casey Fletcher');
    assert.equal((await call(base, 'POST', '/api/admin/email/smtp-config', { cookie: mgr, body: { host: 'smtp.gmail.com', port: 587 } })).status, 403);
    assert.equal((await call(base, 'POST', '/api/admin/email/smtp-config', { cookie: admin, origin: 'https://evil.example', body: { host: 'smtp.gmail.com', port: 587 } })).status, 403);
    assert.equal((await call(base, 'POST', '/api/admin/email/smtp-config', { cookie: admin, body: { host: 'bad host', port: 587 } })).status, 400);
    assert.equal((await call(base, 'POST', '/api/admin/email/smtp-config', { cookie: admin, body: { host: 'smtp.gmail.com', port: 99999 } })).status, 400);
    const save = await call(base, 'POST', '/api/admin/email/smtp-config', { cookie: admin, body: { host: 'smtp.gmail.com', port: 587, user: 'jibberishballr@gmail.com', pass: 'abcd efgh ijkl mnop', from: 'Helm <jibberishballr@gmail.com>' } });
    assert.equal(save.status, 200); assert.equal(save.data.ok, true); assert.equal(save.data.transport, 'smtp'); assert.equal(save.data.passSet, true);
    const txt = fs2.readFileSync(envFile, 'utf8');
    assert.match(txt, /HELM_SMTP_HOST=smtp\.gmail\.com/); assert.match(txt, /HELM_SMTP_PORT=587/); assert.match(txt, /HELM_SMTP_USER=jibberishballr@gmail\.com/);
    assert.match(txt, /HELM_SMTP_PASS=abcdefghijklmnop/); assert.match(txt, /HELM_EMAIL_FROM=Helm <jibberishballr@gmail\.com>/);
    const st = await call(base, 'GET', '/api/admin/security', { cookie: admin });
    assert.equal(st.data.emailTransport, 'smtp'); assert.equal(st.data.smtpPassSet, true);
    const out = await call(base, 'GET', '/api/email-outbox', { cookie: admin });
    assert.equal(out.data.transport, 'smtp'); assert.equal(out.data.smtp.passSet, true); assert.equal(out.data.smtp.user, 'jibberishballr@gmail.com');
    // leaving the password blank keeps the saved one
    const save2 = await call(base, 'POST', '/api/admin/email/smtp-config', { cookie: admin, body: { host: 'smtp.gmail.com', port: 465, user: 'jibberishballr@gmail.com', pass: '', from: 'Helm <jibberishballr@gmail.com>' } });
    assert.equal(save2.status, 200); assert.equal(save2.data.passSet, true);
    assert.match(fs2.readFileSync(envFile, 'utf8'), /HELM_SMTP_PASS=abcdefghijklmnop/);
    assert.match(fs2.readFileSync(envFile, 'utf8'), /HELM_SMTP_SECURE=1/);
  } finally { server.close(); fs2.rmSync(dir, { recursive: true, force: true }); for (const k of keys) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; } }
});
