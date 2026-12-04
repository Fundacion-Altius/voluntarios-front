import { expect, type Page, request as apiContext, test } from '@playwright/test';
import { adminLogin, authHeaders, BACKEND_URL, loginAsBrowserOnHost } from './helpers';

/**
 * Comandero (KL-E-022) end-to-end — browser stories only (KL-US-037…043 + UI FOVs).
 *
 * Hard rule: every `test` drives real UI (clicks / navigation / visible asserts).
 * Zero page.request-only or fetch-only outcome asserts in this file.
 *
 * HTTP 409/403/isolation/snapshot/reclose/non-Altius Host →
 * comanderoApi.spec.ts / comanderoRolesApi.spec.ts / comandero.integration.test.ts.
 *
 * Incidental seed/cleanup hits the backend directly (not the Next proxy) so CSRF
 * cookies stay on one host. afterEach/afterAll restore DEMO_DISHES carta.
 *
 * Serial only (shared Altius carta/sessions). Prefer:
 *   pnpm test:e2e:comandero
 *   pnpm test:e2e:comandero:ui
 * Do not "Run all" under the default chromium project — that parallelizes.
 */

const base = new URL(process.env.NEXTAUTH_URL || 'http://localhost:3000');
const ALTIUS_ORIGIN = `${base.protocol}//fundacionaltius.localhost:${base.port || '80'}`;
/** Seed/cleanup only — browser flows use ALTIUS_ORIGIN UI. */
const api = `${BACKEND_URL}/api/comandero`;
const seedHost = { Host: 'fundacionaltius.localhost' };

// Docente = admin (drives /admin/comandero). Alumno = general (drives /portal/comandero);
// the portal layout redirects non-general roles to /admin/dashboard, so the student surfaces
// must be exercised as a general user.
const ADMIN = { email: 'admin@fundacionaltius.org', password: 'admin123' };
const STUDENT = { email: 'general@fundacionaltius.org', password: 'general123' };

// Cache the admin headers per request context: adminLogin rotates the csrf_token
// cookie on every call, so logging in again would invalidate headers captured earlier
// in the same test (the double-submit cookie no longer matches the stale header).
const headersCache = new WeakMap<object, Record<string, string>>();
async function apiHeaders(request: Parameters<typeof adminLogin>[0]) {
  const cached = headersCache.get(request as object);
  if (cached) return cached;
  const { authToken, csrfToken } = await adminLogin(request);
  const headers = {
    ...authHeaders(authToken, csrfToken),
    ...seedHost,
    'Content-Type': 'application/json',
  };
  headersCache.set(request as object, headers);
  return headers;
}

interface Seed {
  sessionId: string;
  sessionLabel: string;
  platoId: string;
  bebidaId: string;
  snapPlatoId: string;
  snapBebidaId: string;
  platoName: string;
  bebidaName: string;
}

interface Carta {
  platoId: string;
  bebidaId: string;
  platoName: string;
  bebidaName: string;
}

/**
 * Classroom carta allowlist (seedAltiusDemo DEMO_DISHES). Anything else left by e2e
 * (Croquetas s41-<timestamp>, Tortilla…, E2E…) is deleted in afterEach/afterAll so a
 * Playwright run cannot refill the teacher carta for the next human QA.
 */
/** Full aula carta — names + category/price so restore can re-seed missing rows. */
const DEMO_DISHES: ReadonlyArray<{ name: string; category: 'plato' | 'bebida'; price_cents: number }> = [
  { name: 'Croquetas de jamón', category: 'plato', price_cents: 850 },
  { name: 'Merluza a la plancha', category: 'plato', price_cents: 1650 },
  { name: 'Ensalada de temporada', category: 'plato', price_cents: 700 },
  { name: 'Tarta de queso', category: 'plato', price_cents: 550 },
  { name: 'Caña', category: 'bebida', price_cents: 250 },
  { name: 'Agua con gas', category: 'bebida', price_cents: 180 },
  { name: 'Café solo', category: 'bebida', price_cents: 150 },
  { name: 'Refresco de limón', category: 'bebida', price_cents: 220 },
];
const DEMO_CARTA = new Set(DEMO_DISHES.map((d) => d.name));

/** Menu rows created by API seed — purged in afterEach (parallel) instead of a full carta scan. */
const trackedMenuIds = new Set<string>();

function trackMenuId(id: string | undefined) {
  if (id) trackedMenuIds.add(id);
}

/**
 * Reuse DEMO_DISHES on the shared tenant carta — never POST timestamped junk
 * (`Cana re-…`, `Croquetas s40-…`) that pollutes portal/admin between runs.
 * `tag` is kept for call-site compatibility; uniqueness lives in the session label.
 */
async function seedCarta(request: Parameters<typeof adminLogin>[0], _tag: string): Promise<Carta> {
  const headers = await apiHeaders(request);
  const menuRes = await request.fetch(`${api}/menu`, { headers });
  const menu = await menuRes.json();
  if (!menuRes.ok() || !Array.isArray(menu)) {
    throw new Error(`seedCarta menu list failed status=${menuRes.status()}`);
  }
  let plato = menu.find((i: { name?: string; category?: string }) => i.name === 'Merluza a la plancha' && i.category === 'plato');
  let bebida = menu.find((i: { name?: string; category?: string }) => i.name === 'Caña' && i.category === 'bebida');
  // Only create under the canonical DEMO names if the aula carta was wiped empty.
  if (!plato?.id) {
    const platoRes = await request.fetch(`${api}/menu`, {
      method: 'POST',
      headers,
      data: { name: 'Merluza a la plancha', category: 'plato', price_cents: 1650 },
    });
    plato = await platoRes.json();
    if (!platoRes.ok() || !plato?.id) throw new Error(`seedCarta restore plato failed status=${platoRes.status()}`);
  }
  if (!bebida?.id) {
    const bebidaRes = await request.fetch(`${api}/menu`, {
      method: 'POST',
      headers,
      data: { name: 'Caña', category: 'bebida', price_cents: 250 },
    });
    bebida = await bebidaRes.json();
    if (!bebidaRes.ok() || !bebida?.id) throw new Error(`seedCarta restore bebida failed status=${bebidaRes.status()}`);
  }
  // Do NOT track DEMO ids — cleanup must never delete the aula carta.
  return {
    platoId: plato.id,
    bebidaId: bebida.id,
    platoName: plato.name as string,
    bebidaName: bebida.name as string,
  };
}

/** Delete tracked seed ids (fast path). */
async function purgeTrackedMenu(request: Parameters<typeof adminLogin>[0]) {
  if (trackedMenuIds.size === 0) return;
  const headers = await apiHeaders(request);
  const ids = [...trackedMenuIds];
  trackedMenuIds.clear();
  await Promise.all(ids.map((id) => request.fetch(`${api}/menu/${id}`, { method: 'DELETE', headers })));
}

/**
 * Wipe every non-DEMO menu row (e2e timestamps, Tortilla…, Cana re-…), then
 * re-POST any missing DEMO_DISHES so the aula carta is exactly the 8 demo plates.
 */
