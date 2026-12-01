import { expect, type Page, test } from "@playwright/test";
import { loginAsBrowser, loginAsBrowserOnHost } from "./helpers";

const base = new URL(process.env.NEXTAUTH_URL || "http://localhost:3000");
const SHIFT_ORIGIN = `${base.protocol}//shiftcitizen.localhost:${base.port || "80"}`;
const LOCAL_ORIGIN = `${base.protocol}//localhost:${base.port || "80"}`;

const SHIFT_ADMIN = { email: "admin@shiftcitizen.org", password: "admin123" };
const FALLBACK_ADMIN = { email: "admin@fundacionaltius.org", password: "admin123" };

async function tryLoginShiftAdmin(page: Page): Promise<"shift" | "local" | null> {
  try {
    await loginAsBrowserOnHost(page, SHIFT_ORIGIN, SHIFT_ADMIN.email, SHIFT_ADMIN.password);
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

test.describe("KL-E-026 course assignment submissions (TA)", () => {
  test("admin can open Al alza entregas when seed exists", async ({ page }) => {
    const mode = await tryLoginShiftAdmin(page);
    test.skip(!mode, "Admin login unavailable (backend/seed not running)");

    const origin = mode === "shift" ? SHIFT_ORIGIN : LOCAL_ORIGIN;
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
  });
});
