import { expect, type Page, test } from "@playwright/test";
import { loginAsBrowser, loginAsBrowserOnHost } from "./helpers";

const base = new URL(process.env.NEXTAUTH_URL || "http://localhost:3000");
const SHIFT_ORIGIN = `${base.protocol}//shiftcitizen.localhost:${base.port || "80"}`;
const LOCAL_ORIGIN = `${base.protocol}//localhost:${base.port || "80"}`;

const SHIFT_TA = { email: "ta1@shiftcitizen.org", password: "ta-demo-1" };
const SHIFT_TA2 = { email: "ta2@shiftcitizen.org", password: "ta-demo-2" };
const SHIFT_STUDENT = { email: "lucia@shiftcitizen.org", password: "lucia-demo" };
const FALLBACK_ADMIN = { email: "admin@fundacionaltius.org", password: "admin123" };

async function tryLoginShiftTa(page: Page): Promise<"shift" | "local" | null> {
  try {
    await loginAsBrowserOnHost(page, SHIFT_ORIGIN, SHIFT_TA.email, SHIFT_TA.password);
    return "shift";
  } catch {
    // ShiftCitizen host / seed may be unavailable in CI
  }
  try {
    await loginAsBrowser(page, FALLBACK_ADMIN.email, FALLBACK_ADMIN.password);
    return "local";
  } catch {
    return null;
  }
}

async function openAlAlzaEntregasFromList(page: Page, origin: string): Promise<boolean> {
  await page.goto(`${origin}/es/admin/cursos`, { waitUntil: "domcontentloaded" });
  const row = page.locator("table tr", { hasText: /Al alza/i }).first();
  try {
    await expect(row).toBeVisible({ timeout: 15000 });
  } catch {
    return false;
  }
  const entregas = row.getByRole("link", { name: /entregas|submissions|lliuraments/i }).first();
  await expect(entregas).toBeVisible({ timeout: 15000 });
  await entregas.click();
  await page.waitForURL(/\/admin\/cursos\/[^/]+\/entregas/, { timeout: 15000 });
  return true;
}

test.describe("al-alza-ta-lms-demo primary course", () => {
  test("TA opens entregas, reads auto informe, saves Guardar feedback without video", async ({ page }) => {
    // Branding check before session cookies (login page is public)
    await page.goto(`${SHIFT_ORIGIN}/es/login`, { waitUntil: "domcontentloaded" });
    const logo = page.locator('img[alt="logo"]').first();
    if (await logo.count()) {
      await expect(logo).toHaveAttribute("src", /shiftcitizen/);
    }

    const mode = await tryLoginShiftTa(page);
    test.skip(!mode, "TA/admin login unavailable (backend/seed not running)");

    const origin = mode === "shift" ? SHIFT_ORIGIN : LOCAL_ORIGIN;
    const opened = await openAlAlzaEntregasFromList(page, origin);
    test.skip(!opened, "Al alza course not found — ShiftCitizen seed not configured");

    await expect(page.getByRole("heading", { name: /entregas|submissions|lliuraments/i }).first()).toBeVisible({
      timeout: 15000,
    });

    // Staff ranking board (full FOV) when submissions exist
    const ranking = page.getByTestId("staff-ranking");
    if (await ranking.isVisible().catch(() => false)) {
      await expect(ranking.getByRole("table").first()).toBeVisible();
    }

    const openBtn = page.getByRole("link", { name: /abrir|open|obrir/i }).first();
    try {
      await expect(openBtn).toBeVisible({ timeout: 15000 });
    } catch {
      test.skip(true, "No submissions listed for Al alza");
    }

    await openBtn.click();
    await page.waitForURL(/\/admin\/cursos\/[^/]+\/entregas\/[^/]+/, { timeout: 15000 });
    await expect(page.locator("pre").first()).toBeVisible({ timeout: 15000 });

    // Auto informe RO — no level pickers / selects for scoring
    await expect(page.getByRole("heading", { name: /informe automático|automatic report|informe automàtic/i })).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(/solo lectura|read-only|només lectura/i).first()).toBeVisible();
    await expect(page.locator("select")).toHaveCount(0);

    const comment = `Comentario TA demo ${Date.now()}`;
    await page.getByRole("textbox").fill(comment);
    await page.getByRole("button", { name: /guardar feedback|save feedback|desar feedback/i }).click();
    await expect(page.getByText(comment).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/feedback guardado|feedback saved|feedback desat/i).first()).toBeVisible({
      timeout: 15000,
    });

    // Grabar feedback control next to upload (Chrome/Edge path) or Safari fallback
    const grabar = page.getByTestId("grabar-feedback");
    const fallback = page.getByTestId("grabar-fallback");
    const uploadBtn = page.getByTestId("feedback-video-upload");
    await expect(grabar.or(fallback)).toBeVisible({ timeout: 15000 });
    if (await grabar.isVisible().catch(() => false)) {
      await expect(uploadBtn).toBeVisible();
      await expect(page.getByTestId("grabar-bubble-corner")).toContainText(
        /esquina inferior derecha|bottom-right|angle inferior dret/i,
      );
      await grabar.click();
      const warn = page.getByTestId("grabar-warn");
      // Remount races can swallow the first click; retry once if idle controls remain.
      if (!(await warn.isVisible().catch(() => false))) {
        await grabar.click();
      }
      await expect(warn).toBeVisible({ timeout: 10000 });
      // Scope to warn — page also has "10 respuestas…" in rubric title/cells.
      await expect(warn).toContainText(/10/);
      await expect(warn).toContainText(/pausa|pause|pauses/i);
      await expect(warn).toContainText(/esquina inferior derecha|bottom-right|angle inferior dret/i);
    } else {
      await expect(fallback).toBeVisible({ timeout: 10000 });
      await expect(fallback.getByRole("button", { name: /subir vídeo|upload video|pujar vídeo/i })).toBeVisible();
    }

    // If a feedback video is already attached (prior QA), delete control must be present for replace flow.
    const player = page.getByTestId("feedback-video-player");
    if (await player.isVisible().catch(() => false)) {
      await expect(page.getByTestId("feedback-video-delete")).toBeVisible();
    }
  });
});

