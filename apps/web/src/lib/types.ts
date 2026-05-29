export interface UserPublic {
  id: string;
  username: string;
  email?: string;
  phone?: string;
  displayName: string;
  avatarUrl: string | null;
  bio?: string | null;
  accentColor: string | null;
  presence?: 'ONLINE' | 'AWAY' | 'OFFLINE';
  lastSeenAt?: string;
  relationship?: string;
}

export interface Attachment {
  id?: string;
  kind: 'IMAGE' | 'FILE' | 'VOICE';
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  durationSec?: number;
  waveform?: number[];
}

export interface Message {
  id: string;
  conversationId: string;
  type: 'TEXT' | 'IMAGE' | 'FILE' | 'VOICE' | 'SYSTEM';
  content: string | null;
  deletedForAll: boolean;
  senderId: string | null;
  sender: UserPublic | null;
  systemEvent?: string | null;
  replyTo: { id: string; content: string | null; type: string; senderId: string | null } | null;
  attachments: Attachment[];
  reactions: Record<string, { count: number; users: string[]; mine: boolean }>;
  readBy: { userId: string; readAt: string }[];
  editedAt: string | null;
  createdAt: string;
  // client-only
  pending?: boolean;
  failed?: boolean;
  clientId?: string;
}

export interface ConversationMember {
  userId: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  user: UserPublic;
}

export interface Conversation {
  id: string;
  type: 'DIRECT' | 'GROUP';
  title: string | null;
  name?: string | null;
  avatarUrl: string | null;
  description: string | null;
  isPrivate: boolean;
  announcementOnly: boolean;
  peer: UserPublic | null;
  createdAt: string;
  lastMessageAt: string | null;
  membersCount: number;
  members: ConversationMember[];
  me: {
    role: string;
    isPinned: boolean;
    isArchived: boolean;
    isMuted: boolean;
    unreadCount: number;
    lastReadAt: string;
  } | null;
  lastMessage: {
    id: string;
    type: string;
    content: string | null;
    deletedForAll: boolean;
    senderId: string | null;
    createdAt: string;
  } | null;
}

export interface ContactRequest {
  id: string;
  message: string | null;
  createdAt: string;
  user: UserPublic;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  data: any;
  isRead: boolean;
  createdAt: string;
  actor: UserPublic | null;
}

export interface UserSettings {
  theme: 'dark' | 'light' | 'system';
  notifyNewMessage: boolean;
  notifyContactRequest: boolean;
  notifyGroupInvite: boolean;
  notifyMentions: boolean;
  soundEnabled: boolean;
  browserNotifications: boolean;
  showReadReceipts: boolean;
  showLastSeen: boolean;
  showTypingIndicator: boolean;
  enterToSend: boolean;
}
