import { isComanderoTenantHost } from './comanderoTenant';

describe('isComanderoTenantHost', () => {
  it('is true only for Fundación Altius host', () => {
    expect(isComanderoTenantHost('fundacionaltius.localhost:3000')).toBe(true);
    expect(isComanderoTenantHost('fundacionaltius.klaruk.com')).toBe(true);
  });

  it('is false for Impact Social Cup and bare localhost', () => {
    expect(isComanderoTenantHost('impactsocialcup.localhost:3000')).toBe(false);
    expect(isComanderoTenantHost('localhost:3000')).toBe(false);
  });
});
