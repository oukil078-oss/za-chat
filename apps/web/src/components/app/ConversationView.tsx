'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useChat } from '@/store/chat';
import { useAuth } from '@/store/auth';
import { MessageBubble } from './MessageBubble';
import { Composer } from './Composer';
import { Lightbox } from './Lightbox';
import { PresenceAvatar, Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { cn, formatDayLabel, formatLastSeen } from '@/lib/utils';
import { IconArrowLeft, IconUsers, IconMore, IconPin, IconArchive, IconMute, IconBan } from '@/components/ui/icons';
import type { Message } from '@/lib/types';

export function ConversationView({ onBack }: { onBack?: () => void }) {
  const { conversations, activeId, messages, typing, presence, lastSeen, loadMore, cursors, setConversationState } = useChat();
  const user = useAuth((s) => s.user);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const convo = conversations.find((c) => c.id === activeId);
  const msgs = activeId ? messages[activeId] || [] : [];
  const isGroup = convo?.type === 'GROUP';
  const peerId = convo?.peer?.id;
  const online = peerId ? presence[peerId] : undefined;
  const typingUsers = activeId ? typing[activeId] || [] : [];

  // auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [activeId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 250;
    if (nearBottom) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs.length, typingUsers.length]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el && el.scrollTop < 80 && activeId && cursors[activeId]) {
      const prevHeight = el.scrollHeight;
      loadMore(activeId).then(() => {
        requestAnimationFrame(() => {
          if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight - prevHeight;
        });
      });
    }
  };

  // group messages by day
  const grouped = useMemo(() => {
    const out: { label: string; items: Message[] }[] = [];
    let lastLabel = '';
    for (const m of msgs) {
      const label = formatDayLabel(m.createdAt);
      if (label !== lastLabel) {
        out.push({ label, items: [m] });
        lastLabel = label;
      } else {
        out[out.length - 1].items.push(m);
      }
    }
    return out;
  }, [msgs]);

  if (!convo) {
    return <EmptyState />;
  }

  const title = convo.title || (isGroup ? 'Group' : 'Direct');
  const subtitle = isGroup
    ? `${convo.membersCount} members`
    : typingUsers.length
      ? 'typing…'
      : online
        ? 'online'
        : formatLastSeen(peerId ? lastSeen[peerId] : convo.peer?.lastSeenAt);

  return (
    <div className="flex flex-col h-full min-w-0 flex-1 bg-gradient-to-b from-surface-1 to-surface-0">
      {/* header */}
      <header className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.06] bg-surface-1/80 backdrop-blur-xl">
        {onBack && (
          <button onClick={onBack} className="md:hidden w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300">
            <IconArrowLeft width={20} height={20} />
          </button>
        )}
        {isGroup ? (
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-500/30 to-pink-500/20 flex items-center justify-center text-brand-200">
            <IconUsers width={20} height={20} />
          </div>
        ) : (
          <PresenceAvatar name={title} src={convo.avatarUrl} accent={convo.peer?.accentColor} size={40} online={online} />
        )}
        <div className="min-w-0">
          <p className="font-semibold truncate">{title}</p>
          <p className={cn('text-xs truncate', subtitle === 'online' || subtitle === 'typing…' ? 'text-emerald-400' : 'text-zinc-500')}>{subtitle}</p>
        </div>
        <div className="ml-auto relative">
          <button onClick={() => setMenuOpen((v) => !v)} className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400">
            <IconMore width={20} height={20} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-11 glass rounded-xl py-1 shadow-panel min-w-[180px] z-30">
              <button onClick={() => { setConversationState(convo.id, { isPinned: !convo.me?.isPinned }); setMenuOpen(false); }} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-200 hover:bg-white/5">
                <IconPin width={15} height={15} /> {convo.me?.isPinned ? 'Unpin' : 'Pin'} chat
              </button>
              <button onClick={() => { setConversationState(convo.id, { isMuted: !convo.me?.isMuted }); setMenuOpen(false); }} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-200 hover:bg-white/5">
                <IconMute width={15} height={15} /> {convo.me?.isMuted ? 'Unmute' : 'Mute'}
              </button>
              <button onClick={() => { setConversationState(convo.id, { isArchived: true }); setMenuOpen(false); }} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-200 hover:bg-white/5">
                <IconArchive width={15} height={15} /> Archive
              </button>
            </div>
          )}
        </div>
      </header>

      {/* messages */}
      <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto py-4 space-y-1">
        {activeId && cursors[activeId] && (
          <div className="flex justify-center py-2"><Spinner className="text-zinc-600" size={16} /></div>
        )}
        {grouped.map((g) => (
          <div key={g.label}>
            <div className="flex justify-center my-3 sticky top-0 z-10">
              <span className="text-xs text-zinc-400 bg-surface-2/90 backdrop-blur rounded-full px-3 py-1">{g.label}</span>
            </div>
            <div className="space-y-1">
              {g.items.map((m, i) => {
                const prev = g.items[i - 1];
                const showAvatar = !prev || prev.senderId !== m.senderId;
                return (
                  <MessageBubble
                    key={m.id}
                    message={m}
                    mine={m.senderId === user?.id || m.senderId === '__me__'}
                    showAvatar={showAvatar}
                    isGroup={!!isGroup}
                    onReply={setReplyTo}
                    onImageClick={setLightbox}
                  />
                );
              })}
            </div>
          </div>
        ))}
        {typingUsers.length > 0 && (
          <div className="flex gap-2 px-4 items-end">
            {isGroup && <Avatar name={typingUsers[0]} size={28} />}
            <div className="bg-surface-3 rounded-2xl rounded-bl-md px-4 py-3">
              <span className="flex gap-1 text-zinc-400">
                <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
              </span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <Composer conversationId={convo.id} replyTo={replyTo} onClearReply={() => setReplyTo(null)} />
      <Lightbox url={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex-1 hidden md:flex flex-col items-center justify-center text-center px-6">
      <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-brand-500/20 to-pink-500/10 flex items-center justify-center mb-5">
        <IconUsers width={36} height={36} className="text-brand-300" />
      </div>
      <h2 className="text-xl font-semibold">Select a conversation</h2>
      <p className="mt-2 text-sm text-zinc-500 max-w-xs">
        Choose a chat from the left, or add a contact to start a new private conversation.
      </p>
    </div>
  );
}
