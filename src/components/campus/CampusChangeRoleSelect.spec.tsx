import { campusRoleLabel, type CampusRole } from './CampusChangeRoleSelect';

describe('campusRoleLabel', () => {
  const t = (key: string) => {
    const map: Record<string, string> = {
      'roles.mobilizer': 'Movilizador',
      'roles.innovator': 'Innovador',
      'roles.orchestrator': 'Orquestador',
    };
    return map[key] ?? key;
  };

  it('labels mobilizer as Movilizador, never Agitador', () => {
    expect(campusRoleLabel('mobilizer' as CampusRole, t)).toBe('Movilizador');
    expect(campusRoleLabel('mobilizer' as CampusRole, t)).not.toContain('Agit');
  });
});
