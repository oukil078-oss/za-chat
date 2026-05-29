'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/Toast';
import { MobileTabBar } from '@/components/app/NavRail';
import { cn } from '@/lib/utils';
import { IconMoon, IconSun, IconBell, IconShield, IconChat } from '@/components/ui/icons';
import type { UserSettings } from '@/lib/types';

export default function SettingsPage() {
  const [settings, setSettings] = useState<UserSettings | null>(null);

  useEffect(() => {
    apiFetch('/api/settings').then((d: any) => setSettings(d.settings));
  }, []);

  const update = async (patch: Partial<UserSettings>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    const d: any = await apiFetch('/api/settings', { method: 'PATCH', body: patch });
    setSettings(d.settings);
    if (patch.theme) {
      const root = document.documentElement;
      root.classList.remove('dark', 'light');
      root.classList.add(patch.theme === 'light' ? 'light' : 'dark');
      localStorage.setItem('zc-theme', patch.theme);
    }
  };

  if (!settings) {
    return <div className="flex-1 flex items-center justify-center"><Spinner className="text-brand-400" /></div>;
  }

  return (
    <div className="flex flex-col w-full h-full bg-surface-0 overflow-hidden">
      <div className="max-w-2xl w-full mx-auto flex flex-col h-full">
        <header className="px-5 pt-5 pb-3">
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-zinc-500 mt-1">Personalize Za-Chat to your taste.</p>
        </header>
        <div className="flex-1 overflow-y-auto px-5 pb-24 md:pb-6 space-y-6">
          <Section title="Appearance" icon={IconSun}>
            <div className="flex gap-2">
              {(['dark', 'light'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => update({ theme: t })}
                  className={cn('flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border transition', settings.theme === t ? 'border-brand-500/50 bg-brand-500/10 text-brand-200' : 'border-white/10 text-zinc-400 hover:bg-white/5')}
                >
                  {t === 'dark' ? <IconMoon width={18} height={18} /> : <IconSun width={18} height={18} />}
                  <span className="capitalize font-medium">{t}</span>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Notifications" icon={IconBell}>
            <Toggle label="New message notifications" value={settings.notifyNewMessage} onChange={(v) => update({ notifyNewMessage: v })} />
            <Toggle label="Contact request notifications" value={settings.notifyContactRequest} onChange={(v) => update({ notifyContactRequest: v })} />
            <Toggle label="Group invite notifications" value={settings.notifyGroupInvite} onChange={(v) => update({ notifyGroupInvite: v })} />
            <Toggle label="Mentions" value={settings.notifyMentions} onChange={(v) => update({ notifyMentions: v })} />
            <Toggle label="Sound" value={settings.soundEnabled} onChange={(v) => update({ soundEnabled: v })} />
            <Toggle label="Browser push notifications" value={settings.browserNotifications} onChange={(v) => { if (v && 'Notification' in window) Notification.requestPermission(); update({ browserNotifications: v }); }} />
          </Section>

          <Section title="Privacy" icon={IconShield}>
            <Toggle label="Show read receipts" value={settings.showReadReceipts} onChange={(v) => update({ showReadReceipts: v })} />
            <Toggle label="Show last seen" value={settings.showLastSeen} onChange={(v) => update({ showLastSeen: v })} />
            <Toggle label="Show typing indicator" value={settings.showTypingIndicator} onChange={(v) => update({ showTypingIndicator: v })} />
          </Section>

          <Section title="Chat" icon={IconChat}>
            <Toggle label="Press Enter to send" value={settings.enterToSend} onChange={(v) => update({ enterToSend: v })} />
          </Section>
        </div>
        <MobileTabBar />
      </div>
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-400 mb-2 px-1">
        <Icon width={16} height={16} /> {title}
      </h2>
      <div className="card divide-y divide-white/[0.04] overflow-hidden">{children}</div>
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between px-4 py-3.5">
      <span className="text-sm">{label}</span>
      <button
        onClick={() => onChange(!value)}
        className={cn('relative w-11 h-6 rounded-full transition', value ? 'bg-brand-500' : 'bg-white/10')}
      >
        <span className={cn('absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform', value && 'translate-x-5')} />
      </button>
    </div>
  );
}
