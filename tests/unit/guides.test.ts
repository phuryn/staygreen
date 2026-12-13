import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { afterEach, expect, it, vi } from "vitest";
import AgentsPage from "@/app/(public)/agents/page";
import GuidesIndex, { metadata as indexMetadata } from "@/app/(public)/guides/page";
import GuidePage, { generateMetadata, generateStaticParams } from "@/app/(public)/guides/[slug]/page";
import { guideContent } from "@/lib/guide-content";
import { GUIDE_INDEX, AGENT_GUIDE_SLUG, guides, guidePath, publishedGuide, publishedGuides, type GuideSlug } from "@/lib/guides";
import { siteSitemap } from "@/lib/public-metadata";
import { AGENT_DOCS } from "@/lib/site-links";
import * as launch from "@/lib/launch";

vi.mock("@/lib/env", () => ({ env: () => ({ APP_URL: process.env.APP_URL }) }));
afterEach(() => vi.unstubAllEnvs());
vi.mock("@/lib/plans", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/plans")>();
  return {
    ...actual,
    limits: {
      free: { ...actual.limits.free, apps: 13, assertions: 17, httpIntervalMin: 19, heartbeats: 23, historyLabel: "37 days", statusPages: 29, stripeAccounts: 31, stripePollMin: 37, supabaseMonitors: 41, apiPerMin: 43 },
      builder: { ...actual.limits.builder, apps: 47, assertions: 53, httpIntervalMin: 59, heartbeats: 61, historyLabel: "67 days", statusPages: 71, stripeAccounts: 73, stripePollMin: 79, supabaseMonitors: 83, apiPerMin: 89 },
    },
  };
});

vi.mock("@/lib/monitor-input", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/monitor-input")>(),
  DNS_INTERVAL_SEC: 5820,
  stripeDeliveryDefaults: { failureThreshold: 7, windowMin: 53 },
}));

vi.mock("@/lib/service-monitor", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/service-monitor")>(),
  STRIPE_CRITICAL: ["refund.failed", "dispute.opened"],
}));

const root = new URL("../../", import.meta.url);
const sqlDir = new URL("supabase/migrations/", root);
const instanceUrl = "https://monitoring.installed.example:8443";
const contentByGuide = guideContent(`${instanceUrl}/mcp`);

function routeFiles(dir: URL): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory()) return routeFiles(new URL(`${entry.name}/`, dir)).map(file => `${entry.name}/${file}`);
    return /^(page|route)\.[jt]sx?$/.test(entry.name) ? [entry.name] : [];
  });
}

function newestFunction(name: string) {
  const definition = new RegExp(`^create (?:or replace )?function (?:public\\.)?${name}\\s*\\(`, "im");
  for (const file of readdirSync(sqlDir).filter(file => file.endsWith(".sql")).sort().reverse()) {
    const sql = readFileSync(new URL(file, sqlDir), "utf8");
    const match = definition.exec(sql);
    if (!match) continue;
    const rest = sql.slice(match.index);
    const opening = /\bas\s+(\$\w*\$)/i.exec(rest);
    if (!opening) throw new Error(`No body for ${name} in ${file}`);
    const start = opening.index + opening[0].length;
    const end = rest.indexOf(opening[1], start);
    if (end < 0) throw new Error(`Unclosed body for ${name} in ${file}`);
    return rest.slice(start, end);
  }
  throw new Error(`No migration defines ${name}`);
}

