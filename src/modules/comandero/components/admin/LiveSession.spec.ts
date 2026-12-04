import { missingMesaLabels } from './LiveSession';

describe('missingMesaLabels', () => {
  it('returns Mesa 1..N when the floor is empty', () => {
    expect(missingMesaLabels([], 3)).toEqual(['Mesa 1', 'Mesa 2', 'Mesa 3']);
  });

  it('skips labels already on the floor', () => {
    expect(missingMesaLabels(['Mesa 1', 'Mesa 2'], 4)).toEqual(['Mesa 3', 'Mesa 4']);
  });

  it('returns empty when N is already covered', () => {
    expect(missingMesaLabels(['Mesa 1', 'Mesa 2'], 2)).toEqual([]);
  });
});
