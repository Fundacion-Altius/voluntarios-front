'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { canDocenteVoid, canWaiterVoid, floorTone, readyLines } from '@/modules/comandero/floorStatus';
import { FLOOR_TONE_CLASS, FLOOR_TONE_HINT, FLOOR_TONE_TITLE } from '@/modules/comandero/floorToneStyles';
import { formatMoney } from '@/modules/comandero/money';
import type { FloorState, FloorTable, LineStatus, OrderLine } from '@/modules/comandero/types';
import { cn } from '@/lib/utils';

const LINE_VARIANT: Record<LineStatus, 'default' | 'secondary' | 'outline'> = {
  borrador: 'outline',
  pedido: 'outline',
  en_preparacion: 'secondary',
  listo: 'default',
  servido: 'secondary',
  anulado: 'outline',
};

function statusHint(entry: FloorTable, t: ReturnType<typeof useTranslations>): string {
  const tone = floorTone(entry);
  if (tone === 'libre') return t('free');
  if (tone === 'listo') {
    const n = readyLines(entry.lines).length;
    return t('readyHint', { n });
  }
  if (tone === 'cocina') return t('inKitchen');
  return t('newOrders');
}

function FloorTableCard({
  entry,
  onVoidLine,
}: {
  entry: FloorTable;
  onVoidLine?: (line: OrderLine, reason: string) => void;
}) {
  const t = useTranslations('comandero.admin.session');
  const tPortal = useTranslations('comandero.portal');
  const tStatus = useTranslations('comandero.status');
  const locale = useLocale();
  const { table, open_order, lines } = entry;
  const tone = floorTone(entry);

  const askVoid = (line: OrderLine) => {
    if (!onVoidLine) return;
    const reason = window.prompt(tPortal('waiter.voidReasonPrompt'));
    if (reason == null) return;
    const trimmed = reason.trim();
    if (!trimmed) return;
    onVoidLine(line, trimmed);
  };

  return (
    <div
      className={cn('flex min-h-[9.5rem] flex-col rounded-[1.25rem] border-2 p-4 shadow-sm', FLOOR_TONE_CLASS[tone])}
      data-testid="comandero-floor-table"
      data-tone={tone}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className={cn('font-heading text-xl font-bold', FLOOR_TONE_TITLE[tone])}>{table.label}</p>
          <p className={cn('mt-1 text-sm font-semibold', FLOOR_TONE_HINT[tone])}>{statusHint(entry, t)}</p>
        </div>
        <span className={cn('font-heading text-lg font-bold', FLOOR_TONE_TITLE[tone])}>
          {open_order ? formatMoney(open_order.subtotal_cents, locale) : '—'}
        </span>
      </div>
      <div className="mt-3 space-y-1">
        {lines.length === 0 ? <p className="text-xs text-muted-foreground">{t('noLines')}</p> : null}
        {lines.map((l) => (
          <div key={l.id} className="flex flex-col gap-1 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">
                {l.name}
                {l.note && <span className="text-muted-foreground"> · {l.note}</span>}
                {l.status === 'anulado' && l.void_reason && (
                  <span className="text-rose-700 dark:text-[#ff8aa0]"> · {l.void_reason}</span>
                )}
              </span>
              <Badge variant={LINE_VARIANT[l.status]}>{tStatus(l.status)}</Badge>
            </div>
            {onVoidLine && (canWaiterVoid(l.status) || canDocenteVoid(l.status)) && (
              <Button
                size="sm"
                variant="outline"
                className="min-h-9 w-full rounded-lg border-rose-300 text-rose-800"
                data-testid="comandero-floor-void-line"
                onClick={() => askVoid(l)}
              >
                {tPortal('waiter.voidLine')}
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The live floor the teacher polls: colour-coded tiles per mesa. */
export function FloorGrid({
  floor,
  onVoidLine,
}: {
  floor: FloorState | null;
  onVoidLine?: (line: OrderLine, reason: string) => void;
}) {
  const t = useTranslations('comandero.admin.session');
  const tables = floor?.tables ?? [];
  const readyCount = tables.filter((e) => floorTone(e) === 'listo').length;

  return (
    <div className="space-y-3" data-testid="comandero-floor">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-heading text-2xl font-semibold text-foreground">{t('floorTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t('floorSubtitle', { n: readyCount })}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tables.map((entry) => (
          <FloorTableCard key={entry.table.id} entry={entry} onVoidLine={onVoidLine} />
        ))}
        {tables.length === 0 && <p className="text-sm text-muted-foreground">{t('noTables')}</p>}
      </div>
    </div>
  );
}
