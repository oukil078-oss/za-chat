'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useChat } from '@/store/chat';
import { PresenceAvatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/Toast';
import { MobileTabBar } from '@/components/app/NavRail';
import { IconArrowLeft, IconUsers, IconArchive } from '@/components/ui/icons';
import type { Conversation } from '@/lib/types';

export default function ArchivedPage() {
  const router = useRouter();
  const { setActive, loadConversations } = useChat();
  const [items, setItems] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const data: any = await apiFetch('/api/conversations?archived=true');
    setItems(data.conversations);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const unarchive = async (id: string) => {
    await apiFetch(`/api/conversations/${id}/state`, { method: 'PATCH', body: { isArchived: false } });
    toast('Unarchived', 'success');
    load();
    loadConversations();
  };

  return (
    <div className="flex flex-col w-full h-full bg-surface-0 overflow-hidden">
      <div className="max-w-2xl w-full mx-auto flex flex-col h-full">
        <header className="px-5 pt-5 pb-3 flex items-center gap-3">
          <button onClick={() => router.push('/app')} className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300">
            <IconArrowLeft width={20} height={20} />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Archived</h1>
            <p className="text-sm text-zinc-500">Hidden from your main chat list.</p>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto px-5 pb-24 md:pb-6">
          {loading ? (
            <div className="flex justify-center py-16"><Spinner className="text-brand-400" /></div>
          ) : items.length === 0 ? (
            <div className="text-center text-sm text-zinc-500 py-16">No archived chats.</div>
          ) : (
            <div className="space-y-2">
              {items.map((c) => (
                <div key={c.id} className="card flex items-center gap-3 px-4 py-3">
                  {c.type === 'GROUP' ? (
                    <span className="w-11 h-11 rounded-full bg-brand-500/15 text-brand-300 flex items-center justify-center"><IconUsers width={20} height={20} /></span>
                  ) : (
                    <PresenceAvatar name={c.title || 'Direct'} src={c.avatarUrl} accent={c.peer?.accentColor} size={44} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium truncate">{c.title}</p>
                    <p className="text-xs text-zinc-500 truncate">{c.lastMessage?.content || 'No messages'}</p>
                  </div>
                  <button onClick={() => unarchive(c.id)} className="btn-ghost px-3 py-1.5 text-xs"><IconArchive width={14} height={14} /> Unarchive</button>
                </div>
              ))}
            </div>
          )}
        </div>
        <MobileTabBar />
      </div>
    </div>
  );
}
