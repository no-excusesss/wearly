import type { Metadata } from 'next';
import { AppProvider } from '@/components/app-provider';
import { AppShell } from '@/components/app-shell';
import './globals.css';
import './features.css';
import './design.css';
import './controls.css';

export const metadata: Metadata = {
  title: 'Wearly — Your wardrobe, styled',
  description:
    'A personal wardrobe stylist that turns your own pieces into polished looks.',
  icons: { icon: '/brand/wearly-mark.svg', apple: '/brand/wearly-mark.svg' },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
