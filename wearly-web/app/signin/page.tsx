'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Sparkles,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useWearly } from '@/components/app-provider';
import { Brand } from '@/components/brand';

export default function SignInPage() {
  const { signIn } = useWearly();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      await signIn({
        email: String(form.get('email')),
        password: String(form.get('password')),
      });
      router.replace('/studio');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'We could not sign you in.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-visual">
        <Image
          src="/occasions/neutral/custom.png"
          alt="Wearly personal styling"
          fill
          priority
          sizes="(max-width: 800px) 100vw, 48vw"
        />
        <div className="auth-visual-shade" />
        <div className="auth-brand">
          <Brand />
        </div>
        <div className="auth-quote">
          <Sparkles size={18} />
          <blockquote>
            “Getting dressed should feel like knowing yourself.”
          </blockquote>
          <p>Your wardrobe, thoughtfully styled.</p>
        </div>
        <div className="auth-visual-index">WEARLY / PERSONAL STYLING</div>
      </section>
      <section className="auth-form-side">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        <form className="auth-form" onSubmit={submit}>
          <div className="auth-heading">
            <p className="eyebrow">Welcome back</p>
            <h1>Return to your wardrobe.</h1>
            <p>Sign in to pick up where your style left off.</p>
          </div>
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
          <label className="auth-field">
            <span>Password</span>
            <div>
              <LockKeyhole size={17} />
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="Your password"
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
          <div className="auth-row">
            <span className="helper-text">Private session · 30 days</span>
            <Link className="text-button" href="/forgot-password">
              Forgot password?
            </Link>
          </div>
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
                <LoaderCircle className="spin" size={18} /> Signing in...
              </>
            ) : (
              'Sign in'
            )}
          </button>
          <div className="auth-divider">
            <span>New to Wearly?</span>
          </div>
          <Link className="button button-light auth-submit" href="/signup">
            Create your account
          </Link>
          <p className="auth-legal">
            By continuing, you agree to Wearly&apos;s <a href="#">Terms</a> and{' '}
            <a href="#">Privacy Policy</a>.
          </p>
        </form>
      </section>
    </div>
  );
}
