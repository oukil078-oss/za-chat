'use client';

import { useState } from 'react';
import { apiFetch, uploadFile } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/Toast';
import { MobileTabBar } from '@/components/app/NavRail';
import { IconCamera, IconUser } from '@/components/ui/icons';

const ACCENTS = ['#6c5cf5', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b', '#10b981', '#14b8a6', '#0ea5e9'];

export default function ProfilePage() {
  const { user, refreshMe } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [accent, setAccent] = useState(user?.accentColor || ACCENTS[0]);
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const onAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadFile(file);
      setAvatarUrl(res.url);
    } catch (err: any) {
      toast(err?.message || 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      await apiFetch('/api/auth/profile', { method: 'PATCH', body: { displayName, bio, accentColor: accent, avatarUrl } });
      await refreshMe();
      toast('Profile saved', 'success');
    } catch (e: any) {
      toast(e?.message || 'Could not save', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col w-full h-full bg-surface-0 overflow-hidden">
      <div className="max-w-xl w-full mx-auto flex flex-col h-full">
        <header className="px-5 pt-5 pb-3">
          <h1 className="text-2xl font-bold tracking-tight">Profile</h1>
          <p className="text-sm text-zinc-500 mt-1">How others see you on Za-Chat.</p>
        </header>
        <div className="flex-1 overflow-y-auto px-5 pb-24 md:pb-6 space-y-5">
          <div className="card p-6 flex flex-col items-center">
            <div className="relative">
              <Avatar name={displayName || 'Me'} src={avatarUrl} accent={accent} size={96} />
              <label className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-brand-500 flex items-center justify-center text-white cursor-pointer hover:bg-brand-400 transition">
                {uploading ? <Spinner size={16} /> : <IconCamera width={17} height={17} />}
                <input type="file" hidden accept="image/*" onChange={onAvatar} />
              </label>
            </div>
            <p className="mt-3 font-semibold text-lg">{displayName || user?.username}</p>
            <p className="text-sm text-zinc-500">@{user?.username}</p>
          </div>

          <div className="card p-5 space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-zinc-300">Display name</span>
              <input className="input mt-1.5" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-zinc-300">Bio</span>
              <textarea className="input mt-1.5 resize-none" rows={3} maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell people a little about yourself" />
            </label>
            <div>
              <span className="text-sm font-medium text-zinc-300">Accent color</span>
              <div className="flex gap-2 mt-2">
                {ACCENTS.map((c) => (
                  <button key={c} onClick={() => setAccent(c)} className={`w-8 h-8 rounded-full transition ${accent === c ? 'ring-2 ring-white ring-offset-2 ring-offset-surface-2' : ''}`} style={{ background: c }} />
                ))}
              </div>
            </div>
          </div>

          <div className="card p-5 space-y-2 text-sm">
            <Row label="Email" value={user?.email} />
            <Row label="Phone" value={user?.phone} />
            <Row label="Username" value={`@${user?.username}`} />
          </div>

          <button onClick={save} className="btn-primary w-full py-3" disabled={saving}>
            {saving ? <Spinner /> : 'Save changes'}
          </button>
        </div>
        <MobileTabBar />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-zinc-500">{label}</span>
      <span className="text-zinc-300">{value || '—'}</span>
    </div>
  );
}
