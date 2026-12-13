import { expect, test } from "@playwright/test";
import { guidePath } from "../../src/lib/guides";
import { built, isBuilt } from "../../src/lib/launch";
import { offers, usd } from "../../src/lib/plan-offer";
import { limits } from "../../src/lib/plans";
import { productPages } from "../../src/lib/product-pages";
import { destinations } from "../../src/lib/site-navigation";
import { THEME_COOKIE } from "../../src/lib/theme-cookie";
import { expectOrganizationPrices } from "./support/pricing";
import { expectInertSpecimen, unexpectedSpecimenRequests } from "./support/site-specimens";
import { BASE_URL } from "./web-server";

/* What the front door claims (plan.md stage 4.1): its numbers come from the plan module, nothing
   on it pretends to run or to take payment before it does, and the promises a buyer relies on
   are on the page. The flags are read from `launch.ts`, so flipping one changes what these
   expect instead of breaking them. */

test("the landing shows one set of plans, its own cards with Clerk's lines and prices, and leaves Clerk's table to /pricing", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cl-pricingTable")).toHaveCount(0);
  const [free, builder] = [page.locator(".lp-plan").nth(0), page.locator(".lp-plan").nth(1)];
  await expect(page.locator(".lp-plan")).toHaveCount(2);
  for (const line of offers.free.lines) await expect(free).toContainText(line);
  for (const line of offers.builder.lines) await expect(builder).toContainText(line);
  await expect(free).toContainText(`${limits.free.monitors} monitors`);
  await expect(builder).toContainText(`${limits.builder.monitors} monitors`);
  await expect(builder).toContainText(usd(offers.builder.yearlyMonthly));
  await expect(builder).toContainText(usd(offers.builder.monthly));
  await expect(free.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/sign-up");
});

const setupGuidePath = guidePath("add-your-app");
const infrastructureGuidePath = guidePath("watch-certificates-dns-and-ports");
const agentGuidePath = guidePath(productPages.agents.guide);

for (const [width, height, touch] of [[320, 800, true], [390, 844, true], [1280, 900, false]] as const) {
  for (const theme of ["light", "dark"] as const) {
    test.describe(`home at ${width}px in ${theme}`, () => {
      test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme: theme });

      test("the result and setup pictures fit, cannot take focus, and make no requests", async ({ page, context }) => {
        await context.addCookies([{ name: THEME_COOKIE, value: theme, url: BASE_URL }]);
        const unexpected = unexpectedSpecimenRequests(page, [setupGuidePath, infrastructureGuidePath, agentGuidePath]);
        expect((await page.goto("/", { waitUntil: "domcontentloaded" }))?.status()).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expect(page.locator("body")).toHaveAttribute("data-clarity-mask", "True");
        const main = page.getByRole("main");
        await expect(main.getByRole("heading", { level: 1 })).toHaveText("Your app is up. Is it working?");
        const figures = main.locator("figure");
        await expect(figures).toHaveCount(5);
        const samples = main.locator("[data-guide-picture]");
        expect(await samples.evaluateAll(pictures => pictures.map(picture => picture.getAttribute("data-guide-picture"))))
          .toEqual(["result", "add-app", "suggestions", "telegram", "askone-status"]);
        await expect(main.locator(".lp-collage")).toContainText("Live voting");
        await expect(main.locator(".lp-collage")).toContainText("Telegram");
        await expect(main.locator(".lp-collage")).toContainText("Outage: Live voting");
        await expect(main.locator(".lp-hero .lp-channels")).toHaveText("TelegramSlackDiscordEmailWebhook");
        await expect.poll(() => main.locator(".lp-hero .lp-channels img").evaluateAll(images =>
          images.map(image => (image as HTMLImageElement).naturalWidth > 0))).toEqual([true, true]);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])).toEqual([width, width]);
        for (const figure of await figures.all()) await expectInertSpecimen(figure);
        await expect(main.locator("[data-guide-picture] :is([src], [srcset], a[href])")).toHaveCount(0);
        expect(unexpected).toEqual([]);
      });
    });
  }
}

