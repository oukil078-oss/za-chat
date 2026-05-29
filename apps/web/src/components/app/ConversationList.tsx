'use client';

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useChat } from '@/store/chat';
import { useAuth } from '@/store/auth';
import { PresenceAvatar } from '@/components/ui/Avatar';
import { cn, formatRelative } from '@/lib/utils';
import { IconPin, IconCheckDouble, IconMute, IconUsers, IconImage, IconMic, IconFile } from '@/components/ui/icons';
import type { Conversation } from '@/lib/types';

const filters: { key: any; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'direct', label: 'Direct' },
  { key: 'groups', label: 'Groups' },
  { key: 'unread', label: 'Unread' },
];

export function ConversationList() {
  const { conversations, activeId, setActive, filter, setFilter, searchQuery, typing, presence } = useChat();
  const user = useAuth((s) => s.user);

  const filtered = useMemo(() => {
    let list = conversations.filter((c) => !c.me?.isArchived);
    if (filter === 'direct') list = list.filter((c) => c.type === 'DIRECT');
    if (filter === 'groups') list = list.filter((c) => c.type === 'GROUP');
    if (filter === 'unread') list = list.filter((c) => (c.me?.unreadCount || 0) > 0);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((c) => (c.title || '').toLowerCase().includes(q));
    }
    return list;
  }, [conversations, filter, searchQuery]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex gap-1 px-3 pb-2">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium transition',
              filter === f.key ? 'bg-brand-500/15 text-brand-300' : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/5',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-0.5">
        {filtered.length === 0 ? (
          <div className="text-center text-sm text-zinc-500 py-16 px-6">
            {searchQuery ? 'No conversations match your search.' : 'No conversations yet. Add a contact to start chatting.'}
          </div>
        ) : (
          filtered.map((c) => (
            <ConversationRow
              key={c.id}
              c={c}
              active={c.id === activeId}
              onClick={() => setActive(c.id)}
              currentUserId={user?.id}
              typing={typing[c.id]?.length > 0}
              online={c.peer ? presence[c.peer.id] : undefined}
            />
          ))
        )}
      </div>
    </div>
  );
}

function lastPreview(c: Conversation, typing: boolean): React.ReactNode {
  if (typing) return <span className="text-brand-300">typing…</span>;
  const lm = c.lastMessage;
  if (!lm) return <span className="italic text-zinc-600">No messages yet</span>;
  if (lm.deletedForAll) return <span className="italic">message deleted</span>;
  if (lm.type === 'IMAGE') return <span className="inline-flex items-center gap-1"><IconImage width={14} height={14} /> Photo</span>;
  if (lm.type === 'VOICE') return <span className="inline-flex items-center gap-1"><IconMic width={14} height={14} /> Voice message</span>;
  if (lm.type === 'FILE') return <span className="inline-flex items-center gap-1"><IconFile width={14} height={14} /> File</span>;
  if (lm.type === 'SYSTEM') return <span className="italic">{lm.content}</span>;
  return lm.content;
}

function ConversationRow({
  c,
  active,
  onClick,
  currentUserId,
  typing,
  online,
}: {
  c: Conversation;
  active: boolean;
  onClick: () => void;
  currentUserId?: string;
  typing: boolean;
  online?: boolean;
}) {
  const unread = c.me?.unreadCount || 0;
  const isGroup = c.type === 'GROUP';
  const name = c.title || (isGroup ? 'Group' : 'Direct');
  const mine = c.lastMessage?.senderId === currentUserId;

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all relative',
        active ? 'bg-brand-500/10' : 'hover:bg-white/[0.04]',
      )}
    >
      {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-r-full bg-brand-400" />}
      {isGroup ? (
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-brand-500/30 to-pink-500/20 flex items-center justify-center text-brand-200 shrink-0">
          <IconUsers width={22} height={22} />
        </div>
      ) : (
        <PresenceAvatar name={name} src={c.avatarUrl} accent={c.peer?.accentColor} size={48} online={online} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn('font-semibold truncate', unread > 0 ? 'text-white' : 'text-zinc-200')}>{name}</span>
          {c.me?.isPinned && <IconPin width={12} height={12} className="text-zinc-500 shrink-0" />}
          {c.me?.isMuted && <IconMute width={12} height={12} className="text-zinc-500 shrink-0" />}
          <span className="ml-auto text-[11px] text-zinc-500 shrink-0">
            {c.lastMessageAt ? formatRelative(c.lastMessageAt) : ''}
          </span>
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          {mine && c.lastMessage?.type !== 'SYSTEM' && !typing && (
            <IconCheckDouble width={14} height={14} className="text-zinc-500 shrink-0" />
          )}
          <span className={cn('text-sm truncate', unread > 0 ? 'text-zinc-300' : 'text-zinc-500')}>
            {lastPreview(c, typing)}
          </span>
          {unread > 0 && (
            <motion.span
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-brand-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0"
            >
              {unread > 99 ? '99+' : unread}
            </motion.span>
          )}
        </div>
      </div>
    </button>
  );
}
