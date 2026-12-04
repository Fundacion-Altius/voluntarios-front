'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChefHat, Wine } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { LineStatus, QueueLine, Station } from '@/modules/comandero/types';
import { formatWaitClock, waitIsLate, waitSeconds } from '@/modules/comandero/floorStatus';
import { useComanderoStation } from '@/modules/comandero/useComandero';
import { cn } from '@/lib/utils';

/** The next action a station can take on a line; anything else falls back to a plain "advance". */
function nextActionKey(status: LineStatus): string {
  return status === 'pedido' || status === 'en_preparacion' ? `next.${status}` : 'advance';
}

function groupByTable(lines: QueueLine[]): Array<{ tableId: string; tableLabel: string; lines: QueueLine[] }> {
  const map = new Map<string, { tableId: string; tableLabel: string; lines: QueueLine[] }>();
  for (const line of lines) {
    const existing = map.get(line.table_id);
    if (existing) existing.lines.push(line);
    else map.set(line.table_id, { tableId: line.table_id, tableLabel: line.table_label, lines: [line] });
  }
  return Array.from(map.values());
}

function oldestWait(lines: QueueLine[], now: number): number {
  return Math.max(0, ...lines.map((l) => waitSeconds(l, now)));
}

function activeLines(lines: QueueLine[]): QueueLine[] {
  return lines.filter((l) => l.status !== 'anulado');
}

