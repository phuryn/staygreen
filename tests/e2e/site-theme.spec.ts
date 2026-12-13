import { expect, test, type Page } from "@playwright/test";
import { THEME_COOKIE } from "../../src/lib/theme-cookie";

const nextTheme = (page: Page, theme: "light" | "dark") => page.getByRole("button", { name: `Switch to ${theme} theme`, exact: true });

test.describe("desktop theme switch", () => {
  test.use({ viewport: { width: 1280, height: 900 }, hasTouch: false, isMobile: false });

  test("flips the displayed theme, reloads from the cookie and returns to the device", async ({ page, context }) => {
    await page.goto("/");
    const root = page.locator("html");
    const preference = async () => (await context.cookies()).find(({ name }) => name === THEME_COOKIE)?.value;
    await expect(root).not.toHaveAttribute("data-theme");
    expect(await preference()).toBeUndefined();
    await nextTheme(page, "dark").click();
    await expect(root).toHaveAttribute("data-theme", "dark");
    expect(await preference()).toBe("dark");
    const response = await page.reload();
    expect(await response!.text()).toMatch(/<html[^>]*data-theme="dark"/);
    await nextTheme(page, "light").click();
    await expect(root).not.toHaveAttribute("data-theme");
    expect(await preference()).toBeUndefined();
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(nextTheme(page, "light")).toBeVisible();
    await expect(root).toHaveCSS("color-scheme", "dark");
  });
});

test("the phone menu has the labelled switch and stays open when it is used", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Site menu" });
  await expect(dialog.getByText("Switch to dark theme", { exact: true })).toBeVisible();
  await nextTheme(page, "dark").click();
  await expect(dialog).toBeVisible();
  await expect(nextTheme(page, "light")).toBeFocused();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

for (const width of [390, 1280]) {
  test.describe(`server-rendered chrome at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, isMobile: width === 390, hasTouch: width === 390, javaScriptEnabled: false });

    test("picks the icon and account fallback without hydration", async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: "__client_uat_test", value: "123", url: baseURL! }]);
      await page.goto("/");
      const openMenu = async () => {
        if (width === 390) await page.getByRole("button", { name: "Menu", exact: true }).click();
      };
      await openMenu();
      const publicNav = page.getByRole("navigation", { name: "Site", exact: true });
      await expect(publicNav.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/app");
      await expect(publicNav.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/sign-up");
      await expect(nextTheme(page, "dark").locator("svg.lucide-moon")).toBeVisible();
      await page.emulateMedia({ colorScheme: "dark" });
      await expect(nextTheme(page, "light").locator("svg.lucide-sun")).toBeVisible();
      await context.addCookies([{ name: THEME_COOKIE, value: "light", url: baseURL! }]);
      await page.reload();
      await openMenu();
      await expect(nextTheme(page, "dark").locator("svg.lucide-moon")).toBeVisible();
      await page.emulateMedia({ colorScheme: "light" });
      await context.addCookies([{ name: THEME_COOKIE, value: "dark", url: baseURL! }]);
      await page.reload();
      await openMenu();
      await expect(nextTheme(page, "light").locator("svg.lucide-sun")).toBeVisible();
    });
  });
}
