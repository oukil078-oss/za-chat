'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AuthShell, Field } from '@/components/auth/AuthShell';
import { Spinner } from '@/components/ui/Spinner';
import { apiFetch } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res: any = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: { identifier },
      });
      setSent(true);
      if (res?.devToken) setDevToken(res.devToken);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your email, phone, or username and we'll send a reset link."
      footer={
        <Link href="/login" className="text-brand-300 hover:text-brand-200 font-medium">
          Back to login
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="card p-4 text-sm text-zinc-300">
            If an account matches, a reset link is on its way. Check your inbox.
          </div>
          {devToken && (
            <div className="card p-4 text-sm">
              <p className="text-zinc-400 mb-2">Dev mode — use this link to reset:</p>
              <Link href={`/reset-password?token=${devToken}`} className="text-brand-300 break-all hover:text-brand-200">
                /reset-password?token={devToken.slice(0, 16)}…
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Email, phone, or username">
            <input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@example.com" autoFocus />
          </Field>
          <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
            {loading ? <Spinner /> : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
