/** Strip wipeable demo marker from titles for display (search still matches raw). */
export function displayRetoTitulo(titulo: string): string {
  return titulo.replace(/^DEMO_RETOS_COMUNITARIOS:\s*/i, '').trim() || titulo;
}

export type RetosCycleStepId = 'reto' | 'equipo' | 'solucion' | 'evaluacion' | 'compromiso';

export type RetosCycleStepState = 'todo' | 'current' | 'done';

export interface RetosCycleProgress {
  hasEquipo: boolean;
  hasSolucion: boolean;
  hasEvaluacion: boolean;
  hasCompromiso: boolean;
}

export function retosCycleStates(progress: RetosCycleProgress): Record<RetosCycleStepId, RetosCycleStepState> {
  const { hasEquipo, hasSolucion, hasEvaluacion, hasCompromiso } = progress;
  const order: RetosCycleStepId[] = ['reto', 'equipo', 'solucion', 'evaluacion', 'compromiso'];
  const doneFlags: Record<RetosCycleStepId, boolean> = {
    reto: true,
    equipo: hasEquipo,
    solucion: hasSolucion,
    evaluacion: hasEvaluacion,
    compromiso: hasCompromiso,
  };

  let currentSet = false;
  const states = {} as Record<RetosCycleStepId, RetosCycleStepState>;
  for (const id of order) {
    if (doneFlags[id]) {
      states[id] = 'done';
      continue;
    }
    if (!currentSet) {
      states[id] = 'current';
      currentSet = true;
    } else {
      states[id] = 'todo';
    }
  }
  if (!currentSet) {
    states.compromiso = 'done';
  }
  return states;
}

export function formatEstadoKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '_');
}

/** Cycle strip: Evaluación is done only after accept (not a draft / pending voz). */
export function isEvaluacionAceptada(status: string | null | undefined): boolean {
  const key = formatEstadoKey(status ?? '');
  return key === 'accepted' || key === 'aceptada';
}
