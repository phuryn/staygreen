import { isBuilt, isLive, type LaunchArea } from "./launch";

export const GUIDE_INDEX = {
  href: "/guides",
  title: "Guides",
  description: "How to set up and run Staygreen, one task at a time.",
} as const;

export const guideGroups = ["Using Staygreen", "Integrations and API"] as const;
export const AGENT_GUIDE_SLUG = "connect-a-coding-agent";
export const guideFeatureLive = (area: LaunchArea) => isLive(area) && isBuilt(area);

type GuideEntry = {
  slug: string;
  title: string;
  description: string;
  group: typeof guideGroups[number];
  product: "uptime" | "cron" | "alerts" | "statusPages" | "stripe" | "supabase" | "agents";
  requires: readonly LaunchArea[];
};

export const guides = [
  {
    slug: "add-your-app",
    title: "Add your app and its first checks",
    description: "Name the app, give its address, and choose which suggested checks to keep.",
    group: "Using Staygreen", product: "uptime", requires: ["http", "probes"],
  },
  {
    slug: "check-a-health-route",
    title: "Check what your health route returns",
    description: "Check the response status, body or a JSON value, and see what a failed test looks like.",
    group: "Using Staygreen", product: "uptime", requires: ["http", "probes"],
  },
  {
    slug: "watch-a-cron-job",
    title: "Watch a cron job",
    description: "Give the job a URL to ping, set how late a run may be, and report a start or a failure.",
    group: "Using Staygreen", product: "cron", requires: ["heartbeat", "probes"],
  },
  {
    slug: "watch-certificates-dns-and-ports",
    title: "Watch certificates, DNS and ports",
    description: "Check certificate and domain expiry, the DNS answers you expect, and whether a port accepts connections.",
    group: "Using Staygreen", product: "uptime", requires: ["ssl", "dns", "tcp", "probes"],
  },
  {
    slug: "choose-where-alerts-go",
    title: "Choose where alerts go",
    description: "Set up email, Telegram, Slack, Discord or a signed webhook and choose which apps and monitors use each channel.",
    group: "Using Staygreen", product: "alerts", requires: ["alerts"],
  },
  {
    slug: "handle-an-incident",
    title: "Handle an incident",
    description: "Read the evidence, acknowledge the incident, and publish an update on your status page.",
    group: "Using Staygreen", product: "alerts", requires: ["probes", "statusPages"],
  },
  {
    slug: "publish-a-status-page",
    title: "Publish a status page",
    description: guideFeatureLive("customDomains")
      ? "Choose what the page shows, use your domain for a public page, or make it members-only on Builder."
      : "Choose what the page shows and make it public or members-only on Builder.",
    group: "Using Staygreen", product: "statusPages", requires: ["statusPages"],
  },
  {
    slug: "add-the-banner-and-badge",
    title: "Add the banner and badge",
    description: "Use one script for your in-app banner and footer pill, and an image for your README.",
    group: "Using Staygreen", product: "statusPages", requires: ["statusPages", "widget", "badge"],
  },
  {
    slug: "watch-stripe-webhooks",
    title: "Watch Stripe webhook deliveries",
    description: "Use a restricted key to watch for undelivered events and disabled webhook endpoints.",
    group: "Integrations and API", product: "stripe", requires: ["stripe", "probes", "alerts"],
  },
  {
    slug: "watch-a-supabase-project",
    title: "Watch a Supabase project",
    description: "Check Auth and Storage with your publishable key, and find out if your project stops resolving.",
    group: "Integrations and API", product: "supabase", requires: ["supabase", "probes"],
  },
  {
    slug: AGENT_GUIDE_SLUG,
    title: "Connect Claude Code or Codex",
    description: "Add the MCP server, sign in, and see what your agent can do in your workspace.",
    group: "Integrations and API", product: "agents", requires: ["agentMcp"],
  },
  {
    slug: "use-the-rest-api",
    title: "Use the REST API",
    description: "Create a scoped workspace token and call the same tools over HTTP.",
    group: "Integrations and API", product: "agents", requires: ["agentMcp"],
  },
] as const satisfies readonly GuideEntry[];

export type Guide = (typeof guides)[number];
export type GuideSlug = Guide["slug"];
export type GuidePath = `${typeof GUIDE_INDEX.href}/${GuideSlug}`;

export const guidePath = (slug: GuideSlug): GuidePath => `${GUIDE_INDEX.href}/${slug}`;

export function publishedGuides(): Guide[] {
  return guides.filter(({ requires }) => requires.every(guideFeatureLive));
}

export function publishedGuide(slug: string): Guide | undefined {
  return publishedGuides().find((guide) => guide.slug === slug);
}
