import { expect, test } from "@playwright/test";
import { guidePath, publishedGuides } from "../../src/lib/guides";
import { productPages, SETUP_LABEL, type ProductKey } from "../../src/lib/product-pages";
import { destinations } from "../../src/lib/site-navigation";
import { THEME_COOKIE } from "../../src/lib/theme-cookie";
import { expectInertSpecimen, unexpectedSpecimenRequests } from "./support/site-specimens";
import { BASE_URL } from "./web-server";

const products = Object.keys(productPages) as ProductKey[];
const guidePaths = products.map(key => guidePath(productPages[key].guide));

for (const [width, height, touch] of [[390, 844, true], [1280, 900, false]] as const) {
  for (const theme of ["light", "dark"] as const) {
    test.describe(`product pages at ${width}px in ${theme}`, () => {
      test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme: theme });

      test("every page fits, shows its actions, and its specimen sends no requests", async ({ page, context }) => {
        test.setTimeout(90_000);
        await context.addCookies([{ name: THEME_COOKIE, value: theme, url: BASE_URL }]);
        const unexpected = unexpectedSpecimenRequests(page, guidePaths);
        for (const product of products) {
          const entry = productPages[product];
          const path = destinations[product].href;
          expect((await page.goto(path, { waitUntil: "domcontentloaded" }))?.status(), path).toBe(200);
          await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
          await expect(page.locator("body")).toHaveAttribute("data-clarity-mask", "True");
          const main = page.getByRole("main");
          await expect(main.getByRole("heading", { level: 1 })).toHaveText(entry.headline);
          await expect(main.getByRole("link", { name: SETUP_LABEL })).toHaveAttribute("href", guidePath(entry.guide));
          const own = publishedGuides().filter(guide => guide.product === product);
          const list = main.getByRole("region", { name: own.length > 1 ? "Step-by-step guides" : "Step-by-step guide" });
          expect(await list.getByRole("link").evaluateAll(links => links.map(link => link.getAttribute("href"))))
            .toEqual([entry.guide, ...own.map(guide => guide.slug).filter(slug => slug !== entry.guide)].map(guidePath));
          expect(await main.getByRole("link", { name: "Start free" }).evaluateAll(links => links.map(link => link.getAttribute("href"))))
            .toEqual([destinations.start.href, destinations.start.href]);
          await expect(main.getByRole("link", { name: "Scan your app" })).toHaveAttribute("href", destinations.scan.href);
          await expect(main.locator(".product-points h2")).toHaveCount(3);
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]), path).toEqual([width, width]);
          if (entry.picture === "disagree") {
            await expect(main.getByRole("button", { name: "Break the database" })).toBeVisible();
          } else {
            await expectInertSpecimen(main.locator("figure"));
          }
        }
        expect(unexpected).toEqual([]);
      });
    });
  }
}

test("each product opens its guide and each guide links back to its product", async ({ page }) => {
  test.setTimeout(90_000);
  for (const product of products) {
    const destination = destinations[product];
    await page.goto(destination.href);
    await page.getByRole("link", { name: SETUP_LABEL }).click();
    await expect(page).toHaveURL(new URL(guidePath(productPages[product].guide), BASE_URL).href);
    await page.getByRole("navigation", { name: "Continue reading" }).getByRole("link", { name: destination.label, exact: true }).click();
    await expect(page).toHaveURL(new URL(destination.href, BASE_URL).href);
  }
  for (const guide of publishedGuides()) {
    if (productPages[guide.product].guide === guide.slug) continue;
    await page.goto(guidePath(guide.slug));
    const destination = destinations[guide.product];
    await expect(page.getByRole("navigation", { name: "Continue reading" }).getByRole("link", { name: destination.label, exact: true }))
      .toHaveAttribute("href", destination.href);
  }
});

test("the uptime demo confirms a sample failure and recovers without calling a service", async ({ page }) => {
  const unexpected = unexpectedSpecimenRequests(page, guidePaths);
  await page.goto("/uptime-monitoring");
  const demo = page.locator(".hx");
  await expect(demo.getByText("larkspur.example/health")).toBeVisible();
  await demo.getByRole("button", { name: "Break the database" }).click();
  await expect(demo.getByText("Down", { exact: true })).toBeVisible();
  await expect(demo.getByText("Up", { exact: true })).toBeVisible();
  await demo.getByRole("button", { name: "Fix the database" }).click();
  await expect(demo.getByText("Down", { exact: true })).toHaveCount(0);
  await expect(demo.getByText("Up", { exact: true })).toHaveCount(2);
  expect(unexpected).toEqual([]);
});

test.describe("before the demo can run in the browser", () => {
  test.use({ javaScriptEnabled: false });

  test("the initial uptime picture keeps its interactive control disabled", async ({ page }) => {
    await page.goto("/uptime-monitoring");
    await expect(page.getByRole("button", { name: "Break the database" })).toBeDisabled();
    await expect(page.getByRole("link", { name: SETUP_LABEL })).toBeVisible();
  });
});

test("the agent transcript shows this instance's MCP endpoint and a fictional app", async ({ page }) => {
  await page.goto("/agents");
  const transcript = page.locator('[data-guide-picture="agent-transcript"]');
  await expect(transcript).toContainText(`Connected to ${BASE_URL}/mcp`);
  await expect(transcript).toContainText("larkspur.example");
  await expect(transcript).not.toContainText("larkspur.example/mcp");
});
