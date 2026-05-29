'use client';

import { create } from 'zustand';
import { apiFetch } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import type { Conversation, Message } from '@/lib/types';

interface ChatState {
  conversations: Conversation[];
  activeId: string | null;
  messages: Record<string, Message[]>;
  cursors: Record<string, string | null>;
  loadingMessages: boolean;
  typing: Record<string, string[]>; // conversationId -> usernames typing
  presence: Record<string, boolean>; // userId -> online
  lastSeen: Record<string, string>;
  searchQuery: string;
  filter: 'all' | 'direct' | 'groups' | 'unread';

  loadConversations: () => Promise<void>;
  setActive: (id: string | null) => void;
  loadMessages: (conversationId: string, reset?: boolean) => Promise<void>;
  loadMore: (conversationId: string) => Promise<void>;
  sendMessage: (conversationId: string, payload: { content?: string; attachments?: any[]; replyToId?: string; type?: string }) => void;
  markRead: (conversationId: string) => void;
  toggleReaction: (messageId: string, emoji: string) => void;
  deleteMessage: (messageId: string, scope: 'me' | 'everyone') => Promise<void>;
  editMessage: (messageId: string, content: string) => Promise<void>;
  setConversationState: (id: string, patch: { isPinned?: boolean; isArchived?: boolean; isMuted?: boolean }) => Promise<void>;
  startTyping: (conversationId: string) => void;
  stopTyping: (conversationId: string) => void;
  setSearch: (q: string) => void;
  setFilter: (f: ChatState['filter']) => void;
  upsertConversation: (c: Conversation) => void;

  // socket lifecycle
  bindSocket: (currentUserId: string) => void;
  unbindSocket: () => void;
}

let typingTimeout: Record<string, any> = {};

