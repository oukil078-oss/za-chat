'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { apiFetch, ApiError } from '@/lib/api';
import { useChat } from '@/store/chat';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/Toast';
import { MobileTabBar } from '@/components/app/NavRail';
import { cn } from '@/lib/utils';
import { IconSearch, IconCheck, IconClose, IconChat, IconBan } from '@/components/ui/icons';
import type { UserPublic, ContactRequest } from '@/lib/types';

// small inline icon not in set
function IconUserPlusLocal() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" />
    </svg>
  );
}

type Tab = 'contacts' | 'incoming' | 'outgoing' | 'blocked';

export default function ContactsPage() {
  const router = useRouter();
  const { upsertConversation, setActive, loadConversations } = useChat();
  const [tab, setTab] = useState<Tab>('contacts');
  const [contacts, setContacts] = useState<UserPublic[]>([]);
  const [incoming, setIncoming] = useState<ContactRequest[]>([]);
  const [outgoing, setOutgoing] = useState<ContactRequest[]>([]);
  const [blocked, setBlocked] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);

  // search/add
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserPublic[]>([]);
  const [searching, setSearching] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [c, inc, out, blk]: any = await Promise.all([
        apiFetch('/api/contacts'),
        apiFetch('/api/contacts/requests/incoming'),
        apiFetch('/api/contacts/requests/outgoing'),
        apiFetch('/api/contacts/blocks'),
      ]);
      setContacts(c.contacts);
      setIncoming(inc.requests);
      setOutgoing(out.requests);
      setBlocked(blk.blocked);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const data: any = await apiFetch(`/api/users/search?q=${encodeURIComponent(query.trim())}`);
        setResults(data.results);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const sendRequest = async (identifier: string) => {
    try {
      await apiFetch('/api/contacts/requests', { method: 'POST', body: { identifier } });
      toast('Request sent', 'success');
      setQuery('');
      setResults([]);
      refresh();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not send request', 'error');
    }
  };

  const respond = async (id: string, action: 'accept' | 'reject' | 'cancel') => {
    try {
      await apiFetch(`/api/contacts/requests/${id}/${action}`, { method: 'POST' });
      toast(action === 'accept' ? 'Contact added' : action === 'reject' ? 'Request declined' : 'Request cancelled', 'success');
      refresh();
      if (action === 'accept') loadConversations();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Action failed', 'error');
    }
  };

  const openChat = async (peerId: string) => {
    try {
      const data: any = await apiFetch('/api/conversations/direct', { method: 'POST', body: { peerId } });
      upsertConversation(data.conversation);
      setActive(data.conversation.id);
      router.push('/app');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not open chat', 'error');
    }
  };

  const block = async (targetId: string) => {
    await apiFetch(`/api/contacts/blocks/${targetId}`, { method: 'POST' });
    toast('User blocked', 'success');
    refresh();
  };
  const unblock = async (targetId: string) => {
    await apiFetch(`/api/contacts/blocks/${targetId}`, { method: 'DELETE' });
    toast('User unblocked', 'success');
    refresh();
  };
  const removeContact = async (peerId: string) => {
    await apiFetch(`/api/contacts/${peerId}`, { method: 'DELETE' });
    toast('Contact removed', 'success');
    refresh();
  };

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'contacts', label: 'Contacts', count: contacts.length },
    { key: 'incoming', label: 'Requests', count: incoming.length },
    { key: 'outgoing', label: 'Sent', count: outgoing.length },
    { key: 'blocked', label: 'Blocked', count: blocked.length },
  ];

  return (
    <div className="flex flex-col w-full h-full bg-surface-0 overflow-hidden">
      <div className="max-w-2xl w-full mx-auto flex flex-col h-full">
        <header className="px-5 pt-5 pb-3">
          <h1 className="text-2xl font-bold tracking-tight">People</h1>
          <p className="text-sm text-zinc-500 mt-1">Find and connect with people — both sides must accept.</p>

          {/* add by search */}
          <div className="relative mt-4">
            <IconSearch width={18} height={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Add by email, phone, or username…"
              className="input pl-10"
            />
            {searching && <Spinner size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />}
          </div>

          {results.length > 0 && (
            <div className="mt-2 card divide-y divide-white/[0.04] overflow-hidden">
              {results.map((u) => (
                <div key={u.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar name={u.displayName} src={u.avatarUrl} accent={u.accentColor} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium truncate">{u.displayName}</p>
                    <p className="text-xs text-zinc-500 truncate">@{u.username}</p>
                  </div>
                  {u.relationship === 'contact' ? (
                    <button onClick={() => openChat(u.id)} className="btn-ghost px-3 py-1.5 text-xs"><IconChat width={14} height={14} /> Message</button>
                  ) : u.relationship === 'outgoing' ? (
                    <span className="text-xs text-zinc-500">Requested</span>
                  ) : u.relationship === 'incoming' ? (
                    <span className="text-xs text-brand-300">Wants to connect</span>
                  ) : u.relationship === 'blocked' ? (
                    <span className="text-xs text-rose-400">Blocked</span>
                  ) : (
                    <button onClick={() => sendRequest(u.username)} className="btn-primary px-3 py-1.5 text-xs"><IconUserPlusLocal /> Add</button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* tabs */}
          <div className="flex gap-1 mt-5 overflow-x-auto no-scrollbar">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={cn('px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition flex items-center gap-1.5', tab === t.key ? 'bg-brand-500/15 text-brand-300' : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/5')}
              >
                {t.label}
                {t.count > 0 && <span className={cn('text-[11px] rounded-full px-1.5', tab === t.key ? 'bg-brand-500/30' : 'bg-white/10')}>{t.count}</span>}
              </button>
            ))}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 pb-24 md:pb-6">
          {loading ? (
            <div className="flex justify-center py-16"><Spinner className="text-brand-400" /></div>
          ) : (
            <div className="space-y-2">
              {tab === 'contacts' && (contacts.length ? contacts.map((u) => (
                <Row key={u.id} u={u}>
                  <button onClick={() => openChat(u.id)} className="btn-primary px-3 py-1.5 text-xs"><IconChat width={14} height={14} /> Message</button>
                  <button onClick={() => block(u.id)} title="Block" className="w-8 h-8 rounded-lg hover:bg-rose-500/10 text-zinc-500 hover:text-rose-300 flex items-center justify-center"><IconBan width={16} height={16} /></button>
                  <button onClick={() => removeContact(u.id)} title="Remove" className="w-8 h-8 rounded-lg hover:bg-white/10 text-zinc-500 flex items-center justify-center"><IconClose width={16} height={16} /></button>
                </Row>
              )) : <Empty text="No contacts yet. Search above to add someone." />)}

              {tab === 'incoming' && (incoming.length ? incoming.map((r) => (
                <Row key={r.id} u={r.user} sub={r.message || undefined}>
                  <button onClick={() => respond(r.id, 'accept')} className="btn-primary px-3 py-1.5 text-xs"><IconCheck width={14} height={14} /> Accept</button>
                  <button onClick={() => respond(r.id, 'reject')} className="btn-ghost px-3 py-1.5 text-xs">Decline</button>
                </Row>
              )) : <Empty text="No incoming requests." />)}

              {tab === 'outgoing' && (outgoing.length ? outgoing.map((r) => (
                <Row key={r.id} u={r.user}>
                  <button onClick={() => respond(r.id, 'cancel')} className="btn-ghost px-3 py-1.5 text-xs">Cancel</button>
                </Row>
              )) : <Empty text="No pending sent requests." />)}

              {tab === 'blocked' && (blocked.length ? blocked.map((u) => (
                <Row key={u.id} u={u}>
                  <button onClick={() => unblock(u.id)} className="btn-ghost px-3 py-1.5 text-xs">Unblock</button>
                </Row>
              )) : <Empty text="You haven't blocked anyone." />)}
            </div>
          )}
        </div>
        <MobileTabBar />
      </div>
    </div>
  );
}

function Row({ u, sub, children }: { u: UserPublic; sub?: string; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card flex items-center gap-3 px-4 py-3">
      <Avatar name={u.displayName} src={u.avatarUrl} accent={u.accentColor} size={44} />
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">{u.displayName}</p>
        <p className="text-xs text-zinc-500 truncate">{sub || `@${u.username}`}</p>
      </div>
      <div className="flex items-center gap-1.5">{children}</div>
    </motion.div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="text-center text-sm text-zinc-500 py-16">{text}</div>;
}
