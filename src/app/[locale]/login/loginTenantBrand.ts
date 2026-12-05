/** Fallback org label before / while `/api/tenants/resolve` returns the real name. */
export function orgNameForTenantSlug(slug: string | null | undefined): string {
  if (slug === 'impactsocialcup') return 'Impact Social Cup';
  if (slug === 'homelessentrepreneur') return 'Homeless Entrepreneur';
  if (slug === 'shiftcitizen') return 'ShiftCitizen';
  if (slug === 'fundacionaltius') return 'Fundación Altius';
  // Unknown / unresolved host: Klaruk platform brand — never flash Altius by default.
  if (!slug) return 'Klaruk';
  return slug;
}

/** Login logo path for a tenant slug. Null/unknown → Klaruk wordmark (not Altius). */
export function loginLogoForTenantSlug(slug: string | null | undefined): {
  src: string;
  width: number;
  height: number;
} {
  if (slug === 'shiftcitizen') {
    return { src: '/tenants/shiftcitizen/logo.svg', width: 320, height: 48 };
  }
  if (slug === 'impactsocialcup') {
    return { src: '/tenants/impactsocialcup/logo.png', width: 160, height: 160 };
  }
  if (slug === 'fundacionaltius') {
    return { src: '/logo.png', width: 400, height: 100 };
  }
  return { src: '/klaruk/wordmark.svg', width: 280, height: 48 };
}

export async function fetchTenantOrgName(slug: string): Promise<string | null> {
  try {
    const res = await fetch(`/api/tenants/resolve?slug=${encodeURIComponent(slug)}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { tenant?: { name?: string } };
    return body.tenant?.name?.trim() || null;
  } catch {
    return null;
  }
}
