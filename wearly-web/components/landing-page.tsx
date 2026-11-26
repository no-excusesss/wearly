'use client';

import Image, { getImageProps } from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Bookmark, CalendarDays, Check, ChevronDown, CirclePlus, ImagePlus, Layers3, LockKeyhole, RefreshCw, Shirt, Sparkles, WandSparkles } from 'lucide-react';
import { Brand } from './brand';
import { ItemImage } from './item-image';
import { useWearly } from './app-provider';
import { seedWardrobe } from '@/lib/data';

type Occasion = 'work' | 'casual' | 'dinner';
type Presentation = 'mixed' | 'feminine' | 'masculine';
const examples: Record<Exclude<Presentation, 'mixed'>, Record<Occasion, string[]>> = {
  feminine: {
    work: ['dress-black-midi', 'shoes-nude-pumps', 'accessory-tan-tote'],
    casual: ['dress-cream-knit', 'shoes-white-sneakers', 'accessory-crossbody'],
    dinner: ['dress-champagne-slip', 'shoes-white-heels', 'accessory-clutch'],
  },
  masculine: {
    work: ['top-cream-polo', 'bottom-navy-chinos', 'shoes-black-loafers'],
    casual: ['top-white-round-neck', 'bottom-blue-jeans', 'shoes-air-jordan-1-mid'],
    dinner: ['top-navy-polo', 'bottom-black-trousers', 'shoes-brown-derbies'],
  },
};
const occasions: { id: Occasion; label: string; copy: string }[] = [
  { id: 'work', label: 'Work', copy: 'A little polish. A lot of you.' },
  { id: 'casual', label: 'Off duty', copy: 'Easy pieces. Fresh perspective.' },
  { id: 'dinner', label: 'Dinner', copy: 'For plans worth dressing up for.' },
];
const faqs = [
  ['What does Wearly actually do?', 'Wearly is a digital wardrobe and personal styling space. Add your clothes, choose an occasion and mood, and get an outfit made from your available pieces. You can swap items, save combinations and plan when to wear them.'],
  ['Do I have to upload my clothes to try it?', 'You can start with your own pieces or choose to import a sample wardrobe after creating your account. Samples are optional, follow your selected profile, and can be edited or removed. Your own uploads are always welcome.'],
  ['Can I change a suggested outfit?', 'Absolutely. Swap individual pieces, review the replacement and keep the combination you prefer. Wearly suggests; you decide.'],
  ['Will I see myself wearing the outfit?', 'Wearly puts together outfit boards from clothing photos. Its occasion imagery is style inspiration, rather than a virtual try-on of your body or your clothes.'],
  ['Is my wardrobe public?', 'Your wardrobe is tied to your account, with no public wardrobe feed. Your clothes, saved looks and plans are there for your own styling experience.'],
];

function SamplePhoto({ id, priority = false }: { id: string; priority?: boolean }) {
  const item = seedWardrobe.find(piece => piece.id === `default-${id}`)!;
  const photo = item.imagePosition ? {
    ...item,
    imageUri: getImageProps({ src: item.imageUri, alt: item.name, width: 400, height: 400 }).props.src,
  } : item;
  return <ItemImage item={photo} sizes="(max-width: 600px) 30vw, 200px" priority={priority} />;
}

function OutfitPieces({ ids, priority }: { ids: string[]; priority: boolean }) {
  return ids.map((id, index) => {
    const item = seedWardrobe.find(piece => piece.id === `default-${id}`)!;
    return <figure className="lp-outfit-piece" key={id}>
      <div className="lp-piece-photo"><SamplePhoto id={id} priority={priority && index === 0} /></div>
      <figcaption><small>{item.category}</small><strong>{item.name}</strong></figcaption>
    </figure>;
  });
}

