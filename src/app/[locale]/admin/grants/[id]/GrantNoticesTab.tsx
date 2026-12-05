'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { grantReminderSettingsApi } from '@/lib/api/fundOpportunityApi';

/**
 * Lead days are a tenant-wide setting (not per grant), so this tab only shows them
 * and links to where they are saved: /admin/fondos/alertas (kl-e-021 task 8.3).
 */
export function GrantNoticesTab() {
  const t = useTranslations('admin.grantDetail');
  const [leadDays, setLeadDays] = useState<number[] | null>(null);

  useEffect(() => {
    grantReminderSettingsApi
      .get()
      .then((result) => result.success && setLeadDays(result.data.leadDays))
      .catch(() => undefined);
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('noticesDays')}</CardTitle>
        <CardDescription>{t('noticesReadOnly')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2" data-testid="grant-lead-days">
          {leadDays === null && <span className="text-sm text-muted-foreground">{t('noticesLoading')}</span>}
          {leadDays?.map((day) => (
            <Badge key={day} variant="secondary">
              {day}
            </Badge>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t('noticesAdminsOnly')}</p>
        <Link href="/admin/fondos/alertas#grant-reminder-lead-days">
          <Button variant="outline" size="sm">
            {t('noticesEdit')}
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
