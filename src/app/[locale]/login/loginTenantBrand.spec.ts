import { loginLogoForTenantSlug, orgNameForTenantSlug } from './loginTenantBrand';

describe('orgNameForTenantSlug', () => {
  it('maps known tenants; unresolved host falls back to Klaruk (not Altius)', () => {
    expect(orgNameForTenantSlug('impactsocialcup')).toBe('Impact Social Cup');
    expect(orgNameForTenantSlug('shiftcitizen')).toBe('ShiftCitizen');
    expect(orgNameForTenantSlug('fundacionaltius')).toBe('Fundación Altius');
    expect(orgNameForTenantSlug(null)).toBe('Klaruk');
    expect(orgNameForTenantSlug(undefined)).toBe('Klaruk');
    expect(orgNameForTenantSlug('acme-ngo')).toBe('acme-ngo');
  });
});

describe('loginLogoForTenantSlug', () => {
  it('uses tenant marks and Klaruk wordmark as default (never Altius for null)', () => {
    expect(loginLogoForTenantSlug('shiftcitizen').src).toContain('shiftcitizen');
    expect(loginLogoForTenantSlug('fundacionaltius').src).toBe('/logo.png');
    expect(loginLogoForTenantSlug(null).src).toBe('/klaruk/wordmark.svg');
    expect(loginLogoForTenantSlug(undefined).src).toBe('/klaruk/wordmark.svg');
    expect(loginLogoForTenantSlug(null).src).not.toBe('/logo.png');
  });
});