function labelsIn(path: string) {
  const filename = join(process.cwd(), path);
  const source = ts.createSourceFile(filename, readFileSync(filename, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const labels = new Set<string>();
  function visit(node: ts.Node) {
    if (ts.isJsxText(node) || ts.isStringLiteral(node)) labels.add(node.text.trim().replace(/\s+/g, " "));
    ts.forEachChild(node, visit);
  }
  visit(source);
  return labels;
}

const expectations: Record<GuideSlug, { numbers?: readonly string[]; sql?: Readonly<Record<string, RegExp>> }> = {
  "add-your-app": { numbers: ["13 apps", "47 apps"], sql: { create_app: /v_count\s*>=\s*p_max_apps/ } },
  "check-a-health-route": { numbers: ["17 JSON assertions", "53 JSON assertions", "19 minutes", "59 minutes"], sql: { create_monitor: /v_asserts\s*>.*else p_max_assertions/ } },
  "watch-a-cron-job": { numbers: ["23 heartbeats", "61 heartbeats"], sql: { create_monitor: /v_count\s*>=\s*p_max_heartbeats/, record_heartbeat: /p_kind not in \('ping', 'start', 'fail'\)/ } },
  "watch-certificates-dns-and-ports": { numbers: ["97 minutes"] },
  "choose-where-alerts-go": { sql: { set_alert_routing: /p_severity<>'all' and not p_alert_rules/ } },
  "handle-an-incident": { numbers: ["37 days", "67 days"], sql: { save_incident_note: /case when p_publish then 'published' else 'draft' end/ } },
  "publish-a-status-page": { numbers: ["29 status pages", "71 status pages"], sql: {
    create_status_page: /v_count\s*>=\s*p_max_pages/,
    save_status_page_access: /p_members_only and not v.members_only and p_private_pages is distinct from true/,
  } },
  "add-the-banner-and-badge": {},
  "watch-stripe-webhooks": { numbers: ["31 Stripe account connections", "73 Stripe account connections", "37 minutes", "79 minutes", "7 failures", "53 minutes"], sql: { save_service_monitor: /type\s*=\s*p_type\)\s*>=\s*p_max_type/ } },
  "watch-a-supabase-project": { numbers: ["41 Supabase monitors", "83 Supabase monitors"], sql: { save_service_monitor: /type\s*=\s*p_type\)\s*>=\s*p_max_type/ } },
  "connect-a-coding-agent": {},
  "use-the-rest-api": { numbers: ["43 calls a minute", "89 calls a minute"], sql: { agent_token_create: /insert into public.api_tokens\(id,workspace_id,name,kid,hash,scope\)/ } },
};

it.each(guides.map(({ slug }) => slug))("%s follows the dashboard labels and the enforcing rules", (slug) => {
  const content = contentByGuide[slug];
  const parts = content.steps.flatMap(step => step.paragraphs.flat());
  const controls = parts.filter(part => typeof part !== "string" && part.kind === "control");
  expect(controls.length).toBeGreaterThan(0);
  for (const part of controls) {
    if (typeof part !== "string" && part.kind === "control") expect(labelsIn(part.source), part.source).toContain(part.text);
  }
  const prose = [content.need, content.plan, ...parts.filter(part => typeof part === "string")].join(" ");
  const quantities = [...prose.matchAll(/\b\d+\b/g)].map(([number]) => number);
  const { numbers = [], sql = {} } = expectations[slug];
  expect(quantities.sort()).toEqual(numbers.map(text => text.match(/\d+/)![0]).sort());
  for (const text of numbers) expect(prose).toContain(text);
  for (const [fn, rule] of Object.entries(sql)) expect(newestFunction(fn), fn).toMatch(rule);
  expect(content.steps.some(step => step.picture)).toBe(true);
  expect(new Set(content.steps.map(step => step.id)).size).toBe(content.steps.length);
});

