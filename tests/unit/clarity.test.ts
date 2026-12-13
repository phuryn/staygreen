import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLARITY_ORIGINS, mayRecord } from "@/lib/clarity";
import { GUIDE_INDEX, guidePath, publishedGuides } from "@/lib/guides";
import { startClarity } from "@/components/Clarity";
import { StatusPageView } from "@/components/status/StatusPageView";
import { viewFromSim } from "@/lib/public-page";
import { page, sim } from "./fixtures";

/* Microsoft Clarity, cookieless (`src/lib/clarity.ts`, `docs/integrations.md § Analytics`).
   The page's half of the promise is code, and this file holds it: the denial is queued before the
   tag, nothing says consent was granted, the tag starts only from a clean address, the body masks
   all text, and the CSP names Clarity only while an id is set. The project's half (cookies off in
   Clarity's settings) shows in Clarity's dashboard and in the tag it serves; `tests/clarity/`
   reads that, and measures both halves together against a running tag. */

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("where a document starts Clarity", () => {
  const at = (path: string, referrer = "") => mayRecord(`https://staygreen.io${path}`, referrer);

  it("allows clean published guide addresses through the existing mask and address rules", () => {
    for (const path of [GUIDE_INDEX.href, ...publishedGuides().map(({ slug }) => guidePath(slug))]) {
      expect(at(path), path).toBe(true);
      expect(at(`${path}?token=example`), path).toBe(false);
    }
    expect(at("/guides/no-such-guide")).toBe(false);
  });

  it("allows only exact product paths, including the Alerts page", () => {
    for (const path of ["/uptime-monitoring", "/cron-jobs", "/alerts", "/status-pages", "/stripe", "/supabase", "/agents"]) {
      expect(at(path), path).toBe(true);
      expect(at(`${path}?token=example`), path).toBe(false);
    }
    expect(at("/alerts/confirm/not-a-token")).toBe(false);
  });

  it("allows the brand page without tagging its downloads or other paths under it", () => {
    expect(at("/brand")).toBe(true);
    expect(at("/brand?token=example")).toBe(false);
    expect(at("/brand/staygreen-brand-kit.zip")).toBe(false);
  });

  it("starts on Staygreen's own pages and the dashboard", () => {
    for (const path of ["/", "/pricing", "/scan", "/support", "/bot", "/legal/privacy", "/legal/terms", "/sign-in", "/sign-up", "/app", "/app/monitors", "/app/monitors/0b6f7c1e-1111-4222-8333-944455556666"]) {
      expect(at(path), path).toBe(true);
    }
  });

  it("never starts on a status page, an alert email's confirm or unsubscribe page, or anything unlisted", () => {
    for (const path of ["/s/acme", "/i/0b6f7c1e", "/s/acme/badge.svg", "/alerts/confirm/tok_abc", "/unsubscribe/tok_abc", "/health", "/nope", "/sign-in/factor-one", "/sign-up/verify-email-address", "/application", "/apps", "/pricing/"]) {
      expect(at(path), path).toBe(false);
    }
  });

  it("starts with campaign tags, and not with any other parameter", () => {
    expect(at("/?utm_source=chatgpt.com&utm_medium=referral&utm_campaign=dec")).toBe(true);
    expect(at("/pricing?ref=producthunt")).toBe(true);
    expect(at("/?utm_campaign=dec-launch_2")).toBe(true);
    // Clerk's invitation ticket, a sign-in's way back, an ad click id, anything unknown.
    for (const query of ["/sign-up?__clerk_ticket=abc", "/sign-in?redirect_url=%2Fapp%2Fmonitors", "/?gclid=x", "/?fbclid=x", "/?_kx=x", "/app/monitors?state=down", "/?utm_source=x&email=a%40b.c", "/?UTM_SOURCE=x"]) {
      expect(at(query), query).toBe(false);
    }
  });

  it("starts only when every campaign value is one short plain word", () => {
    // A newsletter's subscriber address, a phrase, an empty value, an id too long to be a campaign.
    for (const query of ["/?utm_term=a%40b.c", "/?utm_content=a@b.c", "/?utm_campaign=black+friday", "/?utm_campaign=black%20friday", "/?ref=", "/?utm_source=x%2Fy", `/?utm_id=${"a".repeat(65)}`]) {
      expect(at(query), query).toBe(false);
    }
  });

  it("starts with a plain anchor, and not with any other fragment", () => {
    expect(at("/#main")).toBe(true);
    for (const hash of ["/#/sign-in", "/#token=abc", "/#a b", "/#1"]) expect(at(hash), hash).toBe(false);
  });

  it("records another site's referrer only as an origin, and this site's only when it is clean too", () => {
    expect(at("/", "https://chatgpt.com/")).toBe(true);
    expect(at("/", "https://www.google.com/")).toBe(true);
    // A site that sends its whole address (`referrerpolicy="unsafe-url"`) may be sending a ticket.
    for (const from of ["https://www.google.com/search?q=staygreen", "https://example.com/invite?ticket=abc", "https://example.com/team", "https://example.com/#t=abc", "https://u:p@example.com/"]) {
      expect(at("/", from), from).toBe(false);
    }
    expect(at("/", "https://staygreen.io/pricing")).toBe(true);
    expect(at("/app", "https://staygreen.io/sign-in")).toBe(true);
    expect(at("/", "https://staygreen.io/unsubscribe/tok_abc")).toBe(false);
    expect(at("/", "https://staygreen.io/alerts/confirm/tok_abc")).toBe(false);
    expect(at("/", "https://staygreen.io/s/acme")).toBe(false);
    expect(at("/", "https://staygreen.io/sign-up?__clerk_ticket=abc")).toBe(false);
    expect(at("/", "android-app://com.example/")).toBe(false);
    expect(at("/", "not a url")).toBe(false);
  });

  it("refuses an address it can't read, or one with credentials in it", () => {
    expect(mayRecord("about:blank", "")).toBe(false);
    expect(mayRecord("nonsense", "")).toBe(false);
    expect(mayRecord("https://user:pw@staygreen.io/", "")).toBe(false);
  });
});

