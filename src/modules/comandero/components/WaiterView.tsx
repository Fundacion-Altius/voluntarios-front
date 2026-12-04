'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MoreVertical, Plus, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { comanderoApi } from '@/modules/comandero/api';
import {
  canDocenteVoid,
  canWaiterVoid,
  draftLines,
  floorTone,
  readyLines,
  unservedLines,
} from '@/modules/comandero/floorStatus';
import { FLOOR_TONE_CLASS, FLOOR_TONE_HINT, FLOOR_TONE_TITLE, LINE_STATUS_PILL } from '@/modules/comandero/floorToneStyles';
import { formatMoney } from '@/modules/comandero/money';
import type { FloorTable, OrderLine, SessionMenuItem } from '@/modules/comandero/types';
import { useComanderoFloor, useComanderoSnapshot } from '@/modules/comandero/useComandero';
import { cn } from '@/lib/utils';

function tableHint(entry: FloorTable, t: ReturnType<typeof useTranslations>, tStatus: ReturnType<typeof useTranslations>): string {
  const tone = floorTone(entry);
  if (tone === 'libre') return t('waiter.free');
  if (tone === 'listo') {
    const ready = readyLines(entry.lines);
    if (ready.length === 1) return t('waiter.readyOne', { name: ready[0].name });
    return t('waiter.readyMany', { n: ready.length });
  }
  if (tone === 'cocina') return t('waiter.inKitchen');
  const first = entry.lines.find((l) => l.status !== 'servido');
  return first ? tStatus(first.status) : t('waiter.open');
}

function canVoidLine(status: OrderLine['status'], isDocente: boolean): boolean {
  return canWaiterVoid(status) || (isDocente && canDocenteVoid(status));
}