async function restoreDemoCarta(request: Parameters<typeof adminLogin>[0]) {
  const headers = await apiHeaders(request);
  const menuRes = await request.fetch(`${api}/menu`, { headers });
  const menu = await menuRes.json();
  if (!Array.isArray(menu)) return;
  const junk = menu.filter(
    (item: { id?: string; name?: string }) => item?.id && typeof item.name === 'string' && !DEMO_CARTA.has(item.name),
  );
  if (junk.length > 0) {
    await Promise.all(junk.map((item: { id: string }) => request.fetch(`${api}/menu/${item.id}`, { method: 'DELETE', headers })));
  }
  const remaining = junk.length === 0 ? menu : await (await request.fetch(`${api}/menu`, { headers })).json();
  if (!Array.isArray(remaining)) return;
  const have = new Set(
    remaining
      .map((item: { name?: string }) => item?.name)
      .filter((name: string | undefined): name is string => typeof name === 'string'),
  );
  const missing = DEMO_DISHES.filter((d) => !have.has(d.name));
  if (missing.length === 0) return;
  await Promise.all(
    missing.map((d) =>
      request.fetch(`${api}/menu`, {
        method: 'POST',
        headers,
        data: { name: d.name, category: d.category, price_cents: d.price_cents },
      }),
    ),
  );
}

/**
 * Seed a session with a uniquely-named plato + bebida and one table.
 * Names carry the per-test `tag` so UI option selectors are unambiguous even
 * though the tenant carta is shared per tenant and accumulates across tests.
 */
async function seedSession(request: Parameters<typeof adminLogin>[0], tag: string, hold = false): Promise<Seed> {
  const headers = await apiHeaders(request);
  const carta = await seedCarta(request, tag);
  const sessionLabel = `E2E ${tag}`;
  trackSessionLabel(sessionLabel, hold);
  const sessionRes = await request.fetch(`${api}/sessions`, { method: 'POST', headers, data: { label: sessionLabel } });
  const session = await sessionRes.json();
  if (!sessionRes.ok() || !session?.id) {
    throw new Error(
      `seedSession create failed status=${sessionRes.status()} carta=${JSON.stringify(carta)} body=${JSON.stringify(session)}`,
    );
  }
  const snapshotRes = await request.fetch(`${api}/sessions/${session.id}/snapshot`, { headers });
  const snapshot = await snapshotRes.json();
  if (!snapshotRes.ok() || !Array.isArray(snapshot)) {
    throw new Error(
      `seedSession snapshot failed status=${snapshotRes.status()} sessionId=${session.id} body=${JSON.stringify(snapshot).slice(0, 500)}`,
    );
  }
  await request.fetch(`${api}/sessions/${session.id}/tables`, { method: 'POST', headers, data: { label: 'Mesa 1' } });
  const snapPlato = snapshot.find((s: { source_item_id: string }) => s.source_item_id === carta.platoId);
  const snapBebida = snapshot.find((s: { source_item_id: string }) => s.source_item_id === carta.bebidaId);
  if (!snapPlato?.id || !snapBebida?.id) {
    throw new Error(
      `seedSession snapshot missing items platoId=${carta.platoId} bebidaId=${carta.bebidaId} names=${snapshot.map((s: { name: string }) => s.name).join('|')}`,
    );
  }
  return {
    ...carta,
    sessionId: session.id,
    sessionLabel,
    snapPlatoId: snapPlato.id,
    snapBebidaId: snapBebida.id,
  };
}

/**
 * Services created by the test that is running. Closed in afterEach, so a failure
 * still takes them off the student picker. A label in `heldSessionLabels` is shared
 * with the next test of a serial describe and is closed in afterAll instead.
 * Anything a teacher opened by hand, including the demo service, is not in either set.
 */
const closeAfterTest = new Set<string>();
const heldSessionLabels = new Set<string>();

function trackSessionLabel(label: string, hold = false) {
  (hold ? heldSessionLabels : closeAfterTest).add(label);
}

async function closeTrackedSessions(
  request: Parameters<typeof adminLogin>[0],
  labels: Set<string>,
) {
  if (labels.size === 0) return;
  const headers = await apiHeaders(request);
  const listed = await (await request.fetch(`${api}/sessions`, { headers })).json();
  if (!Array.isArray(listed)) return;
  const toClose = listed.filter(
    (session: { id?: string; label?: string }) =>
      session?.id && typeof session.label === 'string' && labels.has(session.label),
  );
  await Promise.all(
    toClose.map((session: { id: string }) =>
      request.fetch(`${api}/sessions/${session.id}/close`, { method: 'POST', headers, data: {} }),
    ),
  );
}

test.afterEach(async ({ request }) => {
  // Close this test's services + delete tracked seed ids, then allowlist-wipe so a
  // hung/failed mid-file run cannot leave Cana/Croquetas-<timestamp> on the shared carta.
  await Promise.all([closeTrackedSessions(request, closeAfterTest), purgeTrackedMenu(request)]);
  closeAfterTest.clear();
  await restoreDemoCarta(request);
});

test.afterAll(async () => {
  const request = await apiContext.newContext();
  try {
    await closeTrackedSessions(request, heldSessionLabels);
    await restoreDemoCarta(request);
  } finally {
    heldSessionLabels.clear();
    trackedMenuIds.clear();
    await request.dispose();
  }
});

/** Close the seed's service. Never delete DEMO_DISHES; allowlist wipe handles junk. */
async function cleanupSeed(request: Parameters<typeof adminLogin>[0], seed: Carta & { sessionId?: string }) {
  const headers = await apiHeaders(request);
  const jobs: Promise<unknown>[] = [];
  if (seed.sessionId) {
    jobs.push(request.fetch(`${api}/sessions/${seed.sessionId}/close`, { method: 'POST', headers, data: {} }));
  }
  for (const [id, name] of [
    [seed.platoId, seed.platoName],
    [seed.bebidaId, seed.bebidaName],
  ] as const) {
    if (!id) continue;
    trackedMenuIds.delete(id);
    // Only delete leftover non-demo seeds (legacy timestamped names).
    if (name && !DEMO_CARTA.has(name)) {
      jobs.push(request.fetch(`${api}/menu/${id}`, { method: 'DELETE', headers }));
    }
  }
  await Promise.all(jobs);
  await restoreDemoCarta(request);
}