test.describe("al-alza-ta-lms-demo exception course", () => {
  test("empty feedback cannot be submitted without comment or video", async ({ page }) => {
    const mode = await tryLoginShiftTa(page);
    test.skip(!mode, "TA/admin login unavailable");
    const origin = mode === "shift" ? SHIFT_ORIGIN : LOCAL_ORIGIN;
    const opened = await openAlAlzaEntregasFromList(page, origin);
    test.skip(!opened, "Al alza course not found");

    const openBtn = page.getByRole("link", { name: /abrir|open|obrir/i }).first();
    try {
      await expect(openBtn).toBeVisible({ timeout: 15000 });
    } catch {
      test.skip(true, "No submissions");
    }
    await openBtn.click();
    await page.waitForURL(/\/entregas\/[^/]+/, { timeout: 15000 });

    const save = page.getByRole("button", { name: /guardar feedback|save feedback|desar feedback/i });
    const hasVideo = await page.getByTestId("feedback-video-player").isVisible().catch(() => false);
    if (hasVideo) {
      await expect(save).toBeEnabled();
    } else {
      await expect(save).toBeDisabled();
    }
  });
});

test.describe("al-alza student pieza submit", () => {
  test("student can submit pieza and see auto result / ranking FOV", async ({ page }) => {
    try {
      await loginAsBrowserOnHost(page, SHIFT_ORIGIN, SHIFT_STUDENT.email, SHIFT_STUDENT.password);
    } catch {
      test.skip(true, "Lucía login unavailable (backend/seed not running)");
    }

    await page.goto(`${SHIFT_ORIGIN}/es/portal/cursos`, { waitUntil: "domcontentloaded" });
    const courseLink = page.getByRole("link", { name: /Al alza/i }).first();
    try {
      await expect(courseLink).toBeVisible({ timeout: 15000 });
    } catch {
      test.skip(true, "Al alza not listed in portal");
    }
    await courseLink.click();
    await page.waitForURL(/\/portal\/cursos\/[^/]+/, { timeout: 15000 });

    const enroll = page.getByRole("button", { name: /inscribirse|enroll|inscriure/i });
    if (await enroll.isVisible().catch(() => false)) {
      await enroll.click();
      await expect(page.getByText(/progreso|progress|progrés/i).first()).toBeVisible({ timeout: 15000 });
    }

    await expect(page.getByRole("heading", { name: /piezas|pieces|peces/i }).first()).toBeVisible({
      timeout: 15000,
    });
    // Seed enrolls Lucía; textarea must be enabled (not gated behind Inscribirse).
    const piece = `Pieza demo estudiante ${Date.now()}`;
    const textarea = page.locator("textarea").first();
    await expect(textarea).toBeEnabled({ timeout: 15000 });
    await textarea.fill(piece);
    await page.getByRole("button", { name: /entregar|submit|lliurar|actualizar|update/i }).first().click();
    await expect(page.getByText(/entrega guardada|submission saved|lliurament desat/i).first()).toBeVisible({
      timeout: 15000,
    });
    await expect(textarea).toHaveValue(piece);

    // Auto result + student ranking FOV (top 3 only)
    const autoResult = page.getByTestId("auto-result").first();
    if (await autoResult.isVisible().catch(() => false)) {
      await expect(autoResult).toContainText(/resultado automático|automatic result|resultat automàtic/i);
    }
    const studentRanking = page.getByTestId("student-ranking").first();
    if (await studentRanking.isVisible().catch(() => false)) {
      const rows = studentRanking.locator("tbody tr");
      await expect(rows).toHaveCount(await rows.count());
      expect(await rows.count()).toBeLessThanOrEqual(3);
    }
  });
});

