'use client';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';

const COURSES = [
  {
    key: 'designThinking',
    href: '/portal/cursos',
  },
  {
    key: 'cambioSocial',
    href: '/portal/cursos',
  },
] as const;

/** CTA list for the two mandatory Campus courses (gate before Execute). */
export default function CampusMandatoryCourses() {
  const t = useTranslations('campus.mandatoryCourses');

  return (
    <div className="space-y-3 rounded-[14px] border border-border bg-muted/40 p-4 dark:bg-muted/25">
      <div>
        <p className="text-sm font-medium text-foreground">{t('title')}</p>
        <p className="text-xs text-muted-foreground">{t('subtitle')}</p>
      </div>
      <ul className="space-y-2">
        {COURSES.map((c) => (
          <li key={c.key} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-foreground">{t(`items.${c.key}`)}</span>
            <Button asChild variant="outline" className="h-9 border-primary text-primary">
              <Link href={c.href}>{t('open')}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