export function StationView({ sessionId, station }: { sessionId: string; station: Station }) {
  const t = useTranslations('comandero.portal');
  const tStatus = useTranslations('comandero.status');
  const locale = useLocale();
  const stationName = t(`role.${station}`);
  const { lines, error, advanceMany } = useComanderoStation(sessionId, station);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Drop selections for lines that left the queue after an advance.
  useEffect(() => {
    const live = new Set(lines.map((l) => l.id));
    setSelected((prev) => {
      const next = new Set(Array.from(prev).filter((id) => live.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [lines]);

  const selectedLines = useMemo(
    () => lines.filter((l) => selected.has(l.id) && l.status !== 'anulado'),
    [lines, selected],
  );
  const bulkStatus: LineStatus | null =
    selectedLines.length > 0 && selectedLines.every((l) => l.status === selectedLines[0].status)
      ? selectedLines[0].status
      : null;

  const toggle = (lineId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });
  };

  const setTicketSelected = (ticketLines: QueueLine[], checked: boolean) => {
    const ids = activeLines(ticketLines).map((l) => l.id);
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) {
        for (const id of ids) next.add(id);
      } else {
        for (const id of ids) next.delete(id);
      }
      return next;
    });
  };

  const onAdvanceSelected = async () => {
    if (selectedLines.length === 0) return;
    setActionError(null);
    setPending(true);
    const err = await advanceMany(selectedLines.map((l) => l.id));
    if (err) setActionError(err);
    setSelected(new Set());
    setPending(false);
  };

  const Icon = station === 'barra' ? Wine : ChefHat;
  const tickets = groupByTable(lines);

  return (
    <div
      className="rounded-2xl bg-[#14151c] p-4 text-[#f4f3ef] shadow-sm md:p-5"
      data-testid={`comandero-station-${station}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#2c2f3d] pb-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-[#9fa2ff] text-[#14151c]">
            <Icon className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="font-heading text-xl font-semibold text-white">{t('station.title', { station: stationName })}</h2>
            <p className="text-sm text-[#a7abc0]">{t('station.batchHint')}</p>
          </div>
        </div>
        <span className="rounded-full bg-[#2b2e40] px-3 py-1 text-sm font-semibold" data-testid="comandero-station-count">
          {lines.length}
        </span>
      </div>

      {error && <p className="mb-3 rounded-md bg-red-950/50 p-2 text-sm text-red-200">{error}</p>}
      {actionError && <p className="mb-3 rounded-md bg-red-950/50 p-2 text-sm text-red-200">{actionError}</p>}

      <div
        className={cn(
          'mb-3 flex flex-wrap items-center gap-2 rounded-xl p-3',
          selectedLines.length > 0 ? 'bg-[#2b2e40]' : 'border border-dashed border-[#3a3e52] bg-transparent',
        )}
        data-testid="comandero-station-bulk"
      >
        <span className="text-sm text-[#d7dae8]">
          {selectedLines.length > 0
            ? t('station.selected', { n: selectedLines.length })
            : t('station.selectToAdvance')}
        </span>
        <Button
          type="button"
          className="min-h-11 rounded-xl bg-[#e2bd7a] text-[#1a1408] hover:bg-[#d4ad68] disabled:opacity-40"
          data-testid="comandero-advance-selected"
          disabled={pending || selectedLines.length === 0}
          onClick={() => void onAdvanceSelected()}
        >
          {bulkStatus
            ? t(`station.${nextActionKey(bulkStatus)}`)
            : selectedLines.length > 0
              ? t('station.advanceSelected', { n: selectedLines.length })
              : t('station.advance')}
        </Button>
      </div>

      {lines.length === 0 ? (
        <p className="text-sm text-[#a7abc0]">
          {t('station.empty', { station: stationName.toLocaleLowerCase(locale) })}
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {tickets.map((ticket) => {
            const live = activeLines(ticket.lines);
            const wait = live.length > 0 ? oldestWait(live, now) : 0;
            const late = live.length > 0 && waitIsLate(wait);
            const liveIds = live.map((l) => l.id);
            const ticketAllSelected = liveIds.length > 0 && liveIds.every((id) => selected.has(id));
            return (
              <article
                key={ticket.tableId}
                className={cn(
                  'flex flex-col gap-3 rounded-[1.125rem] border border-[#32364a] bg-[#232636] p-3.5',
                  late && 'border-[#e2bd7a] shadow-[0_0_0_2px_rgba(226,189,122,0.25)]',
                )}
                data-testid="comandero-station-ticket"
              >
                <header className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {live.length > 0 && (
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-[#e2bd7a]"
                        data-testid="comandero-station-ticket-select"
                        checked={ticketAllSelected}
                        aria-label={t('station.selectTicket', { table: ticket.tableLabel })}
                        onChange={(e) => setTicketSelected(ticket.lines, e.target.checked)}
                      />
                    )}
                    <h3 className="font-heading text-xl font-bold text-white">{ticket.tableLabel}</h3>
                  </div>
                  {live.length > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-1 font-heading text-base font-bold',
                        late ? 'bg-[#4a1824] text-[#ff8aa0]' : 'bg-[#3a3018] text-[#e2bd7a]',
                      )}
                    >
                      {formatWaitClock(wait)}
                    </span>
                  )}
                </header>
                <ul className="grid flex-1 gap-2">
                  {ticket.lines.map((l) => {
                    const voided = l.status === 'anulado';
                    const checked = selected.has(l.id);
                    return (
                      <li
                        key={l.id}
                        data-testid="comandero-station-line"
                        data-status={l.status}
                        aria-selected={voided ? undefined : checked}
                        aria-label={voided ? undefined : t('station.selectLine', { name: l.name })}
                        tabIndex={voided ? undefined : 0}
                        className={cn(
                          'flex items-start gap-3 rounded-xl bg-[#2b2e40] p-3 text-sm',
                          !voided && 'cursor-pointer',
                          checked && 'ring-2 ring-[#e2bd7a]/60',
                          voided && 'opacity-80 ring-1 ring-[#ff8aa0]/40',
                        )}
                        onClick={() => {
                          if (voided) return;
                          toggle(l.id);
                        }}
                        onKeyDown={(e) => {
                          if (voided) return;
                          if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();
                            toggle(l.id);
                          }
                        }}
                      >
                        {!voided && (
                          <input
                            type="checkbox"
                            className="pointer-events-none mt-1 size-5 shrink-0 accent-[#e2bd7a]"
                            data-testid="comandero-station-line-select"
                            checked={checked}
                            readOnly
                            tabIndex={-1}
                            aria-hidden
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="block font-medium text-white">{l.name}</span>
                          <span
                            className={cn(
                              'mt-1 block text-xs',
                              voided ? 'font-semibold text-[#ff8aa0]' : 'text-[#b8bdd4]',
                            )}
                          >
                            {voided
                              ? [tStatus('anulado'), l.void_reason].filter(Boolean).join(' · ')
                              : [l.note, tStatus(l.status)].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
