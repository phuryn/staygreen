import { expect, test } from "@playwright/test";
import { isBuilt } from "../../src/lib/launch";
import { GUIDE_INDEX, guidePath, publishedGuides } from "../../src/lib/guides";
import { productPages } from "../../src/lib/product-pages";
import { destinations } from "../../src/lib/site-navigation";
import { offers } from "../../src/lib/plan-offer";
import { BASE_URL } from "./web-server";

// Work from the response text: a hydrated DOM can hide missing crawler metadata.
function attributes(tag: string): Record<string, string> {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map((match) => [match[1], match[2].replaceAll("&amp;", "&")]));
}

function meta(html: string, key: string): string | undefined {
  return [...html.matchAll(/<meta\s[^>]*>/g)].map(([tag]) => attributes(tag)).find((attrs) => attrs.name === key || attrs.property === key)?.content;
}

for (const path of ["/", "/pricing", "/scan", "/bot", "/legal/terms", "/legal/privacy", "/brand", GUIDE_INDEX.href, guidePath(publishedGuides()[0].slug), "/uptime-monitoring", "/alerts"]) {
  test(`${path} serves a complete card and its own canonical without JavaScript`, async ({ request }) => {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    const html = await response.text();
    const title = /<title>([^<]+)<\/title>/.exec(html)?.[1].replaceAll("&amp;", "&");
    expect(title).toBeTruthy();
    expect(meta(html, "og:title")).toBe(title);
    expect(meta(html, "og:description")).toBe(meta(html, "description"));
    expect(meta(html, "og:description")).toBeTruthy();
    expect(meta(html, "og:site_name")).toBe("Staygreen");
    expect(meta(html, "og:type")).toBe("website");
    expect(meta(html, "og:image:width")).toBe("1200");
    expect(meta(html, "og:image:height")).toBe("630");
    const product = path === "/uptime-monitoring" ? "uptime" : path === "/alerts" ? "alerts" : null;
    expect(meta(html, "og:image:alt")?.trim()).toBe(product
      ? `Staygreen. ${destinations[product].label}. ${productPages[product].headline}.`
      : "Staygreen. Your app is up. Is it working?");
    expect(meta(html, "twitter:card")).toBe("summary_large_image");
    expect(meta(html, "twitter:image")).toBe(meta(html, "og:image"));
    expect(meta(html, "robots")).toBe("noindex, nofollow");
    if (path !== "/") expect(html).not.toContain("application/ld+json");
    const canonical = [...html.matchAll(/<link\s[^>]*>/g)].map(([tag]) => attributes(tag)).find((attrs) => attrs.rel === "canonical");
    expect(canonical?.href).toBeTruthy();
    expect(new URL(canonical!.href).href).toBe(new URL(path, BASE_URL).href);
    const imageUrl = new URL(meta(html, "og:image")!);
    expect(imageUrl.origin).toBe(BASE_URL);
    if (product) expect(imageUrl.pathname).toMatch(new RegExp(`^${path}/opengraph-image`));
    const image = await request.get(imageUrl.href);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toMatch(/^image\/png/);
    const png = await image.body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });
}

test("the linked SVG parses, the PNG decodes, and the conventional favicon is an ICO", async ({ request, page }) => {
  const html = await (await request.get("/")).text();
  const icon = [...html.matchAll(/<link\s[^>]*>/g)].map(([tag]) => attributes(tag)).find((attrs) => attrs.rel === "icon" && attrs.href?.endsWith(".svg"));
  expect(icon?.href).toBeTruthy();
  // No page links the ICO: one that did would come before a status page's own icon.
  expect(html).not.toMatch(/<link[^>]+favicon\.ico/);
  const svg = await request.get(icon!.href);
  expect(svg.status()).toBe(200);
  expect(svg.headers()["content-type"]).toMatch(/^image\/svg\+xml/);
  expect(await page.evaluate((source) => {
    const doc = new DOMParser().parseFromString(source, "image/svg+xml");
    return doc.querySelector("parsererror") === null && doc.documentElement.localName === "svg";
  }, await svg.text())).toBe(true);
  const image = await request.get(meta(html, "og:image")!);
  const png = await image.body();
  expect(await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const size = [bitmap.width, bitmap.height];
    bitmap.close();
    return size;
  }, png.toString("base64"))).toEqual([1200, 630]);
  const favicon = await request.get("/favicon.ico");
  expect(favicon.status()).toBe(200);
  expect(favicon.headers()["content-type"]).toMatch(/^image\/(x-icon|vnd\.microsoft\.icon)/);
  const ico = await favicon.body();
  expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1]);
});

// Crawlers that run no script read only the response, so the homepage's JSON-LD is checked there.
test("/ serves its organisation, site and product as JSON-LD in the response", async ({ request }) => {
  const html = await (await request.get("/")).text();
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map((match) => JSON.parse(match[1]));
  expect(blocks).toHaveLength(1);
  const nodes = blocks[0]["@graph"] as Record<string, any>[];
  expect(blocks[0]["@context"]).toBe("https://schema.org");
  expect(nodes.map((node) => node["@type"])).toEqual(["Organization", "WebSite", "SoftwareApplication"]);
  const [org, site, app] = nodes;
  expect(org["@id"]).toBe(new URL("/#organization", BASE_URL).href);
  expect(org.sameAs).toEqual(["https://github.com/phuryn/staygreen"]);
  expect([site.publisher, app.publisher]).toEqual([{ "@id": org["@id"] }, { "@id": org["@id"] }]);
  expect(app.description).toBe(meta(html, "description"));
  // Read from `launch.ts`, as the landing's tests do: Builder is offered while its card sells it.
  expect(app.offers.map((offer: Record<string, any>) => [offer.name, offer.price, offer.priceCurrency, offer.url, offer.priceSpecification.referenceQuantity.unitCode]))
    .toEqual([offers.free, ...(isBuilt("billing") ? [offers.builder] : [])].map(({ name, monthly }) => [name, String(monthly), "USD", new URL("/pricing", BASE_URL).href, "MON"]));
  for (const url of [org.url, org.logo, site.url, app.url]) expect(new URL(url).origin).toBe(BASE_URL);
  expect((await request.get(org.logo)).status()).toBe(200);
});

test("non-production robots and sitemap never invite indexing", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(/^User-Agent: \*\s+Disallow: \/\s*$/);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const xml = await sitemap.text();
  expect(xml).toContain("<urlset");
  expect(xml).not.toContain("<loc>");
});

for (const path of ["/sign-in", "/sign-up", "/alerts/confirm/not-a-token", "/unsubscribe/not-a-token", "/not-a-real-page"]) {
  test(`${path} keeps noindex and inherits no canonical`, async ({ request }) => {
    const response = await request.get(path);
    expect(response.status()).toBe(path === "/not-a-real-page" ? 404 : 200);
    const html = await response.text();
    expect(meta(html, "robots")).toContain("noindex");
    expect(html).not.toMatch(/<link[^>]+rel="canonical"/);
  });
}

test("the alert confirmation link keeps the site's default share image", async ({ request }) => {
  const [home, confirmation] = await Promise.all(["/", "/alerts/confirm/not-a-token"].map(async path => {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    return response.text();
  }));
  expect(meta(confirmation, "og:image")).toBe(meta(home, "og:image"));
  expect(meta(confirmation, "og:image:alt")?.trim()).toBe("Staygreen. Your app is up. Is it working?");
});