export function WaiterView({ sessionId, isDocente = false }: { sessionId: string; isDocente?: boolean }) {
  const locale = useLocale();
  const t = useTranslations('comandero.portal');
  const tStatus = useTranslations('comandero.status');
  const euros = (cents: number) => formatMoney(cents, locale);
  const { floor, loading, error, refresh } = useComanderoFloor(sessionId);
  const { snapshot } = useComanderoSnapshot(sessionId);

  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [menuTab, setMenuTab] = useState<'plato' | 'bebida'>('plato');
  const [note, setNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const selected = floor?.tables.find((e) => e.table.id === selectedTableId) ?? null;

  const run = async (key: string, fn: () => Promise<{ success: boolean; error?: string }>) => {
    setActionError(null);
    setPending(key);
    const res = await fn();
    if (!res.success) setActionError(res.error ?? t('waiter.error'));
    await refresh();
    setPending(null);
    return res;
  };

  const openTable = async (entry: FloorTable) => {
    if (!entry.open_order) {
      // Floor poll can lag: Abrir is gone but entry still looks free. openOrder then
      // 409s; still select the mesa so the sheet opens on the existing comanda.
      await run(entry.table.id, () => comanderoApi.openOrder(entry.table.id));
    }
    setSelectedTableId(entry.table.id);
    setNote('');
  };

  if (loading && !floor) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> {t('waiter.loading')}
      </div>
    );
  }
  if (error) {
    return <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>;
  }

  const ready = selected ? readyLines(selected.lines) : [];
  const drafts = selected ? draftLines(selected.lines) : [];
  const canClose = selected?.open_order
    ? drafts.length === 0 && unservedLines(selected.lines).length === 0 && selected.lines.length > 0
    : false;
  const platos = snapshot.filter((i) => i.category === 'plato');
  const bebidas = snapshot.filter((i) => i.category === 'bebida');

  return (
    <div className="space-y-4">
      {actionError && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{actionError}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="comandero-waiter-floor">
        {(floor?.tables ?? []).map((entry) => {
          const tone = floorTone(entry);
          return (
            <div
              key={entry.table.id}
              data-testid="comandero-waiter-table"
              className={cn(
                'flex min-h-[8.25rem] flex-col rounded-[1.125rem] border-2 p-3.5 text-left shadow-sm',
                FLOOR_TONE_CLASS[tone],
              )}
              data-tone={tone}
            >
              <button
                type="button"
                className="flex flex-1 flex-col text-left"
                onClick={() => void openTable(entry)}
                data-testid={entry.open_order ? 'comandero-waiter-open-sheet' : undefined}
              >
                <span className={cn('font-heading text-xl font-bold', FLOOR_TONE_TITLE[tone])}>{entry.table.label}</span>
                <span className={cn('mt-1 text-xs font-semibold', FLOOR_TONE_HINT[tone])}>
                  {tableHint(entry, t, tStatus)}
                </span>
                <span className={cn('mt-auto pt-3 font-heading text-xl font-bold', FLOOR_TONE_TITLE[tone])}>
                  {entry.open_order ? euros(entry.open_order.subtotal_cents) : '—'}
                </span>
              </button>
              {!entry.open_order && (
                <Button
                  size="sm"
                  className="mt-2 min-h-11"
                  data-testid="comandero-open-order"
                  disabled={pending === entry.table.id}
                  onClick={() => void openTable(entry)}
                >
                  <Plus className="mr-1 size-4" />
                  {t('waiter.openOrder')}
                </Button>
              )}
            </div>
          );
        })}
        {(floor?.tables.length ?? 0) === 0 && (
          <p className="col-span-full text-sm text-muted-foreground">{t('waiter.noTables')}</p>
        )}
      </div>

      {/* key remounts Sheet when selecting a mesa after dismiss — avoids Radix
          controlled-open getting stuck closed after the X/Escape close path. */}
      <Sheet
        key={selectedTableId ?? 'closed'}
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedTableId(null)}
      >
        <SheetContent
          side="bottom"
          className="max-h-[94vh] overflow-y-auto rounded-t-3xl p-0 sm:max-w-lg sm:rounded-t-3xl"
          data-testid="comandero-waiter-sheet"
        >
          {selected?.open_order && (
            <TableSheet
              entry={selected}
              note={note}
              setNote={setNote}
              menuTab={menuTab}
              setMenuTab={setMenuTab}
              platos={platos}
              bebidas={bebidas}
              ready={ready}
              drafts={drafts}
              canClose={canClose}
              pending={pending}
              euros={euros}
              t={t}
              tStatus={tStatus}
              isDocente={isDocente}
              onServe={(lines) =>
                void run('serve-lines', async () => {
                  for (const line of lines) {
                    const r = await comanderoApi.serveLine(line.id);
                    if (!r.success) return r;
                  }
                  return { success: true };
                })
              }
              onSendDrafts={(lines) =>
                void run('send-drafts', async () => {
                  for (const line of lines) {
                    const r = await comanderoApi.confirmLine(line.id);
                    if (!r.success) return r;
                  }
                  return { success: true };
                })
              }
              onRemoveDraft={(line) =>
                void run(`remove-draft-${line.id}`, () => comanderoApi.cancelDraftLine(line.id))
              }
              onVoid={(line, reason) => void run(`void-${line.id}`, () => comanderoApi.voidLine(line.id, reason))}
              onAdd={async (item) => {
                const orderId = selected.open_order!.id;
                await run(orderId, async () => {
                  const r = await comanderoApi.addLine(orderId, {
                    snapshot_item_id: item.id,
                    note: note || null,
                  });
                  if (r.success) setNote('');
                  return r;
                });
              }}
              onCloseBill={() =>
                void run(`close-${selected.open_order!.id}`, () => comanderoApi.closeBill(selected.open_order!.id)).then(
                  (r) => {
                    if (r.success) setSelectedTableId(null);
                  },
                )
              }
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function TableSheet({
  entry,
  note,
  setNote,
  menuTab,
  setMenuTab,
  platos,
  bebidas,
  ready,
  drafts,
  canClose,
  pending,
  euros,
  t,
  tStatus,
  isDocente,
  onServe,
  onSendDrafts,
  onRemoveDraft,
  onVoid,
  onAdd,
  onCloseBill,
}: {
  entry: FloorTable;
  note: string;
  setNote: (v: string) => void;
  menuTab: 'plato' | 'bebida';
  setMenuTab: (v: 'plato' | 'bebida') => void;
  platos: SessionMenuItem[];
  bebidas: SessionMenuItem[];
  ready: OrderLine[];
  drafts: OrderLine[];
  canClose: boolean;
  pending: string | null;
  euros: (cents: number) => string;
  t: ReturnType<typeof useTranslations>;
  tStatus: ReturnType<typeof useTranslations>;
  isDocente: boolean;
  onServe: (lines: OrderLine[]) => void;
  onSendDrafts: (lines: OrderLine[]) => void;
  onRemoveDraft: (line: OrderLine) => void;
  onVoid: (line: OrderLine, reason: string) => void;
  onAdd: (item: SessionMenuItem) => void;
  onCloseBill: () => void;
}) {
  const items = menuTab === 'plato' ? platos : bebidas;
  const order = entry.open_order!;
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [selectedDraftIds, setSelectedDraftIds] = useState<Set<string>>(() => new Set());
  const [selectedReadyIds, setSelectedReadyIds] = useState<Set<string>>(() => new Set());
  const knownDraftIds = useRef<Set<string>>(new Set());
  const knownReadyIds = useRef<Set<string>>(new Set());
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // New drafts / listos arrive selected; drop selection for lines that left the ticket.
  // Depend on id-set keys so floor poll array identity does not re-run and race setState.
  const draftIdsKey = drafts
    .map((d) => d.id)
    .sort()
    .join(',');
  const readyIdsKey = ready
    .map((l) => l.id)
    .sort()
    .join(',');

  useEffect(() => {
    const liveIds = draftIdsKey ? draftIdsKey.split(',') : [];
    const live = new Set(liveIds);
    const newcomers = liveIds.filter((id) => !knownDraftIds.current.has(id));
    knownDraftIds.current = live;
    setSelectedDraftIds((prev) => {
      const next = new Set(Array.from(prev).filter((id) => live.has(id)));
      for (const id of newcomers) next.add(id);
      return next;
    });
  }, [draftIdsKey]);

  useEffect(() => {
    const liveIds = readyIdsKey ? readyIdsKey.split(',') : [];
    const live = new Set(liveIds);
    const newcomers = liveIds.filter((id) => !knownReadyIds.current.has(id));
    knownReadyIds.current = live;
    setSelectedReadyIds((prev) => {
      const next = new Set(Array.from(prev).filter((id) => live.has(id)));
      for (const id of newcomers) next.add(id);
      return next;
    });
  }, [readyIdsKey]);

  const selectedDrafts = useMemo(
    () => drafts.filter((d) => selectedDraftIds.has(d.id)),
    [drafts, selectedDraftIds],
  );
  const selectedReady = useMemo(
    () => ready.filter((l) => selectedReadyIds.has(l.id)),
    [ready, selectedReadyIds],
  );
  const allDraftsSelected = drafts.length > 0 && selectedDrafts.length === drafts.length;
  const allReadySelected = ready.length > 0 && selectedReady.length === ready.length;

  const toggleDraft = (lineId: string) => {
    setSelectedDraftIds((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });
  };

  const toggleReady = (lineId: string) => {
    setSelectedReadyIds((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });
  };

  const selectAllDrafts = () => setSelectedDraftIds(new Set(drafts.map((d) => d.id)));
  const selectAllReady = () => setSelectedReadyIds(new Set(ready.map((l) => l.id)));

  const askVoid = (line: OrderLine) => {
    const reason = window.prompt(t('waiter.voidReasonPrompt'));
    if (reason == null) return;
    const trimmed = reason.trim();
    if (!trimmed) return;
    onVoid(line, trimmed);
  };

  const clearLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const batchBusy = pending === 'send-drafts' || pending === 'serve-lines';

  return (
    <div className="flex min-h-0 flex-col" data-testid="comandero-waiter-sheet-body">
      <div className="space-y-4 px-4 pb-4 pt-4">
        <div className="mx-auto h-1.5 w-11 rounded-full bg-border" aria-hidden />
        <SheetHeader className="space-y-1 text-left">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">{t('waiter.sheetEyebrow')}</p>
              <SheetTitle className="font-heading text-2xl">{entry.table.label}</SheetTitle>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">{t('waiter.total')}</p>
              <p className="font-heading text-2xl font-bold text-[#a87b22]">{euros(order.subtotal_cents)}</p>
            </div>
          </div>
        </SheetHeader>

        {(drafts.length > 0 || ready.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            {drafts.length > 0 && (
              <span data-testid="comandero-draft-selected-count">
                {t('waiter.draftSelected', { n: selectedDrafts.length })}
              </span>
            )}
            {ready.length > 0 && (
              <span data-testid="comandero-ready-selected-count">
                {t('waiter.readySelected', { n: selectedReady.length })}
              </span>
            )}
            <div className="ml-auto flex gap-3">
              {drafts.length > 0 && !allDraftsSelected && (
                <button
                  type="button"
                  className="font-semibold text-foreground underline-offset-2 hover:underline"
                  data-testid="comandero-select-all-drafts"
                  onClick={selectAllDrafts}
                >
                  {t('waiter.selectAllDrafts')}
                </button>
              )}
              {ready.length > 0 && !allReadySelected && (
                <button
                  type="button"
                  className="font-semibold text-foreground underline-offset-2 hover:underline"
                  data-testid="comandero-select-all-ready"
                  onClick={selectAllReady}
                >
                  {t('waiter.selectAllReady')}
                </button>
              )}
            </div>
          </div>
        )}

        <ul className="grid gap-2">
          {entry.lines.map((l) => {
            const isDraft = l.status === 'borrador';
            const isReady = l.status === 'listo';
            const isVoided = l.status === 'anulado';
            const voidable = canVoidLine(l.status, isDocente);
            const selectable = isDraft || isReady;
            const checked = isDraft ? selectedDraftIds.has(l.id) : isReady ? selectedReadyIds.has(l.id) : false;
            return (
              <li
                key={l.id}
                data-testid={isDraft ? 'comandero-draft-line' : isReady ? 'comandero-ready-line' : 'comandero-order-line'}
                data-status={l.status}
                aria-selected={selectable ? checked : undefined}
                aria-label={
                  isDraft
                    ? t('waiter.selectDraft', { name: l.name })
                    : isReady
                      ? t('waiter.selectReady', { name: l.name })
                      : undefined
                }
                className={cn(
                  'flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm',
                  isDraft && 'cursor-pointer border border-dashed border-border/80 bg-muted/40 text-muted-foreground',
                  isReady && 'cursor-pointer border border-[#e2bd7a]/50 bg-[#fff8e8]/80 dark:bg-[#3a3018]/40',
                  selectable && checked && 'ring-2 ring-[#a87b22]/35',
                  !isDraft && !isReady && !isVoided && 'border border-transparent bg-card shadow-sm',
                  isVoided && 'border border-transparent bg-muted/30 text-muted-foreground',
                )}
                onClick={() => {
                  if (batchBusy) return;
                  if (isDraft) toggleDraft(l.id);
                  else if (isReady) toggleReady(l.id);
                }}
                onKeyDown={(e) => {
                  if (!selectable || batchBusy) return;
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    if (isDraft) toggleDraft(l.id);
                    else toggleReady(l.id);
                  }
                }}
                tabIndex={selectable ? 0 : undefined}
                onContextMenu={(e) => {
                  if (!voidable) return;
                  e.preventDefault();
                  setMenuOpenId(l.id);
                }}
                onTouchStart={() => {
                  if (!voidable) return;
                  clearLongPress();
                  longPressTimer.current = setTimeout(() => setMenuOpenId(l.id), 480);
                }}
                onTouchEnd={clearLongPress}
                onTouchMove={clearLongPress}
                onTouchCancel={clearLongPress}
              >
                {selectable && (
                  <input
                    type="checkbox"
                    className="pointer-events-none size-5 shrink-0 accent-[#a87b22]"
                    data-testid={isDraft ? 'comandero-draft-select' : 'comandero-ready-select'}
                    checked={checked}
                    readOnly
                    tabIndex={-1}
                    aria-hidden
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn('min-w-0 truncate', isVoided && 'line-through')}>
                      <span className={cn('font-semibold', isDraft && 'font-medium')}>{l.name}</span>
                      {l.note && <span className="text-muted-foreground"> · {l.note}</span>}
                      <span className="ml-2 text-muted-foreground">{euros(l.price_cents)}</span>
                    </span>
                    {!isDraft && (
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold',
                          LINE_STATUS_PILL[l.status],
                          isVoided && 'opacity-80',
                        )}
                      >
                        {l.status === 'en_preparacion' ? t('waiter.prepShort') : tStatus(l.status)}
                      </span>
                    )}
                  </div>
                  {isVoided && l.void_reason && (
                    <p className="mt-1 text-xs text-rose-700 dark:text-[#ff8aa0]" data-testid="comandero-void-reason">
                      {t('waiter.voidReasonLabel', { reason: l.void_reason })}
                    </p>
                  )}
                </div>

                {isDraft && (
                  <button
                    type="button"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                    data-testid="comandero-cancel-draft"
                    aria-label={t('waiter.removeDraft')}
                    disabled={pending === `remove-draft-${l.id}` || batchBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveDraft(l);
                    }}
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                )}

                {voidable && (
                  <DropdownMenu
                    open={menuOpenId === l.id}
                    onOpenChange={(open) => setMenuOpenId(open ? l.id : null)}
                  >
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                        data-testid="comandero-line-menu"
                        aria-label={t('waiter.lineActions')}
                        disabled={pending === `void-${l.id}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="size-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        variant="destructive"
                        data-testid="comandero-void-line"
                        onSelect={() => askVoid(l)}
                      >
                        {t('waiter.voidLine')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </li>
            );
          })}
          {entry.lines.length === 0 && <li className="text-sm text-muted-foreground">{t('waiter.noLines')}</li>}
        </ul>

        <Tabs value={menuTab} onValueChange={(v) => setMenuTab(v as 'plato' | 'bebida')}>
          <TabsList className="grid h-auto w-full grid-cols-2 rounded-xl bg-muted p-1">
            <TabsTrigger value="plato" className="min-h-11 rounded-lg data-[state=active]:bg-card">
              {t('waiter.dishes')}
            </TabsTrigger>
            <TabsTrigger value="bebida" className="min-h-11 rounded-lg data-[state=active]:bg-card">
              {t('waiter.drinks')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value={menuTab} className="mt-3">
            <div className="grid grid-cols-2 gap-2" data-testid="comandero-item-select">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid="comandero-menu-tile"
                  className="flex min-h-16 flex-col rounded-xl border border-border bg-card p-2.5 text-left"
                  disabled={pending === order.id}
                  onClick={() => onAdd(item)}
                >
                  <strong className="font-heading text-sm">{item.name}</strong>
                  <span className="text-xs text-muted-foreground">{t(`role.${item.station}`)}</span>
                  <span className="mt-auto text-sm font-bold text-[#a87b22]">{euros(item.price_cents)}</span>
                </button>
              ))}
            </div>
          </TabsContent>
        </Tabs>

        <Input
          data-testid="comandero-line-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('waiter.notePlaceholder')}
          className="min-h-11"
        />

        <Button
          variant="secondary"
          className="min-h-12 w-full rounded-xl"
          data-testid="comandero-close-bill"
          disabled={!canClose || pending === `close-${order.id}`}
          onClick={onCloseBill}
        >
          {canClose ? t('waiter.closeBill') : t('waiter.closeBlocked')}
        </Button>
      </div>

      {(ready.length > 0 || drafts.length > 0) && (
        <div
          className="sticky bottom-0 z-10 space-y-2 border-t border-border/80 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80"
          data-testid="comandero-waiter-batch"
        >
          {ready.length > 0 && (
            <Button
              className="relative min-h-12 w-full rounded-xl bg-[#e2bd7a] text-[#1a1408] hover:bg-[#d4ad68]"
              data-testid="comandero-serve-line"
              disabled={batchBusy || selectedReady.length === 0}
              onClick={() => onServe(selectedReady)}
            >
              {allReadySelected || selectedReady.length === 0
                ? t('waiter.serveReady')
                : t('waiter.serveSelected', { n: selectedReady.length })}
              <span
                className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-[#1a1408]/15 px-1.5 text-xs font-bold"
                data-testid="comandero-serve-count"
              >
                {selectedReady.length || ready.length}
              </span>
            </Button>
          )}
          {drafts.length > 0 && (
            <div data-testid="comandero-draft-batch">
              <Button
                className="relative min-h-12 w-full rounded-xl"
                data-testid="comandero-send-drafts"
                disabled={batchBusy || selectedDrafts.length === 0}
                onClick={() => onSendDrafts(selectedDrafts)}
              >
                {allDraftsSelected || selectedDrafts.length === 0
                  ? t('waiter.sendDrafts')
                  : t('waiter.sendSelected', { n: selectedDrafts.length })}
                <span
                  className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-background/20 px-1.5 text-xs font-bold"
                  data-testid="comandero-send-drafts-count"
                >
                  {selectedDrafts.length || drafts.length}
                </span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
