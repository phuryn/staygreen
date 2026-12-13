import { expect, type Locator, type Page } from "@playwright/test";
import { destinations } from "../../../src/lib/site-navigation";
import { BASE_URL } from "../web-server";

export function unexpectedSpecimenRequests(page: Page, articlePaths: readonly string[] = []) {
  const allowedPaths = new Set([...Object.values(destinations).map(({ href }) => href), ...articlePaths]);
  const unexpected: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    // Framework prefetches are GETs with _rsc. The anonymous Clerk script may load its
    // own instance data, but no specimen needs an app endpoint or a vendor request.
    const local = url.origin === BASE_URL;
    const prefetch = local && allowedPaths.has(url.pathname) && url.searchParams.has("_rsc") && request.method() === "GET";
    const clerk = url.hostname.endsWith(".clerk.accounts.dev") || url.hostname.endsWith(".protect.clerk.com");
    const service = request.method() !== "GET" || /^(fetch|xhr)$/.test(request.resourceType()) || /^\/(api|mcp|app)\b/.test(url.pathname);
    if ((!local && !clerk) || (local && service && !prefetch)) {
      unexpected.push(`${request.method()} ${url.origin}${url.pathname}`);
    }
  });
  return unexpected;
}

export async function expectInertSpecimen(figure: Locator) {
  await expect(figure.locator("figcaption")).toBeVisible();
  const specimen = figure.locator("[data-guide-picture]");
  await expect(specimen).toHaveAttribute("inert", "");
  const accessibleControl = specimen.getByRole("button").or(specimen.getByRole("textbox"))
    .or(specimen.getByRole("link")).or(specimen.getByRole("combobox"));
  await expect(accessibleControl).toHaveCount(0);
  expect(await specimen.evaluate(node => {
    const controls = node.querySelectorAll<HTMLElement>("button,input,textarea,select,summary,a[href],[tabindex]");
    return [...controls].some(control => {
      control.focus();
      return document.activeElement === control;
    });
  })).toBe(false);
  expect(await specimen.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
}
