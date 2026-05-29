'use client';

import Link from 'next/link';
import { useChat } from '@/store/chat';
import { ConversationList } from '@/components/app/ConversationList';
import { ConversationView } from '@/components/app/ConversationView';
import { MobileTabBar } from '@/components/app/NavRail';
import { IconSearch, IconPlus, IconArchive } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

export default function ChatPage() {
  const { activeId, setActive, searchQuery, setSearch } = useChat();

  return (
    <div className="flex w-full h-full">
      {/* Sidebar — hidden on mobile when a chat is open */}
      <aside
        className={cn(
          'w-full md:w-[360px] lg:w-[380px] shrink-0 flex-col border-r border-white/[0.06] bg-surface-1',
          activeId ? 'hidden md:flex' : 'flex',
        )}
      >
        <div className="px-4 pt-4 pb-3">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-xl font-bold tracking-tight">Chats</h1>
            <div className="flex items-center gap-1.5">
              <Link href="/app/archived" title="Archived" className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400">
                <IconArchive width={19} height={19} />
              </Link>
              <Link href="/app/contacts" title="New chat" className="w-9 h-9 rounded-full bg-brand-500/15 text-brand-300 hover:bg-brand-500/25 flex items-center justify-center">
                <IconPlus width={20} height={20} />
              </Link>
            </div>
          </div>
          <div className="relative">
            <IconSearch width={18} height={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              value={searchQuery}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations…"
              className="input pl-10 py-2.5"
            />
          </div>
        </div>
        <div className="flex-1 min-h-0">
          <ConversationList />
        </div>
        <MobileTabBar />
      </aside>

      {/* Conversation — hidden on mobile when no chat is open */}
      <section className={cn('flex-1 min-w-0', activeId ? 'flex' : 'hidden md:flex')}>
        <ConversationView onBack={() => setActive(null)} />
      </section>
    </div>
  );
}
