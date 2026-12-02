import { staffLandingPath } from './staffLanding';

describe('staffLandingPath', () => {
  it('routes roles to least-privilege landings', () => {
    expect(staffLandingPath('admin')).toBe('/admin/dashboard');
    expect(staffLandingPath('teacher')).toBe('/admin/cursos');
    expect(staffLandingPath('nave')).toBe('/admin/contratos');
    expect(staffLandingPath('general')).toBe('/portal');
  });
});