it("publishes the registry under the index and one slug route, with metadata and sitemap entries", async () => {
  expect(routeFiles(new URL("src/app/(public)/guides/", root)).sort()).toEqual(["[slug]/page.tsx", "page.tsx"]);
  const published = publishedGuides();
  expect(published).toHaveLength(12);
  expect(new Set(guides.map(({ slug }) => slug)).size).toBe(guides.length);
  expect(Object.keys(contentByGuide).sort()).toEqual(guides.map(({ slug }) => slug).sort());
  expect(generateStaticParams()).toEqual(published.map(({ slug }) => ({ slug })));
  const html = renderToStaticMarkup(createElement(GuidesIndex));
  const sitemap = siteSitemap("https://staygreen.io").map(entry => new URL(entry.url).pathname).filter(path => path.startsWith(GUIDE_INDEX.href));
  expect(sitemap).toEqual([GUIDE_INDEX.href, ...published.map(({ slug }) => guidePath(slug))]);
  expect(indexMetadata).toMatchObject({ title: GUIDE_INDEX.title, description: GUIDE_INDEX.description, alternates: { canonical: GUIDE_INDEX.href } });
  for (const { slug, title, description } of published) {
    expect(html).toContain(`href="${guidePath(slug)}"`);
    expect(await generateMetadata({ params: Promise.resolve({ slug }) })).toMatchObject({ title, description, alternates: { canonical: guidePath(slug) } });
  }
  expect(await generateMetadata({ params: Promise.resolve({ slug: "no-such-guide" }) })).toEqual({});
  expect(AGENT_DOCS).toBe(guidePath(AGENT_GUIDE_SLUG));
});

it("keeps the agent guides and their index rows out when the feature is planned or unbuilt", async () => {
  for (const flag of ["isLive", "isBuilt"] as const) {
    const original = launch[flag];
    using spy = vi.spyOn(launch, flag).mockImplementation(area => area === "agentMcp" ? false : original(area));
    expect(publishedGuide(AGENT_GUIDE_SLUG)).toBeUndefined();
    expect(generateStaticParams().some(({ slug }) => slug === AGENT_GUIDE_SLUG)).toBe(false);
    expect(renderToStaticMarkup(createElement(GuidesIndex))).not.toContain(guidePath(AGENT_GUIDE_SLUG));
    expect(await generateMetadata({ params: Promise.resolve({ slug: AGENT_GUIDE_SLUG }) })).toEqual({});
  }
});

async function renderGuide(slug: GuideSlug) {
  const article = await GuidePage({ params: Promise.resolve({ slug }) });
  return renderToStaticMarkup(article);
}

it("renders the REST command for the instance that issued the token", async () => {
  vi.stubEnv("APP_URL", `${instanceUrl}/`);
  const html = await renderGuide("use-the-rest-api");
  expect(html).toContain(`curl --request POST ${instanceUrl}/api/v1/get_status`);
  expect(html).not.toContain("https://staygreen.io/api/v1/");
});

it("renders both MCP setup commands, inline address and the guide picture for the serving instance", async () => {
  vi.stubEnv("APP_URL", `${instanceUrl}/`);
  const html = await renderGuide(AGENT_GUIDE_SLUG);
  expect(html).toContain(`claude mcp add --transport http staygreen ${instanceUrl}/mcp`);
  expect(html).toContain(`codex mcp add staygreen --url ${instanceUrl}/mcp`);
  expect(html).toContain(`<code class="code wrap-anywhere">${instanceUrl}/mcp</code>`);
  const picture = html.match(/data-guide-picture="agent"[\s\S]+?<\/figure>/)?.[0];
  expect(picture).toContain(`<code class="code wrap-anywhere">${instanceUrl}/mcp</code>`);
  expect(picture).toContain(`${instanceUrl}/api/v1/&lt;tool_name&gt;`);
  expect(html).not.toContain("https://staygreen.io/mcp");
  expect(html).not.toContain("larkspur.example/mcp");
});

it("renders the agent transcript with the serving instance's MCP address", () => {
  vi.stubEnv("APP_URL", `${instanceUrl}/`);
  const html = renderToStaticMarkup(createElement(AgentsPage));
  expect(html).toContain(`Connected to ${instanceUrl}/mcp`);
  expect(html).not.toContain("https://staygreen.io/mcp");
});

it("renders the Stripe delivery rule and the settings a builder can change", async () => {
  vi.stubEnv("APP_URL", instanceUrl);
  const html = await renderGuide("watch-stripe-webhooks");
  expect(html).toContain("one failed delivery for a refund.failed event or a dispute.opened event triggers an alert");
  expect(html).toContain("7 failures in 53 minutes");
  expect(html).toContain("You can change which events alert after one failure and how many failures trigger an alert.");
});
