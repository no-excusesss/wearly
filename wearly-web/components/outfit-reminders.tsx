'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useWearly } from './app-provider';
import { localDay } from '@/lib/calendar';
export function OutfitReminders() {
  const { library, profile, plans: visiblePlans } = useWearly();
  const [clock, setClock] = useState(new Date());
  const [dismissed, setDismissed] = useState('');
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const today = localDay(clock);
  const time = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}`;
  const plans = visiblePlans.filter((plan) => plan.date === today);
  if (
    !library.settings.reminders ||
    !plans.length ||
    time < library.settings.reminderTime ||
    dismissed === `${profile.id}:${today}`
  )
    return null;
  return (
    <div className="sync-strip">
      <span>
        Today’s style plan: {plans.map((plan) => plan.title).join(' · ')}
      </span>
      <Link href="/planner">View looks</Link>
      <button onClick={() => setDismissed(`${profile.id}:${today}`)}>
        Dismiss for today
      </button>
    </div>
  );
}
