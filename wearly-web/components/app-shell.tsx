'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { MobileNav, Sidebar } from './navigation';
import { useWearly } from './app-provider';
import { Brand } from './brand';
import { SyncStatus } from './sync-status';
import { OfflineSupport } from './offline-support';

const authRoutes = [
  '/signin',
  '/signup',
  '/forgot-password',
  '/reset-password',
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthReady, isAuthenticated } = useWearly();
  const isAuthRoute = authRoutes.includes(pathname);
  const isPublicRoute = pathname === '/';

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated && !isAuthRoute && !isPublicRoute) router.replace('/signin');
    if (isAuthenticated && ['/signin', '/signup'].includes(pathname))
      router.replace('/studio');
  }, [isAuthReady, isAuthenticated, isAuthRoute, isPublicRoute, pathname, router]);

  // The public homepage renders immediately, including before auth hydration.
  if (isPublicRoute) return <>{children}</>;

  if (!isAuthReady || (!isAuthenticated && !isAuthRoute)) {
    return (
      <div className="auth-loading">
        <Brand />
        <span className="auth-loader" />
      </div>
    );
  }

  if (isAuthRoute)
    return (
      <main className="auth-main">
        <OfflineSupport />
        {children}
      </main>
    );

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Sidebar />
      <main className="main-content" id="main-content" tabIndex={-1}>
        <OfflineSupport />
        <SyncStatus />
        {children}
      </main>
      <MobileNav />
    </div>
  );
}
