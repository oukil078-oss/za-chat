'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthShell, Field } from '@/components/auth/AuthShell';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/Toast';
import { apiFetch, ApiError } from '@/lib/api';

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiFetch('/api/auth/reset-password', { method: 'POST', body: { token, password } });
      toast('Password updated — please log in.', 'success');
      router.push('/login');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="card p-4 text-sm text-zinc-300">
        This reset link is missing its token.{' '}
        <Link href="/forgot-password" className="text-brand-300">Request a new one</Link>.
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="New password">
        <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoFocus />
      </Field>
      {error && <p className="text-sm text-rose-400">{error}</p>}
      <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
        {loading ? <Spinner /> : 'Update password'}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Make it strong — at least 8 characters."
      footer={<Link href="/login" className="text-brand-300 hover:text-brand-200 font-medium">Back to login</Link>}
    >
      <Suspense fallback={<Spinner />}>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
