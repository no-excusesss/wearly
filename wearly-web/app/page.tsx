import type { Metadata } from 'next';
import { LandingPage } from '@/components/landing-page';
import './landing.css';

export const metadata: Metadata = {
  title: 'Wearly — More outfits. Same wardrobe.',
  description: 'Make more of the clothes you own. Organise your wardrobe, find outfits for your plans, swap pieces and save the looks you love with Wearly.',
  openGraph: {
    title: 'Wearly — More outfits. Same wardrobe.',
    description: 'Your personal wardrobe, with a fresh perspective. Organise, style and plan what to wear next.',
    type: 'website',
  },
};

export default function HomePage() {
  return <LandingPage />;
}