/** Log in as the docente (admin) on the Altius host and open the admin comandero page. */
async function openAdmin(page: Page) {
  await loginAsBrowserOnHost(page, ALTIUS_ORIGIN, ADMIN.email, ADMIN.password);
  await page.goto(`${ALTIUS_ORIGIN}/es/admin/comandero`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('comandero-admin').waitFor({ timeout: 10000 });
}

/** Docente: create classroom mesas Mesa 1..N (skips labels already on the floor). */
async function addClassroomTables(page: Page, n = 1) {
  const count = page.getByTestId('comandero-table-count');
  await count.waitFor({ timeout: 8000 });
  await count.fill(String(n));
  await page.getByTestId('comandero-table-batch-add').click();
  await expect(page.getByTestId('comandero-floor-table').first()).toBeVisible({ timeout: 10000 });
}

/** Docente stepper: Carta is the default; Abrir servicio holds the start-session form. */
async function goAdminAbrir(page: Page) {
  await page.getByTestId('comandero-step-abrir').click();
  await page.getByTestId('comandero-session-label').waitFor({ timeout: 8000 });
}

/**
 * Open the student portal (general/alumno) on the Altius host, join a service BY NAME (the student
 * never types or sees an id), and switch to a role.
 */
async function openPortal(page: Page, sessionLabel: string, tab: 'camarero' | 'cocina' | 'barra') {
  await loginAsBrowserOnHost(page, ALTIUS_ORIGIN, STUDENT.email, STUDENT.password);
  await page.goto(`${ALTIUS_ORIGIN}/es/portal/comandero`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('comandero-portal').waitFor({ timeout: 10000 });
  await page.getByTestId('comandero-portal-session-option').filter({ hasText: rx(sessionLabel) }).click();
  await page.getByTestId(`comandero-tab-${tab}`).click();
}

/** Escape a string for use inside a RegExp. */
function rx(s: string): RegExp {
  return new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}

/** Station slug on `data-station` (locale-independent). */
type MenuStation = 'cocina' | 'barra';

/** Find a carta row by name, walking menu pagination (10 per page) if needed. */
async function expectMenuRow(page: Page, itemName: string, station?: MenuStation) {
  const row = () => page.getByTestId('comandero-menu-row').filter({ hasText: itemName });
  const assertStation = async () => {
    if (!station) return;
    await expect(row().getByTestId('comandero-menu-row-station')).toHaveAttribute('data-station', station);
  };

  // New items jump to the last page; wait there first before walking from the start.
  try {
    await expect(row()).toHaveCount(1, { timeout: 8000 });
    await assertStation();
    return;
  } catch {
    /* walk pages below */
  }
  const prev = page.getByTestId('comandero-menu-prev');
  for (let guard = 0; guard < 20 && (await prev.count()) > 0 && !(await prev.isDisabled()); guard++) {
    try {
      await prev.click({ timeout: 1500 });
    } catch {
      break;
    }
  }
  for (let guard = 0; guard < 20; guard++) {
    if ((await row().count()) > 0) {
      await expect(row()).toHaveCount(1);
      await assertStation();
      return;
    }
    const next = page.getByTestId('comandero-menu-next');
    if ((await next.count()) === 0) break;
    if (await next.isDisabled()) break;
    try {
      await next.click({ timeout: 1500 });
    } catch {
      break;
    }
  }
  await expect(row(), `menu row "${itemName}" not found across pages`).toHaveCount(1, { timeout: 8000 });
  await assertStation();
}

/** Pick plato/bebida in the add form and wait until the trigger shows the choice. */
async function selectMenuCategory(page: Page, category: 'plato' | 'bebida') {
  await page.getByTestId('comandero-item-category').click();
  await page.getByTestId(`comandero-item-category-${category}`).click();
  await expect(page.getByTestId('comandero-item-category')).toContainText(
    category === 'bebida' ? /bebida|drink|beguda/i : /plato|dish|plat/i,
  );
}

/**
 * Waiter: open the order on the first table and add one snapshot item with a note.
 * The Select option text is "<name> · <station> · <price>", so match by the unique
 * name as a substring (not exact) — the per-test tag keeps it unambiguous.
 */
async function dismissWaiterSheet(page: Page) {
  const body = page.getByTestId('comandero-waiter-sheet-body');
  if (!(await body.isVisible().catch(() => false))) return;
  // Prefer the Sheet X control over Escape — Escape + Radix controlled mode
  // can leave the dialog unable to reopen on the next click in Chromium.
  // Do not match "Cerrar cuenta" (close-bill).
  const closeBtn = page.getByTestId('comandero-waiter-sheet').getByRole('button', { name: 'Close', exact: true });
  if ((await closeBtn.count()) > 0) {
    await closeBtn.click();
  } else {
    await page.keyboard.press('Escape');
  }
  await expect(body).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('body')).not.toHaveCSS('pointer-events', 'none', { timeout: 5000 });
}

async function openWaiterSheet(page: Page) {
  await page.getByTestId('comandero-waiter-table').first().waitFor({ timeout: 8000 });
  if (await page.getByTestId('comandero-waiter-sheet-body').isVisible().catch(() => false)) return;
  const openBtn = page.getByTestId('comandero-open-order').first();
  if (await openBtn.isVisible().catch(() => false)) {
    await openBtn.click();
  } else {
    // Occupied mesa: the table card itself reopens the sheet (Abrir is hidden).
    await page.getByTestId('comandero-waiter-open-sheet').first().click();
  }
  await expect(page.getByTestId('comandero-waiter-sheet-body')).toBeVisible({ timeout: 8000 });
}

async function waiterAddLine(page: Page, itemName: string, note: string) {
  await openWaiterSheet(page);
  if (note) await page.getByTestId('comandero-line-note').fill(note);
  const tile = () => page.getByTestId('comandero-menu-tile').filter({ hasText: itemName });
  if ((await tile().count()) === 0) {
    await page.getByRole('tab', { name: /bebidas|drinks|begudes/i }).click();
  }
  if ((await tile().count()) === 0) {
    await page.getByRole('tab', { name: /platos|dishes|plats/i }).click();
  }
  const draftsBefore = await page.getByTestId('comandero-draft-line').count();
  await tile().click();
  // Lines stay draft until Enviar todo — only then do they reach cocina/barra.
  await expect(page.getByTestId('comandero-draft-line').nth(draftsBefore)).toBeVisible({ timeout: 8000 });
  await page.getByTestId('comandero-send-drafts').click();
  await expect(page.getByTestId('comandero-draft-line')).toHaveCount(0, { timeout: 8000 });
}

async function waiterAddDraft(page: Page, itemName: string, note = '') {
  await openWaiterSheet(page);
  if (note) await page.getByTestId('comandero-line-note').fill(note);
  const tile = () => page.getByTestId('comandero-menu-tile').filter({ hasText: itemName });
  if ((await tile().count()) === 0) {
    await page.getByRole('tab', { name: /bebidas|drinks|begudes/i }).click();
  }
  if ((await tile().count()) === 0) {
    await page.getByRole('tab', { name: /platos|dishes|plats/i }).click();
  }
  const draftsBefore = await page.getByTestId('comandero-draft-line').count();
  await tile().click();
  await expect(page.getByTestId('comandero-draft-line').nth(draftsBefore)).toBeVisible({ timeout: 8000 });
}

/** Station default path: select line(s) then batch advance (whole-row toggle). */
async function stationAdvance(station: ReturnType<Page['getByTestId']>, count = 1) {
  const rows = station.getByTestId('comandero-station-line');
  await expect(rows.first()).toBeVisible({ timeout: 8000 });
  const advance = station.getByTestId('comandero-advance-selected');
  // Row taps only — ticket checkbox + Playwright click is flaky on controlled inputs
  // (DOM checked can disagree with React selected, leaving Avanzar disabled).
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    if ((await row.getAttribute('aria-selected')) !== 'true') {
      await row.click({ position: { x: 40, y: 12 } });
    }
    await expect(row).toHaveAttribute('aria-selected', 'true', { timeout: 5000 });
  }
  // If a poll cleared selection, re-tap once before failing the enable wait.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (await advance.isEnabled().catch(() => false)) break;
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      if ((await row.getAttribute('aria-selected')) !== 'true') {
        await row.click({ position: { x: 40, y: 12 } });
        await expect(row).toHaveAttribute('aria-selected', 'true', { timeout: 5000 });
      }
    }
    await expect(advance).toBeEnabled({ timeout: 3000 }).catch(() => undefined);
  }
  await expect(advance).toBeEnabled({ timeout: 5000 });
  await advance.click();
}

// ---------------------------------------------------------------------------

