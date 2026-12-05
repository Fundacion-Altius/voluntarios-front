import { expect, type Page, type Route, test } from '@playwright/test';
import { loginAsBrowser } from './helpers';

// kl-e-021 task 8.5 (V-01, V-02, V-07, V-10, V-12). Browser flows over a logged-in admin.
// The guiafc source and grant data are stubbed at the network edge so the run is deterministic.
const ADMIN = { email: 'admin@fundacionaltius.org', password: 'admin123' };
const GRANT_ID = 'g-awarded';

function json(route: Route, body: unknown, status = 200) {
  const origin = route.request().headers().origin ?? 'http://localhost:3000';
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
    headers: { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' },
  });
}

const opportunity = {
  id: 'o1', name: 'Acción comunitaria Madrid', funding_body: 'Comunidad de Madrid', type: 'public',
  sector_tags: 'social', amount_min: 1000, amount_max: 5000, deadline: '2027-01-20', scope: 'Autonómico',
  eligibility_criteria: null, application_url: null, description: null, last_updated: '', created_at: '',
};

const grant = {
  id: GRANT_ID, name: 'Subvención concedida', funding_body: 'Ministerio', type: 'public', amount: 10000,
  status: 'awarded', created_at: '', updated_at: '',
};

async function stubFunds(page: Page, syncWarning?: string) {
  await page.route('**/api/fund-opportunities/sync/status', (r) =>
    json(r, { enabled: true, lastRunAt: '2026-12-01T09:10:00Z', lastResult: null }));
  await page.route('**/api/fund-opportunities/sync', (r) =>
    json(r, { imported: 0, skipped: 2, expired: 0, ...(syncWarning ? { warning: syncWarning } : {}) }));
  await page.route(/\/api\/fund-opportunities\?.*/, (r) => json(r, [opportunity]));
}

async function stubGrant(page: Page) {
  const state = { completed: false, leadDaysPut: null as number[] | null };
  await page.route(`**/api/grants/${GRANT_ID}`, (r) => json(r, { success: true, data: grant }));
  await page.route(`**/api/grants/${GRANT_ID}/history`, (r) => json(r, { success: true, data: [] }));
  await page.route(`**/api/grants/${GRANT_ID}/documents`, (r) => json(r, { success: true, data: [] }));
  await page.route(`**/api/grants/${GRANT_ID}/expenses`, (r) =>
    json(r, { success: true, data: { expenses: [], total_spent: 0, remaining: 10000 } }));
  await page.route(`**/api/grants/${GRANT_ID}/justification/status`, (r) =>
    json(r, { success: true, data: { is_ready: true, missing_documents: [], completed_documents: [] } }));
  await page.route(`**/api/grants/${GRANT_ID}/requirements`, (r) =>
    json(r, {
      success: true,
      data: {
        requirements: [{ id: 'r1', grant_id: GRANT_ID, title: 'Memoria', required: true, completed: state.completed, file_name: state.completed ? 'cert.pdf' : undefined, created_at: '', updated_at: '' }],
        completion: { total: 1, completed: state.completed ? 1 : 0, required_total: 1, required_completed: state.completed ? 1 : 0, percent: state.completed ? 100 : 0, ready_to_submit: state.completed },
      },
    }));
  await page.route(`**/api/grants/${GRANT_ID}/requirements/r1`, (r) => {
    state.completed = true;
    return json(r, { success: true, data: { id: 'r1' } });
  });
  await page.route(`**/api/grants/${GRANT_ID}/justification/export**`, (r) => {
    const origin = r.request().headers().origin ?? 'http://localhost:3000';
    const isPdf = r.request().url().includes('format=pdf');
    return r.fulfill({
      status: 200,
      contentType: isPdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      body: Buffer.from('doc'),
      headers: { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' },
    });
  });
  await page.route('**/api/automation/grant-reminder-settings', (r) => {
    if (r.request().method() === 'PUT') state.leadDaysPut = JSON.parse(r.request().postData() ?? '{}').leadDays;
    return json(r, { leadDays: state.leadDaysPut ?? [30, 14] });
  });
  return state;
}

test.describe('Grant management (kl-e-021)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsBrowser(page, ADMIN.email, ADMIN.password);
  });

  test('V-01 lists vigentes calls with Solicitar', async ({ page }) => {
    await stubFunds(page);
    await page.goto('/es/admin/fondos');
    await expect(page.getByText('Acción comunitaria Madrid')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Solicitar', exact: true })).toBeVisible();
  });

  test('V-02 sync shows the source warning and keeps the list', async ({ page }) => {
    await stubFunds(page, 'fuente no disponible');
    await page.goto('/es/admin/fondos');
    await page.getByRole('button', { name: 'Sincronizar convocatorias' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Aviso de sincronización' })).toContainText('fuente no disponible');
    await expect(page.getByText('Acción comunitaria Madrid')).toBeVisible();
  });

  test('V-07 marking a requirement raises the percent', async ({ page }) => {
    await stubGrant(page);
    await page.goto(`/es/admin/grants/${GRANT_ID}`);
    await page.getByRole('tab', { name: 'Requisitos' }).click();
    await expect(page.getByTestId('requirements-percent')).toHaveText('0%');
    await page.getByRole('checkbox', { name: /Memoria/ }).click();
    await expect(page.getByTestId('requirements-percent')).toHaveText('100%');
  });

  test('V-10 exports PDF and DOCX when awarded', async ({ page }) => {
    await stubGrant(page);
    await page.goto(`/es/admin/grants/${GRANT_ID}`);
    await page.getByRole('tab', { name: 'Justificación' }).click();
    for (const [name, ext] of [[/PDF/, 'pdf'], [/DOCX/, 'docx']] as const) {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name }).click(),
      ]);
      expect(download.suggestedFilename()).toMatch(new RegExp(`\\.${ext}$`));
    }
  });

  test('V-12 grant Avisos tab is read-only; days are saved on the alerts page', async ({ page }) => {
    const state = await stubGrant(page);
    await page.route('**/api/fund-opportunities/alerts/**', (r) => json(r, r.request().url().includes('pending') ? [] : null));
    await page.goto(`/es/admin/grants/${GRANT_ID}`);
    await page.getByRole('tab', { name: 'Avisos' }).click();
    await expect(page.getByTestId('grant-lead-days')).toContainText('30');
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await page.getByRole('link', { name: 'Editar en ajustes de avisos' }).click();
    await page.waitForURL(/\/admin\/fondos\/alertas/);
    await page.locator('#grant-reminder-lead-days').fill('21, 7');
    await page.getByRole('button', { name: 'Guardar días de aviso' }).click();
    await expect(page.getByText('Días de aviso guardados')).toBeVisible();
    expect(state.leadDaysPut).toEqual([21, 7]);
  });
});
