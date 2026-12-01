/** Fallback org label before / while `/api/tenants/resolve` returns the real name. */
export function orgNameForTenantSlug(slug: string | null | undefined): string {
  if (slug === 'impactsocialcup') return 'Impact Social Cup';
  if (slug === 'homelessentrepreneur') return 'Homeless Entrepreneur';
  if (slug === 'shiftcitizen') return 'ShiftCitizen';
  if (!slug || slug === 'fundacionaltius') return 'Fundación Altius';
  return slug;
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
