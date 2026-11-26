'use client';

import {
  Bell,
  ChevronRight,
  CircleHelp,
  KeyRound,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWearly } from '@/components/app-provider';
import { Chip } from '@/components/chips';
import { PageHeader } from '@/components/page-header';
import { moods } from '@/lib/data';
import { prepareImage } from '@/lib/prepare-image';
import { ProfileAvatar } from '@/components/profile-avatar';
import { AccountSettings } from '@/components/account-settings';
import { CloudUpgrade } from '@/components/cloud-upgrade';
import Link from 'next/link';
import { genderOptions } from '@/lib/gender';

const styleOptions = [
  'Minimal',
  'Casual',
  'Classic',
  'Streetwear',
  'Smart',
  'Elegant',
  'Trendy',
  'Sporty',
];

export default function ProfilePage() {
  const { profile, wardrobe, outfits, wearEvents, updateProfile, signOut } =
    useWearly();
  const router = useRouter();
  const saved = outfits.filter((outfit) => outfit.saved).length;
  const avatarRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState('');
  const [avatarError, setAvatarError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [section, setSection] = useState('');

  const uploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarError('');
    setUploading(true);
    try {
      updateProfile({ avatarUrl: await prepareImage(file, 512) });
      flash('Your profile photo has been updated everywhere.');
    } catch (cause) {
      setAvatarError(
        cause instanceof Error
          ? cause.message
          : 'We could not upload that photo.',
      );
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2200);
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Personal settings"
        title="Profile & preferences"
        copy="Tune Wearly to your style, your routines and your wardrobe."
      />
      {notice && (
        <div className="toast">
          <ShieldCheck size={18} /> {notice}
        </div>
      )}
      <section className="profile-hero panel">
        <button
          className="profile-avatar"
          onClick={() => avatarRef.current?.click()}
          aria-label="Change profile photo"
          disabled={uploading}
        >
          <ProfileAvatar className="profile-hero-avatar" />
          <span className="avatar-edit-label">
            {uploading ? 'Saving…' : 'Edit photo'}
          </span>
        </button>
        <input
          className="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          ref={avatarRef}
          onChange={uploadAvatar}
          data-testid="avatar-input"
        />
        <div className="profile-identity">
          <p className="eyebrow">Wearly member</p>
          <h2>{profile.name}</h2>
          <p>{profile.email}</p>
        </div>
        <div className="profile-stats">
          <div>
            <strong>{wardrobe.length}</strong>
            <span>Wardrobe pieces</span>
          </div>
          <div>
            <strong>{saved}</strong>
            <span>Saved looks</span>
          </div>
          <div>
            <strong>{wearEvents.length}</strong>
            <span>Looks worn</span>
          </div>
        </div>
      </section>
      {avatarError && (
        <p className="auth-error profile-photo-error" role="alert">
          {avatarError}
        </p>
      )}
      <nav
        className="feature-route-links profile-shortcuts"
        aria-label="Profile shortcuts"
      >
        <Link href="/planner">Outfit planner & trips ↗</Link>
        <Link href="/insights">Wardrobe insights ↗</Link>
      </nav>
      {section && (
        <AccountSettings section={section} onClose={() => setSection('')} />
      )}
      <CloudUpgrade />

      <section className="preferences-layout">
        <div className="preferences-main panel">
          <div className="settings-heading">
            <SlidersHorizontal size={20} />
            <div>
              <h2>Style profile</h2>
              <p>Your choices shape every recommendation.</p>
            </div>
          </div>
          <div className="preference-block">
            <div className="section-label">
              <span>Your style language</span>
              <small>Select all that apply</small>
            </div>
            <div className="chip-group">
              {styleOptions.map((style) => (
                <Chip
                  key={style}
                  selected={profile.styles.includes(style)}
                  onClick={() =>
                    updateProfile({
                      styles: profile.styles.includes(style)
                        ? profile.styles.filter((entry) => entry !== style)
                        : [...profile.styles, style],
                    })
                  }
                >
                  {style}
                </Chip>
              ))}
            </div>
          </div>
          <div className="preference-block">
            <div className="section-label">
              <span>How you like to feel</span>
              <small>Your default moods</small>
            </div>
            <div className="chip-group">
              {moods.map((mood) => (
                <Chip
                  key={mood.id}
                  selected={profile.moods.includes(mood.id)}
                  onClick={() =>
                    updateProfile({
                      moods: profile.moods.includes(mood.id)
                        ? profile.moods.filter((entry) => entry !== mood.id)
                        : [...profile.moods, mood.id],
                    })
                  }
                >
                  {mood.label}
                </Chip>
              ))}
            </div>
          </div>
          <div className="preference-block">
            <div className="section-label">
              <span>Gender</span>
              <small>
                Controls characters and gender-specific optional sample pieces
              </small>
            </div>
            <div className="chip-group">
              {genderOptions.map(({ id, label }) => (
                <Chip
                  key={id}
                  selected={profile.gender === id}
                  onClick={() => updateProfile({ gender: id })}
                >
                  {label}
                </Chip>
              ))}
            </div>
          </div>
          <button
            className="button button-dark"
            onClick={() =>
              flash(
                'Preferences updated on this device. Check cloud sync status above.',
              )
            }
          >
            Save preferences
          </button>
        </div>
        <aside className="account-panel">
          <div className="security-note">
            <ShieldCheck size={22} />
            <div>
              <strong>Your wardrobe is private</strong>
              <p>
                Your photos and preferences are only used to style your looks.
              </p>
            </div>
          </div>
          <div className="settings-list panel">
            {[
              { icon: UserRound, label: 'Edit personal details' },
              { icon: KeyRound, label: 'Change password' },
              { icon: Bell, label: 'Notifications' },
              { icon: LockKeyhole, label: 'Privacy & data' },
              { icon: CircleHelp, label: 'Help & support' },
            ].map(({ icon: Icon, label }) => (
              <button key={label} onClick={() => setSection(label)}>
                <Icon size={18} />
                <span>{label}</span>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
          <button
            className="logout-link"
            onClick={() => {
              signOut();
              router.replace('/signin');
            }}
          >
            <LogOut size={17} /> Log out
          </button>
        </aside>
      </section>
    </div>
  );
}
