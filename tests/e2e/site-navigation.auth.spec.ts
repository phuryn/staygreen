import { COMPANY } from "../../src/lib/legal";
import { appFooterLinks } from "../../src/lib/site-navigation";
import { expect, test } from "./support/fixtures";

test("the rail and Settings share a theme, including the phone drawer", async ({ page }) => {
  await page.goto("/app/settings");
  const rail = page.getByRole("complementary", { name: "Workspace" });
  const dark = page.getByRole("radio", { name: "Dark", exact: true });
  const auto = page.getByRole("radio", { name: "Match my device", exact: true });
  await expect(auto).toBeChecked();
  await rail.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(dark).toBeChecked();
  await auto.check();
  await expect(rail.getByRole("button", { name: "Switch to dark theme" })).toBeVisible();
  await dark.check();
  await expect(rail.getByRole("button", { name: "Switch to light theme" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await drawer.getByRole("button", { name: "Switch to light theme" }).click();
  await drawer.getByRole("button", { name: "Close menu" }).click();
  await expect(auto).toBeChecked();
});

test("the shared app footer opens each destination separately and keeps the builder on the page", async ({ page }) => {
  for (const path of ["/app", "/app/settings"]) {
    await page.goto(path);
    const footer = page.locator("footer.app-foot");
    await expect(page.getByRole("navigation", { name: "Help" }).getByRole("link", { name: "Support", exact: true })).toHaveAttribute("href", "/support");
    await expect(footer).toContainText(COMPANY.name);
    expect(await footer.getByRole("link").evaluateAll((links) => links.map((link) => link.getAttribute("href"))))
      .toEqual(appFooterLinks.map(({ href }) => href));
    for (const link of await footer.getByRole("link").all()) {
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noopener/);
    }
    const help = page.getByRole("navigation", { name: "Help" });
    for (const link of [footer.getByRole("link", { name: /^Guides/ }), help.getByRole("link", { name: /^Guides/ })]) {
      await expect(link).toHaveAttribute("target", "_blank");
      const opened = page.waitForEvent("popup");
      await link.click();
      const tab = await opened;
      await expect(tab).toHaveURL(/\/guides$/);
      await expect(tab.locator("main h1")).toHaveText("Guides");
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await tab.close();
    }
  }
});

test("a real Clerk member stays on the public landing and can open the dashboard", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  const nav = page.locator(".site-head-row").getByRole("navigation", { name: "Site" });
  await nav.getByRole("link", { name: "Open dashboard" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("complementary", { name: "Workspace" })).toBeVisible();
});
