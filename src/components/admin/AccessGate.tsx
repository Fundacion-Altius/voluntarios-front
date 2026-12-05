'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';

export type AccessStatus = 401 | 403;

/** Returns 401/403 when an API failure was an access error, else null. */
export function accessStatusOf(result: { success: boolean; status?: number }): AccessStatus | null {
  if (result.success) return null;
  return result.status === 401 || result.status === 403 ? result.status : null;
}

/** Full-page 403/401 screen for grant and fund pages (kl-e-021 V-01…V-18, roles «Otro rol» and «Sin sesión»). */
export function AccessGate({ status }: { status: AccessStatus }) {
  const t = useTranslations('admin.access');
  const key = status === 403 ? 'forbidden' : 'unauthorized';
  return (
    <Card data-testid={`access-${status}`}>
      <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
        <p className="text-5xl font-bold text-muted-foreground">{status}</p>
        <h2 className="text-xl font-semibold">{t(`${key}Title`)}</h2>
        <p className="text-muted-foreground">{t(`${key}Body`)}</p>
        {status === 401 && (
          <Link href="/login">
            <Button>{t('login')}</Button>
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