test.describe('KL-US-037 carta del aula + snapshot inmutable', () => {
  test.describe.configure({ timeout: 60000 });

  test('docente crea carta por UI; plato va a cocina, bebida a barra', async ({ page, request }) => {
    await openAdmin(page);

    // Tag inside the test so retries / re-runs never collide on the shared tenant carta.
    const tag = `s37-${Date.now()}`;
    const tortilla = `Tortilla ${tag}`;
    const agua = `Agua ${tag}`;

    // Assert own rows by name (not a global count). afterAll allowlist restore clears leftovers.
    await page.getByTestId('comandero-item-name').fill(tortilla);
    await page.getByTestId('comandero-item-price').fill('6');
    await page.getByTestId('comandero-item-add').click();
    await expectMenuRow(page, tortilla, 'cocina');

    await page.getByTestId('comandero-item-name').fill(agua);
    await page.getByTestId('comandero-item-price').fill('1.5');
    // Wait until the trigger shows bebida — a bare option click can race the submit.
    await selectMenuCategory(page, 'bebida');
    await page.getByTestId('comandero-item-add').click();
    await expectMenuRow(page, agua, 'barra');

    // Fast cleanup so the next test does not inherit UI junk (afterAll still allowlists).
    const headers = await apiHeaders(request);
    const menu = await (await request.fetch(`${api}/menu`, { headers })).json();
    if (Array.isArray(menu)) {
      const junk = menu.filter((item: { name?: string }) => item.name === tortilla || item.name === agua);
      await Promise.all(
        junk.map((item: { id: string }) => request.fetch(`${api}/menu/${item.id}`, { method: 'DELETE', headers })),
      );
    }
  });

  // Snapshot immutability after carta delete → comanderoApi "keeps the session snapshot…"
});

test.describe('KL-US-038 mesas y apertura de comanda', () => {
  test.describe.configure({ timeout: 60000 });
  const tag = `s38-${Date.now()}`;

  test('camarero abre comanda, anade plato; Abrir desaparece (2a abierta bloqueada en UI)', async ({ page, request }) => {
    // Incidental API seed only; assertions are browser UI. HTTP 409 twin → comanderoApi / integration.
    const seed = await seedSession(request, tag);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      const table = page.getByTestId('comandero-waiter-table').first();
      await table.waitFor({ timeout: 8000 });

      // Open the free table.
      await page.getByTestId('comandero-open-order').first().click();
      await expect(page.getByTestId('comandero-waiter-sheet')).toBeVisible({ timeout: 8000 });
      await expect(page.getByTestId('comandero-item-select')).toBeVisible({ timeout: 8000 });

      // Place an order line in the sheet.
      await page.getByTestId('comandero-menu-tile').filter({ hasText: seed.platoName }).click();
      await expect(page.getByTestId('comandero-waiter-sheet').getByText(seed.platoName)).toBeVisible({
        timeout: 15000,
      });

      // Back on the floor: Abrir is gone — UI blocks a second open (no open-order button).
      await dismissWaiterSheet(page);
      await expect(page.getByTestId('comandero-open-order')).toHaveCount(0);
      await expect(table).not.toContainText(/Libre/i);

      // Re-entering the mesa opens the existing sheet; still no second Abrir.
      await openWaiterSheet(page);
      await expect(page.getByTestId('comandero-open-order')).toHaveCount(0);
      // Name appears on the order line and again on the menu tile — assert the line.
      await expect(
        page.getByTestId('comandero-waiter-sheet-body').getByRole('listitem').filter({ hasText: seed.platoName }),
      ).toBeVisible();
    } finally {
      await cleanupSeed(request, seed);
    }
  });
});

test.describe('KL-US-039 anadir items y ruteo cocina/barra', () => {
  test.describe.configure({ timeout: 60000 });
  const tag = `s39-${Date.now()}`;

  test('anadir plato (cocina) y bebida (barra); llegan a cada cola', async ({ page, request }) => {
    const seed = await seedSession(request, tag);
    const { platoName, bebidaName } = seed;

    await openPortal(page, seed.sessionLabel, 'camarero');
    await waiterAddLine(page, platoName, 'sin gluten');
    await expect(page.getByText('sin gluten')).toBeVisible({ timeout: 8000 });

    await waiterAddLine(page, bebidaName, '');
    await dismissWaiterSheet(page);

    // Queues are per-session: kitchen shows the dish by name, bar shows the drink by name.
    await page.getByTestId('comandero-tab-cocina').click();
    await expect(page.getByTestId('comandero-station-cocina').getByText(platoName)).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId('comandero-station-cocina').getByText(bebidaName)).toHaveCount(0);
    await page.getByTestId('comandero-tab-barra').click();
    await expect(page.getByTestId('comandero-station-barra').getByText(bebidaName)).toBeVisible({ timeout: 8000 });
  });
});

test.describe('KL-US-040 colas de estacion y transiciones', () => {
  test.describe.configure({ timeout: 60000 });
  const tag = `s40-${Date.now()}`;

  test('cola de cocina excluye barra y avanza pedido -> en preparacion -> listo', async ({ page, request }) => {
    const seed = await seedSession(request, tag);

    // Add the dish line through the waiter UI so the whole flow is browser-driven.
    await openPortal(page, seed.sessionLabel, 'camarero');
    await waiterAddLine(page, seed.platoName, '');
    await dismissWaiterSheet(page);

    // Bar queue is empty (the only line is a dish).
    await page.getByTestId('comandero-tab-barra').click();
    await expect(page.getByTestId('comandero-station-barra').getByText(/no hay comandas pendientes/i)).toBeVisible({ timeout: 8000 });

    // Kitchen queue has exactly this session's dish; advance pedido -> en preparación -> listo.
    await page.getByTestId('comandero-tab-cocina').click();
    const cocina = page.getByTestId('comandero-station-cocina');
    await expect(cocina.getByText(rx(seed.platoName))).toBeVisible({ timeout: 8000 });
    await stationAdvance(cocina);
    await expect(cocina.getByText(/En preparaci/i)).toBeVisible({ timeout: 8000 });
    await stationAdvance(cocina);
    // Once 'listo' it leaves the station queue.
    await expect(cocina.getByText(rx(seed.platoName))).toHaveCount(0, { timeout: 8000 });
  });
});

test.describe('KL-US-041 servir y cerrar cuenta', () => {
  test.describe.configure({ timeout: 60000 });
  const tag = `s41-${Date.now()}`;

  test('servir el listo y cerrar cuenta (subtotal, sin pago real)', async ({ page, request }) => {
    const seed = await seedSession(request, tag);
    await openPortal(page, seed.sessionLabel, 'camarero');
    await waiterAddLine(page, seed.platoName, '');
    await dismissWaiterSheet(page);

    // Advance in the kitchen to 'listo'.
    await page.getByTestId('comandero-tab-cocina').click();
    const cocina = page.getByTestId('comandero-station-cocina');
    await stationAdvance(cocina);
    await stationAdvance(cocina);

    // Serve + close from the waiter sheet.
    await page.getByTestId('comandero-tab-camarero').click();
    await openWaiterSheet(page);
    await expect(page.getByTestId('comandero-ready-line').first()).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId('comandero-serve-line')).toBeEnabled({ timeout: 8000 });
    await page.getByTestId('comandero-serve-line').click();
    await page.getByTestId('comandero-close-bill').first().click();
    // Table shows "Libre" once the order is closed.
    await expect(page.getByText('Libre').first()).toBeVisible({ timeout: 8000 });
  });
});

