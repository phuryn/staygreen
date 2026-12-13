import { describe, expect, it } from "vitest";
import {
  appFooterLinks, destinations, hasMemberCookie, headerGroups, headerPages, legalLinks,
  publicFooterGroups, railHelpLinks, type SiteDestination,
} from "@/lib/site-navigation";

const d = destinations;
const live = (links: SiteDestination[]) => links.filter(({ built }) => built).map(({ href }) => href);

describe("shared site destinations", () => {
  it("uses whole pages or external URLs, never fragments", () => {
    for (const { href } of Object.values(d)) {
      expect(href).toMatch(/^(\/(?!\/)|https:\/\/)/);
      expect(href).not.toContain("#");
    }
  });

  it("keeps the approved group order and drops empty groups and unbuilt links", () => {
    const groups = [
      { label: "Product", links: [d.uptime, d.cron, d.alerts, d.statusPages, d.scan] },
      { label: "Works with", links: [d.stripe, d.supabase, d.agents] },
    ];
    const resources = [d.guides, d.support, d.status, d.bot, d.brand, d.github];
    const shape = (entries: typeof headerGroups) => entries.map(({ label, links }) => ({ label, hrefs: links.map(({ href }) => href) }));
    const expected = (entries: { label: string; links: SiteDestination[] }[]) =>
      entries.map(({ label, links }) => ({ label, hrefs: live(links) })).filter(({ hrefs }) => hrefs.length > 0);
    expect(shape(headerGroups)).toEqual(expected(groups));
    expect(headerPages.map(({ href }) => href)).toEqual(live([d.pricing, d.guides]));
    expect(shape(publicFooterGroups)).toEqual(expected([
      { ...groups[0], links: [...groups[0].links, d.pricing] }, groups[1], { label: "Resources", links: resources },
    ]));
    expect(legalLinks.map(({ href }) => href)).toEqual(live([d.terms, d.privacy]));
    expect(appFooterLinks.map(({ href }) => href)).toEqual(live([d.guides, d.support, d.status, d.terms, d.privacy]));
    expect(railHelpLinks.map(({ href }) => href)).toEqual(live([d.guides, d.support]));
    for (const { links } of groups) for (const link of links) expect(link.description).toBeTruthy();
  });
});

it.each([
  ["__client_uat=123", true],
  ["theme=light; __client_uat_ab12=123", true],
  ["__client_uat=0; __client_uat_ab12=123", true],
  ["__client_uat_abc=0; __client_uat=123", true],
  ["__client_uat=0; __client_uat_ab12=0", false],
  ["__client_uat=; __client_uat_ab12=", false],
  ["__client_uat_=123; __client_uatother=123; other=__client_uat", false],
  ["", false],
] as const)("reads the account label hint in %j as %s", (cookie, hint) => {
  expect(hasMemberCookie(cookie)).toBe(hint);
});
