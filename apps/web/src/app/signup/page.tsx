'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthShell, Field } from '@/components/auth/AuthShell';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/Toast';
import { useAuth } from '@/store/auth';
import { ApiError } from '@/lib/api';

export default function SignupPage() {
  const router = useRouter();
  const signup = useAuth((s) => s.signup);
  const [form, setForm] = useState({ displayName: '', username: '', email: '', phone: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signup({
        email: form.email,
        phone: form.phone,
        username: form.username,
        password: form.password,
        displayName: form.displayName || undefined,
      });
      toast('Account created — welcome to Za-Chat!', 'success');
      router.push('/app');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="One identity, three ways to sign in — email, phone, or username."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="text-brand-300 hover:text-brand-200 font-medium">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Display name">
          <input className="input" value={form.displayName} onChange={set('displayName')} placeholder="Maya Cole" autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Username">
            <input className="input" value={form.username} onChange={set('username')} placeholder="maya" autoComplete="username" />
          </Field>
          <Field label="Phone">
            <input className="input" value={form.phone} onChange={set('phone')} placeholder="+213…" autoComplete="tel" />
          </Field>
        </div>
        <Field label="Email">
          <input className="input" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" />
        </Field>
        <Field label="Password">
          <input className="input" type="password" value={form.password} onChange={set('password')} placeholder="At least 8 characters" autoComplete="new-password" />
        </Field>
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
          {loading ? <Spinner /> : 'Create account'}
        </button>
        <p className="text-xs text-zinc-500 text-center">
          By creating an account you agree to keep conversations respectful.
        </p>
      </form>
    </AuthShell>
  );
}
