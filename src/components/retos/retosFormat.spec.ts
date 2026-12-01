import { retosCycleStates } from './retosFormat';

describe('retosCycleStates', () => {
  it('keeps Evaluación current until an accepted evaluation exists', () => {
    const withDraftOnly = retosCycleStates({
      hasEquipo: true,
      hasSolucion: true,
      hasEvaluacion: false,
      hasCompromiso: false,
    });
    expect(withDraftOnly.solucion).toBe('done');
    expect(withDraftOnly.evaluacion).toBe('current');
    expect(withDraftOnly.compromiso).toBe('todo');
  });

  it('marks Evaluación done only when hasEvaluacion is true', () => {
    const accepted = retosCycleStates({
      hasEquipo: true,
      hasSolucion: true,
      hasEvaluacion: true,
      hasCompromiso: false,
    });
    expect(accepted.evaluacion).toBe('done');
    expect(accepted.compromiso).toBe('current');
  });
});
