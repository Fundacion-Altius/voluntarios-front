'use client';

import { useState } from 'react';

function initialsFromName(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function hueFromSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h % 360;
}

export function StudentAvatar({
  name,
  email,
  src,
  className = '',
}: {
  name: string;
  email?: string | null;
  /** Face photo URL; initials used when missing or load fails. */
  src?: string | null;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const seed = email?.trim() || name;
  const hue = hueFromSeed(seed);
  const initials = initialsFromName(name || email || '?');
  const showImage = Boolean(src) && !imgFailed;

  return (
    <span
      data-testid="student-avatar"
      aria-hidden="true"
      title={name}
      className={`inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold text-white ${className}`}
      style={showImage ? undefined : { backgroundColor: `hsl(${hue} 48% 42%)` }}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- seeded public avatar; avoid next/image config for demo paths
        <img
          data-testid="student-avatar-img"
          src={src!}
          alt=""
          className="size-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span data-testid="student-avatar-initials">{initials}</span>
      )}
    </span>
  );
}
