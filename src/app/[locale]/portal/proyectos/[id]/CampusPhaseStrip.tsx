'use client';

import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

const PHASES = ['initiate', 'make_plan', 'execute', 'close_out'] as const;
export type CampusPhaseId = (typeof PHASES)[number];

const LEGACY: Record<string, CampusPhaseId> = {
  planning: 'initiate',
  active: 'execute',
  in_progress: 'execute',
  completed: 'close_out',
  done: 'close_out',
  on_hold: 'make_plan',
  initiate: 'initiate',
  make_plan: 'make_plan',
  execute: 'execute',
  close_out: 'close_out',
};

export function normalizePhase(status: string | null | undefined): CampusPhaseId {
  if (!status) return 'initiate';
  return LEGACY[status] ?? 'initiate';
}

function nextPhase(current: CampusPhaseId): CampusPhaseId | null {
  const i = PHASES.indexOf(current);
  if (i < 0 || i >= PHASES.length - 1) return null;
  return PHASES[i + 1] ?? null;
}

/**
 * Read-only Campus project phases (Google PM) + optional advance CTA.
 * Progress + numbered markers — not Badge pills.
 */
export default function CampusPhaseStrip({
  status,
  busy,
  onAdvance,
}: {
  status: string | null | undefined;
  busy?: boolean;
  onAdvance?: (to: CampusPhaseId) => void;
}) {
  const t = useTranslations('portal.proyectos.campusPhases');
  const current = normalizePhase(status);
  const doneCount = PHASES.indexOf(current);
  const percent = Math.round(((doneCount + (current === 'close_out' ? 1 : 0)) / PHASES.length) * 100);
  const next = nextPhase(current);

  return (
    <div className="space-y-4 rounded-[14px] border border-border bg-muted/40 p-4 dark:bg-muted/25">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{t('title')}</p>
          <p className="text-xs text-muted-foreground">{t(`bucket.${current === 'execute' ? 'ejecucion' : current === 'close_out' ? 'cierre' : 'definicion'}`)}</p>
        </div>
        <p className="text-xs tabular-nums text-muted-foreground">
          {Math.min(doneCount + 1, PHASES.length)}/{PHASES.length}
        </p>
      </div>

      <Progress value={percent} aria-label={t('title')} className="h-1.5" />

      <ol className="relative grid grid-cols-1 gap-3 sm:grid-cols-4 sm:gap-2">
        <div
          aria-hidden
          className="pointer-events-none absolute top-3.5 right-[8%] left-[8%] hidden h-px bg-border sm:block"
        />
        {PHASES.map((id, index) => {
          const state =
            PHASES.indexOf(id) < doneCount || current === 'close_out'
              ? 'done'
              : id === current
                ? 'current'
                : 'todo';
          return (
            <li key={id} className="relative z-10 flex items-center gap-3 sm:flex-col sm:items-center sm:gap-2">
              <span
                aria-current={state === 'current' ? 'step' : undefined}
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold tabular-nums',
                  state === 'done' && 'border-success bg-success text-success-foreground',
                  state === 'current' && 'border-primary bg-primary text-primary-foreground ring-2 ring-primary/25',
                  state === 'todo' && 'border-border bg-background text-muted-foreground',
                )}
              >
                {state === 'done' ? '✓' : index + 1}
              </span>
              <span
                className={cn(
                  'text-sm font-medium sm:text-center sm:text-xs',
                  state === 'done' && 'text-success',
                  state === 'current' && 'text-foreground',
                  state === 'todo' && 'text-muted-foreground',
                )}
              >
                {t(`phases.${id}`)}
              </span>
            </li>
          );
        })}
      </ol>

      {next && onAdvance ? (
        <Button
          type="button"
          className="h-11 bg-cta text-cta-foreground hover:bg-cta/90"
          disabled={busy}
          onClick={() => onAdvance(next)}
        >
          {t('advanceTo', { phase: t(`phases.${next}`) })}
        </Button>
      ) : null}
    </div>
  );
}
