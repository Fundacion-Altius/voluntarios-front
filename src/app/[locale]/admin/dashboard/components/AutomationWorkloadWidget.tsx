'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { useFormatter, useTranslations } from 'next-intl';

export interface AutomationBreakdownView {
  member_comms: number;
  churn_alerts: number;
  grant_reminders: number;
}

export interface AutomationMetricsView {
  tasksAutomated: number;
  hoursSaved: number;
  /** Optional — API may omit; widget defaults zeros. */
  breakdown?: Partial<AutomationBreakdownView> | null;
}

const EMPTY_BREAKDOWN: AutomationBreakdownView = {
  member_comms: 0,
  churn_alerts: 0,
  grant_reminders: 0,
};

export function normalizeAutomationBreakdown(
  breakdown?: Partial<AutomationBreakdownView> | null,
): AutomationBreakdownView {
  return {
    member_comms: Number(breakdown?.member_comms) || 0,
    churn_alerts: Number(breakdown?.churn_alerts) || 0,
    grant_reminders: Number(breakdown?.grant_reminders) || 0,
  };
}

export interface ManualTaskView {
  id: string;
  title: string;
  href: string;
}

interface AutomationWorkloadWidgetProps {
  metrics: AutomationMetricsView;
  manualCount: number;
  justificationHref?: string;
}

export function AutomationWorkloadWidget({
  metrics,
  manualCount,
  justificationHref = '/admin/grants',
}: AutomationWorkloadWidgetProps) {
  const t = useTranslations('admin.automation');
  const format = useFormatter();
  const { member_comms, churn_alerts, grant_reminders } = normalizeAutomationBreakdown(
    metrics.breakdown ?? EMPTY_BREAKDOWN,
  );
  const summary = t('metricsSummary', {
    tasks: metrics.tasksAutomated,
    hours: format.number(metrics.hoursSaved, { maximumFractionDigits: 1 }),
    memberComms: member_comms,
    churnAlerts: churn_alerts,
    grantReminders: grant_reminders,
  });

  return (
    <Card data-testid="automation-workload-widget">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {t('workloadTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm">{summary}</p>
        <p className="text-sm">
          {t('manualPending', { count: manualCount })}{' '}
          <Link href={justificationHref} className="underline">
            {t('justificationLink')}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
