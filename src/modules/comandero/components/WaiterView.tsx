'use client';

import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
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
  const nextServe = ready[0] ?? null;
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
          className="max-h-[94vh] overflow-y-auto rounded-t-3xl p-4 sm:max-w-lg sm:rounded-t-3xl"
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
              nextServe={nextServe}
              canClose={canClose}
              pending={pending}
              euros={euros}
              t={t}
              tStatus={tStatus}
              isDocente={isDocente}
              onServe={(line) => void run(line.id, () => comanderoApi.serveLine(line.id))}
              onConfirm={(line) => void run(`confirm-${line.id}`, () => comanderoApi.confirmLine(line.id))}
              onCancelDraft={(line) => void run(`cancel-${line.id}`, () => comanderoApi.cancelDraftLine(line.id))}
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
  nextServe,
  canClose,
  pending,
  euros,
  t,
  tStatus,
  isDocente,
  onServe,
  onConfirm,
  onCancelDraft,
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
  nextServe: OrderLine | null;
  canClose: boolean;
  pending: string | null;
  euros: (cents: number) => string;
  t: ReturnType<typeof useTranslations>;
  tStatus: ReturnType<typeof useTranslations>;
  isDocente: boolean;
  onServe: (line: OrderLine) => void;
  onConfirm: (line: OrderLine) => void;
  onCancelDraft: (line: OrderLine) => void;
  onVoid: (line: OrderLine, reason: string) => void;
  onAdd: (item: SessionMenuItem) => void;
  onCloseBill: () => void;
}) {
  const items = menuTab === 'plato' ? platos : bebidas;
  const order = entry.open_order!;

  const askVoid = (line: OrderLine) => {
    const reason = window.prompt(t('waiter.voidReasonPrompt'));
    if (reason == null) return;
    const trimmed = reason.trim();
    if (!trimmed) return;
    onVoid(line, trimmed);
  };

  return (
    <div className="space-y-4 pb-6" data-testid="comandero-waiter-sheet-body">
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

      <ul className="grid gap-2">
        {entry.lines.map((l) => (
          <li
            key={l.id}
            data-testid={l.status === 'borrador' ? 'comandero-draft-line' : 'comandero-order-line'}
            className="flex flex-col gap-2 rounded-xl bg-muted/60 px-3 py-2.5 text-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate">
                <span className="font-semibold">{l.name}</span>
                {l.note && <span className="text-muted-foreground"> · {l.note}</span>}
                <span className="ml-2 text-muted-foreground">{euros(l.price_cents)}</span>
              </span>
              <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold', LINE_STATUS_PILL[l.status])}>
                {l.status === 'en_preparacion' ? t('waiter.prepShort') : tStatus(l.status)}
              </span>
            </div>
            {l.status === 'borrador' && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="min-h-10 flex-1 rounded-lg"
                  data-testid="comandero-confirm-line"
                  disabled={pending === `confirm-${l.id}` || pending === `cancel-${l.id}`}
                  onClick={() => onConfirm(l)}
                >
                  {t('waiter.confirmLine')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-10 flex-1 rounded-lg"
                  data-testid="comandero-cancel-draft"
                  disabled={pending === `confirm-${l.id}` || pending === `cancel-${l.id}`}
                  onClick={() => onCancelDraft(l)}
                >
                  {t('waiter.cancelDraft')}
                </Button>
              </div>
            )}
            {l.status === 'anulado' && l.void_reason && (
              <p className="text-xs text-rose-700 dark:text-[#ff8aa0]" data-testid="comandero-void-reason">
                {t('waiter.voidReasonLabel', { reason: l.void_reason })}
              </p>
            )}
            {(canWaiterVoid(l.status) || (isDocente && canDocenteVoid(l.status))) && (
              <Button
                size="sm"
                variant="outline"
                className="min-h-10 w-full rounded-lg border-rose-300 text-rose-800 dark:border-[#ff8aa0]/40 dark:text-[#ff8aa0]"
                data-testid="comandero-void-line"
                disabled={pending === `void-${l.id}`}
                onClick={() => askVoid(l)}
              >
                {t('waiter.voidLine')}
              </Button>
            )}
          </li>
        ))}
        {entry.lines.length === 0 && <li className="text-sm text-muted-foreground">{t('waiter.noLines')}</li>}
      </ul>

      {nextServe && (
        <Button
          className="min-h-14 w-full rounded-xl bg-[#e2bd7a] text-[#1a1408] hover:bg-[#d4ad68]"
          data-testid="comandero-serve-line"
          disabled={pending === nextServe.id}
          onClick={() => onServe(nextServe)}
        >
          {t('waiter.serveNamed', { name: nextServe.name })}
        </Button>
      )}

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
  );
}