describe("the tag", () => {
  /** A window and document just big enough to watch the order things happen in. */
  function fakeBrowser() {
    const events: string[] = [];
    const appended: { id: string; src: string; async: boolean }[] = [];
    const win: Record<string, unknown> = {};
    const doc = {
      getElementById: (id: string) => appended.find((s) => s.id === id) ?? null,
      createElement: (tag: string) => {
        expect(tag).toBe("script");
        return { id: "", src: "", async: false };
      },
      head: {
        appendChild: (el: { id: string; src: string; async: boolean }) => {
          const queue = (win.clarity as { q?: unknown[][] } | undefined)?.q ?? [];
          events.push(`tag after ${queue.length} queued`);
          appended.push(el);
        },
      },
    };
    vi.stubGlobal("window", win);
    vi.stubGlobal("document", doc);
    return { win, events, appended };
  }

  it("queues the storage denial before the tag exists", () => {
    const { win, events, appended } = fakeBrowser();
    startClarity("abc123xyz");
    const q = (win.clarity as { q: unknown[][] }).q;
    expect(q).toEqual([["consentv2", { ad_Storage: "denied", analytics_Storage: "denied" }]]);
    expect(events).toEqual(["tag after 1 queued"]);
    expect(appended).toEqual([{ id: "clarity-tag", src: "https://www.clarity.ms/tag/abc123xyz", async: true }]);
  });

  it("adds the tag once per document", () => {
    const { appended } = fakeBrowser();
    startClarity("abc123xyz");
    startClarity("abc123xyz");
    expect(appended).toHaveLength(1);
  });

  it("never says consent was granted, and is never Clarity's stock snippet", () => {
    for (const path of ["src/components/Clarity.tsx", "src/lib/clarity.ts"]) {
      const source = read(path);
      expect(source, path).not.toMatch(/granted/i);
      expect(source, path).not.toMatch(/clarity\(\s*["']consent["']/);
    }
    // The stock snippet's parameter list, which would add the tag without the denial.
    const all = sourceFiles().map((p) => [p, read(p)] as const);
    for (const [path, source] of all) expect(source, path).not.toContain("(function(c,l,a,r,i,t,y)");
  });
});

describe("the root layout", () => {
  const layout = read("src/app/layout.tsx");

  it("mounts the tag once, from the project id, for every page", () => {
    expect(layout).toContain("<Clarity projectId={clarityProjectId()} />");
    const mounts = sourceFiles().filter((p) => p !== "src/components/Clarity.tsx" && /<Clarity\b/.test(read(p)));
    expect(mounts).toEqual(["src/app/layout.tsx"]);
  });

  it("masks every page's text, and lifts it only for the home and pricing copy", () => {
    expect(layout).toMatch(/<body data-clarity-mask="True">/);
    const unmasking = sourceFiles().filter((p) => /data-clarity-unmask=/.test(read(p)));
    expect(unmasking).toEqual(["src/components/ClarityCopy.tsx"]);
    const users = sourceFiles().filter((p) => p !== "src/components/ClarityCopy.tsx" && read(p).includes("<ClarityCopy>"));
    expect(users.sort()).toEqual(["src/app/(public)/page.tsx", "src/app/(public)/pricing/page.tsx"]);
  });

  it("masks again whatever inside the unmasked copy reads the session", () => {
    // Everything the two unmasked pages import, followed through `@/` and relative imports.
    const seen = new Set<string>();
    const visit = (path: string) => {
      if (seen.has(path)) return;
      seen.add(path);
      for (const [, spec] of read(path).matchAll(/from\s+["']([^"']+)["']/g)) {
        const base = spec.startsWith("@/") ? `src/${spec.slice(2)}` : spec.startsWith(".") ? join(path, "..", spec).replaceAll("\\", "/") : null;
        const file = base && [".tsx", ".ts", "/index.tsx", "/index.ts"].map((ext) => base + ext).find((f) => sourceFiles().includes(f));
        if (file) visit(file);
      }
    };
    visit("src/app/(public)/page.tsx");
    visit("src/app/(public)/pricing/page.tsx");
    expect(seen.has("src/components/OrganizationPlans.tsx")).toBe(true);
    // Clerk's hooks and components that show who is signed in, or their workspace and plan.
    const session = /\b(?:useOrganization|useUser|useAuth|useSession|useOrganizationList|currentUser|auth)\(|<(?:PricingTable|UserButton|OrganizationSwitcher|UserProfile|OrganizationProfile)\b/;
    const readers = [...seen].filter((p) => session.test(read(p)));
    expect(readers.length).toBeGreaterThan(0);
    for (const path of readers) expect(read(path), path).toContain('data-clarity-mask="True"');
  });
});

describe("a link's address in the dashboard", () => {
  // Clarity sends the address of any link that is clicked, whatever the mask (`OpenOutside`). So in
  // the dashboard a link's address is always one of the dashboard's own paths, which carry ids, and
  // a way out to an address built from a value (a pairing code, a monitored project, a custom
  // domain, a status or incident page's slug) is a button.
  const dashboard = (p: string) =>
    p.endsWith(".tsx") && (p.startsWith("src/app/(app)/") || (p.startsWith("src/components/") && !p.startsWith("src/components/landing/") && !p.startsWith("src/components/status/")));
  // Our own paths, an invoice's PDF among them; never a status or incident page, whose slug a click would send.
  const own = (expr: string) => /^[`"']\/(?![si]\/)/.test(expr) || /^invoicePdfHref\(/.test(expr);

  it("is never built from a value unless it is one of the dashboard's own paths", () => {
    const built: string[] = [];
    for (const path of sourceFiles().filter(dashboard)) {
      const source = read(path);
      // A plain link built from a value.
      for (const [, expr] of source.matchAll(/<a\b[^>]*?\bhref=\{([^}]*)\}/g)) if (!own(expr.trim())) built.push(`${path}: ${expr.trim()}`);
      // A client-side link's literal address; one held in a variable is a route the code builds.
      for (const [, expr] of source.matchAll(/<Link\b[^>]*?\bhref=\{([^}]*)\}/g)) if (/^[`"']/.test(expr.trim()) && !own(expr.trim())) built.push(`${path}: ${expr.trim()}`);
    }
    expect(built).toEqual([]);
  });

  it("goes out to a value's address through a button that never puts it in the page", () => {
    const open = read("src/components/OpenOutside.tsx");
    expect(open).toMatch(/<button type="button"/);
    expect(open).not.toMatch(/<a\b/);
    for (const path of [
      "src/app/(app)/app/alerts/AlertsScreen.tsx",
      "src/app/(app)/app/monitors/[id]/MonitorScreen.tsx",
      "src/components/PageDomain.tsx",
      "src/app/(app)/app/OverviewScreen.tsx",
      "src/app/(app)/app/incidents/[id]/IncidentScreen.tsx",
      "src/app/(app)/app/status-pages/StatusPagesScreen.tsx",
      "src/app/(app)/app/status-pages/[id]/PageEditorScreen.tsx",
      "src/app/(app)/app/widget/pieces.tsx",
    ]) {
      expect(read(path), path).toContain("<OpenOutside ");
    }
  });
});

describe("the way into a status or incident page", () => {
  // Clarity follows client-side navigation, so a running tag would follow a builder from the
  // dashboard onto their status page. Every route there from Staygreen's own pages loads a new
  // document, where the tag never starts. The status pages' own links stay among status pages.
  const own = (p: string) => p.startsWith("src/app/(status)/") || p.startsWith("src/components/status/");

  it("is never a client-side move: a plain link or a new tab", () => {
    const moves: string[] = [];
    for (const path of sourceFiles().filter((p) => !own(p) && p.endsWith(".tsx"))) {
      for (const [element] of read(path).matchAll(/<Link\b[^>]*>/g)) {
        if (/["'`]\/(?:s|i)\//.test(element) && !/target="_blank"/.test(element)) moves.push(`${path}: ${element}`);
      }
    }
    for (const path of sourceFiles().filter((p) => !own(p))) {
      for (const [call] of read(path).matchAll(/router\.(?:push|replace)\(\s*["'`]\/(?:s|i)\/[^)]*\)/g)) moves.push(`${path}: ${call}`);
    }
    expect(moves).toEqual([]);
  });

  it("opens the status page from the widget's banner preview through a button", () => {
    const pieces = read("src/app/(app)/app/widget/pieces.tsx");
    expect(pieces).not.toContain("next/link");
    expect(pieces).toMatch(/<OpenOutside href=\{href\} className="sg-banner-link">/);
  });
});

describe("the editor's preview of a status page", () => {
  // The dashboard renders the public page embedded, from the working copy, with Clarity running:
  // a click on any of its links must not carry what the builder typed (rounds s53-4 and s53-5).
  const homepage = "https://intranet.example.test/ops?team=7";
  const slug = "draft-slug-not-saved";
  const render = (embedded: boolean, demo = false) =>
    renderToStaticMarkup(createElement(StatusPageView, { view: viewFromSim(sim(), page({ homepage, slug, demo })), embedded }));
  const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map(([, h]) => h);

  it.each([false, true])("points every link at # or a fixed path, demo=%s, and still shows where the homepage goes", (demo) => {
    const preview = render(true, demo);
    expect(hrefs(preview).length).toBeGreaterThan(1);
    expect(hrefs(preview).filter((h) => h !== "#" && h !== "/")).toEqual([]);
    expect(preview).not.toContain(slug);
    expect(preview).toContain("intranet.example.test");
    if (demo) expect(preview).toContain("Clone status page");
  });

  it("leaves the public page's links as they are", () => {
    expect(render(false)).toContain(`class="sp-home" href="${homepage.replace("&", "&amp;")}"`);
    expect(render(false, true)).toContain(`/app/clone/${slug}"`);
  });
});

describe("a dashboard tab's title", () => {
  // Clarity sends the page title unmasked (`<title>` text and its PageTitle field, in clarity-js's
  // `layout/dom.ts` and `data/metadata.ts`, read 2026-12-03), so a tab names the screen, never a
  // workspace's item (round s53-5: incident, monitor, page and app names were in tab titles).
  // `PageHead` takes `doc`, or a title that is plain text; either must be written in the code.
  function pageHeads(source: string) {
    const found: { title?: string; doc?: string }[] = [];
    for (let at = source.indexOf("<PageHead"); at >= 0; at = source.indexOf("<PageHead", at + 1)) {
      const props: Record<string, string> = {};
      let i = at + "<PageHead".length;
      while (i < source.length && !source.startsWith("/>", i) && source[i] !== ">") {
        const name = /^\s*([A-Za-z]+)=/.exec(source.slice(i, i + 40));
        if (!name) { i++; continue; }
        i += name[0].length;
        let end = i;
        if (source[i] === '"') end = source.indexOf('"', i + 1) + 1;
        else for (let depth = 0; end === i || depth > 0; end++) depth += source[end] === "{" ? 1 : source[end] === "}" ? -1 : 0;
        props[name[1]] = source.slice(i, end);
        i = end;
      }
      found.push({ title: props.title, doc: props.doc });
    }
    return found;
  }

  it("is written in the code on every screen, never built from a workspace's data", () => {
    const built: string[] = [];
    let screens = 0;
    for (const path of sourceFiles().filter((p) => p.endsWith(".tsx"))) {
      for (const head of pageHeads(read(path))) {
        screens++;
        if (!/^"[^"]*"$/.test(head.doc ?? "") && !(head.doc === undefined && /^"[^"]*"$/.test(head.title ?? ""))) built.push(`${path}: title=${head.title} doc=${head.doc}`);
      }
    }
    expect(screens).toBeGreaterThan(20);
    expect(built).toEqual([]);
  });

  it("is set only by PageHead, and no dashboard route builds its metadata", () => {
    const setters = sourceFiles().filter((p) => p !== "src/components/DocTitle.tsx" && /<DocTitle\b|document\.title\s*=/.test(read(p)));
    expect(setters).toEqual(["src/components/Shell.tsx"]);
    expect(sourceFiles().filter((p) => p.startsWith("src/app/(app)/") && /generateMetadata/.test(read(p)))).toEqual([]);
  });
});

describe("the CSP", () => {
  async function directives(id: string) {
    vi.stubEnv("NEXT_PUBLIC_CLARITY_PROJECT_ID", id);
    const seen: { contentSecurityPolicy: { directives: Record<string, string[]> } }[] = [];
    vi.doMock("@clerk/nextjs/server", () => ({ clerkMiddleware: (options: (typeof seen)[number]) => (seen.push(options), () => undefined) }));
    await import("@/proxy");
    vi.doUnmock("@clerk/nextjs/server");
    return seen[0].contentSecurityPolicy.directives;
  }

  it("names no Clarity origin without a project id", async () => {
    const d = await directives("");
    expect(JSON.stringify(d)).not.toContain("clarity");
    expect(d["connect-src"]).toEqual([]);
    expect(d["img-src"]).toEqual(["'self'", "data:"]);
  });

  it("admits Clarity's origins once a project id is set", async () => {
    const d = await directives("abc123xyz");
    expect(d["connect-src"]).toEqual([...CLARITY_ORIGINS]);
    expect(d["img-src"]).toEqual(["'self'", "data:", ...CLARITY_ORIGINS]);
    expect(d["script-src"]).toBeUndefined();
  });
});

let sources: string[] | undefined;
function sourceFiles(): string[] {
  if (sources) return sources;
  const out: string[] = (sources = []);
  const walk = (dir: string) => {
    for (const name of readdirSync(join(ROOT, dir))) {
      const path = `${dir}/${name}`;
      if (statSync(join(ROOT, path)).isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(name)) out.push(path);
    }
  };
  walk("src");
  return out;
}
