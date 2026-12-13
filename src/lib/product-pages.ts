import { AGENT_GUIDE_SLUG, type Guide, type GuideSlug } from "./guides";
import type { GuideStep } from "./guide-content";
import { plural } from "./format";
import { limits } from "./plans";
import { checkedFromNow, every } from "@/components/landing/plan-copy";
import { stripeAlertCopy } from "./stripe-alert-copy";

export type ProductKey = Guide["product"];

/** The hero's second button opens the product's guide; the label says it walks through setup, as "Read the guide" didn't (the owner's review, 2026-12-13). */
export const SETUP_LABEL = "Set it up step by step";

type Point = { title: string; text: string };
type ProductContent = {
  headline: string;
  lead: string;
  guide: GuideSlug;
  picture: NonNullable<GuideStep["picture"]> | "disagree";
  points: readonly [Point, Point, Point];
  closing: string;
};

const free = limits.free;
const builder = limits.builder;
const compare = (freeAllowance: string, builderAllowance: string) =>
  `Free includes ${freeAllowance}. Builder includes ${builderAllowance}.`;
const storedKey = "Staygreen stores the key encrypted, never shows it again, and deletes it with the monitor.";
const supabaseAllowance = (count: number | "cap") => count === "cap"
  ? `up to ${plural(builder.monitors, "monitor")} across all check types, including Supabase`
  : plural(count, "Supabase monitor");

