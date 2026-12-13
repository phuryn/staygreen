import { isBuilt } from "./launch";
import { GUIDE_INDEX, guideFeatureLive } from "./guides";
import { GITHUB_REPO, MAKER, OWN_STATUS_PAGE } from "./site-links";

export type SiteDestination = {
  href: string;
  label: string;
  built: boolean;
  description?: string;
  external?: boolean;
  separated?: boolean;
};

// A feature going live and its public page existing are separate decisions. Flip the
// destination's flag here when the route lands. Every surface uses the same filter.
export const destinations = {
  home: { href: "/", label: "Staygreen home", built: true },
  uptime: { href: "/uptime-monitoring", label: "Uptime monitoring", built: guideFeatureLive("http") && guideFeatureLive("probes"), description: "Check what your app returns, as well as whether it answers." },
  cron: { href: "/cron-jobs", label: "Cron jobs", built: guideFeatureLive("heartbeat") && guideFeatureLive("probes"), description: "Know when a scheduled job misses its check-in." },
  alerts: { href: "/alerts", label: "Alerts", built: guideFeatureLive("alerts"), description: "Get confirmed failure alerts with the evidence." },
  statusPages: { href: "/status-pages", label: "Status pages", built: guideFeatureLive("statusPages") && guideFeatureLive("customDomains") && guideFeatureLive("widget"), description: "A page on your domain and a banner in your app." },
  scan: { href: "/scan", label: "Scan your app", built: isBuilt("scan"), description: "See what we can check from outside. No account needed.", separated: true },
  stripe: { href: "/stripe", label: "Stripe", built: guideFeatureLive("stripe") && guideFeatureLive("probes") && guideFeatureLive("alerts"), description: "Watch for webhook delivery trouble in Stripe." },
  supabase: { href: "/supabase", label: "Supabase", built: guideFeatureLive("supabase") && guideFeatureLive("probes"), description: "Catch API failures or a project that has paused or been deleted." },
  agents: { href: "/agents", label: "Coding agents and API", built: guideFeatureLive("agentMcp"), description: "Claude Code or Codex adds monitors and reads incidents." },
  pricing: { href: "/pricing", label: "Pricing", built: true },
  guides: { href: GUIDE_INDEX.href, label: GUIDE_INDEX.title, built: true },
  support: { href: "/support", label: "Support", built: true },
  status: { href: OWN_STATUS_PAGE, label: "Status", built: true, external: true },
  bot: { href: "/bot", label: "StaygreenBot", built: true },
  brand: { href: "/brand", label: "Brand kit", built: true },
  github: { href: GITHUB_REPO, label: "GitHub", built: true, external: true },
  terms: { href: "/legal/terms", label: "Terms", built: true },
  privacy: { href: "/legal/privacy", label: "Privacy", built: true },
  maker: { href: MAKER.url, label: MAKER.name, built: true },
  signIn: { href: "/app", label: "Sign in", built: true },
  start: { href: "/sign-up", label: "Start free", built: true },
  dashboard: { href: "/app", label: "Open dashboard", built: true },
} as const satisfies Record<string, SiteDestination>;

const d = destinations;
const productLinks = [d.uptime, d.cron, d.alerts, d.statusPages] as const;
const integrationLinks = [d.stripe, d.supabase, d.agents] as const;
const product = { id: "product", label: "Product", links: [...productLinks, d.scan] };
const integrations = { id: "works-with", label: "Works with", links: [...integrationLinks] };

export const publishedProductPaths = [...productLinks, ...integrationLinks].filter((link) => link.built).map((link) => link.href);

type SiteGroup = { id: string; label: string; links: SiteDestination[] };

function built(links: SiteDestination[]) {
  return links.filter((link) => link.built);
}

function builtGroups(groups: SiteGroup[]) {
  return groups.map((group) => ({ ...group, links: built(group.links) })).filter((group) => group.links.length > 0);
}

export const headerGroups = builtGroups([product, integrations]);
export const headerPages = built([d.pricing, d.guides]);
export const publicFooterGroups = builtGroups([
  { ...product, links: [...product.links, d.pricing] },
  integrations,
  { id: "resources", label: "Resources", links: [d.guides, d.support, d.status, d.bot, d.brand, d.github] },
]);
export const legalLinks = built([d.terms, d.privacy]);
export const appFooterLinks = built([d.guides, d.support, d.status, ...legalLinks]);
export const railHelpLinks = built([d.guides, d.support]);

/** A label hint from Clerk's browser marker. The member home verifies its own session. */
export function hasMemberCookie(cookie: string): boolean {
  return cookie.split(";").some((entry) => {
    const marker = /^__client_uat(?:_[^=]+)?=(.+)$/.exec(entry.trim());
    return marker !== null && marker[1] !== "0";
  });
}