function OutfitPreview() {
  const [occasion, setOccasion] = useState<Occasion>('work');
  const [presentation, setPresentation] = useState<Presentation>('mixed');
  const selected = occasions.find(entry => entry.id === occasion)!;
  return (
    <div className="lp-demo" aria-label="Interactive sample outfit preview">
      <div className="lp-demo-top"><span><Sparkles size={15} /> THE DAILY EDIT</span><span className="lp-example-label">Sample wardrobe</span></div>
      <div className="lp-demo-heading"><h2>A look for every you.</h2><p>{presentation === 'mixed' ? 'Pick a plan. Explore two different edits.' : 'Pick a plan. See a fresh combination.'}</p></div>
      <div className="lp-occasion-tabs" role="group" aria-label="Preview occasion">
        {occasions.map(entry => <button type="button" key={entry.id} onClick={() => setOccasion(entry.id)} aria-pressed={occasion === entry.id}>{entry.label}</button>)}
      </div>
      <div className="lp-look-scene">
        <div className="lp-look-orbit" aria-hidden="true" /><div className="lp-look-platform" aria-hidden="true" />
        {presentation === 'mixed' ? <div className="lp-mixed-preview" key={`${occasion}-mixed`}>
          {(['masculine', 'feminine'] as const).map(style => <section className="lp-mixed-look" key={style} aria-label={`${style === 'masculine' ? 'Masculine' : 'Feminine'} sample outfit`}>
            <h3>{style === 'masculine' ? 'Masculine edit' : 'Feminine edit'}</h3>
            <div className="lp-mixed-pieces"><OutfitPieces ids={examples[style][occasion]} priority={occasion === 'work'} /></div>
          </section>)}
        </div> : <div className="lp-outfit" key={`${occasion}-${presentation}`}><OutfitPieces ids={examples[presentation][occasion]} priority={occasion === 'work'} /></div>}
        <span className="lp-scene-sticker"><WandSparkles size={15} /> Restyle. Rewear. Repeat.</span>
      </div>
      <div className="lp-demo-bottom">
        <div className="lp-presentation" role="group" aria-label="Preview style">
          {(['mixed', 'feminine', 'masculine'] as const).map(style => <button type="button" key={style} aria-pressed={presentation === style} onClick={() => setPresentation(style)}>{style === 'mixed' ? 'Mixed' : style === 'feminine' ? 'Feminine' : 'Masculine'}</button>)}
        </div>
        <span className="lp-demo-caption" role="status" aria-live="polite">{selected.copy}</span>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated } = useWearly();
  const destination = isAuthenticated ? '/studio' : '/signup';
  const action = isAuthenticated ? 'Open my studio' : 'Create my wardrobe';
  return (
    <div className="landing" id="top">
      <a className="skip-link" href="#landing-content">Skip to content</a>
      <header className="lp-header">
        <nav className="lp-nav lp-container" aria-label="Website navigation">
          <Brand />
          <div className="lp-nav-links"><a href="#how-it-works">How it works</a><a href="#your-style-space">Your style space</a><a href="#questions">FAQs</a></div>
          <div className="lp-nav-actions">{!isAuthenticated && <Link className="lp-signin" href="/signin">Sign in</Link>}<Link className="button button-dark" href={destination}>{isAuthenticated ? 'Open studio' : 'Get started'}<ArrowUpRight size={15} /></Link></div>
        </nav>
      </header>
      <main id="landing-content" tabIndex={-1}>
        <section className="lp-hero lp-container" aria-labelledby="landing-title">
          <div className="lp-hero-copy">
            <p className="lp-eyebrow"><span /> LESS “NOTHING TO WEAR.” MORE YOU.</p>
            <h1 id="landing-title">More outfits.<br /><span>Same wardrobe.</span></h1>
            <p className="lp-hero-description">Your next great look might already be in your closet. Turn the clothes you own into outfits that feel like you.</p>
            <div className="lp-hero-actions"><Link className="button button-accent" href={destination}>{action}<ArrowRight size={16} /></Link><a className="lp-text-link" href="#how-it-works">See how it works <ArrowDown size={15} /></a></div>
            <div className="lp-hero-note"><span><Check size={14} /> Your own clothes</span><span><Check size={14} /> Your kind of style</span></div>
            <div className="lp-mini-editorial"><span className="lp-mini-mark"><Layers3 size={19} /></span><p>A fresh perspective.<br /><strong>Not another shopping list.</strong></p></div>
          </div>
          <OutfitPreview />
        </section>

        <div className="lp-benefit-strip"><div className="lp-container"><span><Shirt size={18} /> A wardrobe you can actually see</span><span><WandSparkles size={18} /> Looks for your real-life plans</span><span><RefreshCw size={18} /> More ways to wear what’s yours</span></div></div>

        <section className="lp-process lp-container lp-section" id="how-it-works" aria-labelledby="how-title">
          <div className="lp-section-heading"><div><p className="lp-eyebrow">FROM CLOSET TO “THAT’S THE ONE”</p><h2 id="how-title">Getting dressed.<br /><span>A little less guesswork.</span></h2></div><p>Bring your clothes. Add a little context.{' '}<br />Find a combination you want to wear.</p></div>
          <div className="lp-steps">
            <article className="lp-step">
              <div className="lp-step-visual lp-upload-demo" aria-hidden="true"><div className="lp-upload-photo"><SamplePhoto id="top-white-round-neck" /></div><span className="lp-upload-badge"><CirclePlus size={16} /> Your new favourite, uploaded.</span><ImagePlus className="lp-upload-icon" size={25} /></div>
              <div className="lp-step-number">01 <span>MAKE IT YOURS</span></div><h3>Meet your digital wardrobe.</h3><p>Add a piece or upload a batch. Keep your colours, categories and details together in one place.</p>
            </article>
            <article className="lp-step">
              <div className="lp-step-visual lp-mood-demo" aria-hidden="true"><span>Today’s plans?</span><strong>Dinner with friends <ChevronDown size={15} /></strong><div><span>Comfortable</span><span className="is-selected">Confident <Check size={12} /></span><span>Elegant</span></div><small>A little context. A much better outfit.</small></div>
              <div className="lp-step-number">02 <span>SET THE VIBE</span></div><h3>Dress for your actual day.</h3><p>Choose an occasion and how you want to feel. Fine-tune with the weather or a piece you want to wear.</p>
            </article>
            <article className="lp-step">
              <div className="lp-step-visual lp-save-demo" aria-hidden="true"><div className="lp-save-collage"><div><SamplePhoto id="top-navy-polo" /></div><div><SamplePhoto id="dress-emerald-wrap" /></div></div><span><Bookmark size={16} fill="currentColor" /> Your favourites, on repeat.</span></div>
              <div className="lp-step-number">03 <span>WEAR. LOVE. REPEAT.</span></div><h3>Find it. Tweak it. Make it you.</h3><p>Swap a piece, save the look, or add it to your plans. The final choice is always yours.</p>
            </article>
          </div>
        </section>

        <section className="lp-style-space lp-container" id="your-style-space" aria-labelledby="space-title">
          <div className="lp-section-heading"><div><p className="lp-eyebrow">A HOME FOR YOUR PERSONAL STYLE</p><h2 id="space-title">A whole wardrobe.<br /><span>A lot more possibilities.</span></h2></div><p>From an overlooked piece to next Friday’s outfit.{' '}<br />Keep the good ideas in one place.</p></div>
          <div className="lp-features">
            <article className="lp-feature-wardrobe">
              <div className="lp-feature-copy"><span className="lp-feature-icon"><Shirt size={20} /></span><h3>Know what you own.<br />Love what you find.</h3><p>Search your collection, filter by category and track what’s clean, packed or in the wash. Get outfit suggestions from pieces ready to wear.</p></div>
              <div className="lp-collection-preview" aria-label="Example clothing collection">
                {['top-navy-polo', 'dress-floral-day', 'shoes-white-sneakers', 'bottom-blue-jeans', 'accessory-sunglasses', 'jacket-cream-cardigan'].map(id => <div key={id}><SamplePhoto id={id} /></div>)}
              </div>
              <div className="lp-feature-caption"><span><Layers3 size={14} /> One collection. Everything in view.</span><span>Illustrative sample pieces</span></div>
            </article>
            <article className="lp-feature-planner">
              <div className="lp-feature-copy"><span className="lp-feature-icon"><CalendarDays size={20} /></span><h3>Good plans deserve<br />a good outfit.</h3><p>Save your best combinations, plan upcoming looks and put together trip packing lists. Keep a history of what you actually wear.</p></div>
              <div className="lp-planner-preview" aria-label="Illustrative outfit plan">
                <div className="lp-planner-week">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={index} className={index === 4 ? 'is-selected' : ''}>{day}<strong>{12 + index}</strong></span>)}</div>
                <div className="lp-planned-look"><div><SamplePhoto id="top-cream-polo" /></div><p><small>FRIDAY EVENING</small><strong>Dinner, dressed your way.</strong><span><Check size={13} /> A look to look forward to</span></p><Bookmark size={17} /></div>
                <div className="lp-packed-note"><Check size={14} /> Remember the outfit. Pack the pieces.</div>
              </div>
            </article>
          </div>
        </section>

        <section className="lp-perspective lp-container" aria-labelledby="perspective-title">
          <div className="lp-perspective-photo"><span className="lp-photo-word" aria-hidden="true">YOU.</span><div className="lp-perspective-people">
            <div className="lp-person"><div className="lp-person-portrait"><Image src="/characters/man-cutout.png" alt="Fashion inspiration: a man in a tailored charcoal suit" fill sizes="(max-width: 650px) 85vw, 40vw" style={{ objectFit: 'contain', objectPosition: 'center bottom' }} /></div></div>
            <div className="lp-person"><div className="lp-person-portrait"><Image src="/characters/woman-cutout.png" alt="Fashion inspiration: a woman in a tailored charcoal suit" fill sizes="(max-width: 650px) 85vw, 40vw" style={{ objectFit: 'contain', objectPosition: 'center bottom' }} /></div></div>
          </div><span className="lp-photo-label">PERSONAL STYLE. PERSONAL CHOICE.</span></div>
          <div className="lp-perspective-copy"><p className="lp-eyebrow">REPEAT THE CLOTHES. NOT THE ROUTINE.</p><h2 id="perspective-title">Your style doesn’t<br />need a fresh cart.<br /><span>Just a fresh eye.</span></h2><p>Give the pieces you reach for less a second look. Wearly’s wardrobe insights show what you wear, what’s waiting its turn, and the combinations worth coming back to.</p><Link className="lp-text-link" href={destination}>Find your next outfit <ArrowUpRight size={17} /></Link><div className="lp-privacy-note"><LockKeyhole size={18} /><span>Your wardrobe stays personal.<small>Your clothes, looks and plans are tied to your account.</small></span></div></div>
        </section>

        <section className="lp-sample-note lp-container"><div><Sparkles size={23} /><p><strong>Not ready for the wardrobe upload?</strong><span>Try the optional sample wardrobe after signing up. Bring your own clothes whenever you’re ready.</span></p></div><Link className="button button-light" href={destination}>{isAuthenticated ? 'Explore my studio' : 'Start exploring'}<ArrowRight size={15} /></Link></section>

        <section className="lp-faq lp-container lp-section" id="questions" aria-labelledby="faq-title"><div><p className="lp-eyebrow">BEFORE YOU OPEN YOUR WARDROBE</p><h2 id="faq-title">A few good{' '}<br />questions.</h2><p>Here’s what to expect<br />when you step inside.</p></div><div className="lp-faq-list">{faqs.map(([question, answer]) => <details key={question}><summary>{question}<CirclePlus size={20} /></summary><p>{answer}</p></details>)}</div></section>

        <section className="lp-final"><div className="lp-container"><p className="lp-eyebrow"><Sparkles size={15} /> YOUR NEXT LOOK STARTS HERE</p><h2>You’ve got the clothes.<br /><span>Let’s find the outfit.</span></h2><p>A wardrobe full of possibilities. A space to make them yours.</p><Link className="button button-accent" href={destination}>{action}<ArrowRight size={16} /></Link><span className="lp-final-note">Start with your clothes or an optional sample wardrobe.</span></div><span className="lp-final-orbit" aria-hidden="true" /></section>
      </main>
      <footer className="lp-footer lp-container"><Brand /><p>Wear more you.</p><nav aria-label="Footer navigation"><a href="#how-it-works">How it works</a><a href="#questions">FAQs</a><Link href={isAuthenticated ? '/studio' : '/signin'}>{isAuthenticated ? 'My studio' : 'Sign in'}</Link><a href="#top">Back to top <ArrowUpRight size={13} /></a></nav><small>© {new Date().getFullYear()} Wearly</small></footer>
    </div>
  );
}
