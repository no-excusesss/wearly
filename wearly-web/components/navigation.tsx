'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bookmark, CalendarDays, ChartNoAxesCombined, History, MoreHorizontal, Settings, Shirt, Sparkles, X } from 'lucide-react';
import { Brand } from './brand';
import { useWearly } from './app-provider';
import { ProfileAvatar } from './profile-avatar';

const primaryNav = [
  { href: '/', label: 'Styling studio', icon: Sparkles },
  { href: '/wardrobe', label: 'My wardrobe', icon: Shirt },
  { href: '/saved', label: 'Saved looks', icon: Bookmark },
  { href: '/planner', label: 'Outfit planner', icon: CalendarDays },
  { href: '/history', label: 'Style history', icon: History },
  { href: '/insights', label: 'Wardrobe insights', icon: ChartNoAxesCombined },
];
function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

export function Sidebar() {
  const pathname = usePathname();
  const { profile, wardrobe, outfits } = useWearly();
  const saved = outfits.filter(outfit => outfit.saved).length;
  return (
    <aside className="sidebar">
      <div className="sidebar-brand"><Brand /><p>Wear more you.</p></div>
      <div className="sidebar-divider" />
      <nav className="sidebar-nav" aria-label="Main navigation">
        <p className="nav-label">YOUR STYLE SPACE</p>
        {primaryNav.map(({ href, label, icon: Icon }) => (
          <Link className={`nav-item ${isActive(pathname, href) ? 'active' : ''}`} href={href} key={href} aria-current={isActive(pathname, href) ? 'page' : undefined}>
            <span className="nav-icon"><Icon size={20} strokeWidth={1.7} /></span>
            <span className="nav-item-copy"><strong>{label}</strong></span>
            {href === '/wardrobe' && <span className="nav-count">{wardrobe.length}</span>}
            {href === '/saved' && saved > 0 && <span className="nav-count">{saved}</span>}
          </Link>
        ))}
      </nav>
      <div className="sidebar-footer">
        <Link className="sidebar-inspiration" href="/insights">
          <span className="inspiration-top"><Sparkles size={18} /> A FRESH PERSPECTIVE</span>
          <strong>Great style.<br /><em>Already yours.</em></strong>
          <span className="inspiration-link">Rediscover your wardrobe</span>
        </Link>
        <Link className={`sidebar-settings ${isActive(pathname, '/profile') ? 'active' : ''}`} href="/profile" aria-current={isActive(pathname, '/profile') ? 'page' : undefined}><Settings size={19} />Preferences</Link>
        <Link className="profile-chip" href="/profile"><ProfileAvatar className="avatar-small" /><span className="profile-chip-copy"><strong>{profile.name}</strong><small>Your personal edit</small></span></Link>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const items = [primaryNav[0], primaryNav[1], primaryNav[2], primaryNav[3]];
  const labels = ['Studio', 'Wardrobe', 'Saved', 'Planner'];
  useEffect(() => { dialogRef.current?.close(); setOpen(false); }, [pathname]);
  return (
    <>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {items.map(({ href, icon: Icon }, index) => (
          <Link className={isActive(pathname, href) ? 'active' : ''} href={href} key={href} aria-current={isActive(pathname, href) ? 'page' : undefined}><Icon size={21} strokeWidth={1.8} /><span>{labels[index]}</span></Link>
        ))}
        <button className={['/history', '/insights', '/profile'].includes(pathname) ? 'active' : ''} aria-label="More navigation" aria-haspopup="dialog" aria-controls="mobile-more" aria-expanded={open} onClick={() => { dialogRef.current?.showModal(); setOpen(true); }}><MoreHorizontal size={22} /><span>More</span></button>
      </nav>
      <dialog className="mobile-more" id="mobile-more" ref={dialogRef} aria-labelledby="more-title" onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}>
        <section>
          <header><h2 id="more-title">Your style space</h2><button className="icon-button" aria-label="Close navigation" onClick={() => dialogRef.current?.close()}><X size={21} /></button></header>
          {[...primaryNav.slice(4), { href: '/profile', label: 'Profile & preferences', icon: Settings }].map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={isActive(pathname, href) ? 'page' : undefined} onClick={() => dialogRef.current?.close()}>{href === '/profile' ? <ProfileAvatar className="mobile-more-avatar" /> : <Icon size={22} />}{label}</Link>)}
        </section>
      </dialog>
    </>
  );
}
