'use client';

import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@/modules/comandero/money';
import type { SessionSummary } from '@/modules/comandero/types';
import { cn } from '@/lib/utils';

/** Format phase / serve durations for the aula dashboard (minutes, one decimal). */
export function minutesLabel(ms: number, locale: string): string {
  const mins = ms / 60_000;
  return mins.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** End-of-service dashboard: KPIs, phase times in minutes, per-mesa camarero leaderboard. */
export function SummaryCard({ summary }: { summary: SessionSummary }) {
  const t = useTranslations('comandero.admin.summary');
  const locale = useLocale();
  const { avg_phase_ms: avg, stations, camarero } = summary;
  const till = summary.recaudacion_cents ?? camarero?.recaudacion_cents ?? 0;
  const waiters = summary.waiters ?? [];
  const fastest =
    summary.fastest_waiter_label ?? waiters.find((w) => w.avg_serve_ms != null)?.table_label ?? null;

  return (
    <section
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
      data-testid="comandero-session-summary"
    >
      <header className="border-b border-border bg-muted/40 px-4 py-3 sm:px-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('eyebrow')}</p>
        <h2 className="font-heading text-xl font-semibold text-foreground sm:text-2xl">{t('title')}</h2>
      </header>

      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4" data-testid="comandero-summary-kpis">
        <Kpi
          testId="comandero-summary-recaudacion"
          label={t('kpiRecaudacion')}
          value={formatMoney(till, locale)}
          hint={t('recaudacionHint')}
          emphasize
        />
        <Kpi testId="comandero-summary-served" label={t('kpiServed')} value={String(summary.service_order.length)} />
        <Kpi testId="comandero-summary-waiting" label={t('kpiWaiting')} value={String(summary.waiting_lines)} />
        <Kpi
          testId="comandero-summary-fastest"
          label={t('kpiFastest')}
          value={fastest ?? t('kpiFastestNone')}
          hint={fastest ? t('kpiFastestHint') : undefined}
        />
      </div>

      <div className="border-t border-border px-4 py-4 sm:px-5" data-testid="comandero-summary-phases">
        <h3 className="mb-3 text-sm font-semibold text-foreground">{t('phasesTitle')}</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          <PhasePill label={t('phasePedido')} minutes={minutesLabel(avg.pedido, locale)} />
          <PhasePill label={t('phasePrep')} minutes={minutesLabel(avg.en_preparacion, locale)} />
          <PhasePill label={t('phaseListo')} minutes={minutesLabel(avg.listo, locale)} />
        </div>
      </div>

      <div
        className="grid gap-3 border-t border-border px-4 py-4 sm:grid-cols-3 sm:px-5"
        data-testid="comandero-summary-roles"
      >
        <RoleCard
          testId="comandero-summary-cocina"
          title={t('role.cocina')}
          lines={[
            t('stationReady', { n: stations?.cocina?.lines_ready ?? 0 }),
            t('stationServed', { n: stations?.cocina?.lines_served ?? 0 }),
            t('stationPrep', { m: minutesLabel(stations?.cocina?.avg_prep_ms ?? 0, locale) }),
          ]}
        />
        <RoleCard
          testId="comandero-summary-barra"
          title={t('role.barra')}
          lines={[
            t('stationReady', { n: stations?.barra?.lines_ready ?? 0 }),
            t('stationServed', { n: stations?.barra?.lines_served ?? 0 }),
            t('stationPrep', { m: minutesLabel(stations?.barra?.avg_prep_ms ?? 0, locale) }),
          ]}
        />
        <RoleCard
          testId="comandero-summary-camarero"
          title={t('role.camarero')}
          lines={[
            t('ordersClosed', { n: camarero?.orders_closed ?? 0 }),
            t('linesServed', { n: camarero?.lines_served ?? 0 }),
          ]}
        />
      </div>

      <div className="border-t border-border px-4 py-4 sm:px-5" data-testid="comandero-summary-waiters">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t('waitersTitle')}</h3>
            <p className="text-xs text-muted-foreground">{t('waitersHint')}</p>
          </div>
        </div>
        {waiters.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-testid="comandero-summary-waiters-empty">
            {t('waitersEmpty')}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[28rem] text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-semibold">{t('colRank')}</th>
                  <th className="px-3 py-2 font-semibold">{t('colWaiter')}</th>
                  <th className="px-3 py-2 font-semibold">{t('colServe')}</th>
                  <th className="px-3 py-2 font-semibold">{t('colTicket')}</th>
                  <th className="px-3 py-2 font-semibold">{t('colLines')}</th>
                  <th className="px-3 py-2 font-semibold">{t('colOrders')}</th>
                </tr>
              </thead>
              <tbody>
                {waiters.map((w, i) => {
                  const isFastest = fastest != null && w.table_label === fastest && w.avg_serve_ms != null;
                  return (
                    <tr
                      key={w.table_id}
                      className={cn(
                        'border-t border-border',
                        isFastest && 'bg-[#fff8e8] dark:bg-[#3a3018]/40',
                      )}
                      data-testid="comandero-summary-waiter-row"
                      data-fastest={isFastest ? 'true' : undefined}
                    >
                      <td className="px-3 py-2.5 font-heading font-bold text-foreground">{i + 1}</td>
                      <td className="px-3 py-2.5 font-medium text-foreground">
                        {w.table_label}
                        {isFastest && (
                          <span className="ml-2 rounded-full bg-[#e2bd7a] px-2 py-0.5 text-[10px] font-bold uppercase text-[#1a1408]">
                            {t('fastestBadge')}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-foreground">
                        {w.avg_serve_ms != null
                          ? t('minutesValue', { m: minutesLabel(w.avg_serve_ms, locale) })
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                        {w.avg_ticket_ms != null
                          ? t('minutesValue', { m: minutesLabel(w.avg_ticket_ms, locale) })
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{w.lines_served}</td>
                      <td className="px-3 py-2.5 tabular-nums">{w.orders_closed}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

function Kpi({
  testId,
  label,
  value,
  hint,
  emphasize,
}: {
  testId: string;
  label: string;
  value: string;
  hint?: string;
  emphasize?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-background p-3',
        emphasize && 'border-[#e2bd7a]/60 bg-[#fff8e8]/70 dark:bg-[#3a3018]/30',
      )}
      data-testid={testId}
    >
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-2xl font-bold tracking-tight text-foreground">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function PhasePill({ label, minutes }: { label: string; minutes: string }) {
  return (
    <div className="rounded-xl bg-muted/50 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-heading text-lg font-semibold tabular-nums text-foreground">
        {minutes} <span className="text-sm font-medium text-muted-foreground">min</span>
      </p>
    </div>
  );
}

function RoleCard({ testId, title, lines }: { testId: string; title: string; lines: string[] }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3" data-testid={testId}>
      <p className="font-heading text-base font-semibold text-foreground">{title}</p>
      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}
