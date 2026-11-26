'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CircleCheck,
  CloudOff,
  LoaderCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import { useWearly } from './app-provider';
import { isGender } from '@/lib/gender';
import { GenderPicker } from './gender-picker';
export function AccountSettings({
  section,
  onClose,
}: {
  section: string;
  onClose: () => void;
}) {
  const {
    profile,
    library,
    authMode,
    updateProfile,
    changePassword,
    updateSettings,
    exportBackup,
    importBackup,
    syncStatus,
    syncMessage,
    retrySync,
  } = useWearly();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [draftGender, setDraftGender] = useState(profile.gender);
  const [detailsSubmitted, setDetailsSubmitted] = useState(false);
  const savingDetails =
    detailsSubmitted && authMode === 'cloud' && syncStatus === 'syncing';
  const detailsPending =
    authMode === 'cloud' && !['synced', 'syncing'].includes(syncStatus);
  const dialog = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        const picker = (event.target as Element | null)?.closest(
          '.gender-picker',
        );
        if (!picker?.querySelector('[aria-expanded="true"]'))
          closeRef.current();
      }
      if (event.key === 'Tab') {
        const list = [
          ...(dialog.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input,select,summary,a[href]',
          ) ?? []),
        ].filter((node) => node.getClientRects().length);
        if (event.shiftKey && document.activeElement === list[0]) {
          event.preventDefault();
          list.at(-1)?.focus();
        } else if (!event.shiftKey && document.activeElement === list.at(-1)) {
          event.preventDefault();
          list[0]?.focus();
        }
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener('keydown', key);
      previous?.focus();
    };
  }, []);
  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get('new') !== data.get('confirm')) {
      setMessage('The new passwords do not match.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await changePassword(
        String(data.get('current')),
        String(data.get('new')),
      );
      setMessage(
        authMode === 'cloud'
          ? 'Password changed. Other sessions were signed out.'
          : 'Local demo password changed on this browser.',
      );
      form.reset();
    } catch (cause) {
      setMessage(
        cause instanceof Error ? cause.message : 'Could not change password.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        className="account-dialog"
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <header className="modal-header">
          <h2 id="settings-title">{section}</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close settings"
            disabled={busy}
          >
            <X size={20} />
          </button>
        </header>
        {section === 'Edit personal details' && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const gender = data.get('gender');
              if (!isGender(gender)) {
                setMessage('Choose your gender.');
                return;
              }
              updateProfile({ name: String(data.get('name')).trim(), gender });
              setMessage('');
              setDetailsSubmitted(true);
            }}
          >
            <label className="field">
              <span>Name</span>
              <input
                name="name"
                required
                maxLength={100}
                defaultValue={profile.name}
                onChange={() => setDetailsSubmitted(false)}
              />
            </label>
            <label className="field">
              <span>Email address</span>
              <input value={profile.email} readOnly />
            </label>
            <GenderPicker
              value={draftGender}
              onChange={(gender) => {
                setDraftGender(gender);
                setDetailsSubmitted(false);
              }}
            />
            <p className="gender-picker-help">
              Personalises your characters and optional sample pieces. Your own
              uploads stay yours.
            </p>
            <p className="details-email-note">
              Your email is linked to your account and can’t be changed here.
            </p>
            <button
              className="button button-dark details-save-button"
              disabled={savingDetails}
            >
              {savingDetails ? (
                <>
                  <LoaderCircle size={18} className="spin" /> Saving details…
                </>
              ) : (
                'Save details'
              )}
            </button>
            {detailsSubmitted && (
              <div
                className={`details-save-notice ${detailsPending ? 'is-pending' : savingDetails ? 'is-saving' : 'is-confirmed'}`}
                role="status"
                aria-live="polite"
              >
                {savingDetails ? (
                  <LoaderCircle size={21} className="spin" />
                ) : detailsPending ? (
                  <CloudOff size={21} />
                ) : (
                  <CircleCheck size={21} />
                )}
                <div>
                  <strong>
                    {savingDetails
                      ? 'Saving your profile'
                      : detailsPending
                        ? 'Saved on this device'
                        : authMode === 'cloud'
                          ? 'Profile updated'
                          : 'Saved on this browser'}
                  </strong>
                  <p>
                    {savingDetails
                      ? 'Updating your Wearly account…'
                      : detailsPending
                        ? syncMessage ||
                          'Backend sync is pending. Your changes are safe here.'
                        : authMode === 'cloud'
                          ? 'Your name and gender are saved to your account.'
                          : 'Connect your backend account to keep these details across devices.'}
                  </p>
                  {detailsPending && syncStatus !== 'conflict' && (
                    <button
                      type="button"
                      className="details-retry"
                      onClick={retrySync}
                    >
                      <RefreshCw size={16} /> Retry sync
                    </button>
                  )}
                </div>
              </div>
            )}
          </form>
        )}
        {section === 'Change password' && (
          <form onSubmit={password}>
            <label className="field">
              <span>Current password</span>
              <input
                type="password"
                autoComplete="current-password"
                name="current"
                required
              />
            </label>
            <label className="field">
              <span>New password</span>
              <input
                type="password"
                autoComplete="new-password"
                name="new"
                required
                minLength={8}
              />
            </label>
            <label className="field">
              <span>Confirm new password</span>
              <input
                type="password"
                autoComplete="new-password"
                name="confirm"
                required
                minLength={8}
              />
            </label>
            <button className="button button-dark" disabled={busy}>
              {busy ? 'Updating…' : 'Update password'}
            </button>
          </form>
        )}
        {section === 'Notifications' && (
          <>
            <label className="check-field">
              <input
                type="checkbox"
                checked={library.settings.reminders}
                onChange={(event) =>
                  updateSettings({ reminders: event.target.checked })
                }
              />{' '}
              Show outfit reminders while Wearly is open
            </label>
            <label className="field">
              <span>Daily reminder time</span>
              <input
                type="time"
                value={library.settings.reminderTime}
                onChange={(event) =>
                  updateSettings({ reminderTime: event.target.value })
                }
              />
            </label>
            <p>
              Reminders appear in-app when this browser is open. Export your
              plans to your calendar for scheduled reminders outside Wearly.
              Background push delivery is not enabled.
            </p>
          </>
        )}
        {section === 'Privacy & data' && (
          <>
            <p>
              {authMode === 'cloud'
                ? 'Your library syncs to your private backend account. Photos are included in that sync.'
                : 'This is a local development account. Your library is stored only in this browser and is not cloud-backed.'}{' '}
              Browser storage is not encrypted; sign out on shared devices.
            </p>
            <p>
              Weather lookup is optional and sends the city or coordinates you
              choose to Open-Meteo. Upload preparation is local and does not
              send photos to an AI service.
            </p>
            <button className="button button-dark" onClick={exportBackup}>
              Export wardrobe backup
            </button>
            <label className="field">
              <span>Restore a JSON backup</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (file.size > 8000000) {
                    setMessage('Backup must be under 8 MB.');
                    return;
                  }
                  if (
                    !confirm(
                      'Restore replaces the current wardrobe, plans, feedback and history. Export a backup first. Continue?',
                    )
                  )
                    return;
                  try {
                    importBackup(JSON.parse(await file.text()));
                    setMessage(
                      'Backup restored. Your profile and password are unchanged.',
                    );
                  } catch (cause) {
                    setMessage(
                      cause instanceof Error
                        ? cause.message
                        : 'Invalid backup.',
                    );
                  }
                  event.target.value = '';
                }}
              />
            </label>
            <p>
              Backups include your clothing photos and history, but never your
              session cookie or password.
            </p>
          </>
        )}
        {section === 'Help & support' && (
          <>
            <details open>
              <summary>How are looks chosen?</summary>
              <p>
                Wearly ranks your available pieces by occasion rules, colour
                harmony, your preferences, weather and feedback. It is a
                recommendation system, not a guarantee of fit or a human
                stylist.
              </p>
            </details>
            <details>
              <summary>Why can’t a look be built?</summary>
              <p>
                You need suitable shoes plus a dress or top and bottom. Locked
                items must be clean and suitable for the occasion. Try widening
                your wardrobe sections or unlocking a piece.
              </p>
            </details>
            <details>
              <summary>Is the character wearing my clothes?</summary>
              <p>
                No. It illustrates the occasion. Switch to Your outfit board to
                see the exact pieces selected from your wardrobe.
              </p>
            </details>
            <details>
              <summary>What if sync is offline?</summary>
              <p>
                Changes remain on this browser. Use Retry once the backend
                returns. If two devices changed the wardrobe, export your local
                backup before loading the cloud copy.
              </p>
            </details>
            <details>
              <summary>How do I use a trip capsule?</summary>
              <p>
                Create a trip, schedule looks for its days, then check off the
                combined packing list. The starter capsule reuses one complete
                look. Add alternatives from the studio for other activities.
              </p>
            </details>
          </>
        )}
        {message && (
          <p className="feature-notice" role="status">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
