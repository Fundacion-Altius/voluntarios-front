import { FLOOR_TONE_CLASS, FLOOR_TONE_HINT, FLOOR_TONE_TITLE, LINE_STATUS_PILL } from './floorToneStyles';

describe('floorToneStyles dark contrast', () => {
  it('gives listo a dark surface (not bright yellow) and light text', () => {
    expect(FLOOR_TONE_CLASS.listo).toMatch(/dark:from-\[#3a3018\]/);
    expect(FLOOR_TONE_CLASS.listo).toMatch(/dark:to-\[#2a2210\]/);
    expect(FLOOR_TONE_TITLE.listo).toMatch(/dark:text-\[#f4f0e4\]/);
    expect(FLOOR_TONE_HINT.listo).toMatch(/dark:text-\[#e2bd7a\]/);
  });

  it('keeps light-theme listo warm gold readable (dark ink on pale yellow)', () => {
    expect(FLOOR_TONE_CLASS.listo).toMatch(/from-\[#fff8e8\]/);
    expect(FLOOR_TONE_TITLE.listo).toMatch(/text-\[#1a1408\]/);
  });

  it('tightens libre / pedido / cocina for dark mode', () => {
    expect(FLOOR_TONE_CLASS.libre).toMatch(/dark:bg-\[#1c1e28\]/);
    expect(FLOOR_TONE_CLASS.pedido).toMatch(/dark:bg-primary\/20/);
    expect(FLOOR_TONE_CLASS.cocina).toMatch(/dark:bg-\[#25273a\]/);
  });

  it('makes line status pills dark-safe', () => {
    expect(LINE_STATUS_PILL.listo).toMatch(/dark:bg-\[#3a3018\]/);
    expect(LINE_STATUS_PILL.listo).toMatch(/dark:text-\[#e2bd7a\]/);
  });
});
