'use client';

import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import {
  retosCycleStates,
  type RetosCycleProgress,
  type RetosCycleStepId,
} from './retosFormat';

const STEP_IDS: RetosCycleStepId[] = ['reto', 'equipo', 'solucion', 'evaluacion', 'compromiso'];

/**
 * Read-only cycle progress for a reto.
 * Uses Progress (shadcn) + numbered markers — not Badge/pill chips (those are for status labels).
 */
export default function RetoCycleStrip({ progress }: { progress: RetosCycleProgress }) {
  const t = useTranslations('retos.ciclo');
  const states = retosCycleStates(progress);
  const doneCount = STEP_IDS.filter((id) => states[id] === 'done').length;
  const percent = Math.round((doneCount / STEP_IDS.length) * 100);

  return (
    <div className="space-y-4 rounded-[14px] border border-border bg-muted/40 p-4 dark:bg-muted/25">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-foreground">{t('aria')}</p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {doneCount}/{STEP_IDS.length}
        </p>
      </div>

      <Progress value={percent} aria-label={t('aria')} className="h-1.5" />

      <ol className="relative grid grid-cols-1 gap-3 sm:grid-cols-5 sm:gap-2">
        <div
          aria-hidden
          className="pointer-events-none absolute top-3.5 right-[10%] left-[10%] hidden h-px bg-border sm:block"
        />
        {STEP_IDS.map((id, index) => {
          const state = states[id];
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
                {t(id)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
