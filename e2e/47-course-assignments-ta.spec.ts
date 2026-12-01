import { expect, type Page, test } from "@playwright/test";
import { loginAsBrowser, loginAsBrowserOnHost } from "./helpers";

const base = new URL(process.env.NEXTAUTH_URL || "http://localhost:3000");
const SHIFT_ORIGIN = `${base.protocol}//shiftcitizen.localhost:${base.port || "80"}`;
const LOCAL_ORIGIN = `${base.protocol}//localhost:${base.port || "80"}`;

const SHIFT_TA = { email: "ta1@shiftcitizen.org", password: "ta-demo-1" };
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

async function findAlAlzaCourseHref(page: Page, origin: string): Promise<string | null> {
  await page.goto(`${origin}/es/admin/cursos`, { waitUntil: "load" });
  const row = page.locator("table tr", { hasText: /Al alza/i }).first();
  if ((await row.count()) === 0) return null;
  const edit = row.getByRole("button", { name: /editar|edit/i }).first();
  if ((await edit.count()) > 0) {
    await edit.click();
    await page.waitForURL(/\/admin\/cursos\/[^/]+$/, { timeout: 15000 });
    return page.url();
  }
  const link = row.getByRole("link").first();
  if ((await link.count()) > 0) {
    const href = await link.getAttribute("href");
    return href ? new URL(href, origin).toString() : null;
  }
  return null;
}

test.describe("al-alza-ta-lms-demo primary course", () => {
  test("TA opens entregas, reads rubric, saves comment without video", async ({ page }) => {
    const mode = await tryLoginShiftTa(page);
    test.skip(!mode, "TA/admin login unavailable (backend/seed not running)");

    const origin = mode === "shift" ? SHIFT_ORIGIN : LOCAL_ORIGIN;
    if (mode === "shift") {
      await page.goto(`${origin}/es/login`, { waitUntil: "load" });
      await expect(page.locator('img[alt="logo"]').first()).toHaveAttribute("src", /shiftcitizen/);
    }

    const courseUrl = await findAlAlzaCourseHref(page, origin);
    test.skip(!courseUrl, "Al alza course not found — ShiftCitizen seed not configured");
    if (!courseUrl) return;

    await page.goto(courseUrl, { waitUntil: "load" });
    const entregasLink = page.getByRole("link", { name: /entregas|submissions/i }).first();
    await expect(entregasLink).toBeVisible({ timeout: 15000 });
    await entregasLink.click();
    await page.waitForURL(/\/admin\/cursos\/[^/]+\/entregas/, { timeout: 15000 });

    await expect(page.getByRole("heading", { name: /entregas|submissions/i }).first()).toBeVisible({
      timeout: 15000,
    });

    const openBtn = page.getByRole("link", { name: /abrir|open/i }).first();
    if ((await openBtn.count()) === 0) {
      test.skip(true, "No submissions listed for Al alza");
      return;
    }

    await openBtn.click();
    await page.waitForURL(/\/admin\/cursos\/[^/]+\/entregas\/[^/]+/, { timeout: 15000 });
    await expect(page.locator("pre").first()).toBeVisible({ timeout: 15000 });

    const comment = `Comentario TA demo ${Date.now()}`;
    await page.getByRole("textbox").fill(comment);
    await page.getByRole("button", { name: /guardar comentario|save comment/i }).click();
    await expect(page.getByText(comment)).toBeVisible({ timeout: 15000 });

    // Video control present; product does not require upload to keep comment
    await expect(page.locator('input[type="file"][accept*="video"]').first()).toBeVisible();
  });
});

test.describe("al-alza-ta-lms-demo exception course", () => {
  test("empty comment cannot be submitted", async ({ page }) => {
    const mode = await tryLoginShiftTa(page);
    test.skip(!mode, "TA/admin login unavailable");
    const origin = mode === "shift" ? SHIFT_ORIGIN : LOCAL_ORIGIN;
    const courseUrl = await findAlAlzaCourseHref(page, origin);
    test.skip(!courseUrl, "Al alza course not found");
    if (!courseUrl) return;
    await page.goto(courseUrl, { waitUntil: "load" });
    await page.getByRole("link", { name: /entregas|submissions/i }).first().click();
    await page.waitForURL(/\/entregas/, { timeout: 15000 });
    const openBtn = page.getByRole("link", { name: /abrir|open/i }).first();
    test.skip((await openBtn.count()) === 0, "No submissions");
    await openBtn.click();
    await page.waitForURL(/\/entregas\/[^/]+/, { timeout: 15000 });
    const save = page.getByRole("button", { name: /guardar comentario|save comment/i });
    await expect(save).toBeDisabled();
  });
});
