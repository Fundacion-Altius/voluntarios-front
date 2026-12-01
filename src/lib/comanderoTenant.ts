import { parseTenantSlugFromHost } from '@/lib/tenantHost';

/** Comandero is Altius-only (tenant flag + product scope). */
export const COMANDERO_TENANT_SLUG = 'fundacionaltius';

export function isComanderoTenantHost(host?: string | null): boolean {
  const resolved =
    host ?? (typeof window !== 'undefined' ? window.location.host : null);
  return parseTenantSlugFromHost(resolved).slug === COMANDERO_TENANT_SLUG;
}
