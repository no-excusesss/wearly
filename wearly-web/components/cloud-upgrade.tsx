'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ApiError } from '@/lib/api';
import { isGender } from '@/lib/gender';
import { GenderPicker } from './gender-picker';
import { useWearly } from './app-provider';
export function CloudUpgrade() {
  const {
    authMode,
    profile,
    connectCloud,
    connectExistingCloud,
    exportBackup,
  } = useWearly();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [existing, setExisting] = useState(false);
  const [migrationGender, setMigrationGender] = useState(profile.gender);
  if (authMode !== 'local') return null;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      if (existing)
        await connectExistingCloud(
          String(data.get('password')),
          String(data.get('backendPassword')),
          isGender(data.get('gender'))
            ? (data.get('gender') as typeof profile.gender)
            : profile.gender,
        );
      else await connectCloud(String(data.get('password')));
    } catch (cause) {
      if (!existing && cause instanceof ApiError && cause.status === 409) {
        setExisting(true);
        setMessage(
          'This email already has a backend account. Enter its password below to sign in and merge your local wardrobe. Nothing has been moved yet.',
        );
      } else
        setMessage(
          cause instanceof Error
            ? cause.message
            : 'The backend is unavailable.',
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="feature-panel panel">
      <p className="eyebrow">Keep your wardrobe beyond this browser</p>
      <h2>
        {existing
          ? 'Connect your existing backend account.'
          : 'Move your local account to the backend.'}
      </h2>
      <p className="helper-text">
        {existing
          ? 'Sign in with your backend account password. Your local wardrobe, saved looks, history and plans will be merged with the backend library. Identical entries are kept once; conflicting versions are kept separately. The gender you select below is saved to your backend profile; your other backend details and reminder settings stay unchanged. Your local copy stays recoverable.'
          : 'Creates a private account on your configured Wearly backend and copies your wardrobe, history, trips and preferences. Your local copy stays recoverable. Already registered? Use the existing-account option below.'}
      </p>
      <form className="inline-controls cloud-upgrade-form" onSubmit={submit}>
        <label className="field">
          <span>Current local password</span>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
          />
        </label>
        {existing && (
          <label className="field">
            <span>Backend account password</span>
            <input
              name="backendPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
        )}
        {existing && (
          <GenderPicker
            label="Gender for your backend account"
            value={migrationGender}
            onChange={setMigrationGender}
            disabled={busy}
          />
        )}
        <button className="button button-dark" disabled={busy}>
          {busy
            ? 'Connecting…'
            : existing
              ? 'Sign in and merge wardrobe'
              : 'Connect backend'}
        </button>
      </form>
      <button className="text-action" onClick={exportBackup}>
        Export a backup first
      </button>
      {!existing && (
        <button
          type="button"
          className="text-action"
          disabled={busy}
          onClick={() => {
            setExisting(true);
            setMessage('');
          }}
        >
          Already have a backend account?
        </button>
      )}
      {existing && (
        <p className="helper-text">
          The two passwords can be different.{' '}
          <Link className="text-action" href="/forgot-password">
            Forgot backend password?
          </Link>
        </p>
      )}
      {message && (
        <p className="feature-notice" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