test("the landing links to live destinations and leaves the comparison to pricing", async ({ page, request }) => {
  test.setTimeout(60_000);
  const { start, scan, uptime, cron, stripe, supabase, alerts, statusPages, agents, pricing, privacy } = destinations;
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.locator(".cmp, .hx, .cx, .terminal")).toHaveCount(0);
  expect(await main.locator(".lp-checks a").evaluateAll(links => links.map(link => link.getAttribute("href"))))
    .toEqual([uptime.href, cron.href, stripe.href, supabase.href, infrastructureGuidePath, infrastructureGuidePath]);
  const paths = await main.locator("a[href]").evaluateAll(links => [...new Set(links.map(link => link.getAttribute("href")))].sort());
  expect(paths).toEqual([
    start.href, scan.href, uptime.href, cron.href, stripe.href, supabase.href, alerts.href, statusPages.href, agents.href, pricing.href, privacy.href,
    setupGuidePath, infrastructureGuidePath, agentGuidePath,
  ].sort());
  for (const path of paths) expect((await request.get(path!)).status(), path!).toBe(200);
  await main.getByRole("link", { name: "Compare plans and prices" }).click();
  await expect(page).toHaveURL(new URL(pricing.href, BASE_URL).href);
  await expect(page.locator("section.cmp")).toHaveCount(1);
});

for (const path of ["/pricing"]) {
  test(`${path} loads organization prices, defaults to yearly and fits a phone`, async ({ page }) => {
    await page.goto(path);
    await expectOrganizationPrices(page);
    await expect(page.getByRole("link", { name: "Open workspace billing" })).toHaveAttribute("href", "/app/billing");
    for (const width of [320, 360, 390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    }
  });
}

test("while billing isn't built, no Builder button offers to take payment", async ({ page }) => {
  test.skip(isBuilt("billing"), "billing is built");
  for (const path of ["/", "/pricing"]) {
    await page.goto(path);
    await expect(page.getByText("Builder isn’t on sale yet.").first(), path).toBeVisible();
    await expect(page.getByRole("link", { name: /^(Start with|Upgrade to|Buy) Builder/ }), path).toHaveCount(0);
    expect(await page.locator("a[href*='checkout'], form[action*='checkout']").count(), path).toBe(0);
  }
});

test("while nothing checks monitors, every public page says so", async ({ page }) => {
  test.skip(built.probes && built.alerts, "probes and alerts are built");
  for (const path of ["/", "/pricing", "/scan"]) {
    await page.goto(path);
    await expect(page.getByText("Staygreen is still being built."), path).toBeVisible();
  }
});

test("pricing carries the refund-if-we-close promise, and the comparison is dated with its sources", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByText("What if Staygreen shuts down?")).toBeVisible();
  await expect(page.getByText("You get a refund for the unused part of your plan.")).toBeVisible();
  const cmp = page.locator("section.cmp");
  // The prices' date, and the date the "Not offered" rows were read.
  await expect(cmp.locator("time")).toHaveCount(2);
  for (const time of await cmp.locator("time").all()) await expect(time).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
  for (const name of ["UptimeRobot", "Better Stack", "OpenStatus", "Hyperping"]) {
    await expect(cmp.locator(".cmp-foot").getByRole("link", { name })).toHaveAttribute("href", /^https:\/\//);
  }
});

test("the scan page runs no scan until the scan is built", async ({ page }) => {
  test.skip(isBuilt("scan"), "the scan is built");
  await page.goto("/scan");
  await expect(page.getByRole("heading", { level: 1, name: "What could fail without you noticing?" })).toBeVisible();
  await expect(page.locator("main form, main input, main textarea")).toHaveCount(0);
  // Open the phone menu first so the absence is measured on the surface a visitor sees.
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "Site menu" });
  await expect(menu.getByRole("link", { name: "Pricing" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Scan your app" })).toHaveCount(0);
});

test("an address with nothing behind it is a real 404 in the site's frame", async ({ page }) => {
  const res = await page.goto("/no-such-page-here");
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle(/Not found/);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "Site menu" });
  await expect(menu.getByRole("link", { name: "Pricing" })).toHaveAttribute("href", "/pricing");
});