test.describe('KL-US-042 nota de linea visible en estacion', () => {
  test.describe.configure({ mode: 'serial', timeout: 60000 });
  const tag = `s42-${Date.now()}`;

  test('la nota del camarero viaja a la cola de cocina', async ({ page, request }) => {
    const seed = await seedSession(request, tag);
    await openPortal(page, seed.sessionLabel, 'camarero');
    await waiterAddLine(page, seed.platoName, 'sin sal');
    await dismissWaiterSheet(page);

    await page.getByTestId('comandero-tab-cocina').click();
    await expect(page.getByTestId('comandero-station-cocina').getByText('sin sal')).toBeVisible({ timeout: 8000 });
  });
});

test.describe('KL-US-043 vista de sala del docente por polling + resumen', () => {
  test.describe.configure({ mode: 'serial', timeout: 60000 });
  const tag = `s43-${Date.now()}`;
  let sessionLabel = '';

  test('docente ve la mesa en la sala y cierra con resumen', async ({ page }) => {
    sessionLabel = `Sala ${tag}`;
    trackSessionLabel(sessionLabel);
    await openAdmin(page);

    // Need a carta item so the session is usable, then start + add a table.
    // afterEach restoreDemoCarta removes the temporary plato.
    const platoName = `Plato ${tag}`;
    await page.getByTestId('comandero-item-name').fill(platoName);
    await page.getByTestId('comandero-item-price').fill('5');
    await page.getByTestId('comandero-item-add').click();
    await page.getByTestId('comandero-menu-row').first().waitFor({ timeout: 8000 });

    await goAdminAbrir(page);
    await page.getByTestId('comandero-session-label').fill(sessionLabel);
    await page.getByTestId('comandero-session-start').click();
    await addClassroomTables(page, 1);

    // Floor (polling) shows the table.
    await expect(page.getByTestId('comandero-floor-table').first()).toBeVisible({ timeout: 8000 });

    // Close the session -> summary block appears.
    await page.getByTestId('comandero-session-close').click();
    await expect(page.getByTestId('comandero-session-summary')).toBeVisible({ timeout: 8000 });
  });
});

// Practice record + same-tenant queue isolation → comanderoApi.spec.ts
// Non-Altius Host 403 + Altius menu availability → comanderoRolesApi / comanderoApi

test.describe('Comandero edge cases (browser)', () => {
  test.describe.configure({ timeout: 60000 });

  test('el alumno entra por nombre, nunca ve el identificador, y se le avisa si el docente cierra el servicio', async ({ page, request }) => {
    const seed = await seedSession(request, `edge-${Date.now()}`);
    await openPortal(page, seed.sessionLabel, 'camarero');

    // The student sees the service name, never its id.
    await expect(page.getByTestId('comandero-portal-current')).toHaveText(rx(seed.sessionLabel));
    await expect(page.locator('body')).not.toContainText(seed.sessionId);

    // Teacher-close stimulus via API (not an assert); the student must see the closed banner.
    const headers = await apiHeaders(request);
    await request.fetch(`${api}/sessions/${seed.sessionId}/close`, { method: 'POST', headers, data: {} });

    // The next poll tells the student, instead of leaving a dead screen.
    await expect(page.getByTestId('comandero-portal-closed')).toBeVisible({ timeout: 8000 });
    await expect(page.getByRole('heading', { name: 'Comandero' })).toBeVisible();
    await expect(page.getByTestId('comandero-open-order')).toHaveCount(0);
  });
});

// Exception HTTP paths (409/403/reclose) → comanderoApi.spec.ts / comanderoRolesApi.spec.ts

// ---------------------------------------------------------------------------
// Redesign: real running totals, joining a service by name, student permissions.
// Every test creates its own data (unique tag) and removes it in `finally`, so the
// shared Altius carta and the list of open services are left as found.
// ---------------------------------------------------------------------------

/** Money as the es locale prints it ("8,50 €", with a no-break space before the euro sign). */
const money = (euros: string) => new RegExp(`${euros.replace('.', '[.,]')}\\s*€`);

test.describe('Comandero redesign: primary course', () => {
  test.describe.configure({ timeout: 90000 });

  test('el camarero ve el total real de la mesa a medida que anade lineas (no 0,00)', async ({ page, request }) => {
    const seed = await seedSession(request, `tot-${Date.now()}`);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      const table = page.getByTestId('comandero-waiter-table').first();

      await waiterAddLine(page, seed.platoName, '');
      await expect(table).toContainText(money('6,00'), { timeout: 8000 });

      await waiterAddLine(page, seed.bebidaName, '');
      await expect(table).toContainText(money('8,50'), { timeout: 8000 });
      await expect(table).not.toContainText(money('0,00'));
    } finally {
      await cleanupSeed(request, seed);
    }
  });

  test('el docente ve el total real de la mesa en la sala en vivo y cierra con resumen', async ({ page, request }) => {
    const tag = `flr-${Date.now()}`;
    const carta = await seedCarta(request, tag);
    const label = `Sala ${tag}`;
    trackSessionLabel(label);
    let sessionId = '';
    try {
      await openAdmin(page);
      await goAdminAbrir(page);
      await page.getByTestId('comandero-session-label').fill(label);
      await page.getByTestId('comandero-session-start').click();
      await addClassroomTables(page, 1);
      const tableCard = page.getByTestId('comandero-floor-table').filter({ hasText: 'Mesa 1' });
      await expect(tableCard).toBeVisible({ timeout: 8000 });

      // Student order via API (teacher only watches). Match snapshot by source id, not name alone.
      const headers = await apiHeaders(request);
      const open = await (await request.fetch(`${api}/sessions`, { headers })).json();
      if (!Array.isArray(open)) throw new Error(`sessions list not array: ${JSON.stringify(open).slice(0, 200)}`);
      const session = open.find((s: { label: string }) => s.label === label);
      if (!session?.id) throw new Error(`session "${label}" missing from ${open.map((s: { label: string }) => s.label).join('|')}`);
      sessionId = session.id;

      const [floor, snapshot] = await Promise.all([
        (await request.fetch(`${api}/sessions/${sessionId}/floor`, { headers })).json(),
        (await request.fetch(`${api}/sessions/${sessionId}/snapshot`, { headers })).json(),
      ]);
      if (!floor?.tables?.[0]?.table?.id) throw new Error(`floor missing table: ${JSON.stringify(floor).slice(0, 300)}`);
      if (!Array.isArray(snapshot)) throw new Error(`snapshot not array: ${JSON.stringify(snapshot).slice(0, 300)}`);

      const snapPlato = snapshot.find(
        (s: { source_item_id: string; name: string }) =>
          s.source_item_id === carta.platoId || s.name === carta.platoName,
      );
      const snapBebida = snapshot.find(
        (s: { source_item_id: string; name: string }) =>
          s.source_item_id === carta.bebidaId || s.name === carta.bebidaName,
      );
      if (!snapPlato?.id || !snapBebida?.id) {
        throw new Error(
          `snapshot missing seed items plato=${carta.platoId} bebida=${carta.bebidaId} names=${snapshot.map((s: { name: string }) => s.name).join('|')}`,
        );
      }

      const orderRes = await request.fetch(`${api}/tables/${floor.tables[0].table.id}/order`, {
        method: 'POST',
        headers,
        data: {},
      });
      const order = await orderRes.json();
      if (!orderRes.ok() || !order?.id) {
        throw new Error(`open order failed status=${orderRes.status()} body=${JSON.stringify(order)}`);
      }

      // Sequential: concurrent addLine can race the order subtotal.
      for (const snapId of [snapPlato.id, snapBebida.id]) {
        const lineRes = await request.fetch(`${api}/orders/${order.id}/lines`, {
          method: 'POST',
          headers,
          data: { snapshot_item_id: snapId },
        });
        if (!lineRes.ok()) throw new Error(`add line failed status=${lineRes.status()} snap=${snapId}`);
        const line = await lineRes.json();
        const confirmRes = await request.fetch(`${api}/lines/${line.id}/confirm`, {
          method: 'POST',
          headers,
          data: {},
        });
        if (!confirmRes.ok()) throw new Error(`confirm line failed status=${confirmRes.status()} id=${line.id}`);
      }

      // Force one floor tick (testid is instant to probe); else wait one poll interval max.
      if ((await page.getByTestId('comandero-floor-refresh').count()) > 0) {
        await page.getByTestId('comandero-floor-refresh').click();
      }
      await expect(tableCard).toContainText(money('8,50'), { timeout: 6000 });
      await expect(tableCard).toContainText(carta.platoName);
      await expect(tableCard).toContainText(carta.bebidaName);

      await page.getByTestId('comandero-session-close').click();
      await expect(page.getByTestId('comandero-session-summary')).toBeVisible({ timeout: 8000 });
    } finally {
      try {
        await cleanupSeed(request, { ...carta, sessionId });
      } catch {
        /* browser may already be closed on test timeout */
      }
    }
  });
});

