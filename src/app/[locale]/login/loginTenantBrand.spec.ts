import { orgNameForTenantSlug } from './loginTenantBrand';

describe('orgNameForTenantSlug', () => {
  it('maps Impact Social Cup, ShiftCitizen, and defaults to Fundación Altius', () => {
    expect(orgNameForTenantSlug('impactsocialcup')).toBe('Impact Social Cup');
    expect(orgNameForTenantSlug('shiftcitizen')).toBe('ShiftCitizen');
    expect(orgNameForTenantSlug('fundacionaltius')).toBe('Fundación Altius');
    expect(orgNameForTenantSlug(null)).toBe('Fundación Altius');
    expect(orgNameForTenantSlug(undefined)).toBe('Fundación Altius');
    expect(orgNameForTenantSlug('acme-ngo')).toBe('acme-ngo');
  });
});
