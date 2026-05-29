import fs from 'fs';
const BASE = 'http://localhost:4055';
const j = async (p, { token, method = 'GET', body } = {}) => {
  const r = await fetch(BASE + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json() };
};
const login = async (id, pw) => (await j('/api/auth/login', { method: 'POST', body: { identifier: id, password: pw } })).body.data;
let pass = 0, fail = 0;
const check = (n, c) => { console.log(`${c ? 'PASS' : 'FAIL'} : ${n}`); c ? pass++ : fail++; };

(async () => {
  const aria = await login('aria', 'newsecret123');
  const t = aria.accessToken;

  // upload image via multipart
  fs.writeFileSync('/tmp/test.png', Buffer.from('89504e470d0a1a0a', 'hex'));
  const fd = new FormData();
  fd.append('file', new Blob([fs.readFileSync('/tmp/test.png')], { type: 'image/png' }), 'photo.png');
  const up = await fetch(BASE + '/api/uploads', { method: 'POST', headers: { Authorization: `Bearer ${t}` }, body: fd });
  const upBody = await up.json();
  check('upload image (201)', up.status === 201 && upBody.data.kind === 'IMAGE' && upBody.data.url.includes('/uploads/'));

  // serve it back
  const served = await fetch(upBody.data.url);
  check('uploaded file served statically', served.status === 200);

  // reject disallowed type
  const fd2 = new FormData();
  fd2.append('file', new Blob([Buffer.from('MZ')], { type: 'application/x-msdownload' }), 'bad.exe');
  const bad = await fetch(BASE + '/api/uploads', { method: 'POST', headers: { Authorization: `Bearer ${t}` }, body: fd2 });
  check('reject disallowed file type (400)', bad.status === 400);

  // attach uploaded image to a message in the DM
  const convs = (await j('/api/conversations', { token: t })).body.data.conversations;
  const dm = convs.find((c) => c.type === 'DIRECT');
  const msg = await j(`/api/conversations/${dm.id}/messages`, {
    token: t, method: 'POST',
    body: { type: 'IMAGE', attachments: [{ kind: 'IMAGE', url: upBody.data.url, fileName: 'photo.png', mimeType: 'image/png', sizeBytes: upBody.data.sizeBytes, width: 800, height: 600 }] },
  });
  check('send message with image attachment', msg.status === 201 && msg.body.data.message.attachments.length === 1);

  // media listing
  const media = await j(`/api/conversations/${dm.id}/media`, { token: t });
  check('conversation media gallery lists attachment', media.body.data.media.length >= 1);

  // settings
  const s1 = await j('/api/settings', { token: t });
  check('settings GET', s1.status === 200 && !!s1.body.data.settings.theme);
  const s2 = await j('/api/settings', { token: t, method: 'PATCH', body: { theme: 'light', soundEnabled: false } });
  check('settings PATCH', s2.body.data.settings.theme === 'light' && s2.body.data.settings.soundEnabled === false);

  // notifications (aria received CONTACT_ACCEPTED from bob)
  const notif = await j('/api/notifications', { token: t });
  check('notifications list', notif.status === 200 && Array.isArray(notif.body.data.notifications));

  // search
  const search = await j('/api/search?q=welcome', { token: t });
  check('global search runs', search.status === 200 && 'messages' in search.body.data);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
