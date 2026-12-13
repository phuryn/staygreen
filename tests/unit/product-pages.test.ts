import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ProductPage } from "@/components/landing/ProductPage";
import { guidePath, publishedGuide, publishedGuides } from "@/lib/guides";
import { productPages, SETUP_LABEL, type ProductKey } from "@/lib/product-pages";
import { destinations, publishedProductPaths } from "@/lib/site-navigation";

const switches = vi.hoisted(() => ({ frankfurt: true, agents: true }));
vi.mock("@/lib/monitor-input", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/monitor-input")>(),
  stripeDeliveryDefaults: { failureThreshold: 7, windowMin: 53 },
}));
vi.mock("@/lib/service-monitor", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/service-monitor")>(),
  STRIPE_CRITICAL: ["refund.failed", "dispute.opened"],
}));
vi.mock("@/lib/plans", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/plans")>();
  return {
    ...actual,
    locations: { ...actual.locations, fra1: { ...actual.locations.fra1, city: "Example City", get live() { return switches.frankfurt; } } },
    limits: {
      free: { ...actual.limits.free, httpIntervalMin: 19, heartbeats: 23, statusPages: 29, stripeAccounts: 31, stripePollMin: 37, supabaseMonitors: 41, apiPerMin: 43 },
      builder: { ...actual.limits.builder, httpIntervalMin: 59, heartbeats: 61, statusPages: 71, stripeAccounts: 73, stripePollMin: 79, monitors: 83, apiPerMin: 89 },
    },
  };
});

vi.mock("@/lib/launch", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/launch")>();
  return {
    ...actual,
    isBuilt: (area: keyof typeof actual.built) => (area !== "agentMcp" || switches.agents) && actual.isBuilt(area),
  };
});

vi.mock("@/components/guide/GuidePicture", () => ({
  GuidePicture: () => null,
  SAMPLE_HEALTH_ADDRESS: "larkspur.example/health",
}));

const claims = {
  uptime: ["every 19 minutes", "every 59 minutes", "Example City (Germany) on Builder", "$.db.ok"],
  cron: ["23 heartbeats", "61 heartbeats", "when it finishes", "how much extra time"],
  alerts: ["email, Telegram, Slack, Discord or a signed webhook", "HTTP failures again from another location", "time you allow for a late check-in", "sensitive values masked"],
  statusPages: ["29 status pages", "71 status pages", "Both let you use your own domain", "Builder adds members-only pages", "remove Staygreen branding"],
  stripe: ["31 Stripe account connections", "73 Stripe account connections", "every 37 minutes", "every 79 minutes", "across the account", "Events and Webhook Endpoints",
    "one failed delivery for a refund.failed event or a dispute.opened event triggers an alert", "7 failures in 53 minutes",
    "You can change which events alert after one failure and how many failures trigger an alert."],
  supabase: ["41 Supabase monitors", "83 monitors across all check types", "Supabase Auth and Storage", "publishable key", "paused or deleted"],
  agents: ["43 calls per minute", "89 calls per minute", "MCP server", "read-only or read-and-write", "review and publish in the dashboard"],
} satisfies Record<ProductKey, string[]>;

const products = Object.keys(claims) as ProductKey[];
const upcomingClaim = /MCP server monitor|alert delay|repeat(?:ing)? alerts|routine maintenance|maintenance windows|CSV export|email subscribers/i;
const numbers = (text: string) => text.match(/\b\d+\b/g)?.sort() ?? [];

it.each(products)("%s renders its own claims, only live features and plan numbers read from code", (product) => {
  const entry = productPages[product];
  const copy = [entry.headline, entry.lead, entry.closing, ...entry.points.flatMap(point => [point.title, point.text])].join(" ");
  const markup = renderToStaticMarkup(createElement(ProductPage, { product }));
  for (const claim of claims[product]) expect(markup).toContain(claim);
  expect(numbers(copy)).toEqual(numbers(claims[product].join(" ")));
  expect(copy).not.toMatch(upcomingClaim);

  if (product === "stripe" || product === "supabase") {
    expect(markup).toContain("stores the key encrypted, never shows it again, and deletes it with the monitor");
  }
});

it("publishes all seven routes with a matching live guide from the registry", () => {
  expect(publishedProductPaths).toEqual(products.map(product => destinations[product].href));
  for (const product of products) {
    const guide = publishedGuide(productPages[product].guide);
    expect(guide?.product).toBe(product);
    const markup = renderToStaticMarkup(createElement(ProductPage, { product }));
    expect(markup).toContain(`href="${guidePath(guide!.slug)}"`);
  }
});

it.each(products)("%s names its setup guide on the button and lists every published guide for the product", (product) => {
  const markup = renderToStaticMarkup(createElement(ProductPage, { product }));
  const main = productPages[product].guide;
  expect(markup).toContain(`href="${guidePath(main)}">${SETUP_LABEL}</a>`);
  expect(markup).not.toContain("Read the guide");
  const own = publishedGuides().filter(guide => guide.product === product);
  const list = markup.slice(markup.indexOf('id="product-guides"'));
  expect([...list.matchAll(/class="guide-index-row" href="([^"]+)"/g)].map(m => m[1]))
    .toEqual([main, ...own.map(guide => guide.slug).filter(slug => slug !== main)].map(guidePath));
  for (const { title } of own) expect(list).toContain(title);
});

it("takes the hosted agent page out of discovery and omits Frankfurt when those services are off", async () => {
  switches.frankfurt = false;
  switches.agents = false;
  vi.resetModules();
  try {
    const catalog = await import("@/lib/site-navigation");
    const content = await import("@/lib/product-pages");
    expect(catalog.publishedProductPaths).not.toContain("/agents");
    expect(catalog.publishedProductPaths).toContain("/uptime-monitoring");
    expect(content.productPages.uptime.points[1].text).toContain("Toronto (Canada) and San Francisco (US)");
    expect(content.productPages.uptime.points[1].text).not.toContain("Example City");
  } finally {
    switches.frankfurt = true;
    switches.agents = true;
    vi.resetModules();
  }
});
