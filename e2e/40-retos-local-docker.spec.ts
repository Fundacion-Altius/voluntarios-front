import { expect, type Page, test } from '@playwright/test';
import { loginAsBrowserOnHost } from './helpers';

/**
 * Retos comunitarios — primary course (Impact Social Cup).
 *
 * Project: `local:docker`.
 * All traffic goes through the Next BFF on impactsocialcup.localhost:3000 so
 * Chromium's `--host-resolver-rules` maps the tenant host to 127.0.0.1 and the
 * proxy sets X-Forwarded-Host for the backend. Do NOT call :3001 via the Node
 * request fixture with `*.localhost` — that resolves to ::1 and misses an
 * IPv4-only API (silent connection failures / wrong tenant).
 *
 * Prerequisites: back `pnpm local:docker` (ISC users seeded), front `pnpm run dev`.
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

test.describe('retos comunitarios primary course', () => {
  test.describe.configure({ mode: 'serial', timeout: 180000 });

  test('admin ISC: seed → listado → detalle → survey≥3 → evaluate → accept → compromiso → dashboard', async ({
    page,
  }) => {
    await page.goto(`${ISC_ORIGIN}/es/login`, { waitUntil: 'load' });
    await loginAsBrowserOnHost(page, ISC_ORIGIN, ADMIN.email, ADMIN.password);

    // Prove we are on ISC, not Altius default
    const status = await apiGet(page, '/api/retos-comunitarios/status');
    expect(status.ok(), `status ${status.status()} ${await status.text()}`).toBeTruthy();
    // Before seed, flag may be false; seed-demo turns it on for ISC only
    const seedRes = await apiPost(page, '/api/retos-comunitarios/seed-demo', {});
    expect(seedRes.ok(), `seed-demo ${seedRes.status()} ${await seedRes.text()}`).toBeTruthy();
    const seeded = (await seedRes.json()) as { reto_id: string; solucion_id: string; enabled: boolean };
    expect(seeded.enabled).toBe(true);
    expect(seeded.reto_id && seeded.solucion_id).toBeTruthy();

    const after = await apiGet(page, '/api/retos-comunitarios/status');
    expect((await after.json()).enabled).toBe(true);

    const linked = await apiPost(page, `/api/retos-comunitarios/soluciones/${seeded.solucion_id}/link-survey`, {});
    expect(linked.ok(), `link-survey ${linked.status()} ${await linked.text()}`).toBeTruthy();
    const survey = (await linked.json()) as { survey_id: string; question_id: number };

    for (const rating of [5, 4, 4]) {
      const r = await apiPost(page, `/api/retos-comunitarios/public/surveys/${survey.survey_id}/respond`, {
        rating,
        question_id: survey.question_id,
      });
      expect(r.ok(), `pueblo respond ${r.status()} ${await r.text()}`).toBeTruthy();
    }

    const ev = await apiPost(page, `/api/retos-comunitarios/soluciones/${seeded.solucion_id}/evaluate`, {});
    expect(ev.ok(), `evaluate ${ev.status()} ${await ev.text()}`).toBeTruthy();
    const evaluation = (await ev.json()) as { id: string; voz_pueblo_pending: boolean; total: number | null };
    expect(evaluation.voz_pueblo_pending).toBe(false);
    expect(evaluation.total).not.toBeNull();

    const accept = await apiPost(page, `/api/retos-comunitarios/evaluaciones/${evaluation.id}/accept`, {});
    expect(accept.ok(), `accept ${accept.status()} ${await accept.text()}`).toBeTruthy();

    const compromiso = await apiPost(page, '/api/retos-comunitarios/compromisos', {
      solucion_id: seeded.solucion_id,
      responsable_entidad: 'Ayuntamiento Cabrales',
      contacto: 'alcalde@cabrales.es',
      fecha_compromiso: '2026-12-01',
    });
    expect(compromiso.ok(), `compromiso ${compromiso.status()} ${await compromiso.text()}`).toBeTruthy();

    await page.goto(`${ISC_ORIGIN}/es/retos`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Retos comunitarios' })).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(/Fuente en la plaza/i).first()).toBeVisible({ timeout: 15000 });

    await page.goto(`${ISC_ORIGIN}/es/retos/${seeded.reto_id}`, { waitUntil: 'load' });
    // Prove API seeded the equipo before asserting UI (avoids race on slow BFF/hydration).
    const equiposRes = await apiGet(page, `/api/retos-comunitarios/retos/${seeded.reto_id}/equipos`);
    expect(equiposRes.ok()).toBeTruthy();
    const equipos = (await equiposRes.json()) as Array<{ nombre: string }>;
    expect(equipos.some((e) => /Equipo Mixto Demo/i.test(e.nombre))).toBe(true);
    await expect(page.getByRole('heading', { name: /Fuente en la plaza/i })).toBeVisible({
      timeout: 20000,
    });
    await expect(page.getByText(/Equipo Mixto Demo/i).first()).toBeVisible({ timeout: 20000 });

    await page.goto(`${ISC_ORIGIN}/es/retos/dashboard`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Seguimiento de retos' })).toBeVisible({ timeout: 20000 });
  });
});
