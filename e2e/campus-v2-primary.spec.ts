import { expect, type Page, test } from '@playwright/test';
import { loginAsBrowserOnHost } from './helpers';

/**
 * Impact Campus Retos Comunitarios V2 — primary course.
 * Project: `local:docker`. BFF via impactsocialcup.localhost:3000 (same rule as 40-*).
 */

const ISC_ORIGIN = 'http://impactsocialcup.localhost:3000';
const ADMIN = { email: 'admin@impactsocialcup.org', password: 'admin123' };

async function csrf(page: Page): Promise<string> {
  const cookies = await page.context().cookies(ISC_ORIGIN);
  const value = cookies.find((c) => c.name === 'csrf_token')?.value;
  if (!value) throw new Error('csrf_token missing after ISC login');
  return value;
}

async function apiPost(page: Page, path: string, data: unknown = {}) {
  return page.request.post(`${ISC_ORIGIN}${path}`, {
    data,
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': await csrf(page),
    },
  });
}

async function apiGet(page: Page, path: string) {
  return page.request.get(`${ISC_ORIGIN}${path}`);
}

async function apiPatch(page: Page, path: string, data: unknown = {}) {
  return page.request.patch(`${ISC_ORIGIN}${path}`, {
    data,
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': await csrf(page),
    },
  });
}

test.describe('Campus V2 primary course', () => {
  test.describe.configure({ mode: 'serial', timeout: 180000 });

  test('role → create reto with project → detail link → project phases + courses CTA', async ({ page }) => {
    await page.goto(`${ISC_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ISC_ORIGIN, ADMIN.email, ADMIN.password);

    const seed = await apiPost(page, '/api/retos-comunitarios/seed-demo', {});
    expect(seed.ok(), `seed ${seed.status()} ${await seed.text()}`).toBeTruthy();

    const rolePatch = await apiPatch(page, '/api/users/me/campus-role', {
      campus_change_role: 'mobilizer',
    });
    expect(rolePatch.ok(), `campus-role ${rolePatch.status()} ${await rolePatch.text()}`).toBeTruthy();
    const roleBody = (await rolePatch.json()) as { campus_change_role: string; label: string };
    expect(roleBody.campus_change_role).toBe('mobilizer');
    expect(roleBody.label).toBe('Movilizador');

    const roleGet = await apiGet(page, '/api/users/me/campus-role');
    expect(roleGet.ok()).toBeTruthy();
    expect(((await roleGet.json()) as { campus_change_role: string }).campus_change_role).toBe('mobilizer');

    const create = await apiPost(page, '/api/retos-comunitarios/retos', {
      titulo: 'Campus V2 e2e reto',
      descripcion: 'Reto creado en primary course V2 para enlace a proyecto.',
      origen_comunitario: true,
    });
    expect(create.ok(), `create reto ${create.status()} ${await create.text()}`).toBeTruthy();
    const reto = (await create.json()) as { id: string; project_id: string | null };
    expect(reto.id).toBeTruthy();
    expect(reto.project_id, 'day-one project_id').toBeTruthy();

    await page.goto(`${ISC_ORIGIN}/es/retos/${reto.id}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: /Campus V2 e2e reto/i })).toBeVisible({
      timeout: 20000,
    });
    await expect(page.getByRole('link', { name: /Abrir proyecto del Campus/i })).toBeVisible({
      timeout: 15000,
    });

    await page.goto(`${ISC_ORIGIN}/es/portal/proyectos/${reto.project_id}`, { waitUntil: 'load' });
    await expect(page.getByText(/Fases del proyecto \(Campus\)/i)).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(/Cursos obligatorios antes de orquestar/i)).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(/Design Thinking para emprendedores de impacto/i)).toBeVisible();
    await expect(page.getByText(/Cambio social: movilizar, innovar o coordinar/i)).toBeVisible();
    await expect(page.getByText(/Agitador/i)).toHaveCount(0);
  });
});