export const productPages = {
  uptime: {
    headline: "Catch failures even when your app answers",
    lead: "Staygreen reads your app’s response for signs that something users rely on has stopped working.",
    guide: "check-a-health-route",
    picture: "disagree",
    points: [
      {
        title: "Check what came back",
        text: "Look for a reply code, a phrase, or a specific value. A JSON path tells Staygreen where to look in a structured reply, for example $.db.ok for a database health result.",
      },
      {
        title: "Check from more than one place",
        text: `Staygreen checks from ${checkedFromNow()}. An HTTP failure is rechecked from a different location before it opens an incident.`,
      },
      {
        title: "Choose how often to check",
        text: `Free checks web addresses ${every(free.httpIntervalMin)}. Builder checks ${every(builder.httpIntervalMin)}.`,
      },
    ],
    closing: "Add your first uptime check",
  },
  cron: {
    headline: "Find out when a scheduled job misses a run",
    lead: "Give your cron job a URL to call when it finishes so Staygreen can tell you when the check-in never comes.",
    guide: "watch-a-cron-job",
    picture: { id: "heartbeat", caption: "A sample heartbeat URL and the command a job runs when it finishes." },
    points: [
      {
        title: "Set the schedule and how late is too late",
        text: "A heartbeat is the signal your job sends when it finishes. Tell Staygreen when to expect it and how much extra time to allow before sending an alert.",
      },
      {
        title: "See jobs that fail or get stuck",
        text: "Send a separate signal when a run starts or fails. You can also send a result such as the number of records backed up, and check that it meets your expectation.",
      },
      {
        title: "Watch the jobs you depend on",
        text: compare(plural(free.heartbeats, "heartbeat"), plural(builder.heartbeats, "heartbeat")),
      },
    ],
    closing: "Watch your first scheduled job",
  },
  alerts: {
    headline: "Get an alert that tells you what failed",
    lead: "Staygreen sends the evidence behind an incident so you can start fixing it from the message.",
    guide: "choose-where-alerts-go",
    picture: { id: "incident", caption: "A sample incident shows a successful HTTP reply with a failed database check inside it." },
    points: [
      {
        title: "Send alerts where you’ll see them",
        text: "Choose email, Telegram, Slack, Discord or a signed webhook. A signed webhook sends the alert to a URL you control so your system can verify it came from Staygreen.",
      },
      {
        title: "Confirm the failure",
        text: "Staygreen checks HTTP failures again from another location before alerting. For a missed job, the time you allow for a late check-in is what confirms the failure.",
      },
      {
        title: "See what broke and when it recovers",
        text: "An HTTP alert can show the request, what the check expected, and a short excerpt with sensitive values masked. A recovery message tells you when the check passes again and the incident closes.",
      },
    ],
    closing: "Set up your first alert",
  },
  statusPages: {
    headline: "Keep your users informed during an outage",
    lead: "Publish what’s working on your own domain and show an incident update inside your app.",
    guide: "publish-a-status-page",
    picture: { id: "status", caption: "A sample public status page shows how the website is doing and its recent uptime." },
    points: [
      {
        title: "Put your status page on your domain",
        text: `${compare(plural(free.statusPages, "status page"), plural(builder.statusPages, "status page"))} Both let you use your own domain for a public page.`,
      },
      {
        title: "Show an update inside your app",
        text: "Add a footer pill showing current status. When a component you’ve chosen for the banner has a problem, publish an incident update to show it inside the app.",
      },
      {
        title: "Choose who sees the page and whose brand they see",
        text: "Builder adds members-only pages for your workspace and lets you remove Staygreen branding from your page, widget and badge.",
      },
    ],
    closing: "Publish your first status page",
  },
  stripe: {
    headline: "Find out when Stripe events go undelivered",
    lead: "Watch the webhooks Stripe sends to your app when something happens, such as a payment going through.",
    guide: "watch-stripe-webhooks",
    picture: { id: "stripe", caption: "A sample Stripe test counts affected events across the account." },
    points: [
      {
        title: "See delivery trouble across the account",
        text: `${stripeAlertCopy} Staygreen also checks for deliveries that stay pending past the time you allow and for disabled webhook destinations you select.`,
      },
      {
        title: "Connect with a restricted key",
        text: `Give the key read access to Events and Webhook Endpoints in Stripe. ${storedKey}`,
      },
      {
        title: "Watch the Stripe accounts you use",
        text: `${compare(plural(free.stripeAccounts, "Stripe account connection"), plural(builder.stripeAccounts, "Stripe account connection"))} Free checks ${every(free.stripePollMin)} and Builder ${every(builder.stripePollMin)}.`,
      },
    ],
    closing: "Set up a Stripe monitor",
  },
  supabase: {
    headline: "Know when your Supabase project stops answering",
    lead: "Check the sign-in and file storage services your app depends on, and find out if your project’s address disappears.",
    guide: "watch-a-supabase-project",
    picture: { id: "supabase", caption: "A sample Supabase test reports the sign-in and storage checks separately." },
    points: [
      {
        title: "Check the services your app uses",
        text: "The monitor checks Supabase Auth and Storage. You can add a read-only database check. If the project’s address stops resolving, check its Supabase dashboard to see whether it was paused or deleted.",
      },
      {
        title: "Use your project’s publishable key",
        text: `Enter the project URL and the publishable key intended for client apps. ${storedKey}`,
      },
      {
        title: "Monitor Supabase on either plan",
        text: compare(supabaseAllowance(free.supabaseMonitors), supabaseAllowance(builder.supabaseMonitors)),
      },
    ],
    closing: "Set up a Supabase monitor",
  },
  agents: {
    headline: "Ask your coding agent what broke",
    lead: "Claude Code or Codex can set up checks and read the evidence when a monitor opens an incident.",
    guide: AGENT_GUIDE_SLUG,
    picture: { id: "agent-transcript", caption: "A fictional Claude Code session reads incident evidence and drafts a status update." },
    points: [
      {
        title: "Connect the agent you already use",
        text: "Add Staygreen’s MCP server so your agent can call Staygreen tools. Sign in through your browser and choose the workspace the agent should use.",
      },
      {
        title: "Give the agent a job",
        text: "Ask it to add a monitor for a new app, read what failed, or draft an incident update for you to review and publish in the dashboard.",
      },
      {
        title: "Call the same tools from a script",
        text: `The REST API lets a script call tools over HTTP with a workspace token. Choose read-only or read-and-write access. ${compare(plural(free.apiPerMin, "call") + " per minute", plural(builder.apiPerMin, "call") + " per minute")}`,
      },
    ],
    closing: "Connect your coding agent",
  },
} as const satisfies Record<ProductKey, ProductContent>;
