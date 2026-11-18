import { expect, test } from '@playwright/test';
import { loginAsBrowserOnHost } from './helpers';

/**
 * ShiftCitizen · Al alza shells (Paso 2 course draft + Paso 3 D48 survey).
 * Browser-only: admin UI on shiftcitizen.localhost must list seeded rows.
 */
const base = new URL(process.env.NEXTAUTH_URL || 'http://localhost:3000');
const SC_ORIGIN = `${base.protocol}//shiftcitizen.localhost:${base.port || '80'}`;
const ADMIN = { email: 'admin@shiftcitizen.org', password: 'admin123' };

test.describe('ShiftCitizen Al alza shells', () => {
  test('admin cursos lists Al alza as draft', async ({ page }) => {
    await loginAsBrowserOnHost(page, SC_ORIGIN, ADMIN.email, ADMIN.password);
    await page.goto(`${SC_ORIGIN}/es/admin/cursos`, { waitUntil: 'domcontentloaded' });

    const row = page.getByRole('row').filter({ hasText: 'Al alza' });
    await expect(row).toBeVisible({ timeout: 15000 });
    await expect(row.getByText(/borrador|draft/i)).toBeVisible();
  });

  test('admin encuestas lists D48 entry survey', async ({ page }) => {
    await loginAsBrowserOnHost(page, SC_ORIGIN, ADMIN.email, ADMIN.password);
    await page.goto(`${SC_ORIGIN}/es/admin/encuestas`, { waitUntil: 'domcontentloaded' });

    await expect(page.getByText('Al alza — encuesta de entrada')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Al alza').first()).toBeVisible();
  });
});
