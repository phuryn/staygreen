import { expect, test, type Page } from "@playwright/test";
import { destinations, headerGroups, publishedProductPaths } from "../../src/lib/site-navigation";

const desktop = { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false };
const cutoff = 768;
const footer = (page: Page) => page.locator("footer.site-foot");
const bar = (page: Page) => page.locator(".site-head-row");
const product = (page: Page) => bar(page).getByRole("button", { name: "Product", exact: true });
const menu = (page: Page) => bar(page).getByRole("button", { name: "Menu", exact: true });
const sheet = (page: Page) => page.getByRole("dialog", { name: "Site menu" });

test.describe("desktop site navigation", () => {
  test.use(desktop);

  test("opens a disclosure by click and keyboard and closes it on navigation", async ({ page }) => {
    await page.goto("/");
    const trigger = product(page);
    await trigger.hover();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const link = page.getByRole("link", { name: "Scan your app", exact: true }).filter({ visible: true }).and(page.locator(".site-nav-item"));
    await expect(link).toHaveAccessibleDescription(destinations.scan.description);
    const triggerBox = (await trigger.boundingBox())!;
    const panelBox = (await page.locator("#site-nav-product").boundingBox())!;
    expect(panelBox.x).toBeCloseTo(triggerBox.x, 0);
    expect(panelBox.y).toBeGreaterThanOrEqual(triggerBox.y + triggerBox.height);
    await page.keyboard.press("Tab");
    await expect(page.locator("#site-nav-product a").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await link.click();
    await expect(page).toHaveURL(/\/scan$/);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  test("fits the complete desktop row above the cutoff and returns focus across it", async ({ page }) => {
    await page.setViewportSize({ width: cutoff, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // Measure the real row at the cutoff. Include the two controls future stages will
    // expose by measuring copies of live controls with the same labels and styles.
    const needed = await bar(page).evaluate((row) => {
      const nav = row.querySelector<HTMLElement>(".site-nav")!;
      const pages = row.querySelector<HTMLElement>(".site-nav-pages")!;
      const account = row.querySelector<HTMLElement>(".site-nav-account")!;
      const sample = nav.cloneNode(true) as HTMLElement;
      sample.style.flex = "none";
      const samplePages = sample.querySelector<HTMLElement>(".site-nav-pages")!;
      if (!pages.textContent!.includes("Works with")) {
        const button = samplePages.querySelector("button")!.cloneNode(true) as HTMLButtonElement;
        button.firstChild!.textContent = "Works with";
        samplePages.appendChild(button);
      }
      if (!pages.textContent!.includes("Guides")) {
        const link = samplePages.querySelector("a.site-nav-link")!.cloneNode(true) as HTMLAnchorElement;
        link.textContent = "Guides";
        samplePages.appendChild(link);
      }
      nav.after(sample);
      const rowStyle = getComputedStyle(row);
      const base = row.querySelector(".site-brand")!.getBoundingClientRect().width + parseFloat(rowStyle.columnGap) +
        parseFloat(rowStyle.paddingLeft) + parseFloat(rowStyle.paddingRight);
      const width = base + sample.getBoundingClientRect().width;
      const signInWidth = account.getBoundingClientRect().width;
      const sampleAccount = sample.querySelector<HTMLElement>(".site-nav-account")!;
      sampleAccount.querySelector(".btn-primary")!.remove();
      sampleAccount.querySelector("a")!.textContent = "Open dashboard";
      const memberExtra = Math.max(0, sampleAccount.getBoundingClientRect().width - signInWidth);
      sample.remove();
      return Math.ceil(width + memberExtra);
    });
    expect(needed + 17 + 16).toBeLessThanOrEqual(cutoff);
    await expect(menu(page)).toBeHidden();
    await product(page).click();
    await page.keyboard.press("Tab");
    await expect(page.locator("#site-nav-product a").first()).toBeFocused();
    await page.setViewportSize({ width: cutoff - 1, height: 900 });
    await expect(menu(page)).toBeFocused();
    await expect(page.locator("#site-nav-product")).toBeHidden();
    await menu(page).click();
    await expect(sheet(page)).toBeVisible();
    await page.setViewportSize({ width: cutoff, height: 900 });
    await expect(sheet(page)).toBeHidden();
    await expect(product(page)).toBeFocused();
  });

  test("the account hint is client-side for both Clerk cookie names and ignores zero and empty", async ({ page, context }) => {
    for (const [name, value, signedIn] of [
      ["__client_uat", "123", true],
      ["__client_uat_test", "123", true],
      ["__client_uat", "0", false],
      ["__client_uat_test", "", false],
    ] as const) {
      // Seed the browser after the response, so Clerk middleware verifies a genuinely anonymous
      // request. The synthetic cookie is only a display hint for the header.
      await context.clearCookies();
      await page.goto("about:blank");
      await page.route("**/", async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, headers: { ...response.headers(), "set-cookie": `${name}=${value}; Path=/` } });
      }, { times: 1 });
      await page.goto("/");
      const nav = bar(page).getByRole("navigation", { name: "Site" });
      if (signedIn) {
        await expect(nav.getByRole("link", { name: "Open dashboard" })).toHaveAttribute("href", "/app");
        await expect(nav.getByRole("link", { name: "Start free" })).toHaveCount(0);
        await page.setViewportSize({ width: 320, height: 844 });
        await expect(bar(page).getByRole("link", { name: "Open dashboard" })).toBeVisible();
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
        await page.setViewportSize(desktop.viewport);
      } else {
        await expect(nav.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/app");
        await expect(nav.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/sign-up");
      }
    }
  });

  test("walks each rendered destination and marks external footer links", async ({ page, request }) => {
    await page.goto("/");
    for (const area of [bar(page), footer(page)]) {
      await expect(area.getByRole("link", { name: "Guides", exact: true })).toHaveAttribute("href", "/guides");
    }
    await expect(footer(page).getByRole("link", { name: "Brand kit", exact: true })).toHaveAttribute("href", "/brand");
    for (const group of headerGroups) {
      await bar(page).getByRole("button", { name: group.label, exact: true }).click();
      await expect(page.locator(`#site-nav-${group.id}`)).toBeVisible();
    }
    // Include each disclosure even though auto popovers let only one be open at a time.
    // The brand spec exercises the logo popover's file downloads.
    const links = await page.locator(".site-head a:not([download]), footer.site-foot a").evaluateAll((anchors: HTMLAnchorElement[]) =>
      anchors.map((a) => ({ href: a.getAttribute("href")!, target: a.target, rel: a.rel })));
    const registered = Object.values(destinations);
    expect(links.length).toBeGreaterThan(10);
    for (const href of publishedProductPaths) {
      await expect(bar(page).locator(`a[href="${href}"]`)).toHaveCount(1);
      await expect(footer(page).locator(`a[href="${href}"]`)).toBeVisible();
    }
    for (const { href, target, rel } of new Map(links.map((link) => [link.href, link])).values()) {
      expect(registered.some((destination) => destination.href === href && destination.built), href).toBe(true);
      expect(href).not.toContain("#");
      if (href.startsWith("/")) {
        const response = await request.get(href);
        expect(response.status(), href).toBe(200);
      } else if (href !== destinations.maker.href) {
        expect(target, href).toBe("_blank");
        expect(rel, href).toContain("noopener");
      }
    }
  });
});

test("the phone menu traps focus, closes with Escape and returns focus after navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(bar(page).getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/sign-up");
  await menu(page).click();
  await expect(sheet(page)).toBeVisible();
  for (const href of publishedProductPaths) {
    await expect(sheet(page).locator(`a[href="${href}"]`)).toBeVisible();
  }
  await expect(sheet(page).getByRole("button", { name: "Close menu" })).toBeFocused();
  await bar(page).locator(".site-brand").evaluate((link: HTMLElement) => link.focus());
  await expect(sheet(page).getByRole("button", { name: "Close menu" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(sheet(page).getByRole("link").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeHidden();
  await expect(menu(page)).toBeFocused();
  await menu(page).click();
  await sheet(page).getByRole("link", { name: "Guides", exact: true }).click();
  await expect(page).toHaveURL(/\/guides$/);
  await expect(sheet(page)).toBeHidden();
  await expect(menu(page)).toBeFocused();
});

for (const [width, height, touch] of [[1280, 900, false], [390, 844, true]] as const) {
  test.describe(`site chrome at ${width}px`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

    test("holds the same frame edges across public pages", async ({ page }) => {
      const measure = async (path: string) => {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        return page.evaluate(async () => {
          await document.fonts.ready;
          const edges = (selector: string) => {
            const el = document.querySelector(selector)!;
            const box = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            return [box.left + parseFloat(style.paddingLeft), box.right - parseFloat(style.paddingRight)];
          };
          return { head: edges(".site-head-row"), foot: edges(".site-foot > .wrap"), width: document.documentElement.clientWidth };
        });
      };
      const home = await measure("/");
      expect(home.head).toEqual(home.foot);
      expect(home.width).toBe(width);
      for (const path of ["/pricing", "/scan", "/guides", "/support", "/bot", "/legal/terms", "/legal/privacy", "/sign-in", "/sign-up",
        ...publishedProductPaths, "/unsubscribe/invalid", "/alerts/confirm/invalid", "/site-navigation-404"]) {
        expect(await measure(path), path).toEqual(home);
      }
    });

    test("sizes and underlines footer rows for the pointer", async ({ page }) => {
      await page.goto("/support");
      const links = footer(page).locator(".foot-link");
      for (const link of await links.all()) expect((await link.boundingBox())!.height).toBe(touch ? 44 : 28);
      if (!touch) {
        await links.first().hover();
        await expect(links.first()).toHaveCSS("text-decoration-line", "underline");
      }
    });
  });
}
