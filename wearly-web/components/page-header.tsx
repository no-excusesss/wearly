'use client';

import { Bell, Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ProfileAvatar } from './profile-avatar';
import { useWearly } from './app-provider';
import { localDay } from '@/lib/calendar';

export function PageHeader({
  eyebrow,
  title,
  copy,
  action,
}: {
  eyebrow?: string;
  title: string;
  copy?: string;
  action?: React.ReactNode;
}) {
  const { plans } = useWearly();
  const [open, setOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const notificationTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!notificationRef.current?.contains(event.target as Node))
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        notificationTrigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const upcoming = plans
    .filter((plan) => plan.date >= localDay())
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 5);
  return (
    <header className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {copy && <p className="page-copy">{copy}</p>}
      </div>
      <div className="header-actions">
        {action}
        <Link
          className="icon-button desktop-only"
          aria-label="Search wardrobe"
          href="/wardrobe#wardrobe-search"
        >
          <Search size={19} />
        </Link>
        <div className="notification-wrap" ref={notificationRef}>
          <button
            className="icon-button notification"
            aria-label="Notifications"
            ref={notificationTrigger}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Bell size={19} />
            {upcoming.length > 0 && <span />}
          </button>
          {open && (
            <div
              className="notification-panel"
              role="region"
              aria-label="Upcoming outfit plans"
            >
              <h3>Coming up</h3>
              {upcoming.map((plan) => (
                <Link
                  href="/planner"
                  key={plan.id}
                  onClick={() => setOpen(false)}
                >
                  <strong>{plan.title}</strong>
                  <br />
                  {plan.date} · {plan.time}
                </Link>
              ))}
              {!upcoming.length && <p>No upcoming looks yet.</p>}
              <Link
                href="/planner"
                className="text-action"
                onClick={() => setOpen(false)}
              >
                Open outfit planner ↗
              </Link>
            </div>
          )}
        </div>
        <Link
          className="header-profile-link"
          href="/profile"
          aria-label="Open profile"
        >
          <ProfileAvatar />
        </Link>
      </div>
    </header>
  );
}
