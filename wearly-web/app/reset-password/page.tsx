'use client';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Brand } from '@/components/brand';
import { api } from '@/lib/api';
import { useWearly } from '@/components/app-provider';
export default function ResetPasswordPage() {
  const { signOut } = useWearly();
  const [token, setToken] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') ?? '');
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (data.get('password') !== data.get('confirm')) {
      setMessage('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await api<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password: data.get('password') }),
      });
      setMessage(result.message);
      setDone(true);
      signOut();
    } catch (cause) {
      setMessage(
        cause instanceof Error ? cause.message : 'Could not reset password.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="password-page">
      <section className="password-card">
        <Brand />
        <h1>A fresh start.</h1>
        <p>
          Choose a new password with at least 8 characters. Reset links expire
          after 30 minutes and can only be used once.
        </p>
        {!done && (
          <form onSubmit={submit}>
            <label className="field">
              <span>New password</span>
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                required
                minLength={8}
              />
            </label>
            <label className="field">
              <span>Confirm password</span>
              <input
                type="password"
                name="confirm"
                autoComplete="new-password"
                required
                minLength={8}
              />
            </label>
            <button
              className="button button-accent"
              disabled={busy || !/^[a-f0-9]{64}$/.test(token)}
            >
              {busy ? 'Updating…' : 'Reset password'}
            </button>
          </form>
        )}
        {!token && (
          <p className="auth-error">
            Open the reset link from your recovery email.
          </p>
        )}
        {message && (
          <p className="feature-notice" role="status">
            {message}
          </p>
        )}
        <Link className="text-action" href="/signin">
          Back to sign in
        </Link>
      </section>
    </div>
  );
}
