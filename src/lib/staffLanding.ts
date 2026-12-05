/** Default post-login /admin landing by Klaruk role. */
export function staffLandingPath(role: string | null | undefined): string {
  switch (role) {
    case 'general':
      return '/portal';
    case 'teacher':
      return '/admin/cursos';
    case 'nave':
      return '/admin/contratos';
    case 'admin':
      return '/admin/dashboard';
    default:
      return '/admin/dashboard';
  }
}