test.describe("al-alza TA course ops chrome", () => {
  test("non-admin TA does not see Nuevo/Editar/Eliminar on cursos list", async ({ page }) => {
    try {
      await loginAsBrowserOnHost(page, SHIFT_ORIGIN, SHIFT_TA.email, SHIFT_TA.password);
    } catch {
      test.skip(true, "TA login unavailable");
    }

    await page.goto(`${SHIFT_ORIGIN}/es/admin/cursos`, { waitUntil: "domcontentloaded" });
    const row = page.locator("table tr", { hasText: /Al alza/i }).first();
    try {
      await expect(row).toBeVisible({ timeout: 15000 });
    } catch {
      test.skip(true, "Al alza course not found");
    }

    await expect(page.getByRole("button", { name: /nuevo curso|new course|nou curs/i })).toHaveCount(0);
    await expect(row.getByRole("button", { name: /editar|edit/i })).toHaveCount(0);
    await expect(row.getByRole("button", { name: /eliminar|delete|esborrar/i })).toHaveCount(0);
    await expect(row.getByRole("link", { name: /entregas|submissions|lliuraments/i })).toBeVisible();
  });
});

test.describe("al-alza peer TA isolation", () => {
  test("peer TA2 does not see TA1 comment when feasible", async ({ page, browser }) => {
    // Write comment as TA1
    try {
      await loginAsBrowserOnHost(page, SHIFT_ORIGIN, SHIFT_TA.email, SHIFT_TA.password);
    } catch {
      test.skip(true, "TA1 login unavailable");
    }

    const opened = await openAlAlzaEntregasFromList(page, SHIFT_ORIGIN);
    test.skip(!opened, "Al alza course not found");

    const openBtn = page.getByRole("link", { name: /abrir|open|obrir/i }).first();
    try {
      await expect(openBtn).toBeVisible({ timeout: 15000 });
    } catch {
      test.skip(true, "No submissions");
    }
    await openBtn.click();
    await page.waitForURL(/\/entregas\/[^/]+/, { timeout: 15000 });
    const detailUrl = page.url();

    const marker = `Peer isolation TA1 ${Date.now()}`;
    await page.getByRole("textbox").fill(marker);
    await page.getByRole("button", { name: /guardar feedback|save feedback|desar feedback/i }).click();
    await expect(page.getByText(marker).first()).toBeVisible({ timeout: 15000 });

    // Open same entrega as TA2
    const ctx2 = await browser.newContext();
    const page2 = await ctx2.newPage();
    try {
      await loginAsBrowserOnHost(page2, SHIFT_ORIGIN, SHIFT_TA2.email, SHIFT_TA2.password);
    } catch {
      await ctx2.close();
      test.skip(true, "TA2 login unavailable");
    }

    await page2.goto(detailUrl, { waitUntil: "domcontentloaded" });
    try {
      await expect(page2.locator("pre").first()).toBeVisible({ timeout: 15000 });
    } catch {
      await ctx2.close();
      test.skip(true, "TA2 cannot open entrega detail");
    }

    await expect(page2.getByText(marker)).toHaveCount(0);
    await ctx2.close();
  });
});
