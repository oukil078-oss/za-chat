const BASE = 'http://localhost:4055';
const api = async (p, { token, method = 'GET', body } = {}) => {
  const r = await fetch(BASE + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json() };
};
const login = async (identifier, password) => (await api('/api/auth/login', { method: 'POST', body: { identifier, password } })).body.data;
const log = (...a) => console.log(...a);

(async () => {
  const aria = await login('aria', 'newsecret123');
  const bob = await login('bob', 'bobsecret1');
  let pass = 0, fail = 0;
  const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} : ${name}`); cond ? pass++ : fail++; };

  // create group
  const g = (await api('/api/groups', { token: aria.accessToken, method: 'POST', body: { name: 'Design Team', description: 'Za-Chat squad', memberIds: [bob.user.id] } })).body.data.group;
  check('create group with contact', g && g.membersCount === 2 && g.me.role === 'OWNER');
  const gid = g.id;

  // bob posts
  const m = await api(`/api/conversations/${gid}/messages`, { token: bob.accessToken, method: 'POST', body: { content: 'Hello team!' } });
  check('member can post in normal group', m.status === 201);

  // promote bob to admin
  const promo = await api(`/api/groups/${gid}/members/${bob.user.id}/role`, { token: aria.accessToken, method: 'PATCH', body: { role: 'ADMIN' } });
  const bobRole = promo.body.data.group.members.find((x) => x.userId === bob.user.id)?.role;
  check('owner can promote member to admin', bobRole === 'ADMIN');

  // bob (admin, not owner) cannot delete group
  const delByAdmin = await api(`/api/groups/${gid}`, { token: bob.accessToken, method: 'DELETE' });
  check('admin cannot delete group (owner-only)', delByAdmin.status === 403);

  // non-member access blocked
  const carl = (await api('/api/auth/signup', { method: 'POST', body: { email: `carl${Date.now()}@example.com`, phone: `+2137${Date.now() % 100000000}`, username: `carl${Date.now() % 100000}`, password: 'carlsecret1' } })).body.data;
  const carlAccess = await api(`/api/groups/${gid}`, { token: carl.accessToken });
  check('non-member cannot read group', carlAccess.status === 403);

  // announcement-only: enable, then a (future) plain member can't post
  await api(`/api/groups/${gid}`, { token: aria.accessToken, method: 'PATCH', body: { announcementOnly: true } });
  // demote bob back to member to test posting restriction
  await api(`/api/groups/${gid}/members/${bob.user.id}/role`, { token: aria.accessToken, method: 'PATCH', body: { role: 'MEMBER' } });
  const bobPostAnnounce = await api(`/api/conversations/${gid}/messages`, { token: bob.accessToken, method: 'POST', body: { content: 'should fail' } });
  check('announcement-only blocks normal member posting', bobPostAnnounce.status === 403);
  const ariaPostAnnounce = await api(`/api/conversations/${gid}/messages`, { token: aria.accessToken, method: 'POST', body: { content: 'announcement!' } });
  check('announcement-only allows owner/admin posting', ariaPostAnnounce.status === 201);

  // system messages present
  const hist = (await api(`/api/conversations/${gid}/messages`, { token: aria.accessToken })).body.data;
  check('system messages recorded', hist.messages.some((x) => x.type === 'SYSTEM'));

  // bob leaves
  const leave = await api(`/api/groups/${gid}/leave`, { token: bob.accessToken, method: 'POST' });
  check('member can leave group', leave.body.data.success === true);

  // owner deletes
  const del = await api(`/api/groups/${gid}`, { token: aria.accessToken, method: 'DELETE' });
  check('owner can delete group', del.body.data.success === true);

  log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
