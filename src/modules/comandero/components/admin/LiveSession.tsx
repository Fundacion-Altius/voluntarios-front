'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { FloorState, OrderLine } from '@/modules/comandero/types';
import { FloorGrid } from './FloorGrid';

const MAX_BATCH_TABLES = 24;

/** Labels Mesa 1..N that are not already on the floor. */
export function missingMesaLabels(existingLabels: string[], upTo: number): string[] {
  const have = new Set(existingLabels);
  const missing: string[] = [];
  for (let i = 1; i <= upTo; i++) {
    const label = `Mesa ${i}`;
    if (!have.has(label)) missing.push(label);
  }
  return missing;
}

/** A running service: batch-create classroom mesas, watch the live floor, close. */
export function LiveSession({
  floor,
  busy,
  onAddTable,
  onClose,
  onVoidLine,
}: {
  floor: FloorState | null;
  busy: boolean;
  onAddTable: (label: string) => Promise<void>;
  onClose: () => void;
  onVoidLine?: (line: OrderLine, reason: string) => Promise<void>;
}) {
  const t = useTranslations('comandero.admin.session');
  const [tableCount, setTableCount] = useState('6');
  const [batchBusy, setBatchBusy] = useState(false);

  const existingLabels = useMemo(
    () => (floor?.tables ?? []).map((entry) => entry.table.label),
    [floor],
  );

  const n = (() => {
    const parsed = Number.parseInt(tableCount, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return 0;
    return Math.min(MAX_BATCH_TABLES, parsed);
  })();

  const toCreate = n > 0 ? missingMesaLabels(existingLabels, n) : [];

  const createBatch = async () => {
    if (toCreate.length === 0) return;
    setBatchBusy(true);
    try {
      for (const label of toCreate) {
        await onAddTable(label);
      }
    } finally {
      setBatchBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              <span className="size-2 rounded-full bg-emerald-600" aria-hidden />
              {t('livePill')}
            </span>
          </div>
          <h1 className="mt-2 font-heading text-2xl font-semibold text-foreground">{t('liveTitle')}</h1>
          <p className="text-sm text-muted-foreground">{t('liveHint')}</p>
        </div>
        <Button
          data-testid="comandero-session-close"
          className="min-h-11 bg-destructive/15 text-destructive hover:bg-destructive/25"
          onClick={onClose}
          disabled={busy || batchBusy}
        >
          {t('close')}
        </Button>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Label htmlFor="table-count">{t('batchTablesLabel')}</Label>
          <Input
            id="table-count"
            type="number"
            min={1}
            max={MAX_BATCH_TABLES}
            inputMode="numeric"
            data-testid="comandero-table-count"
            value={tableCount}
            onChange={(e) => setTableCount(e.target.value)}
            placeholder="6"
          />
          <p className="mt-1 text-xs text-muted-foreground" data-testid="comandero-table-batch-hint">
            {t('batchTablesHint', { n: n || 0, missing: toCreate.length })}
          </p>
        </div>
        <Button
          className="min-h-11"
          data-testid="comandero-table-batch-add"
          onClick={() => void createBatch()}
          disabled={busy || batchBusy || toCreate.length === 0}
        >
          <Plus className="mr-1 size-4" />
          {t('batchTablesButton', { n: toCreate.length || n || 0 })}
        </Button>
      </div>
      <FloorGrid floor={floor} onVoidLine={onVoidLine ? (line, reason) => void onVoidLine(line, reason) : undefined} />
    </div>
  );
}
