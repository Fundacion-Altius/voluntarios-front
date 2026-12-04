'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatMoney } from '@/modules/comandero/money';
import type { SessionSummary } from '@/modules/comandero/types';

const seconds = (ms: number): string => (ms / 1000).toFixed(1);

/** End-of-service report: role indicators, phase times, simulated recaudación. */
export function SummaryCard({ summary }: { summary: SessionSummary }) {
  const t = useTranslations('comandero.admin.summary');
  const locale = useLocale();
  const { avg_phase_ms: avg, stations, camarero } = summary;
  const till = summary.recaudacion_cents ?? camarero?.recaudacion_cents ?? 0;

  return (
    <Card className="border-border bg-secondary" data-testid="comandero-session-summary">
      <CardHeader className="pb-2">
        <CardTitle className="text-base text-secondary-foreground">{t('title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-secondary-foreground">
        <p data-testid="comandero-summary-waiting">{t('waiting', { n: summary.waiting_lines })}</p>
        <p data-testid="comandero-summary-served">{t('served', { n: summary.service_order.length })}</p>
        <p data-testid="comandero-summary-phases">
          {t('phases', {
            pedido: seconds(avg.pedido),
            preparacion: seconds(avg.en_preparacion),
            listo: seconds(avg.listo),
          })}
        </p>

        <div className="grid gap-2 sm:grid-cols-3" data-testid="comandero-summary-roles">
          <div className="rounded-lg bg-background/50 p-2" data-testid="comandero-summary-cocina">
            <p className="font-medium">{t('role.cocina')}</p>
            <p>{t('stationReady', { n: stations?.cocina?.lines_ready ?? 0 })}</p>
            <p>{t('stationServed', { n: stations?.cocina?.lines_served ?? 0 })}</p>
            <p>{t('stationPrep', { s: seconds(stations?.cocina?.avg_prep_ms ?? 0) })}</p>
          </div>
          <div className="rounded-lg bg-background/50 p-2" data-testid="comandero-summary-barra">
            <p className="font-medium">{t('role.barra')}</p>
            <p>{t('stationReady', { n: stations?.barra?.lines_ready ?? 0 })}</p>
            <p>{t('stationServed', { n: stations?.barra?.lines_served ?? 0 })}</p>
            <p>{t('stationPrep', { s: seconds(stations?.barra?.avg_prep_ms ?? 0) })}</p>
          </div>
          <div className="rounded-lg bg-background/50 p-2" data-testid="comandero-summary-camarero">
            <p className="font-medium">{t('role.camarero')}</p>
            <p>{t('ordersClosed', { n: camarero?.orders_closed ?? 0 })}</p>
            <p>{t('linesServed', { n: camarero?.lines_served ?? 0 })}</p>
          </div>
        </div>

        <p className="text-base font-semibold" data-testid="comandero-summary-recaudacion">
          {t('recaudacion', { amount: formatMoney(till, locale) })}
        </p>
        <p className="text-xs text-muted-foreground">{t('recaudacionHint')}</p>
      </CardContent>
    </Card>
  );
}
