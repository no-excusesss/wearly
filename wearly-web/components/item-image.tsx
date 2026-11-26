'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import type { WardrobeItem } from '@/lib/types';
import { isImageSource } from '@/lib/image-source';

export function ItemImage({
  item,
  sizes,
  priority = false,
}: {
  item: WardrobeItem;
  sizes: string;
  priority?: boolean;
}) {
  const [failedUri, setFailedUri] = useState<string>();
  useEffect(() => {
    if (!item.imagePosition || !item.imageSize || !isImageSource(item.imageUri)) return;
    let active = true;
    const probe = new window.Image();
    probe.onerror = () => { if (active) setFailedUri(item.imageUri); };
    probe.src = item.imageUri;
    return () => { active = false; probe.onerror = null; };
  }, [item.imageUri, item.imagePosition, item.imageSize]);
  if (!isImageSource(item.imageUri) || failedUri === item.imageUri)
    return (
      <span
        className="image-unavailable"
        role="img"
        aria-label={`${item.name}: photo unavailable`}
      >
        Photo unavailable
      </span>
    );
  if (/^https?:\/\//i.test(item.imageUri))
    return (
      <img
        src={item.imageUri}
        alt={item.name}
        loading={priority ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer"
        onError={() => setFailedUri(item.imageUri)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'contain',
        }}
      />
    );
  if (item.imagePosition && item.imageSize) {
    return (
      <span
        aria-label={item.name}
        className="item-image-sprite"
        role="img"
        style={{
          backgroundImage: `url(${item.imageUri})`,
          backgroundPosition: item.imagePosition,
          backgroundSize: item.imageSize,
        }}
      />
    );
  }

  return (
    <Image
      src={item.imageUri}
      alt={item.name}
      fill
      sizes={sizes}
      priority={priority}
      loading={priority ? 'eager' : undefined}
      onError={() => setFailedUri(item.imageUri)}
      style={{ objectFit: 'contain', objectPosition: 'center' }}
    />
  );
}
