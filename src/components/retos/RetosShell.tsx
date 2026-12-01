'use client';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { RETOS_SECTION_LINKS } from './retosNav';

interface RetosShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Hide the in-module nav link that matches this href */
  activeHref?: '/retos' | '/retos/dashboard';
  trailing?: ReactNode;
  className?: string;
  narrow?: boolean;
}

export default function RetosShell({
  title,
  subtitle,
  children,
  activeHref,
  trailing,
  className,
  narrow = false,
}: RetosShellProps) {
  const t = useTranslations('retos');

  return (
    <div
      className={cn(
        'mx-auto w-full space-y-8 px-4 py-8 sm:px-6',
        narrow ? 'max-w-2xl' : 'max-w-[1080px]',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <h1 className="font-heading text-[clamp(1.75rem,3vw,2.25rem)] font-bold tracking-[-0.02em] text-foreground">
            {title}
          </h1>
          {subtitle ? <p className="max-w-[56ch] text-[17px] leading-relaxed text-muted-foreground">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {trailing}
          <nav className="flex flex-wrap gap-2" aria-label={t('nav.aria')}>
            {RETOS_SECTION_LINKS.filter((l) => l.href !== activeHref).map((l) => (
              <Button
                key={l.href}
                asChild
                variant="outline"
                size="sm"
                className="h-10 border-[1.5px] border-primary bg-card text-primary hover:bg-secondary hover:text-secondary-foreground"
              >
                <Link href={l.href}>{t(l.labelKey)}</Link>
              </Button>
            ))}
          </nav>
        </div>
      </div>
      {children}
    </div>
  );
}
