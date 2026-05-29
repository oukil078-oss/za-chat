'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { apiFetch, ApiError } from '@/lib/api';
import { useChat } from '@/store/chat';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/Toast';
import { MobileTabBar } from '@/components/app/NavRail';
import { cn } from '@/lib/utils';
import { IconUsers, IconPlus, IconClose, IconChat, IconArrowLeft } from '@/components/ui/icons';
import type { Conversation, UserPublic } from '@/lib/types';

export default function GroupsPage() {
  const router = useRouter();
  const { setActive, loadConversations } = useChat();
  const [groups, setGroups] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const load = async () => {
    const data: any = await apiFetch('/api/groups');
    setGroups(data.groups);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const open = (id: string) => {
    setActive(id);
    router.push('/app');
  };

  return (
    <div className="flex flex-col w-full h-full bg-surface-0 overflow-hidden">
      <div className="max-w-2xl w-full mx-auto flex flex-col h-full">
        <header className="px-5 pt-5 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/app')} className="md:hidden w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300"><IconArrowLeft width={20} height={20} /></button>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Groups</h1>
              <p className="text-sm text-zinc-500">Your channels and private groups.</p>
            </div>
          </div>
          <button onClick={() => setShowCreate(true)} className="btn-primary px-3 py-2 text-sm"><IconPlus width={16} height={16} /> New</button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 pb-24 md:pb-6">
          {loading ? (
            <div className="flex justify-center py-16"><Spinner className="text-brand-400" /></div>
          ) : groups.length === 0 ? (
            <div className="text-center text-sm text-zinc-500 py-16">No groups yet. Create one to collaborate.</div>
          ) : (
            <div className="space-y-2">
              {groups.map((g) => (
                <motion.div key={g.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card flex items-center gap-3 px-4 py-3">
                  <span className="w-12 h-12 rounded-full bg-gradient-to-br from-brand-500/30 to-pink-500/20 text-brand-200 flex items-center justify-center"><IconUsers width={22} height={22} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold truncate">{g.title || g.name}</p>
                    <p className="text-xs text-zinc-500 truncate">{g.membersCount} members{g.description ? ` · ${g.description}` : ''}</p>
                  </div>
                  <button onClick={() => open(g.id)} className="btn-primary px-3 py-1.5 text-xs"><IconChat width={14} height={14} /> Open</button>
                </motion.div>
              ))}
            </div>
          )}
        </div>
        <MobileTabBar />
      </div>

      <AnimatePresence>
        {showCreate && <CreateGroupModal onClose={() => setShowCreate(false)} onCreated={(id) => { setShowCreate(false); load(); loadConversations(); open(id); }} />}
      </AnimatePresence>
    </div>
  );
}

function CreateGroupModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [contacts, setContacts] = useState<UserPublic[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    apiFetch('/api/contacts').then((d: any) => setContacts(d.contacts));
  }, []);

  const toggle = (id: string) => {
    setSelected((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const create = async () => {
    if (!name.trim()) return toast('Give your group a name', 'error');
    setCreating(true);
    try {
      const data: any = await apiFetch('/api/groups', { method: 'POST', body: { name, description: description || undefined, memberIds: [...selected] } });
      toast('Group created', 'success');
      onCreated(data.group.id);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not create group', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5">
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="card w-full max-w-md p-5 rounded-b-none sm:rounded-2xl max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">New group</h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><IconClose width={20} height={20} /></button>
        </div>
        <input className="input mb-3" placeholder="Group name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <input className="input mb-4" placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        <p className="text-sm font-medium text-zinc-400 mb-2">Add contacts ({selected.size})</p>
        <div className="flex-1 overflow-y-auto space-y-1 -mx-1 px-1">
          {contacts.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4 text-center">Add contacts first to invite them.</p>
          ) : (
            contacts.map((c) => (
              <button key={c.id} onClick={() => toggle(c.id)} className={cn('w-full flex items-center gap-3 px-3 py-2 rounded-xl transition', selected.has(c.id) ? 'bg-brand-500/15' : 'hover:bg-white/5')}>
                <Avatar name={c.displayName} src={c.avatarUrl} accent={c.accentColor} size={36} />
                <span className="flex-1 text-left text-sm">{c.displayName}</span>
                <span className={cn('w-5 h-5 rounded-full border flex items-center justify-center', selected.has(c.id) ? 'bg-brand-500 border-brand-500' : 'border-white/20')}>
                  {selected.has(c.id) && <span className="w-2 h-2 rounded-full bg-white" />}
                </span>
              </button>
            ))
          )}
        </div>
        <button onClick={create} className="btn-primary w-full py-3 mt-4" disabled={creating}>
          {creating ? <Spinner /> : 'Create group'}
        </button>
      </motion.div>
    </motion.div>
  );
}
