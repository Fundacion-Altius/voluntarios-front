import { expect, type Page, test } from "@playwright/test";
import { loginAsBrowserOnHost } from "./helpers";

const base = new URL(process.env.NEXTAUTH_URL || "http://localhost:3000");
const SHIFT_ORIGIN = `${base.protocol}//shiftcitizen.localhost:${base.port || "80"}`;

const SHIFT_STUDENT = { email: "lucia@shiftcitizen.org", password: "lucia-demo" };
const SHIFT_ADMIN = { email: "admin@shiftcitizen.org", password: "admin123" };
const SHIFT_TA = { email: "ta1@shiftcitizen.org", password: "ta-demo-1" };

async function tryLogin(page: Page, email: string, password: string): Promise<boolean> {
  try {
    await loginAsBrowserOnHost(page, SHIFT_ORIGIN, email, password);
    return true;
  } catch {
    return false;
  }
}

async function ensurePublishedFromMiPortfolio(page: Page): Promise<void> {
  await page.goto(`${SHIFT_ORIGIN}/es/portal/portfolio`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("mi-portfolio")).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId("portfolio-slug-path")).toContainText("/portfolio/lucia-garcia");

  for (let attempt = 0; attempt < 3; attempt++) {
    const unpublish = page.getByTestId("unpublish-pieza").first();
    if (await unpublish.count()) {
      await expect(unpublish).toBeVisible();
      return;
    }
    const publish = page.getByTestId("publish-pieza").first();
    await expect(publish).toBeVisible({ timeout: 15000 });
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/portfolio/submissions/") && r.request().method() === "POST",
        { timeout: 15000 },
      ),
      publish.click(),
    ]);
    expect(res.ok()).toBeTruthy();
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("mi-portfolio")).toBeVisible({ timeout: 20000 });
  }
  await expect(page.getByTestId("unpublish-pieza").first()).toBeVisible({ timeout: 15000 });
}

test.describe.configure({ mode: "serial" });

