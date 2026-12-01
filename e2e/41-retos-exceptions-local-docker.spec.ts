import { expect, type Page, test } from '@playwright/test';
import { loginAsBrowserOnHost } from './helpers';

/**
 * Retos comunitarios — exception courses (E1–E4).
 * Project: `local:docker`. Same BFF-via-tenant-host rule as 40-*.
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

async function apiGet(page: Page, origin: string, path: string) {
  return page.request.get(`${origin}${path}`);
}

test.describe('retos comunitarios exception course', () => {
  test.describe.configure({ mode: 'serial', timeout: 180000 });

  test('E3: Altius tenant gets 403 on retos API (flag/allowlist)', async ({ page }) => {
    await page.goto(`${ALTIUS_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ALTIUS_ORIGIN, ALTIUS_ADMIN.email, ALTIUS_ADMIN.password);
    const res = await apiGet(page, ALTIUS_ORIGIN, '/api/retos-comunitarios/retos');
    expect(res.status()).toBe(403);
  });

  test('E1: ISC general cannot evaluate or open survey', async ({ page }) => {
    await page.goto(`${ISC_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ISC_ORIGIN, ISC_ADMIN.email, ISC_ADMIN.password);
    const seed = await apiPost(page, ISC_ORIGIN, '/api/retos-comunitarios/seed-demo', {});
    expect(seed.ok(), `seed ${seed.status()} ${await seed.text()}`).toBeTruthy();
    const seeded = (await seed.json()) as { solucion_id: string };

    await page.goto(`${ISC_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ISC_ORIGIN, ISC_GENERAL.email, ISC_GENERAL.password);

    const evaluate = await apiPost(
      page,
      ISC_ORIGIN,
      `/api/retos-comunitarios/soluciones/${seeded.solucion_id}/evaluate`,
      {},
    );
    expect([401, 403]).toContain(evaluate.status());

    const survey = await apiPost(
      page,
      ISC_ORIGIN,
      `/api/retos-comunitarios/soluciones/${seeded.solucion_id}/link-survey`,
      {},
    );
    expect([401, 403]).toContain(survey.status());
  });

  test('E2: under threshold keeps voz_pueblo pending', async ({ page }) => {
    await page.goto(`${ISC_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ISC_ORIGIN, ISC_ADMIN.email, ISC_ADMIN.password);
    const seed = await apiPost(page, ISC_ORIGIN, '/api/retos-comunitarios/seed-demo', {});
    expect(seed.ok(), `seed ${seed.status()} ${await seed.text()}`).toBeTruthy();
    const seeded = (await seed.json()) as { solucion_id: string };

    const linked = await apiPost(
      page,
      ISC_ORIGIN,
      `/api/retos-comunitarios/soluciones/${seeded.solucion_id}/link-survey`,
      {},
    );
    expect(linked.ok()).toBeTruthy();
    const body = (await linked.json()) as { survey_id: string; question_id: number };

    for (const rating of [5, 4]) {
      await apiPost(page, ISC_ORIGIN, `/api/retos-comunitarios/public/surveys/${body.survey_id}/respond`, {
        rating,
        question_id: body.question_id,
      });
    }

    const ev = await apiPost(
      page,
      ISC_ORIGIN,
      `/api/retos-comunitarios/soluciones/${seeded.solucion_id}/evaluate`,
      {},
    );
    expect(ev.ok()).toBeTruthy();
    const evaluation = (await ev.json()) as { voz_pueblo_pending: boolean; total: number | null; id: string };
    expect(evaluation.voz_pueblo_pending).toBe(true);
    expect(evaluation.total).toBeNull();

    const accept = await apiPost(
      page,
      ISC_ORIGIN,
      `/api/retos-comunitarios/evaluaciones/${evaluation.id}/accept`,
      {},
    );
    expect(accept.ok()).toBeFalsy();
  });

  test('E4: incomplete solución cannot be created', async ({ page }) => {
    await page.goto(`${ISC_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ISC_ORIGIN, ISC_ADMIN.email, ISC_ADMIN.password);
    const seed = await apiPost(page, ISC_ORIGIN, '/api/retos-comunitarios/seed-demo', {});
    expect(seed.ok()).toBeTruthy();

    const retos = await apiGet(page, ISC_ORIGIN, '/api/retos-comunitarios/retos');
    const list = (await retos.json()) as Array<{ id: string }>;
    const retoId = list[0]?.id;
    expect(retoId).toBeTruthy();

    const equipos = await apiGet(page, ISC_ORIGIN, `/api/retos-comunitarios/retos/${retoId}/equipos`);
    const eqs = (await equipos.json()) as Array<{ id: string }>;
    const equipoId = eqs[0]?.id;
    expect(equipoId).toBeTruthy();

    const bad = await apiPost(page, ISC_ORIGIN, '/api/retos-comunitarios/soluciones', {
      reto_id: retoId,
      equipo_id: equipoId,
      problema_abordado: '',
      descripcion: 'x',
      como_se_implementa: 'x',
      composicion_equipo: 'x',
      plan_proximo_paso: 'x',
      responsable: 'x',
    });
    expect(bad.status()).toBe(400);
  });
});
