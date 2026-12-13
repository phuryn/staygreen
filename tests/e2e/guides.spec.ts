import { expect, test } from "@playwright/test";
import { AGENT_GUIDE_SLUG, GUIDE_INDEX, guidePath, publishedGuides } from "../../src/lib/guides";
import { destinations } from "../../src/lib/site-navigation";
import { THEME_COOKIE } from "../../src/lib/theme-cookie";
import { BASE_URL } from "./web-server";
import { expectInertSpecimen, unexpectedSpecimenRequests } from "./support/site-specimens";

const guides = publishedGuides();

for (const [width, height, touch] of [[390, 844, true], [1280, 900, false]] as const) {
  for (const theme of ["light", "dark"] as const) {
    test.describe(`guides at ${width}px in ${theme}`, () => {
      test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme: theme });

      test("the index and every guide fit and the pictures cannot focus or call a service", async ({ page, context }) => {
        test.setTimeout(90_000);
        await context.addCookies([{ name: THEME_COOKIE, value: theme, url: BASE_URL }]);
        const unexpected = unexpectedSpecimenRequests(page);

        const checkWidth = async () => {
          await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          expect(await page.evaluate(() => ({
            scroll: document.documentElement.scrollWidth,
            client: document.documentElement.clientWidth,
          })), page.url()).toEqual({ scroll: width, client: width });
        };

        await page.goto(GUIDE_INDEX.href, { waitUntil: "domcontentloaded" });
        await checkWidth();
        await expect(page.locator("main h1")).toHaveText(GUIDE_INDEX.title);
        const indexLinks = page.locator("main .guide-index-row");
        expect(await indexLinks.evaluateAll(links => links.map(link => link.getAttribute("href"))))
          .toEqual(guides.map(({ slug }) => guidePath(slug)));

        for (const { slug, title } of guides) {
          expect((await page.goto(guidePath(slug), { waitUntil: "domcontentloaded" }))?.status(), slug).toBe(200);
          await expect(page.locator("main h1")).toHaveText(title);
          await checkWidth();
          const figures = page.locator("main figure.guide-figure");
          expect(await figures.count()).toBeGreaterThan(0);
          for (const figure of await figures.all()) await expectInertSpecimen(figure);
        }
        expect(unexpected).toEqual([]);
      });
    });
  }
}

test("the guide stays within the reading frame at the 320px floor", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 320, height: 844 });
  for (const path of [GUIDE_INDEX.href, ...guides.map(({ slug }) => guidePath(slug))]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
  }
});

test("dashboard section headings sit inside the framed guide pictures", async ({ page }) => {
  for (const [slug, heading] of [["choose-where-alerts-go", "Which alerts go where"], [AGENT_GUIDE_SLUG, "Connect your agent"]] as const) {
    await page.goto(guidePath(slug));
    const title = page.locator(".guide-specimen-framed").getByRole("heading", { name: heading, includeHidden: true });
    await expect(title).toBeVisible();
    await expect(page.getByRole("heading", { name: heading, exact: true })).toHaveCount(0);
  }
});

test("the agent guides show commands and example addresses for the serving instance", async ({ page }) => {
  await page.goto(guidePath(AGENT_GUIDE_SLUG));
  const picture = page.locator('[data-guide-picture="agent"]');
  await expect(picture).toContainText(`${BASE_URL}/mcp`);
  await expect(picture).toContainText(`${BASE_URL}/api/v1/<tool_name>`);
  await expect(page.locator("#connect-claude-code pre")).toHaveText(`claude mcp add --transport http staygreen ${BASE_URL}/mcp`);
  await expect(page.locator("#connect-codex pre")).toContainText(`codex mcp add staygreen --url ${BASE_URL}/mcp`);

  await page.goto(guidePath("use-the-rest-api"));
  await expect(page.locator("#call-a-tool pre")).toContainText(`curl --request POST ${BASE_URL}/api/v1/get_status`);
});

test("a reader can open a guide, jump to a step and continue to the next guide", async ({ page }) => {
  await page.goto(GUIDE_INDEX.href);
  const [first, next] = guides;
  await page.locator("main").getByRole("link", { name: new RegExp(first.title) }).click();
  await expect(page).toHaveURL(new URL(guidePath(first.slug), BASE_URL).href);
  const jump = page.getByRole("navigation", { name: "In this guide" }).getByRole("link").nth(1);
  const fragment = (await jump.getAttribute("href"))!;
  await jump.click();
  await expect(page).toHaveURL(new URL(`${guidePath(first.slug)}${fragment}`, BASE_URL).href);
  await expect(page.locator(fragment).getByRole("heading")).toBeInViewport();
  const onward = page.getByRole("navigation", { name: "Continue reading" });
  const product = destinations[first.product];
  await expect(onward.locator(`a[href="${product.href}"]`)).toHaveCount(product.built ? 1 : 0);
  await onward.getByRole("link", { name: `Next guide · ${next.title}` }).click();
  await expect(page).toHaveURL(new URL(guidePath(next.slug), BASE_URL).href);
  await page.goBack();
  await expect(page).toHaveURL(new URL(`${guidePath(first.slug)}${fragment}`, BASE_URL).href);
});

test("the docs aliases redirect to the index and an unknown guide returns 404", async ({ request }) => {
  for (const path of ["/docs", "/docs/old/getting-started"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe(GUIDE_INDEX.href);
  }
  const unknown = await request.get("/guides/no-such-guide");
  expect(unknown.status()).toBe(404);
  expect(await unknown.text()).not.toContain('rel="canonical"');
});

test("Support opens the published agent guide", async ({ page }) => {
  await page.goto("/support");
  await page.getByRole("link", { name: "Connect Claude Code or Codex" }).click();
  await expect(page).toHaveURL(new URL(guidePath(AGENT_GUIDE_SLUG), BASE_URL).href);
});
