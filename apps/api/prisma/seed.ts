import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const ACCENTS = ['#6c5cf5', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b', '#10b981', '#14b8a6', '#0ea5e9'];
const directKey = (a: string, b: string) => [a, b].sort().join(':');

interface SeedUser {
  username: string;
  email: string;
  phone: string;
  displayName: string;
  bio: string;
}

const USERS: SeedUser[] = [
  { username: 'maya', email: 'maya@za-chat.app', phone: '+213700000001', displayName: 'Maya Cole', bio: 'Product designer. Coffee enthusiast ☕' },
  { username: 'leo', email: 'leo@za-chat.app', phone: '+213700000002', displayName: 'Leo Martin', bio: 'Frontend engineer. Building delightful UIs.' },
  { username: 'sara', email: 'sara@za-chat.app', phone: '+213700000003', displayName: 'Sara Nadir', bio: 'Backend & infra. Loves clean APIs.' },
  { username: 'omar', email: 'omar@za-chat.app', phone: '+213700000004', displayName: 'Omar Belkacem', bio: 'PM. Turning chaos into roadmaps.' },
  { username: 'nina', email: 'nina@za-chat.app', phone: '+213700000005', displayName: 'Nina Park', bio: 'Motion designer 🎬' },
  { username: 'demo', email: 'demo@za-chat.app', phone: '+213700000000', displayName: 'Demo User', bio: 'Exploring Za-Chat 👋' },
];

const PASSWORD = 'password123';

async function main() {
  console.log('🌱 Seeding Za-Chat…');

  // Clean slate (order respects FKs via cascade)
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.contactRequest.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.block.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  const created: Record<string, { id: string }> = {};
  for (let i = 0; i < USERS.length; i++) {
    const u = USERS[i];
    const user = await prisma.user.create({
      data: {
        email: u.email,
        phone: u.phone,
        username: u.username,
        passwordHash,
        presence: 'OFFLINE',
        profile: { create: { displayName: u.displayName, bio: u.bio, accentColor: ACCENTS[i % ACCENTS.length] } },
        settings: { create: {} },
      },
    });
    created[u.username] = { id: user.id };
    console.log(`  · user @${u.username}`);
  }

  const id = (name: string) => created[name].id;

  // ---- Mutual contacts (accepted) ----
  const contactPairs: [string, string][] = [
    ['demo', 'maya'],
    ['demo', 'leo'],
    ['demo', 'sara'],
    ['maya', 'leo'],
    ['maya', 'sara'],
    ['leo', 'sara'],
    ['omar', 'maya'],
    ['nina', 'leo'],
  ];

  for (const [a, b] of contactPairs) {
    await prisma.contact.createMany({
      data: [
        { ownerId: id(a), peerId: id(b) },
        { ownerId: id(b), peerId: id(a) },
      ],
      skipDuplicates: true,
    });
    await prisma.contactRequest.create({
      data: { senderId: id(a), receiverId: id(b), status: 'ACCEPTED', respondedAt: new Date() },
    });
  }
  console.log('  · accepted contacts');

  // ---- Pending requests TO demo (incoming) ----
  await prisma.contactRequest.create({
    data: { senderId: id('nina'), receiverId: id('demo'), status: 'PENDING', message: "Hi! Loved your work — let's connect 🙌" },
  });
  await prisma.notification.create({
    data: { recipientId: id('demo'), actorId: id('nina'), type: 'CONTACT_REQUEST', title: 'New contact request', body: "Hi! Loved your work — let's connect 🙌", data: {} },
  });
  // ---- Pending request FROM demo (outgoing) ----
  await prisma.contactRequest.create({
    data: { senderId: id('demo'), receiverId: id('omar'), status: 'PENDING', message: 'Hey Omar, saw we have mutual friends.' },
  });
  console.log('  · pending invites (incoming + outgoing)');

  // ---- Direct conversations + messages ----
  async function directConvo(a: string, b: string) {
    return prisma.conversation.create({
      data: {
        type: 'DIRECT',
        directKey: directKey(id(a), id(b)),
        createdById: id(a),
        lastMessageAt: new Date(),
        members: { create: [{ userId: id(a) }, { userId: id(b) }] },
      },
    });
  }

  async function addMessage(convoId: string, sender: string, content: string, minutesAgo: number, read = true, recipients: string[] = []) {
    const createdAt = new Date(Date.now() - minutesAgo * 60_000);
    const msg = await prisma.message.create({
      data: { conversationId: convoId, senderId: id(sender), type: 'TEXT', content, createdAt },
    });
    await prisma.conversation.update({ where: { id: convoId }, data: { lastMessageAt: createdAt } });
    if (read) {
      for (const r of recipients) {
        await prisma.readReceipt.create({ data: { messageId: msg.id, userId: id(r), readAt: createdAt } });
      }
    }
    return msg;
  }

  // demo <-> maya (with an unread tail)
  const c1 = await directConvo('demo', 'maya');
  await addMessage(c1.id, 'demo', 'Hey Maya! Did you get a chance to look at the new flow?', 240, true, ['maya']);
  await addMessage(c1.id, 'maya', 'Yes! The onboarding feels so much smoother now 🙌', 235, true, ['demo']);
  await addMessage(c1.id, 'demo', 'That was the goal. The mutual-approval step tested really well.', 230, true, ['maya']);
  await addMessage(c1.id, 'maya', 'Agreed. Sending you the updated mocks in a sec.', 12, false, []);
  await addMessage(c1.id, 'maya', 'Also — can we sync tomorrow at 10? ☕', 8, false, []);
  await prisma.conversationMember.update({ where: { conversationId_userId: { conversationId: c1.id, userId: id('demo') } }, data: { unreadCount: 2 } });

  // demo <-> leo
  const c2 = await directConvo('demo', 'leo');
  await addMessage(c2.id, 'leo', 'Pushed the realtime fixes. Reconnection is solid now.', 120, true, ['demo']);
  await addMessage(c2.id, 'demo', 'Nice! Typing indicators feel instant 🔥', 118, true, ['leo']);
  await addMessage(c2.id, 'leo', 'Read receipts are wired too. Take a look when you can.', 60, false, []);
  await prisma.conversationMember.update({ where: { conversationId_userId: { conversationId: c2.id, userId: id('demo') } }, data: { unreadCount: 1 } });

  // demo <-> sara
  const c3 = await directConvo('demo', 'sara');
  await addMessage(c3.id, 'demo', 'The API authorization looks airtight. Great work.', 1440, true, ['sara']);
  await addMessage(c3.id, 'sara', 'Thanks! Every chat/group action is checked server-side.', 1430, true, ['demo']);
  console.log('  · direct conversations');

  // ---- Group conversation ----
  const group = await prisma.conversation.create({
    data: {
      type: 'GROUP',
      name: 'Za-Chat Team',
      description: 'Building the future of private messaging 🚀',
      isPrivate: true,
      inviteCode: 'team-za-chat',
      createdById: id('maya'),
      lastMessageAt: new Date(),
      members: {
        create: [
          { userId: id('maya'), role: 'OWNER' },
          { userId: id('leo'), role: 'ADMIN' },
          { userId: id('sara'), role: 'MEMBER' },
          { userId: id('demo'), role: 'MEMBER' },
        ],
      },
    },
  });
  await prisma.message.create({ data: { conversationId: group.id, senderId: id('maya'), type: 'SYSTEM', systemEvent: 'group.created', content: 'Maya created the group', createdAt: new Date(Date.now() - 300 * 60_000) } });
  await addMessage(group.id, 'maya', 'Welcome to the team channel, everyone! 🎉', 290, true, ['leo', 'sara', 'demo']);
  await addMessage(group.id, 'leo', 'Excited to be here. Realtime layer is humming.', 280, true, ['maya', 'sara', 'demo']);
  await addMessage(group.id, 'sara', 'Backend is fully tested and deployed-ready.', 200, true, ['maya', 'leo', 'demo']);
  await addMessage(group.id, 'maya', "Let's ship the launch build this week 🚀", 30, false, []);
  await prisma.conversationMember.update({ where: { conversationId_userId: { conversationId: group.id, userId: id('demo') } }, data: { unreadCount: 1 } });
  console.log('  · group conversation');

  console.log('\n✅ Seed complete.');
  console.log('\n   Demo credentials (any login field works):');
  console.log('   ─────────────────────────────────────────');
  console.log('   username: demo   email: demo@za-chat.app   phone: +213700000000');
  console.log(`   password: ${PASSWORD}`);
  console.log('   Other users: maya, leo, sara, omar, nina (same password)\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
