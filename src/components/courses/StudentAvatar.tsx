'use client';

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
  className = '',
}: {
  name: string;
  email?: string | null;
  className?: string;
}) {
  const seed = email?.trim() || name;
  const hue = hueFromSeed(seed);
  const initials = initialsFromName(name || email || '?');

  return (
    <span
      data-testid="student-avatar"
      aria-hidden="true"
      title={name}
      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${className}`}
      style={{ backgroundColor: `hsl(${hue} 48% 42%)` }}
    >
      {initials}
    </span>
  );
}
