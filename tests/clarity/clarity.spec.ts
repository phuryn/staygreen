import { expect, test, type Page } from "@playwright/test";

/* Microsoft Clarity with the tag running (`playwright.clarity.config.ts` says how to run it).

   The unit suite (`tests/unit/clarity.test.ts`) holds the page's half in code. This holds what
   only a running tag shows: Clarity's script loads where it should, it reads both storage types
   as denied, and a fresh browser has no Clarity cookie on any domain, nothing in `localStorage`,
   `sessionStorage` or IndexedDB from it, after it has collected and uploaded. The project's own
   switch (cookies off) is half of that, and a person can flip it, so one test reads it from the
   settings Clarity serves inside the project's tag, and the suite runs at each release that
   touches a tagged page or the tag rather than once. Every test gets a fresh context,
   which is a fresh browser profile. */

const BASE = process.env.CLARITY_CHECK_URL ?? "";
const ID = process.env.CLARITY_CHECK_ID ?? "";

if (!BASE) console.warn("clarity:check skipped: set CLARITY_CHECK_URL to a deployment that has a Clarity project id.");
test.skip(!BASE, "CLARITY_CHECK_URL is not set");

/** Where a clean arrival starts the tag. The dashboard is left out: it needs an account. */
const TAGGED = ["/", "/pricing", "/scan", "/support", "/brand", "/guides", "/guides/add-your-app", "/legal/privacy", "/legal/terms", "/sign-in", "/sign-up", "/?utm_source=clarity-check"];

/** Where it must stay off: a parameter outside the campaign tags (an ad click id, Clerk's
 *  invitation ticket, a sign-in's way back), an alert email's confirm or unsubscribe page, a status page. */
const UNTAGGED = ["/?gclid=clarity-check", "/?utm_term=someone%40example.com", "/sign-up?__clerk_ticket=clarity-check", "/sign-in?redirect_url=%2Fapp", "/unsubscribe/clarity-check", "/alerts/confirm/clarity-check", "/s/clarity-check"];

const CLARITY_HOST = /(^|\.)clarity\.ms$|^c\.bing\.com$/;
/** Clarity's cookies, first- and third-party (Clarity's cookie list, read 2026-12-03). */
const CLARITY_COOKIES = ["_clck", "_clsk", "CLID", "ANONCHK", "MR", "MUID", "SM"];

function clarityTraffic(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (r) => {
    if (CLARITY_HOST.test(new URL(r.url()).hostname)) seen.push(r.url());
  });
  return seen;
}

async function storage(page: Page) {
  return page.evaluate(async () => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
    databases: ((await indexedDB.databases?.()) ?? []).map((d) => d.name ?? ""),
  }));
}

for (const path of TAGGED) {
  test(`${path} runs Clarity without cookies or storage`, async ({ page, context }) => {
    const traffic = clarityTraffic(page);
    await page.goto(path);

    // The tag ran: Clarity's own script replaced the queue, which it marks with its version.
    await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { clarity?: { v?: string } }).clarity?.v)), { timeout: 30_000 }).toBe(true);
    const tag = traffic.find((u) => u.startsWith("https://www.clarity.ms/tag/"));
    expect(tag, traffic.join("\n")).toBeTruthy();
    if (ID) expect(tag).toBe(`https://www.clarity.ms/tag/${ID}`);

    // Clarity reads both storage types as denied.
    const consent = await page.evaluate(
      () =>
        new Promise<unknown>((resolve) => {
          const c = (window as unknown as { clarity: (...a: unknown[]) => void }).clarity;
          c("metadata", (_data: unknown, _upgrade: unknown, consent: unknown) => resolve(consent), false, true, true);
          setTimeout(() => resolve("no answer"), 10_000);
        }),
    );
    const said = JSON.stringify(consent);
    expect(said, said).not.toMatch(/GRANTED/i);
    expect((said.match(/DENIED/gi) ?? []).length, said).toBe(2);

    // It collected: move, scroll and wait for an upload, so storage is read after Clarity wrote
    // whatever it would.
    await page.mouse.move(200, 300);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => traffic.some((u) => /clarity\.ms\/collect/.test(u)), { timeout: 30_000 }).toBe(true);

    // Every page's text is masked except the home and pricing copy.
    expect(await page.evaluate(() => document.body.getAttribute("data-clarity-mask"))).toBe("True");

    const cookies = await context.cookies();
    const theirs = cookies.filter((c) => CLARITY_COOKIES.includes(c.name) || CLARITY_HOST.test(c.domain.replace(/^\./, "")));
    expect(theirs, JSON.stringify(cookies.map((c) => `${c.domain} ${c.name}`))).toEqual([]);

    const kept = await storage(page);
    const clarityish = [...kept.local, ...kept.session, ...kept.databases].filter((k) => /clar|^_cl/i.test(k));
    expect(clarityish, JSON.stringify(kept)).toEqual([]);
    console.log(`${path}: cookies ${cookies.map((c) => `${c.domain} ${c.name}`).join(", ") || "none"}; storage ${JSON.stringify(kept)}`);
  });
}

for (const path of UNTAGGED) {
  test(`${path} never starts Clarity`, async ({ page }) => {
    const traffic = clarityTraffic(page);
    await page.goto(path, { waitUntil: "load" });
    // Absence needs a window: Clerk holds a connection open, so the network never goes idle. The
    // tag would be added at hydration, well inside ten seconds of the load event.
    await page.waitForTimeout(10_000);
    expect(traffic).toEqual([]);
    expect(await page.evaluate(() => "clarity" in window)).toBe(false);
  });
}

test("the Clarity project's own switch has cookies off", async ({ request }) => {
  test.skip(!ID, "CLARITY_CHECK_ID is not set");
  // Clarity serves each project's settings inside its tag. `track` is the Cookies switch: false
  // starts every visit with storage denied, and Clarity writes no cookie unless consent is
  // granted (`data/metadata.ts` in Microsoft's `clarity` repository, read 2026-12-03).
  const tag = await (await request.get(`https://www.clarity.ms/tag/${encodeURIComponent(ID)}`)).text();
  expect(tag).toContain(`"projectId":"${ID}"`);
  expect(tag).toMatch(/"track":false[,}]/);
});

test("a client-side move to another page keeps the one tag", async ({ page }) => {
  const traffic = clarityTraffic(page);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { clarity?: { v?: string } }).clarity?.v)), { timeout: 30_000 }).toBe(true);
  await page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Pricing" }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  expect(await page.locator("script#clarity-tag").count()).toBe(1);
  expect(traffic.filter((u) => u.startsWith("https://www.clarity.ms/tag/"))).toHaveLength(1);
});