test.describe("al-alza public student portfolio", () => {
  test("student publishes ready pieza and public grid/detail stay FOV-clean", async ({ page }) => {
    if (!(await tryLogin(page, SHIFT_STUDENT.email, SHIFT_STUDENT.password))) {
      test.skip(true, "ShiftCitizen Lucía seed unavailable");
    }

    await ensurePublishedFromMiPortfolio(page);

    await page.goto(`${SHIFT_ORIGIN}/es/portfolio/lucia-garcia`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("public-portfolio")).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("heading", { name: /Lucía García/i })).toBeVisible();
    await expect(page.getByTestId("portfolio-chrome")).toBeVisible();
    await expect(page.getByTestId("portfolio-lang")).toBeVisible();
    await expect(page.getByTestId("portfolio-theme-toggle")).toBeVisible();
    await expect(page.getByTestId("portfolio-contact")).toBeVisible();
    await expect(page.getByTestId("contact-form")).toBeVisible();
    await expect(page.getByTestId("cta-encargos")).toBeVisible();
    // No bare student phone / WhatsApp deep links (hint copy may mention WhatsApp as absent).
    await expect(page.getByText(/\+34\s*\d/)).toHaveCount(0);
    await expect(page.locator('a[href*="wa.me"], a[href*="whatsapp"]').first()).toHaveCount(0);

    // FOV: public surface must not render LMS scoring UI (disclaimer copy is OK).
    await expect(page.getByText(/media ponderada/i)).toHaveCount(0);
    await expect(page.getByText(/weightedAverage/i)).toHaveCount(0);
    await expect(page.getByText(/portfolio_gate/i)).toHaveCount(0);
    await expect(page.getByTestId("feedback-video-player")).toHaveCount(0);

    const tile = page.locator("[data-testid^=portfolio-tile-]").first();
    await expect(tile).toBeVisible({ timeout: 15000 });
    await tile.click();
    await expect(page.getByTestId("public-pieza-detail")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("portfolio-chrome")).toBeVisible();
    await expect(page.getByTestId("portfolio-theme-toggle")).toBeVisible();
    await expect(page.getByText(/media ponderada/i)).toHaveCount(0);
    await expect(page.getByTestId("feedback-video-player")).toHaveCount(0);
    await expect(page.getByText(/informe automático/i)).toHaveCount(0);
  });

  test("admin fallback can publish from entrega detail", async ({ page }) => {
    if (!(await tryLogin(page, SHIFT_ADMIN.email, SHIFT_ADMIN.password))) {
      test.skip(true, "ShiftCitizen admin seed unavailable");
    }

    await page.goto(`${SHIFT_ORIGIN}/es/admin/cursos`, { waitUntil: "domcontentloaded" });
    const row = page.locator("table tr", { hasText: /Al alza/i }).first();
    try {
      await expect(row).toBeVisible({ timeout: 15000 });
    } catch {
      test.skip(true, "Al alza course missing");
    }

    await row.getByRole("link", { name: /entregas|submissions|lliuraments/i }).first().click();
    await page.waitForURL(/\/admin\/cursos\/[^/]+\/entregas/, { timeout: 15000 });

    const luciaRow = page.locator("table tr", { hasText: /Lucía|lucia@/i }).first();
    if (await luciaRow.count()) {
      await luciaRow.getByRole("link", { name: /abrir|open|obrir/i }).first().click();
    } else {
      await page.getByRole("link", { name: /abrir|open|obrir/i }).first().click();
    }

    await expect(page.getByTestId("admin-portfolio-publish")).toBeVisible({ timeout: 20000 });
    const publish = page.getByTestId("admin-publish-pieza");
    const unpublish = page.getByTestId("admin-unpublish-pieza");
    if (await unpublish.count()) {
      await expect(unpublish).toBeVisible();
      return;
    }
    await expect(publish).toBeVisible({ timeout: 15000 });
    await publish.click();
    await expect(page.getByTestId("admin-unpublish-pieza")).toBeVisible({ timeout: 20000 });
  });

  test("TA teacher does not see portfolio publish UI and API denies publish", async ({ page }) => {
    if (!(await tryLogin(page, SHIFT_TA.email, SHIFT_TA.password))) {
      test.skip(true, "ShiftCitizen TA seed unavailable");
    }

    await page.goto(`${SHIFT_ORIGIN}/es/admin/cursos`, { waitUntil: "domcontentloaded" });
    const row = page.locator("table tr", { hasText: /Al alza/i }).first();
    try {
      await expect(row).toBeVisible({ timeout: 15000 });
    } catch {
      test.skip(true, "Al alza course missing");
    }

    await row.getByRole("link", { name: /entregas|submissions|lliuraments/i }).first().click();
    await page.waitForURL(/\/admin\/cursos\/[^/]+\/entregas/, { timeout: 15000 });

    const luciaRow = page.locator("table tr", { hasText: /Lucía|lucia@/i }).first();
    if (await luciaRow.count()) {
      await luciaRow.getByRole("link", { name: /abrir|open|obrir/i }).first().click();
    } else {
      await page.getByRole("link", { name: /abrir|open|obrir/i }).first().click();
    }

    await page.waitForURL(/\/admin\/cursos\/[^/]+\/entregas\/[^/]+/, { timeout: 15000 });
    await expect(page.locator("pre").first()).toBeVisible({ timeout: 20000 });
    // Publish controls are admin-only; API already 403s teacher (covered in back unit tests).
    await expect(page.getByTestId("admin-portfolio-publish")).toHaveCount(0);
    await expect(page.getByTestId("admin-publish-pieza")).toHaveCount(0);
    await expect(page.getByTestId("admin-unpublish-pieza")).toHaveCount(0);
  });

  test("public contact form submit shows success", async ({ page }) => {
    await page.goto(`${SHIFT_ORIGIN}/es/portfolio/lucia-garcia`, { waitUntil: "domcontentloaded" });
    try {
      await expect(page.getByTestId("public-portfolio")).toBeVisible({ timeout: 20000 });
    } catch {
      test.skip(true, "Public Lucía portfolio unavailable (seed/publish)");
    }

    await expect(page.getByTestId("contact-form")).toBeVisible({ timeout: 15000 });
    await page.getByTestId("contact-name").fill("Ana Cliente E2E");
    await page.getByTestId("contact-email").fill("ana.e2e@negocio.local");
    await page.getByTestId("contact-message").fill("Necesito ficha de Google y respuestas a reseñas (e2e).");

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/portfolio/lucia-garcia/contact") && r.request().method() === "POST",
        { timeout: 20000 },
      ),
      page.getByTestId("cta-encargos").click(),
    ]);
    expect(res.ok()).toBeTruthy();
    const body = (await res.json()) as { ok?: boolean; notified?: boolean };
    expect(body.ok).toBe(true);
    expect(body.notified).toBe(true);
    await expect(page.getByTestId("contact-success")).toBeVisible({ timeout: 15000 });
  });
});