export const useChat = create<ChatState>((set, get) => ({
  conversations: [],
  activeId: null,
  messages: {},
  cursors: {},
  loadingMessages: false,
  typing: {},
  presence: {},
  lastSeen: {},
  searchQuery: '',
  filter: 'all',

  loadConversations: async () => {
    const data: any = await apiFetch('/api/conversations');
    set({ conversations: data.conversations });
  },

  setActive: (id) => {
    set({ activeId: id });
    if (id) {
      get().loadMessages(id, true);
      get().markRead(id);
      getSocket().emit('conversation:join', { conversationId: id });
    }
  },

  loadMessages: async (conversationId, reset) => {
    set({ loadingMessages: true });
    try {
      const data: any = await apiFetch(`/api/conversations/${conversationId}/messages?limit=40`);
      set((s) => ({
        messages: { ...s.messages, [conversationId]: data.messages },
        cursors: { ...s.cursors, [conversationId]: data.nextCursor },
      }));
    } finally {
      set({ loadingMessages: false });
    }
  },

  loadMore: async (conversationId) => {
    const cursor = get().cursors[conversationId];
    if (!cursor) return;
    const data: any = await apiFetch(`/api/conversations/${conversationId}/messages?limit=40&cursor=${cursor}`);
    set((s) => ({
      messages: { ...s.messages, [conversationId]: [...data.messages, ...(s.messages[conversationId] || [])] },
      cursors: { ...s.cursors, [conversationId]: data.nextCursor },
    }));
  },

  sendMessage: (conversationId, payload) => {
    const clientId = Math.random().toString(36).slice(2);
    const optimistic: Message = {
      id: clientId,
      clientId,
      conversationId,
      type: (payload.type as any) || (payload.attachments?.length ? payload.attachments[0].kind : 'TEXT'),
      content: payload.content || null,
      deletedForAll: false,
      senderId: '__me__',
      sender: null,
      replyTo: null,
      attachments: payload.attachments || [],
      reactions: {},
      readBy: [],
      editedAt: null,
      createdAt: new Date().toISOString(),
      pending: true,
    };
    set((s) => ({
      messages: { ...s.messages, [conversationId]: [...(s.messages[conversationId] || []), optimistic] },
    }));

    getSocket().emit(
      'message:send',
      { conversationId, ...payload, clientId },
      (res: { ok: boolean; message?: Message; error?: string; clientId?: string }) => {
        set((s) => {
          const list = s.messages[conversationId] || [];
          const idx = list.findIndex((m) => m.clientId === clientId);
          if (idx === -1) return {};
          const next = [...list];
          if (res.ok && res.message) {
            next[idx] = res.message;
          } else {
            next[idx] = { ...next[idx], pending: false, failed: true };
          }
          return { messages: { ...s.messages, [conversationId]: next } };
        });
      },
    );
  },

  markRead: (conversationId) => {
    getSocket().emit('message:read', { conversationId });
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === conversationId && c.me ? { ...c, me: { ...c.me, unreadCount: 0 } } : c,
      ),
    }));
  },

  toggleReaction: (messageId, emoji) => {
    getSocket().emit('message:react', { messageId, emoji });
  },

  deleteMessage: async (messageId, scope) => {
    await apiFetch(`/api/messages/${messageId}?scope=${scope}`, { method: 'DELETE' });
    if (scope === 'me') {
      set((s) => {
        const next = { ...s.messages };
        for (const cid of Object.keys(next)) {
          next[cid] = next[cid].filter((m) => m.id !== messageId);
        }
        return { messages: next };
      });
    }
  },

  editMessage: async (messageId, content) => {
    await apiFetch(`/api/messages/${messageId}`, { method: 'PATCH', body: { content } });
  },

  setConversationState: async (id, patch) => {
    await apiFetch(`/api/conversations/${id}/state`, { method: 'PATCH', body: patch });
    set((s) => ({
      conversations: s.conversations.map((c) => (c.id === id && c.me ? { ...c, me: { ...c.me, ...patch } } : c)),
    }));
  },

  startTyping: (conversationId) => {
    getSocket().emit('typing:start', { conversationId });
  },
  stopTyping: (conversationId) => {
    getSocket().emit('typing:stop', { conversationId });
  },

  setSearch: (q) => set({ searchQuery: q }),
  setFilter: (f) => set({ filter: f }),

  upsertConversation: (c) =>
    set((s) => {
      const exists = s.conversations.some((x) => x.id === c.id);
      return {
        conversations: exists ? s.conversations.map((x) => (x.id === c.id ? c : x)) : [c, ...s.conversations],
      };
    }),

  bindSocket: (currentUserId) => {
    const socket = getSocket();

    socket.on('presence:snapshot', (list: { userId: string }[]) => {
      set((s) => {
        const p = { ...s.presence };
        list.forEach((u) => (p[u.userId] = true));
        return { presence: p };
      });
    });

    socket.on('presence:update', (p: { userId: string; presence: string; lastSeenAt: string }) => {
      set((s) => ({
        presence: { ...s.presence, [p.userId]: p.presence === 'ONLINE' },
        lastSeen: { ...s.lastSeen, [p.userId]: p.lastSeenAt },
      }));
    });

    socket.on('message:new', ({ message }: { message: Message; clientId?: string }) => {
      const { activeId } = get();
      set((s) => {
        const list = s.messages[message.conversationId] || [];
        // avoid dupes (our own optimistic already replaced via ack)
        if (list.some((m) => m.id === message.id)) return {};
        return { messages: { ...s.messages, [message.conversationId]: [...list, message] } };
      });
      // mark read if active & not mine
      if (activeId === message.conversationId && message.senderId !== currentUserId) {
        get().markRead(message.conversationId);
      }
    });

    socket.on('conversation:bump', ({ conversationId, lastMessage }: { conversationId: string; lastMessage: Message }) => {
      set((s) => {
        const isActive = s.activeId === conversationId;
        const conversations = s.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          const inc = !isActive && lastMessage.senderId !== currentUserId ? (c.me?.unreadCount || 0) + 1 : c.me?.unreadCount || 0;
          return {
            ...c,
            lastMessageAt: lastMessage.createdAt,
            lastMessage: {
              id: lastMessage.id,
              type: lastMessage.type,
              content: lastMessage.content,
              deletedForAll: lastMessage.deletedForAll,
              senderId: lastMessage.senderId,
              createdAt: lastMessage.createdAt,
            },
            me: c.me ? { ...c.me, unreadCount: isActive ? 0 : inc } : c.me,
          };
        });
        // re-sort by recency keeping pins on top
        conversations.sort((a, b) => {
          const ap = a.me?.isPinned ? 1 : 0;
          const bp = b.me?.isPinned ? 1 : 0;
          if (ap !== bp) return bp - ap;
          return new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime();
        });
        return { conversations };
      });
      // if it's a brand new conversation we don't know about, refetch list
      if (!get().conversations.some((c) => c.id === conversationId)) {
        get().loadConversations();
      }
    });

    socket.on('message:read', ({ conversationId, userId, messageIds, readAt }: any) => {
      set((s) => {
        const list = s.messages[conversationId];
        if (!list) return {};
        return {
          messages: {
            ...s.messages,
            [conversationId]: list.map((m) =>
              messageIds.includes(m.id) && !m.readBy.some((r) => r.userId === userId)
                ? { ...m, readBy: [...m.readBy, { userId, readAt }] }
                : m,
            ),
          },
        };
      });
    });

    socket.on('message:reaction', ({ message }: { conversationId: string; message: Message }) => {
      set((s) => {
        const list = s.messages[message.conversationId];
        if (!list) return {};
        return {
          messages: {
            ...s.messages,
            [message.conversationId]: list.map((m) => (m.id === message.id ? { ...m, reactions: message.reactions } : m)),
          },
        };
      });
    });

    socket.on('message:updated', ({ message }: { message: Message }) => {
      set((s) => {
        const list = s.messages[message.conversationId];
        if (!list) return {};
        return {
          messages: {
            ...s.messages,
            [message.conversationId]: list.map((m) => (m.id === message.id ? message : m)),
          },
        };
      });
    });

    socket.on('message:deleted', ({ conversationId, messageId }: any) => {
      set((s) => {
        const list = s.messages[conversationId];
        if (!list) return {};
        return {
          messages: {
            ...s.messages,
            [conversationId]: list.map((m) =>
              m.id === messageId ? { ...m, deletedForAll: true, content: null, attachments: [] } : m,
            ),
          },
        };
      });
    });

    socket.on('typing:start', ({ conversationId, username }: { conversationId: string; username: string }) => {
      set((s) => {
        const current = s.typing[conversationId] || [];
        if (current.includes(username)) return {};
        return { typing: { ...s.typing, [conversationId]: [...current, username] } };
      });
      clearTimeout(typingTimeout[`${conversationId}:${username}`]);
      typingTimeout[`${conversationId}:${username}`] = setTimeout(() => {
        set((s) => ({
          typing: { ...s.typing, [conversationId]: (s.typing[conversationId] || []).filter((u) => u !== username) },
        }));
      }, 4000);
    });

    socket.on('typing:stop', ({ conversationId }: { conversationId: string }) => {
      // handled by timeout; could clear specific user, keep simple
    });
  },

  unbindSocket: () => {
    const socket = getSocket();
    ['presence:snapshot', 'presence:update', 'message:new', 'conversation:bump', 'message:read', 'message:reaction', 'message:updated', 'message:deleted', 'typing:start', 'typing:stop'].forEach((e) => socket.off(e));
  },
}));
