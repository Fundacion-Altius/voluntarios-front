/**
 * Floor / waiter mesa card surfaces by tone.
 * Light theme keeps the warm gold / lilac tiles; dark theme uses deep surfaces
 * so title, hint and price (text-foreground) stay readable.
 */

import type { FloorTone } from './floorStatus';

export const FLOOR_TONE_CLASS: Record<FloorTone, string> = {
  libre:
    'border-dashed border-muted-foreground/45 bg-card text-card-foreground dark:border-muted-foreground/55 dark:bg-[#1c1e28]',
  pedido:
    'border-primary bg-primary/10 text-foreground dark:border-primary/80 dark:bg-primary/20',
  cocina:
    'border-primary bg-[#ecebf8] text-foreground dark:border-[#9fa2ff]/60 dark:bg-[#25273a]',
  listo:
    'border-[#a87b22] bg-gradient-to-br from-[#fff8e8] to-[#ffe8b8] text-[#1a1408] shadow-[0_0_0_3px_rgba(168,123,34,0.2)] dark:border-[#e2bd7a] dark:from-[#3a3018] dark:to-[#2a2210] dark:text-[#f4f0e4] dark:shadow-[0_0_0_3px_rgba(226,189,122,0.28)]',
};

/** Status hint colour on the card (Libre / Pedido / Listo…). */
export const FLOOR_TONE_HINT: Record<FloorTone, string> = {
  libre: 'text-muted-foreground dark:text-[#a7abc0]',
  pedido: 'text-primary dark:text-[#b8bcff]',
  cocina: 'text-primary dark:text-[#b8bcff]',
  listo: 'text-[#a87b22] dark:text-[#e2bd7a]',
};

/** Title + price on the card — force contrast on bright listo (light) and dark tiles. */
export const FLOOR_TONE_TITLE: Record<FloorTone, string> = {
  libre: 'text-foreground',
  pedido: 'text-foreground',
  cocina: 'text-foreground dark:text-[#f4f3ef]',
  listo: 'text-[#1a1408] dark:text-[#f4f0e4]',
};

/** Line status pills inside the waiter sheet (dark-safe). */
export const LINE_STATUS_PILL: Record<string, string> = {
  borrador: 'bg-muted text-muted-foreground dark:bg-[#2a2d3a] dark:text-[#c5c9db]',
  pedido: 'bg-[#e8eefc] text-primary dark:bg-[#2a3150] dark:text-[#b8bcff]',
  en_preparacion: 'bg-[#efe8ff] text-[#5b3aa8] dark:bg-[#322848] dark:text-[#d2c4ff]',
  listo: 'bg-[#fff1cc] text-[#a87b22] dark:bg-[#3a3018] dark:text-[#e2bd7a]',
  servido: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  anulado: 'bg-rose-100 text-rose-800 dark:bg-[#3a1820] dark:text-[#ff8aa0]',
};
