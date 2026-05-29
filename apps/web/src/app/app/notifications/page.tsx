'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { apiFetch } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { MobileTabBar } from '@/components/app/NavRail';
import { formatRelative } from '@/lib/utils';
import { IconBell, IconUsers, IconChat, IconCheck } from '@/components/ui/icons';
import type { AppNotification } from '@/lib/types';

const iconFor: Record<string, any> = {
  CONTACT_REQUEST: IconUsers,
  CONTACT_ACCEPTED: IconCheck,
  NEW_MESSAGE: IconChat,
  GROUP_INVITE: IconUsers,
  MENTION: IconBell,
  GROUP_UPDATE: IconUsers,
};

export default function NotificationsPage() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const data: any = await apiFetch('/api/notifications');
    setItems(data.notifications);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const markAll = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setItems((it) => it.map((n) => ({ ...n, isRead: true })));
  };

  return (
    <div className="flex flex-col w-full h-full bg-surface-0 overflow-hidden">
      <div className="max-w-2xl w-full mx-auto flex flex-col h-full">
        <header className="px-5 pt-5 pb-3 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
            <p className="text-sm text-zinc-500 mt-1">Requests, messages and group activity.</p>
          </div>
          <button onClick={markAll} className="btn-ghost px-3 py-2 text-xs">Mark all read</button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 pb-24 md:pb-6">
          {loading ? (
            <div className="flex justify-center py-16"><Spinner className="text-brand-400" /></div>
          ) : items.length === 0 ? (
            <div className="text-center text-sm text-zinc-500 py-16">You're all caught up.</div>
          ) : (
            <div className="space-y-2">
              {items.map((n) => {
                const Icon = iconFor[n.type] || IconBell;
                return (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`card flex items-center gap-3 px-4 py-3 ${!n.isRead ? 'border-brand-500/30' : ''}`}
                  >
                    {n.actor ? (
                      <Avatar name={n.actor.displayName} src={n.actor.avatarUrl} accent={n.actor.accentColor} size={42} />
                    ) : (
                      <span className="w-10 h-10 rounded-full bg-brand-500/15 text-brand-300 flex items-center justify-center"><Icon width={20} height={20} /></span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm"><b>{n.title}</b></p>
                      {n.body && <p className="text-xs text-zinc-500 truncate">{n.body}</p>}
                    </div>
                    <span className="text-[11px] text-zinc-500 shrink-0">{formatRelative(n.createdAt)}</span>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-brand-400 shrink-0" />}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
        <MobileTabBar />
      </div>
    </div>
  );
}
