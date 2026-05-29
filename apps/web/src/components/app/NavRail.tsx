'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/store/auth';
import { apiFetch } from '@/lib/api';
import {
  IconChat,
  IconUsers,
  IconBell,
  IconSettings,
  IconLogo,
  IconLogout,
  IconUser,
} from '@/components/ui/icons';

const items = [
  { href: '/app', icon: IconChat, label: 'Chats' },
  { href: '/app/contacts', icon: IconUsers, label: 'Contacts' },
  { href: '/app/notifications', icon: IconBell, label: 'Notifications' },
  { href: '/app/settings', icon: IconSettings, label: 'Settings' },
];

export function NavRail() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [badges, setBadges] = useState({ notifications: 0, contacts: 0 });

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const [n, inc]: any = await Promise.all([
          apiFetch('/api/notifications?unread=true'),
          apiFetch('/api/contacts/requests/incoming'),
        ]);
        if (active) setBadges({ notifications: n.unreadCount || 0, contacts: inc.requests?.length || 0 });
      } catch {
        /* ignore */
      }
    };
    poll();
    const id = setInterval(poll, 20000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [pathname]);

  const onLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <nav className="hidden md:flex flex-col items-center gap-1 w-[68px] shrink-0 py-4 bg-surface-1 border-r border-white/[0.06]">
      <Link href="/app" className="mb-3">
        <IconLogo width={34} height={34} />
      </Link>
      {items.map((it) => {
        const active = it.href === '/app' ? pathname === '/app' : pathname.startsWith(it.href);
        const badge = it.href === '/app/notifications' ? badges.notifications : it.href === '/app/contacts' ? badges.contacts : 0;
        return (
          <Link
            key={it.href}
            href={it.href}
            title={it.label}
            className={cn(
              'relative w-12 h-12 rounded-2xl flex items-center justify-center transition-all group',
              active ? 'bg-brand-500/15 text-brand-300' : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/5',
            )}
          >
            <it.icon width={22} height={22} />
            {active && <span className="absolute left-0 w-1 h-6 rounded-r-full bg-brand-400" />}
            {badge > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {badge > 9 ? '9+' : badge}
              </span>
            )}
          </Link>
        );
      })}
      <div className="mt-auto flex flex-col items-center gap-2">
        <button onClick={onLogout} title="Log out" className="w-12 h-12 rounded-2xl flex items-center justify-center text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 transition">
          <IconLogout width={20} height={20} />
        </button>
        <Link href="/app/profile" title="Profile">
          <Avatar name={user?.displayName || 'Me'} src={user?.avatarUrl} accent={user?.accentColor} size={38} ring />
        </Link>
      </div>
    </nav>
  );
}

export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-1/95 backdrop-blur-xl border-t border-white/[0.06] flex items-center justify-around py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {items.map((it) => {
        const active = it.href === '/app' ? pathname === '/app' : pathname.startsWith(it.href);
        return (
          <Link key={it.href} href={it.href} className={cn('flex flex-col items-center gap-0.5 px-4 py-1 rounded-xl', active ? 'text-brand-300' : 'text-zinc-500')}>
            <it.icon width={22} height={22} />
            <span className="text-[10px] font-medium">{it.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
