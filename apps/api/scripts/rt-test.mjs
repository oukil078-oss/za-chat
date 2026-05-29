import { io } from 'socket.io-client';

const BASE = 'http://localhost:4055';
const api = (p, opts) => fetch(BASE + p, opts).then(async (r) => ({ status: r.status, body: await r.json() }));

const login = async (identifier, password) => {
  const r = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  return r.body.data;
};

const wait = (ms) => new Promise((res) => setTimeout(res, ms));
const log = (...a) => console.log(...a);

(async () => {
  const aria = await login('aria', 'newsecret123');
  const bob = await login('bob', 'bobsecret1');
  log('logged in:', aria.user.username, bob.user.username);

  // find their DM conversation
  const convs = await api('/api/conversations', { headers: { Authorization: `Bearer ${aria.accessToken}` } });
  const dm = convs.body.data.conversations.find((c) => c.type === 'DIRECT');
  log('DM conversation:', dm.id);

  const sa = io(BASE, { auth: { token: aria.accessToken }, transports: ['websocket'] });
  const sb = io(BASE, { auth: { token: bob.accessToken }, transports: ['websocket'] });

  let results = { presence: false, typing: false, liveMessage: false, ack: false, read: false };

  sb.on('presence:update', (p) => {
    if (p.userId === aria.user.id && p.presence === 'ONLINE') results.presence = true;
  });
  sb.on('typing:start', (p) => {
    if (p.conversationId === dm.id && p.userId === aria.user.id) results.typing = true;
  });
  sb.on('message:new', (p) => {
    if (p.message.content?.includes('realtime hello')) results.liveMessage = true;
  });
  sa.on('message:read', (p) => {
    if (p.conversationId === dm.id && p.userId === bob.user.id) results.read = true;
  });

  await new Promise((res) => sa.on('connect', res));
  await new Promise((res) => sb.on('connect', res));
  log('both sockets connected');
  await wait(500);

  // typing
  sa.emit('typing:start', { conversationId: dm.id });
  await wait(300);

  // send message with ack
  const ack = await new Promise((res) => {
    sa.emit('message:send', { conversationId: dm.id, content: 'realtime hello from aria', clientId: 'c-123' }, res);
  });
  results.ack = ack?.ok === true && ack.clientId === 'c-123';
  log('send ack:', JSON.stringify(ack?.ok), 'clientId echoed:', ack?.clientId);
  await wait(500);

  // bob reads
  sb.emit('message:read', { conversationId: dm.id });
  await wait(600);

  log('\n=== RESULTS ===');
  log('presence ONLINE broadcast :', results.presence ? 'PASS' : 'FAIL');
  log('typing indicator          :', results.typing ? 'PASS' : 'FAIL');
  log('live message delivery     :', results.liveMessage ? 'PASS' : 'FAIL');
  log('send ack (optimistic)     :', results.ack ? 'PASS' : 'FAIL');
  log('read receipt broadcast    :', results.read ? 'PASS' : 'FAIL');

  const allPass = Object.values(results).every(Boolean);
  sa.close();
  sb.close();
  process.exit(allPass ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
