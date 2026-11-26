'use client';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Brand } from '@/components/brand';
import { api } from '@/lib/api';
export default function ForgotPasswordPage() {
  const [message, setMessage] = useState('');
  const [developmentUrl, setDevelopmentUrl] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    setDevelopmentUrl('');
    try {
      const result = await api<{
        message: string;
        developmentResetUrl?: string;
      }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: data.get('email') }),
      });
      setMessage(result.message);
      if (result.developmentResetUrl && process.env.NODE_ENV !== 'production')
        setDevelopmentUrl(result.developmentResetUrl);
    } catch (cause) {
      setMessage(
        cause instanceof Error ? cause.message : 'Recovery is unavailable.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="password-page">
      <section className="password-card">
        <Brand />
        <h1>Let’s get you back in.</h1>
        <p>
          Request a password reset for your backend account. Local demo accounts
          cannot receive recovery emails.
        </p>
        <form onSubmit={submit}>
          <label className="field">
            <span>Email address</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </label>
          <button className="button button-accent" disabled={busy}>
            {busy ? 'Requesting…' : 'Request reset link'}
          </button>
        </form>
        {message && (
          <p className="feature-notice" role="status">
            {message}
          </p>
        )}
        {developmentUrl && (
          <p>
            Development only:{' '}
            <Link
              href={
                new URL(developmentUrl).pathname +
                new URL(developmentUrl).search
              }
            >
              Open your test reset link
            </Link>
          </p>
        )}
        <Link className="text-action" href="/signin">
          Back to sign in
        </Link>
      </section>
    </div>
  );
}
