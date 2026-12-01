export interface RetosNavItem {
  href: string;
  labelKey: string;
}

/** Nav entry for the retos module (labelKey resolves in the `retos` next-intl namespace). */
export function getRetosNavItem(): RetosNavItem {
  return { href: '/retos', labelKey: 'nav.retos' };
}

/** Module is gated by ADR-014; only show nav when status endpoint reports enabled. */
export function shouldShowRetosNav(enabled: boolean): boolean {
  return enabled === true;
}

/** In-module links used by retos pages (all hrefs are locale-agnostic). */
export const RETOS_SECTION_LINKS: RetosNavItem[] = [
  { href: '/retos', labelKey: 'nav.listado' },
  { href: '/retos/dashboard', labelKey: 'nav.dashboard' },
];