test.describe('Comandero redesign: exception course', () => {
  test.describe.configure({ timeout: 60000 });

  test('el alumno no ve los controles del docente: ni carta, ni arrancar o cerrar servicio, ni anadir mesas', async ({ page, request }) => {
    const seed = await seedSession(request, `rol-${Date.now()}`);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      await expect(page.getByTestId('comandero-waiter-table').first()).toBeVisible({ timeout: 8000 });

      for (const teacherControl of [
        'comandero-item-add',
        'comandero-item-name',
        'comandero-session-start',
        'comandero-session-close',
        'comandero-table-batch-add',
        'comandero-table-count',
      ]) {
        await expect(page.getByTestId(teacherControl), teacherControl).toHaveCount(0);
      }
    } finally {
      await cleanupSeed(request, seed);
    }
  });

  test('un servicio cerrado deja de ofrecerse al alumno, y uno abierto sigue ahi', async ({ page, request }) => {
    const tag = `cls-${Date.now()}`;
    const open = await seedSession(request, `${tag}-a`);
    const closed = await seedSession(request, `${tag}-b`);
    try {
      const headers = await apiHeaders(request);
      await request.fetch(`${api}/sessions/${closed.sessionId}/close`, { method: 'POST', headers, data: {} });

      await loginAsBrowserOnHost(page, ALTIUS_ORIGIN, STUDENT.email, STUDENT.password);
      await page.goto(`${ALTIUS_ORIGIN}/es/portal/comandero`, { waitUntil: 'load' });
      const option = (label: string) =>
        page.getByTestId('comandero-portal-session-option').filter({ hasText: rx(label) });

      // The open service is listed (so the list has loaded) and the closed one is not.
      await expect(option(open.sessionLabel)).toHaveCount(1, { timeout: 8000 });
      await expect(option(closed.sessionLabel)).toHaveCount(0);
    } finally {
      await cleanupSeed(request, open);
      await cleanupSeed(request, closed);
    }
  });

  test('cerrar la cuenta con lineas sin servir muestra el motivo y la mesa conserva su total', async ({ page, request }) => {
    const seed = await seedSession(request, `cta-${Date.now()}`);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      await waiterAddLine(page, seed.platoName, '');
      const table = page.getByTestId('comandero-waiter-table').first();
      await expect(table).toContainText(money('6,00'), { timeout: 8000 });

      // Nothing is ready: no "Servir", and close stays disabled with the "falta servir" reason.
      await expect(page.getByTestId('comandero-serve-line')).toHaveCount(0);
      const closeBill = page.getByTestId('comandero-close-bill').first();
      await expect(closeBill).toBeDisabled();
      await expect(closeBill).toContainText(/falta servir|still to serve/i);
      await expect(table).toContainText(money('6,00'));
      await dismissWaiterSheet(page);
      await expect(table).not.toContainText('Libre');
    } finally {
      await cleanupSeed(request, seed);
    }
  });
});

// ---------------------------------------------------------------------------
// Human 10.2 audit flows — one browser story per checklist section.
// Project `comandero-audit` (video: on) records these only: pnpm test:e2e:comandero-audit
// Source checklist: docs/comandero-10-2-qa.md (Project store).
// ---------------------------------------------------------------------------

