'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Boxes, ChevronLeft, ChevronRight, RotateCcw, Shirt, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Gender, WardrobeItem } from '@/lib/types';
import { ItemImage } from './item-image';

type Props = {
  items: WardrobeItem[];
  gender: Gender;
  occasion: string;
  occasionLabel: string;
  generated: boolean;
  onPrevious: () => void;
  onNext: () => void;
};

/** Photography stays in the DOM; only the decorative sculpture uses WebGL. */
export function StudioStage({ items, gender, occasion, occasionLabel, generated, onPrevious, onNext }: Props) {
  const [inspiration, setInspiration] = useState(false);
  const [depth, setDepth] = useState(true);
  const [graphicsReady, setGraphicsReady] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas || !depth) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      import('@/lib/studio-scene').then(({ createStudioScene }) => {
        if (disposed) return;
        cleanup = createStudioScene(canvas, stage, setGraphicsReady);
      }).catch(() => setGraphicsReady(false));
    });
    observer.observe(stage);
    return () => { disposed = true; observer.disconnect(); cleanup?.(); };
  }, [depth]);

  return (
    <div className={`style-stage ${inspiration ? 'is-inspiration' : ''} ${graphicsReady && depth ? 'has-graphics' : ''}`} ref={stageRef}>
      <div className="stage-topline">
        <span className="stage-label"><Sparkles size={15} /> THE DAILY EDIT</span>
        <button className="stage-depth-toggle" aria-pressed={depth} onClick={() => { setDepth(!depth); setGraphicsReady(false); }}>
          <Boxes size={16} /> {depth ? 'Depth on' : 'Depth off'}
        </button>
      </div>
      <div className="stage-heading">
        <span>{inspiration ? 'A little inspiration for' : generated ? 'Made from your wardrobe' : items.length ? 'Already in your wardrobe' : 'Your next look starts here'}</span>
        <h2>{occasionLabel}<span className="stage-heading-dot">.</span></h2>
      </div>
      <div className="stage-art" aria-hidden="true">
        <div className="stage-orbit" />
        <div className="stage-pedestal" />
        {depth && <canvas className="stage-canvas" ref={canvasRef} />}
        <span className="stage-wordmark">wearly</span>
      </div>
      {inspiration ? (
        <div className="stage-inspiration">
          <Image src={`/characters/${gender}/${occasion}.png`} alt={`${occasionLabel} occasion inspiration, not a preview of your selected clothing`} fill priority sizes="(max-width: 900px) 80vw, 40vw" />
        </div>
      ) : items.length ? (
        <div className={`stage-outfit stage-outfit-${Math.min(items.length, 6)}`} role="region" tabIndex={0} aria-label="Your outfit board. Scroll to explore all pieces.">
          {items.map((item, index) => (
            <figure className="stage-garment" key={item.id} data-category={item.category} style={{ '--piece-index': index } as React.CSSProperties}>
              <div className="stage-garment-photo"><ItemImage item={item} sizes="(max-width: 640px) 38vw, 230px" priority={index < 3} /></div>
              <figcaption><span>{item.category}</span><strong>{item.name}</strong></figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="stage-empty"><Shirt size={32} /><h3>Start with a few pieces.</h3><p>Add your own clothes or optionally import a sample wardrobe to explore. Select a top and bottom or dress, plus shoes, for a complete look.</p><Link className="button button-dark" href="/wardrobe">Open my wardrobe</Link></div>
      )}
      <div className="stage-bottom">
        <p className="stage-summary">{inspiration ? 'Occasion inspiration · not virtual try-on' : `${items.length} real pieces. A fresh perspective.`}</p>
        <div className="stage-switcher">
          <button className="stage-step" aria-label="Previous occasion" onClick={onPrevious}><ChevronLeft size={20} /></button>
          <div className="view-tabs" aria-label="Preview mode">
            <button aria-pressed={!inspiration} onClick={() => setInspiration(false)}>Your outfit</button>
            <button aria-pressed={inspiration} onClick={() => setInspiration(true)}>Occasion inspiration</button>
          </div>
          <button className="stage-step" aria-label="Next occasion" onClick={onNext}><ChevronRight size={20} /></button>
        </div>
        <span className="stage-footnote"><RotateCcw size={13} /> Restyle what you already own</span>
        {!inspiration && items.length > 2 && <span className="stage-mobile-hint">Scroll across to explore every piece</span>}
      </div>
    </div>
  );
}
