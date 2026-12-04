import { minutesLabel } from './SummaryCard';

describe('minutesLabel', () => {
  it('formats ms as minutes with one decimal', () => {
    expect(minutesLabel(90_000, 'en')).toBe('1.5');
    expect(minutesLabel(30_000, 'en')).toBe('0.5');
    expect(minutesLabel(0, 'en')).toBe('0.0');
  });
});
