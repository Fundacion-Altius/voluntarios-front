import { expect, type Page, test } from '@playwright/test';
import { loginAsBrowserOnHost } from './helpers';

/**
 * Impact Campus Retos Comunitarios V2 — exception courses (E1, E2, E3, E5).
 * Project: `local:docker`.
 */

const ISC_ORIGIN = 'http://impactsocialcup.localhost:3000';
const ALTIUS_ORIGIN = 'http://fundacionaltius.localhost:3000';
const ISC_ADMIN = { email: 'admin@impactsocialcup.org', password: 'admin123' };
const ISC_GENERAL = { email: 'general@impactsocialcup.org', password: 'general123' };
const ALTIUS_ADMIN = { email: 'admin@fundacionaltius.org', password: 'admin123' };

async function csrf(page: Page, origin: string): Promise<string> {
  const cookies = await page.context().cookies(origin);
  const value = cookies.find((c) => c.name === 'csrf_token')?.value;
  if (!value) throw new Error(`csrf_token missing on ${origin}`);
  return value;
}

async function apiPost(page: Page, origin: string, path: string, data: unknown = {}) {
  return page.request.post(`${origin}${path}`, {
    data,
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': await csrf(page, origin),
    },
  });
}

async function apiPatch(page: Page, origin: string, path: string, data: unknown = {}) {
  return page.request.patch(`${origin}${path}`, {
    data,
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': await csrf(page, origin),
    },
  });
}

test.describe('Campus V2 exception courses', () => {
  test.describe.configure({ mode: 'serial', timeout: 180000 });

  test('E2: Altius tenant cannot use Campus retos API', async ({ page }) => {
    await page.goto(`${ALTIUS_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ALTIUS_ORIGIN, ALTIUS_ADMIN.email, ALTIUS_ADMIN.password);
    const res = await page.request.get(`${ALTIUS_ORIGIN}/api/retos-comunitarios/retos`);
    expect(res.status()).toBe(403);
  });

  test('E1: Execute phase blocked without mandatory courses', async ({ page }) => {
    await page.goto(`${ISC_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ISC_ORIGIN, ISC_ADMIN.email, ISC_ADMIN.password);

    const seed = await apiPost(page, ISC_ORIGIN, '/api/retos-comunitarios/seed-demo', {});
    expect(seed.ok(), `seed ${seed.status()} ${await seed.text()}`).toBeTruthy();

    const create = await apiPost(page, ISC_ORIGIN, '/api/retos-comunitarios/retos', {
      titulo: 'Campus V2 gate reto',
      descripcion: 'Para probar bloqueo Execute sin cursos.',
    });
    expect(create.ok(), `create ${create.status()} ${await create.text()}`).toBeTruthy();
    const reto = (await create.json()) as { id: string; project_id: string };
    expect(reto.project_id).toBeTruthy();

    // Move planning → initiate/make_plan path: first advance may go initiate→make_plan
    // or planning→… depending on create-project default status.
    const toMakePlan = await apiPatch(page, ISC_ORIGIN, `/api/community/projects/${reto.project_id}/campus-phase`, {
      to: 'make_plan',
    });
    // Accept either success (from initiate) or 400 if already wrong step — then force status via next advances.
    if (!toMakePlan.ok()) {
      // Try sequential advances from whatever status we have
      await apiPatch(page, ISC_ORIGIN, `/api/community/projects/${reto.project_id}/campus-phase`, {});
    }

    // Ensure we are on make_plan before execute attempt
    const ensurePlan = await apiPatch(page, ISC_ORIGIN, `/api/community/projects/${reto.project_id}/campus-phase`, {
      to: 'make_plan',
    });
    // If already make_plan, invalid transition is fine; if initiate, this succeeds.
    void ensurePlan;

    const execute = await apiPatch(page, ISC_ORIGIN, `/api/community/projects/${reto.project_id}/campus-phase`, {
      to: 'execute',
    });
    expect(execute.status(), await execute.text()).toBe(409);
    const body = (await execute.json()) as { error?: string };
    expect(body.error || '').toMatch(/courses required|Design Thinking|Cambio social/i);
  });

  test('E3: general can edit own campus role; label stays Movilizador', async ({ page }) => {
    await page.goto(`${ISC_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ISC_ORIGIN, ISC_GENERAL.email, ISC_GENERAL.password);

    const patch = await apiPatch(page, ISC_ORIGIN, '/api/users/me/campus-role', {
      campus_change_role: 'innovator',
    });
    expect(patch.ok(), `patch innovator ${patch.status()} ${await patch.text()}`).toBeTruthy();

    const toMobilizer = await apiPatch(page, ISC_ORIGIN, '/api/users/me/campus-role', {
      campus_change_role: 'mobilizer',
    });
    expect(toMobilizer.ok(), `patch mobilizer ${toMobilizer.status()} ${await toMobilizer.text()}`).toBeTruthy();
    const body = (await toMobilizer.json()) as { campus_change_role: string; label: string };
    expect(body.campus_change_role).toBe('mobilizer');
    expect(body.label).toBe('Movilizador');
    expect(JSON.stringify(body)).not.toMatch(/Agitador/i);
  });

  test('E5: campus-role rejects agitator slug', async ({ page }) => {
    await page.goto(`${ISC_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ISC_ORIGIN, ISC_ADMIN.email, ISC_ADMIN.password);
    const bad = await apiPatch(page, ISC_ORIGIN, '/api/users/me/campus-role', {
      campus_change_role: 'agitator',
    });
    expect(bad.status()).toBe(400);
  });
});
