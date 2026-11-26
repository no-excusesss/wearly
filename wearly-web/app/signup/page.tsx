'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useWearly } from '@/components/app-provider';
import { Brand } from '@/components/brand';
import type { Gender } from '@/lib/types';
import { genderOptions } from '@/lib/gender';

export default function SignUpPage() {
  const { signUp } = useWearly();
  const router = useRouter();
  const [gender, setGender] = useState<Gender | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password'));
    const confirmation = String(form.get('confirmation'));
    if (password.length < 8)
      return setError('Use at least 8 characters for your password.');
    if (password !== confirmation)
      return setError('Your passwords do not match.');
    if (!gender)
      return setError(
        'Choose your gender to personalise your wardrobe and occasion characters.',
      );
    setLoading(true);
    try {
      await signUp({
        name: String(form.get('name')),
        email: String(form.get('email')),
        password,
        gender,
      });
      router.replace('/studio');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'We could not create your account.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page signup-page">
      <section className="auth-visual signup-visual">
        <Image
          src={
            genderOptions.find((option) => option.id === gender)?.image ??
            '/occasions/neutral/custom.png'
          }
          alt={
            gender ? `${gender} Wearly style model` : 'Wearly style inspiration'
          }
          fill
          priority
          sizes="(max-width: 800px) 100vw, 42vw"
        />
        <div className="auth-visual-shade" />
        <div className="auth-brand">
          <Brand />
        </div>
        <div className="auth-quote">
          <Sparkles size={18} />
          <blockquote>
            Your style starts with how you want to show up.
          </blockquote>
          <p>The imagery will adapt to your chosen profile.</p>
        </div>
      </section>
      <section className="auth-form-side">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        <form className="auth-form signup-form" onSubmit={submit}>
          <div className="auth-heading">
            <p className="eyebrow">Join Wearly</p>
            <h1>Make your wardrobe feel like you.</h1>
            <p>
              Create your profile and we&apos;ll shape the styling experience
              around you.
            </p>
          </div>
          <div className="auth-two-col">
            <label className="auth-field">
              <span>Full name</span>
              <div>
                <UserRound size={17} />
                <input
                  name="name"
                  autoComplete="name"
                  required
                  placeholder="Your name"
                />
              </div>
            </label>
            <label className="auth-field">
              <span>Email address</span>
              <div>
                <Mail size={17} />
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                />
              </div>
            </label>
          </div>
          <fieldset className="gender-fieldset">
            <legend>Gender</legend>
            <p>
              Choose your gender for occasion characters, optional sample pieces and
              suggestions. You can change it in your profile.
            </p>
            <div className="gender-options">
              {genderOptions.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  aria-pressed={gender === option.id}
                  className={gender === option.id ? 'selected' : ''}
                  onClick={() => setGender(option.id)}
                >
                  <span className="gender-thumb">
                    <Image src={option.image} alt="" fill sizes="64px" />
                  </span>
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.copy}</small>
                  </span>
                  {gender === option.id && (
                    <Check className="gender-check" size={15} />
                  )}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="auth-two-col">
            <label className="auth-field">
              <span>Password</span>
              <div>
                <LockKeyhole size={17} />
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder="8+ characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
            <label className="auth-field">
              <span>Confirm password</span>
              <div>
                <LockKeyhole size={17} />
                <input
                  name="confirmation"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder="Repeat password"
                />
              </div>
            </label>
          </div>
          <label className="check-label terms-check">
            <input type="checkbox" required />
            <span>
              I agree to the <a href="#">Terms</a> and{' '}
              <a href="#">Privacy Policy</a>.
            </span>
          </label>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="button button-accent auth-submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <LoaderCircle className="spin" size={18} /> Creating your
                profile...
              </>
            ) : (
              'Create my account'
            )}
          </button>
          <p className="auth-switch">
            Already have an account? <Link href="/signin">Sign in</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
