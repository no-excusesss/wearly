'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useWearly } from './app-provider';
import { isImageSource } from '@/lib/image-source';

export function ProfileAvatar({ className = '' }: { className?: string }) {
  const { profile } = useWearly();
  const [failedUrl, setFailedUrl] = useState<string>();
  const initials =
    profile.name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'W';
  const hasPhoto =
    isImageSource(profile.avatarUrl) && failedUrl !== profile.avatarUrl;
  return (
    <span className={`avatar ${className}`} data-profile-avatar="true">
      {hasPhoto ? (
        <Image
          src={profile.avatarUrl!}
          alt={`${profile.name}'s profile photo`}
          fill
          sizes="96px"
          unoptimized
          onError={() => setFailedUrl(profile.avatarUrl)}
        />
      ) : (
        <span aria-label={`${profile.name}'s initials`}>{initials}</span>
      )}
    </span>
  );
}