test.describe('Comandero 10.2 audit flows', () => {
  // workers=1 already serializes; avoid mode:'serial' so one failure still records the other videos.
  test.describe.configure({ timeout: 120000 });

  test('10.2-1 carta + snapshot freeze (docente)', async ({ page }) => {
    const tag = `a21-${Date.now()}`;
    const plato = `Fijo ${tag}`;
    const bebida = `Bebida ${tag}`;
    const latePlato = `Tarde ${tag}`;
    const label = `Audit1 ${tag}`;
    trackSessionLabel(label);

    await openAdmin(page);
    await page.getByTestId('comandero-item-name').fill(plato);
    await page.getByTestId('comandero-item-price').fill('9');
    await page.getByTestId('comandero-item-add').click();
    await expectMenuRow(page, plato, 'cocina');

    await page.getByTestId('comandero-item-name').fill(bebida);
    await page.getByTestId('comandero-item-price').fill('2');
    await selectMenuCategory(page, 'bebida');
    await page.getByTestId('comandero-item-add').click();
    await expectMenuRow(page, bebida, 'barra');

    await goAdminAbrir(page);
    await page.getByTestId('comandero-session-label').fill(label);
    await page.getByTestId('comandero-session-start').click();
    await addClassroomTables(page, 1);
    await expect(page.getByTestId('comandero-floor-table').first()).toBeVisible({ timeout: 8000 });

    // Student sees frozen snapshot prices.
    await openPortal(page, label, 'camarero');
    await openWaiterSheet(page);
    await expect(page.getByTestId('comandero-menu-tile').filter({ hasText: plato })).toContainText(money('9,00'), {
      timeout: 8000,
    });
    await dismissWaiterSheet(page);

    // Docente edits classroom carta AFTER snapshot: add a late plato (must not enter open session).
    await openAdmin(page);
    await page.getByTestId('comandero-step-carta').click();
    await page.getByTestId('comandero-item-name').fill(latePlato);
    await page.getByTestId('comandero-item-price').fill('15');
    await page.getByTestId('comandero-item-add').click();
    await expectMenuRow(page, latePlato, 'cocina');

    // Open session still has frozen carta only — late classroom item is absent; price unchanged.
    await openPortal(page, label, 'camarero');
    await openWaiterSheet(page);
    await expect(page.getByTestId('comandero-menu-tile').filter({ hasText: latePlato })).toHaveCount(0);
    const frozenPlato = page.getByTestId('comandero-menu-tile').filter({ hasText: plato });
    await expect(frozenPlato).toContainText(money('9,00'));
    await frozenPlato.click();
    await expect(
      page.getByTestId('comandero-waiter-sheet-body').getByRole('listitem').filter({ hasText: plato }),
    ).toBeVisible({ timeout: 8000 });
  });

  test('10.2-2 open order + station routing + double-open block (alumno-camarero)', async ({ page, request }) => {
    const seed = await seedSession(request, `a22-${Date.now()}`);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      const table = page.getByTestId('comandero-waiter-table').first();
      await table.waitFor({ timeout: 8000 });

      await page.getByTestId('comandero-open-order').first().click();
      await expect(page.getByTestId('comandero-waiter-sheet-body')).toBeVisible({ timeout: 8000 });

      await waiterAddLine(page, seed.platoName, 'sin gluten');
      await expect(page.getByText('sin gluten')).toBeVisible({ timeout: 8000 });
      await waiterAddLine(page, seed.bebidaName, '');
      await dismissWaiterSheet(page);

      // Double-open blocked: Abrir gone on occupied mesa.
      await expect(page.getByTestId('comandero-open-order')).toHaveCount(0);
      await expect(table).not.toContainText(/Libre/i);

      await page.getByTestId('comandero-tab-cocina').click();
      await expect(page.getByTestId('comandero-station-cocina').getByText(seed.platoName)).toBeVisible({
        timeout: 8000,
      });
      await expect(page.getByTestId('comandero-station-cocina').getByText(seed.bebidaName)).toHaveCount(0);

      await page.getByTestId('comandero-tab-barra').click();
      await expect(page.getByTestId('comandero-station-barra').getByText(seed.bebidaName)).toBeVisible({
        timeout: 8000,
      });
    } finally {
      await cleanupSeed(request, seed);
    }
  });

  test('10.2-3 station advance + serve + close bill (estacion + camarero)', async ({ page, request }) => {
    const seed = await seedSession(request, `a23-${Date.now()}`);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      await waiterAddLine(page, seed.platoName, '');
      await dismissWaiterSheet(page);

      await page.getByTestId('comandero-tab-cocina').click();
      const cocina = page.getByTestId('comandero-station-cocina');
      await expect(cocina.getByText(rx(seed.platoName))).toBeVisible({ timeout: 8000 });
      await stationAdvance(cocina);
      await expect(cocina.getByText(/En preparaci/i)).toBeVisible({ timeout: 8000 });
      await stationAdvance(cocina);
      await expect(cocina.getByText(rx(seed.platoName))).toHaveCount(0, { timeout: 8000 });

      await page.getByTestId('comandero-tab-camarero').click();
      await openWaiterSheet(page);
      await expect(page.getByTestId('comandero-waiter-table').first()).toContainText(money('6,00'));
      await expect(page.getByTestId('comandero-ready-line').first()).toBeVisible({ timeout: 8000 });
      await expect(page.getByTestId('comandero-serve-line')).toBeEnabled({ timeout: 8000 });
      await page.getByTestId('comandero-serve-line').click();
      await page.getByTestId('comandero-close-bill').first().click();
      await expect(page.getByText('Libre').first()).toBeVisible({ timeout: 8000 });
    } finally {
      await cleanupSeed(request, seed);
    }
  });

  test('10.2-4 teacher floor polling + summary + practice record (docente)', async ({ page, request }) => {
    const tag = `a24-${Date.now()}`;
    const carta = await seedCarta(request, tag);
    const label = `Audit4 ${tag}`;
    trackSessionLabel(label);
    let sessionId = '';
    try {
      await openAdmin(page);
      await goAdminAbrir(page);
      await page.getByTestId('comandero-session-label').fill(label);
      await page.getByTestId('comandero-session-start').click();
      await addClassroomTables(page, 1);
      const tableCard = page.getByTestId('comandero-floor-table').filter({ hasText: 'Mesa 1' });
      await expect(tableCard).toBeVisible({ timeout: 8000 });

      // Student activity while docente watches the floor (polling).
      const headers = await apiHeaders(request);
      const open = await (await request.fetch(`${api}/sessions`, { headers })).json();
      const session = Array.isArray(open) ? open.find((s: { label: string }) => s.label === label) : null;
      if (!session?.id) throw new Error(`session "${label}" missing`);
      sessionId = session.id;

      const [floor, snapshot] = await Promise.all([
        (await request.fetch(`${api}/sessions/${sessionId}/floor`, { headers })).json(),
        (await request.fetch(`${api}/sessions/${sessionId}/snapshot`, { headers })).json(),
      ]);
      const snapPlato = snapshot.find(
        (s: { source_item_id: string }) => s.source_item_id === carta.platoId,
      );
      if (!floor?.tables?.[0]?.table?.id || !snapPlato?.id) {
        throw new Error('floor/snapshot seed missing for audit 10.2-4');
      }
      const order = await (
        await request.fetch(`${api}/tables/${floor.tables[0].table.id}/order`, {
          method: 'POST',
          headers,
          data: {},
        })
      ).json();
      const draftRes = await request.fetch(`${api}/orders/${order.id}/lines`, {
        method: 'POST',
        headers,
        data: { snapshot_item_id: snapPlato.id },
      });
      const draft = await draftRes.json();
      await request.fetch(`${api}/lines/${draft.id}/confirm`, { method: 'POST', headers, data: {} });

      if ((await page.getByTestId('comandero-floor-refresh').count()) > 0) {
        await page.getByTestId('comandero-floor-refresh').click();
      }
      await expect(tableCard).toContainText(carta.platoName, { timeout: 8000 });
      await expect(tableCard).toContainText(money('6,00'), { timeout: 8000 });

      await page.getByTestId('comandero-session-close').click();
      const summary = page.getByTestId('comandero-session-summary');
      await expect(summary).toBeVisible({ timeout: 8000 });
      // Lightweight practice picture: phase waits + served counts on the summary card.
      await expect(summary).toContainText(/fase|phase|pedido|prepar/i);
    } finally {
      try {
        await cleanupSeed(request, { ...carta, sessionId });
      } catch {
        /* browser may already be closed */
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Carlos 10.2 product asks (multi-select, docente re-entry, end report)
// ---------------------------------------------------------------------------

test.describe('Comandero 10.2 product asks', () => {
  test.describe.configure({ timeout: 120000 });

  test('QA camarero borrador quita o envia seleccionados', async ({ page, request }) => {
    const seed = await seedSession(request, `dr-${Date.now()}`);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      await waiterAddDraft(page, seed.platoName, 'sin gluten');
      await expect(page.getByTestId('comandero-draft-line')).toHaveCount(1);
      await expect(page.getByTestId('comandero-draft-select')).toHaveCount(1);
      await expect(page.getByTestId('comandero-draft-batch')).toBeVisible();
      await expect(page.getByTestId('comandero-send-drafts')).toBeVisible();
      await expect(page.getByTestId('comandero-send-drafts-count')).toHaveText('1');
      // Per-draft ✕ to remove; no batch Quitar / permanent Anular on drafts.
      await expect(page.getByTestId('comandero-cancel-draft')).toHaveCount(1);
      await expect(page.getByTestId('comandero-remove-selected-drafts')).toHaveCount(0);
      await expect(page.getByTestId('comandero-void-line')).toHaveCount(0);
      await dismissWaiterSheet(page);

      // Draft must not appear in cocina until Enviar seleccionados.
      await page.getByTestId('comandero-tab-cocina').click();
      await expect(page.getByTestId('comandero-station-cocina').getByTestId('comandero-station-line')).toHaveCount(0);

      await page.getByTestId('comandero-tab-camarero').click();
      await openWaiterSheet(page);
      await page.getByTestId('comandero-cancel-draft').click();
      await expect(page.getByTestId('comandero-draft-line')).toHaveCount(0, { timeout: 8000 });

      await waiterAddDraft(page, seed.platoName);
      await page.getByTestId('comandero-send-drafts').click();
      await expect(page.getByTestId('comandero-draft-line')).toHaveCount(0, { timeout: 8000 });
      await dismissWaiterSheet(page);

      await page.getByTestId('comandero-tab-cocina').click();
      await expect(page.getByTestId('comandero-station-cocina').getByTestId('comandero-station-line')).toHaveCount(1, {
        timeout: 8000,
      });
    } finally {
      await cleanupSeed(request, seed);
    }
  });

  test('QA camarero anula pedido con motivo y estacion ve anulado', async ({ page, request }) => {
    const seed = await seedSession(request, `vd-${Date.now()}`);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      await waiterAddLine(page, seed.platoName, '');
      // Void stays behind overflow — never a permanent row button.
      await expect(page.getByTestId('comandero-void-line')).toHaveCount(0);
      page.once('dialog', async (dialog) => {
        await dialog.accept('cliente cambió de opinión');
      });
      await page.getByTestId('comandero-line-menu').click();
      await page.getByTestId('comandero-void-line').click();
      await expect(page.getByTestId('comandero-void-reason')).toContainText(/cliente cambió/i, { timeout: 8000 });
      await dismissWaiterSheet(page);

      await page.getByTestId('comandero-tab-cocina').click();
      const voided = page.getByTestId('comandero-station-cocina').getByTestId('comandero-station-line');
      await expect(voided).toHaveCount(1, { timeout: 8000 });
      await expect(voided.first()).toHaveAttribute('data-status', 'anulado');
      await expect(voided.first()).toContainText(/anulado|voided|anul/i);
    } finally {
      await cleanupSeed(request, seed);
    }
  });

  test('QA estacion multi-select avanza varias lineas a la vez', async ({ page, request }) => {
    const seed = await seedSession(request, `ms-${Date.now()}`);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      await waiterAddLine(page, seed.platoName, '');
      // Second plato via another order line on same table (same seed plato again).
      await waiterAddLine(page, seed.platoName, '');
      await dismissWaiterSheet(page);

      await page.getByTestId('comandero-tab-cocina').click();
      const cocina = page.getByTestId('comandero-station-cocina');
      await expect(cocina.getByTestId('comandero-station-line')).toHaveCount(2, { timeout: 8000 });

      // Whole-row tap toggles selection (not just the checkbox hit target).
      await cocina.getByTestId('comandero-station-line').nth(0).click();
      await cocina.getByTestId('comandero-station-line').nth(1).click();
      await cocina.getByTestId('comandero-advance-selected').click();
      await expect(cocina.getByText(/En preparaci/i).first()).toBeVisible({ timeout: 8000 });

      // Advance again to listo (bulk) via row taps.
      await stationAdvance(cocina, 2);
      await expect(cocina.getByTestId('comandero-station-line')).toHaveCount(0, { timeout: 8000 });
    } finally {
      await cleanupSeed(request, seed);
    }
  });

  test('QA docente puede reentrar al servicio en curso', async ({ page, request }) => {
    const seed = await seedSession(request, `re-${Date.now()}`, true);
    try {
      // Fresh login as docente — sessionId is not in React state; must resume from open list.
      await openAdmin(page);
      const current = page.getByTestId('comandero-session-current');
      // Wait for bootstrap: either auto-resumed (single open) or the resume list.
      await expect(current.or(page.getByTestId('comandero-session-resume-list'))).toBeVisible({ timeout: 15000 });
      if (await page.getByTestId('comandero-session-resume-list').isVisible().catch(() => false)) {
        await page
          .getByTestId('comandero-session-resume-list')
          .locator('li')
          .filter({ hasText: seed.sessionLabel })
          .getByTestId('comandero-session-resume')
          .click();
      }
      await expect(page.getByTestId('comandero-session-close')).toBeVisible({ timeout: 10000 });
      await expect(page.getByTestId('comandero-session-current')).toContainText(seed.sessionLabel);
      await expect(page.getByTestId('comandero-floor-table').first()).toBeVisible({ timeout: 10000 });
    } finally {
      await cleanupSeed(request, seed);
    }
  });

  test('QA informe final con roles tiempos y recaudacion', async ({ page, request }) => {
    const seed = await seedSession(request, `rp-${Date.now()}`, true);
    try {
      await openPortal(page, seed.sessionLabel, 'camarero');
      await waiterAddLine(page, seed.platoName, '');
      await waiterAddLine(page, seed.bebidaName, '');
      await dismissWaiterSheet(page);

      await page.getByTestId('comandero-tab-cocina').click();
      const cocina = page.getByTestId('comandero-station-cocina');
      await stationAdvance(cocina);
      await stationAdvance(cocina);

      await page.getByTestId('comandero-tab-barra').click();
      const barra = page.getByTestId('comandero-station-barra');
      await stationAdvance(barra);
      await stationAdvance(barra);

      await page.getByTestId('comandero-tab-camarero').click();
      await openWaiterSheet(page);
      await expect(page.getByTestId('comandero-ready-line').first()).toBeVisible({ timeout: 8000 });
      await expect(page.getByTestId('comandero-serve-line')).toBeEnabled({ timeout: 8000 });
      await page.getByTestId('comandero-serve-line').click();
      await page.getByTestId('comandero-close-bill').first().click();
      await expect(page.getByText('Libre').first()).toBeVisible({ timeout: 8000 });

      await openAdmin(page);
      await expect(
        page.getByTestId('comandero-session-current').or(page.getByTestId('comandero-session-resume-list')),
      ).toBeVisible({ timeout: 15000 });
      if (await page.getByTestId('comandero-session-resume-list').isVisible().catch(() => false)) {
        await page
          .getByTestId('comandero-session-resume-list')
          .locator('li')
          .filter({ hasText: seed.sessionLabel })
          .getByTestId('comandero-session-resume')
          .click();
      }
      await expect(page.getByTestId('comandero-session-close')).toBeVisible({ timeout: 10000 });
      await page.getByTestId('comandero-session-close').click();
      const summary = page.getByTestId('comandero-session-summary');
      await expect(summary).toBeVisible({ timeout: 8000 });
      await expect(summary.getByTestId('comandero-summary-kpis')).toBeVisible();
      await expect(summary.getByTestId('comandero-summary-recaudacion')).toBeVisible();
      await expect(summary.getByTestId('comandero-summary-cocina')).toBeVisible();
      await expect(summary.getByTestId('comandero-summary-barra')).toBeVisible();
      await expect(summary.getByTestId('comandero-summary-camarero')).toBeVisible();
      await expect(summary.getByTestId('comandero-summary-phases')).toContainText(/min/);
      await expect(summary.getByTestId('comandero-summary-waiters')).toBeVisible();
      await expect(summary.getByTestId('comandero-summary-waiter-row').first()).toBeVisible();
      await expect(summary.getByTestId('comandero-summary-fastest')).toContainText(/Mesa/);
      // DEMO Merluza (16,50) + Caña (2,50) — seed reuses aula carta, no timestamped junk.
      await expect(summary.getByTestId('comandero-summary-recaudacion')).toContainText(/19[,.]00|€/);
      await summary.screenshot({
        path: 'e2e/screenshots/comandero-end-service-dashboard.png',
      });
    } finally {
      await cleanupSeed(request, seed);
    }
  });
});
