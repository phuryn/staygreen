import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Landing from "@/app/(public)/page";
import { detectDependencies, SIGN_IN_PROVIDERS } from "@/lib/dependency-detect";
import { areaLabel, soonAreas } from "@/lib/launch";
import { suggestionTargets } from "@/lib/suggestions";

const switches = vi.hoisted(() => ({ prices: false }));
vi.mock("@/lib/monitor-input", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/monitor-input")>(),
  stripeDeliveryDefaults: { failureThreshold: 7, windowMin: 53 },
}));
vi.mock("@/lib/service-monitor", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/service-monitor")>(),
  STRIPE_CRITICAL: ["refund.failed", "dispute.opened"],
}));
vi.mock("@/lib/plans", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/plans")>();
  return {
    ...actual,
    limits: {
      free: { ...actual.limits.free, apps: 13, monitors: 71, heartbeats: 17, statusPages: 23, httpIntervalMin: 37, locations: ["tor1"] },
      builder: { ...actual.limits.builder, httpIntervalMin: 59 },
    },
    locations: { ...actual.locations, tor1: { ...actual.locations.tor1, city: "Example City" } },
  };
});

vi.mock("@/lib/plan-offer", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/plan-offer")>();
  return {
    ...actual,
    get offers() {
      return switches.prices ? {
        free: { ...actual.offers.free, monthly: 0.13, lines: ["Odd Free allowance"] },
        builder: { ...actual.offers.builder, yearlyMonthly: 4.27, monthly: 7.63, lines: ["Odd Builder allowance"] },
      } : actual.offers;
    },
  };
});

afterEach(() => { switches.prices = false; });

const render = () => renderToStaticMarkup(createElement(Landing))
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
  .replace(/<[^>]+>/g, "");

it("reads the landing's own capacities and schedule from plans and the card copy and prices from the offer", () => {
  switches.prices = true;
  const text = render();
  for (const claim of [
    "checks your site from 1 place", "Free for 71 monitors", "13 apps, 71 monitors, 17 heartbeats and 23 status pages",
    "23 status pages with HTTPS", "Example City (Canada)", "every 37 minutes on Free and every 59 minutes on Builder",
    "$0.13", "$4.27", "$7.63", "Odd Free allowance", "Odd Builder allowance",
  ]) expect(text).toContain(claim);
});

it("sells the live severity routing and keeps every upcoming capability out of the landing copy", () => {
  const text = render();
  expect(text).toContain("Alert routing by severity");
  for (const area of soonAreas) expect(text.toLowerCase(), area).not.toContain(areaLabel[area].toLowerCase());
  expect(text).not.toMatch(/MCP (?:server )?monitors?|delay (?:and|or) repeat|maintenance windows|CSV export|email subscribers|Coming soon/i);
});

it("describes the address-based suggestions, with the sign-in providers the detector actually recognizes", () => {
  const text = render();
  const targets = suggestionTargets("https://larkspur.example/");
  expect(targets).toMatchObject({
    address: "https://larkspur.example/", sslHost: "larkspur.example",
    health: expect.arrayContaining([expect.objectContaining({ url: "https://larkspur.example/health" })]),
  });
  expect(text).toContain("Keep checks for the website, health responses and certificate.");
  expect(text).toContain("suggest checks for DNS, mail server ports and sign-in services it finds");
  expect(text).not.toMatch(/suggest.{0,70}Stripe/i);
  const fixtures = JSON.parse(readFileSync("tests/fixtures/dependencies/catalog.json", "utf8")) as {
    html: string; page: string; host: string;
  }[];
  const detected = fixtures.flatMap(({ html, page, host }) => detectDependencies(
    html.replace("CLERK_KEY", `pk_live_${Buffer.from(host + "$").toString("base64")}`), page,
  )).map(({ provider }) => provider).filter(provider => provider !== "First-party dependency");
  expect([...new Set(detected)].sort()).toEqual([...SIGN_IN_PROVIDERS].sort());
  for (const provider of SIGN_IN_PROVIDERS) expect(text).toContain(provider);
});

it("describes what actually happens with alerts, credentials and account sign-in", () => {
  const text = render();
  for (const claim of [
    "HTTP failures need confirmation from a second location and recover after two passes",
    "recover on the next good check-in", "a restricted key that reads Events and Webhook Endpoints",
    "project’s publishable key", "Saved keys are encrypted, never shown again and deleted with the monitor",
    "Google or an email address and password with an emailed code", "Clerk handles sign-in",
  ]) expect(text).toContain(claim);
  expect(text).not.toMatch(/acknowledge|sent \d+ emails|restore link|the moment something breaks/i);
});

it("qualifies the Stripe alert on the missed-payment card with the default rule", () => {
  const text = render();
  expect(text).toContain("A customer paid and your app never heardBy default, one failed delivery for a refund.failed event or a dispute.opened event triggers an alert.");
  expect(text).toContain("For other events, alerts start at 7 failures in 53 minutes.");
  expect(text).toContain("You can change which events alert after one failure and how many failures trigger an alert.");
  expect(text).not.toContain("Get an alert when Stripe reports undelivered events.");
});
