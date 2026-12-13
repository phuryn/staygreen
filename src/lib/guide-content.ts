import { AGENT_GUIDE_SLUG, guideFeatureLive, guidePath, type GuideSlug } from "./guides";
import { plural } from "./format";
import { DNS_INTERVAL_SEC } from "./monitor-input";
import { limits } from "./plans";
import { STRIPE_CRITICAL } from "./service-monitor";
import { GITHUB_REPO } from "./site-links";
import { stripeAlertCopy } from "./stripe-alert-copy";
import type { ToolName } from "./agent-contract";

type Inline =
  | string
  | { kind: "control"; text: string; source: string }
  | { kind: "code"; text: string }
  | { kind: "link"; text: string; href: string };

type Paragraph = readonly Inline[];

export type GuideStep = {
  id: string;
  title: string;
  paragraphs: readonly Paragraph[];
  picture?: { id: Picture; caption: string };
  command?: string;
};

type Picture = "add-app" | "suggestions" | "health" | "heartbeat" | "ssl" | "dns" | "tcp"
  | "routing" | "incident" | "status" | "domain" | "widget" | "stripe" | "supabase" | "agent" | "agent-transcript" | "token";

type GuideContent = { need: string; plan: string; steps: readonly GuideStep[] };

const app = "src/app/(app)/app";
const monitor = `${app}/monitors/new/AddMonitorScreen.tsx`;
const monitorDetail = `${app}/monitors/[id]/MonitorScreen.tsx`;
const channel = `${app}/alerts/ChannelSettings.tsx`;
const incident = `${app}/incidents/[id]/IncidentScreen.tsx`;
const page = `${app}/status-pages/[id]/PageEditorScreen.tsx`;
const widget = `${app}/widget/WidgetScreen.tsx`;
const agents = `${app}/agents/AgentsScreen.tsx`;
const addApp = "src/components/AddAppFields.tsx";

const control = (source: string, text: string): Inline => ({ kind: "control", source, text });
const code = (text: string): Inline => ({ kind: "code", text });
const tool = (name: ToolName): Inline => code(name);
const link = (href: string, text: string): Inline => ({ kind: "link", href, text });
function planLimit(key: "apps" | "assertions" | "heartbeats" | "statusPages" | "stripeAccounts" | "apiPerMin", unit: string, suffix = "") {
  const allowance = (count: number) => `${plural(count, unit)}${suffix}`;
  return `Free includes ${allowance(limits.free[key])}. Builder includes ${allowance(limits.builder[key])}.`;
}
const supabaseAllowance = (count: number | "cap") => count === "cap"
  ? "allows Supabase monitors within your overall monitor limit"
  : `includes ${plural(count, "Supabase monitor")} per workspace`;
const bothPlans = "Free and Builder";
export const guideContent = (mcpUrl: string): Record<GuideSlug, GuideContent> => ({
  "add-your-app": {
    need: "A Staygreen workspace and your app’s web address",
    plan: planLimit("apps", "app"),
    steps: [
      {
        id: "name-the-app", title: "Enter your app’s details",
        paragraphs: [[
          "Open your ", link("/app?add=app", "dashboard’s add-app form"), ". In ", control(addApp, "App name"),
          ", use the name you want to see in the dashboard. Enter the live URL in ", control(addApp, "Address"),
          ", then choose ", control(addApp, "Add app"), ". The address is optional. Give it to Staygreen if you want suggested checks.",
        ]],
        picture: { id: "add-app", caption: "The add-app form filled in for Larkspur, a fictional app." },
      },
      {
        id: "choose-checks", title: "Choose the checks to add",
        paragraphs: [[
          "Staygreen tries the address and looks for common health routes. Keep the boxes checked for the checks you want. The add button shows how many you’ve selected.",
        ], [
          "If the address doesn’t answer, check it in Settings or choose ",
          control("src/components/SuggestedChecks.tsx", "Add a monitor"), " to set up a check yourself.",
        ]],
        picture: { id: "suggestions", caption: "Larkspur’s website and health route answered, so both can be selected." },
      },
      {
        id: "return-to-your-checks", title: "Open your monitors",
        paragraphs: [[
          "Open ", link("/app/monitors", "Monitors"), " to see the checks you added and their latest results. To look for more checks later, choose ",
          control(`${app}/OverviewScreen.tsx`, "Find missing checks"), " on the app’s overview.",
        ]],
      },
    ],
  },
  "check-a-health-route": {
    need: "An app with a reachable health URL",
    plan: planLimit("assertions", "JSON assertion", " per HTTP monitor"),
    steps: [
      {
        id: "set-the-expected-response", title: "Tell Staygreen what a healthy response looks like",
        paragraphs: [[
          "In ", link("/app/monitors/new", "the add-monitor form"), ", choose ", control(monitor, "HTTP"), ". Enter the health URL in ",
          control(monitor, "Address"), ". Set ", control(monitor, "Expected status"), " to the response your app should return, such as ",
          code("2xx"), " for a successful response. To check for a piece of text, put it in ", control(monitor, "Body contains"), ".",
        ]],
      },
      {
        id: "check-a-json-value", title: "Check a value in the JSON body",
        paragraphs: [[
          "Run ", control(monitor, "Test"), ". If the response is JSON, select a value in the result to add a check for it, or use ",
          control(monitor, "Add assertion"), " to enter one yourself. For example, ", code("$.database"), " with ", code("=="), " and ",
          code("ok"), " checks that the database field says ", code("ok"), ".",
        ]],
        picture: { id: "health", caption: "The route answered successfully, but the JSON assertion failed because the database field returned “unavailable”." },
      },
      {
        id: "save-the-monitor", title: "Test again and save",
        paragraphs: [[
          "Run the test again with your assertion in place. If it passes, choose ", control(monitor, "Add monitor"),
          ". If it fails, read the expected and returned values before changing the check or choosing ", control(monitor, "Add anyway"), ".",
        ], [
          `The shortest HTTP interval is ${plural(limits.free.httpIntervalMin, "minute")} on Free and ${plural(limits.builder.httpIntervalMin, "minute")} on Builder.`,
        ]],
      },
    ],
  },
  "watch-a-cron-job": {
    need: "An app and the schedule your job already uses",
    plan: planLimit("heartbeats", "heartbeat"),
    steps: [
      {
        id: "set-the-schedule", title: "Tell Staygreen when the job runs",
        paragraphs: [[
          "In ", link("/app/monitors/new", "the add-monitor form"), ", choose ", control(monitor, "Heartbeat"), ". Paste the cron expression in ",
          control(monitor, "Schedule"), " and select its ", control(monitor, "Time zone"), ". Set ", control(monitor, "Grace, minutes"),
          " to how late a run can finish before the ping counts as missed. Choose ", control(monitor, "Add monitor"), ".",
        ]],
      },
      {
        id: "send-a-ping", title: "Send a ping after success",
        paragraphs: [[
          "Use ", control("src/components/HeartbeatUrl.tsx", "Copy URL"), " and store the address in your job’s secret settings. Call it only after the work succeeds. Anyone with the URL can report a run, so keep it out of public code and logs.",
        ]],
        picture: { id: "heartbeat", caption: "Staygreen gives your job a ping URL and a command for the environment where it runs. The example address is fictional." },
      },
      {
        id: "report-starts-and-failures", title: "Report starts and failures if you need them",
        paragraphs: [[
          "Add ", code("/start"), " to the URL for a ping at the beginning of a run. With a start ping, ", control(monitor, "Max run time, minutes"),
          " limits how long Staygreen waits for the finish. Call the URL with ", code("/fail"), " when the job fails. A missed deadline, a run that exceeds its time limit or a failure ping opens an incident. The next good ping closes it.",
        ]],
      },
      {
        id: "check-your-ping", title: "Check that the job reached Staygreen",
        paragraphs: [[
          "Run the job once and open its monitor in ", link("/app/monitors", "Monitors"), ". Under ",
          control(monitorDetail, "Last ping"), ", check that Staygreen received the ping.",
        ]],
      },
    ],
  },
  "watch-certificates-dns-and-ports": {
    need: "An app and the public hostname, DNS record or port you want to check",
    plan: bothPlans,
    steps: [
      {
        id: "check-expiry", title: "Check when a certificate or domain expires",
        paragraphs: [[
          "In ", link("/app/monitors/new", "the add-monitor form"), ", choose ", control(monitor, "SSL and domain"),
          " and enter the ", control(monitor, "Hostname"), ". Test and add it. Check your monitors first if you already watch the site over HTTPS. Staygreen can add this check automatically for the standard HTTPS port.",
        ], [
          guideFeatureLive("alerts") ? "With an alert channel set up, you can get expiry reminders before renewal is due." : "Open the monitor to see the expiry dates Staygreen found.",
        ]],
        picture: { id: "ssl", caption: "A certificate test shows the hostname it covers, whether its chain is trusted, and its expiry date." },
      },
      {
        id: "check-dns", title: "Check that a DNS record keeps the expected value",
        paragraphs: [[
          "Choose ", control(monitor, "DNS record"), ". Pick the ", control(monitor, "Record"), " type, enter its ",
          control(monitor, "Name"), ", then put the expected answer in ", control(monitor, "It should be"), ". For nameservers, enter the full set in any order.",
        ], [
          `Staygreen asks Cloudflare and Google every ${plural(DNS_INTERVAL_SEC / 60, "minute")}. The check passes when either returns the expected answer.`,
        ]],
        picture: { id: "dns", caption: "Both resolvers returned the expected address for Larkspur." },
      },
      {
        id: "check-a-port", title: "Check that a port accepts connections",
        paragraphs: [[
          "Choose ", control(monitor, "TCP port"), ". Enter the hostname and ", control(monitor, "Port"),
          ". Turn on the TLS handshake option if clients should be able to establish an encrypted connection. Test and add the monitor.",
        ]],
        picture: { id: "tcp", caption: "A TCP test shows the connection result and, when selected, the TLS handshake result." },
      },
    ],
  },
  "choose-where-alerts-go": {
    need: "An app to route alerts for and permission to manage alert channels",
    plan: "Free for app and monitor routing. Builder adds routing by severity.",
    steps: [
      {
        id: "add-a-channel", title: "Connect a place to receive alerts",
        paragraphs: [[
          "Open ", link("/app/alerts", "Alerts"), ". Workspace members can receive email and manage their own email setting. On Builder you can invite another email address to receive alerts. It starts receiving them after the recipient confirms.",
        ], [
          "For Telegram, add it and open the link in the chat where you want alerts. Press Start there. For Slack, use ",
          control(channel, "Add to Slack"), " and pick a destination in Slack. For ", control(channel, "Discord"),
          ", supply the webhook URL. For a ", control(channel, "Signed webhook"), ", supply your HTTPS endpoint and a signing secret that your receiver uses to verify requests.",
        ]],
      },
      {
        id: "route-alerts", title: "Choose which channels an app or monitor uses",
        paragraphs: [[
          "Under ", control(channel, "Which alerts go where"), ", choose an ", control(channel, "App"), ". In ",
          control(channel, "Applies to"), ", select ", control(channel, "App defaults"), " or a specific monitor. A monitor normally uses its app’s channels. Turn on ",
          control(channel, "Choose channels for this rule"), ", select the destinations, and choose ", control(channel, "Save routing"), ".",
        ], [
          "On Builder, use ", control(channel, "Alert severity"), " to send incidents and warnings to different channels. A recovery follows the opening alert’s severity.",
        ]],
        picture: { id: "routing", caption: "This app’s incident rule sends alerts to its Slack channel. The app can use a separate rule for warnings on Builder." },
      },
      {
        id: "check-delivery", title: "Check a test delivery",
        paragraphs: [[
          "Choose ", control(`${app}/alerts/AlertsScreen.tsx`, "Send test"), " beside the channel when available. Look for its receipt under ",
          control(`${app}/alerts/AlertsScreen.tsx`, "Deliveries"), ". For your workspace email, the button is ",
          control(`${app}/alerts/AlertsScreen.tsx`, "Send me a test"), ".",
        ]],
      },
    ],
  },
  "handle-an-incident": {
    need: "An incident, and a status page showing its monitor if you want to publish",
    plan: `Free keeps ${limits.free.historyLabel} of history. Builder keeps ${limits.builder.historyLabel}.`,
    steps: [
      {
        id: "read-the-evidence", title: "See what failed",
        paragraphs: [[
          "Open the incident from ", link("/app/incidents", "Incidents"), ". Start with ", control(incident, "What failed"),
          " to see what the check observed at the time. Then read ", control(incident, "Timeline"), " to see the order of events.",
        ]],
        picture: { id: "incident", caption: "The incident evidence preserves the failed request, what it returned and where the failure was seen." },
      },
      {
        id: "acknowledge", title: "Acknowledge the open incident",
        paragraphs: [[
          "Choose ", control(incident, "Acknowledge"), " when someone is looking into it. If you also need checks and alerts to stop temporarily, open the monitor and use ",
          control(monitorDetail, "Pause"), " with a time to resume.",
        ]],
      },
      {
        id: "publish-an-update", title: "Post an update for your users",
        paragraphs: [[
          "Under ", control(incident, "Updates for your users"), ", write what users are experiencing and what you’re doing about it. Choose ",
          control(incident, "Save draft"), " if someone else will review it. If you have publishing permission and the page shows this monitor, choose ",
          control(incident, "Publish update"), ". Published notes appear on that status page.",
        ]],
      },
    ],
  },
  "publish-a-status-page": {
    need: "An app with monitors and permission to manage its status page",
    plan: planLimit("statusPages", "status page"),
    steps: [
      {
        id: "create-a-page", title: "Create a page for your app",
        paragraphs: [[
          "Open ", link("/app/status-pages", "Status pages"), ", select your app and choose ",
          control(`${app}/status-pages/StatusPagesScreen.tsx`, "New status page"), ". Staygreen creates a public page at a Staygreen address. Open its editor to change what visitors see.",
        ]],
      },
      {
        id: "choose-what-it-shows", title: "Choose what the page shows",
        paragraphs: [[
          "Under ", control(page, "Components"), ", use ", control(page, "Add component"), " for each part of the app you want to show. Give it a name your users know, such as Website, and select the monitors that check it. Choose ",
          control(page, "Save changes"), ". The component takes its state from its worst monitor.",
        ]],
        picture: { id: "status", caption: "A public status page puts the overall state above the components it shows." },
      },
      ...(guideFeatureLive("customDomains") ? [{
        id: "use-your-domain", title: "Use your own domain for a public page",
        paragraphs: [[
          "In the page editor, enter a subdomain you control and choose ", control("src/components/PageDomain.tsx", "Add domain"),
          ". Copy the CNAME name and target into your DNS provider, with the proxy off. Staygreen verifies the record and adds a DNS monitor using your plan allowance. Verification requires permission to manage monitors.",
        ]],
        picture: { id: "domain", caption: "The domain setup shows the DNS record to add. The example names and target are fictional." },
      } satisfies GuideStep] : []),
      {
        id: "choose-who-can-see-it", title: "Choose who can open the page",
        paragraphs: [[
          "Share the page address if anyone should be able to open it. On Builder, turn on ", control(page, "Members only"),
          " and save if only signed-in members of this workspace should see it. Use the Staygreen address for a members-only page.",
        ]],
      },
    ],
  },
  "add-the-banner-and-badge": {
    need: "A public status page and access to your app’s code or README",
    plan: "Free and Builder. Builder can remove Staygreen branding.",
    steps: [
      {
        id: "choose-banner-components", title: "Choose what can show a banner",
        paragraphs: [[
          "Open your page editor. In ", control(page, "Components"), ", enable the banner switch on the components that matter to people using your app. Choose ", control(page, "Save changes"), ". A banner needs both a degraded or down component and a published update for its incident.",
        ]],
      },
      {
        id: "install-the-script", title: "Install the banner and footer pill",
        paragraphs: [[
          "Open ", link("/app/widget", "Widget and badge"), ", select your status page and choose ", control(widget, "Copy embed"),
          ". Put the snippet in your app’s shared layout, with the banner placeholder near the top and the pill placeholder in the footer. The script fills both from your page’s public summary.",
        ], [
          "Use ", control(widget, "Simulate an incident"), " in the dashboard to see an example before installing it.",
        ]],
        picture: { id: "widget", caption: "An example incident banner with its published update and the status pill that links to the page." },
      },
      {
        id: "add-the-badge", title: "Put the badge in your README",
        paragraphs: [[
          "Choose ", control(widget, "Copy Markdown"), " and paste it into your README. The Markdown links a status image to your status page. Members-only pages have no public widget or badge.",
        ]],
      },
    ],
  },
  "watch-stripe-webhooks": {
    need: "Access to API keys in the Stripe account that sends your webhooks",
    plan: planLimit("stripeAccounts", "Stripe account connection"),
    steps: [
      {
        id: "make-a-restricted-key", title: "Create a read-only restricted key in Stripe",
        paragraphs: [[
          "Choose the Stripe mode you want to watch. In Stripe’s API key settings, create a restricted key with Read access to Events and Webhook Endpoints only. Leave Customers and the other permissions off. ",
          link("https://docs.stripe.com/keys", "Stripe’s API key instructions"),
        ]],
      },
      {
        id: "test-the-key", title: "Test the monitor in Staygreen",
        paragraphs: [[
          "In ", link("/app/monitors/new", "the add-monitor form"), ", choose ", control(monitor, "Stripe webhooks"), ". Paste the key in ",
          control(monitor, "Restricted Stripe key"), ". Under ", control(monitor, "Webhook endpoint IDs"),
          ", enter the endpoints you want checked for enabled or disabled status. Run ", control(monitor, "Test"), " and add the monitor once the connection verifies. Staygreen stores the key encrypted and never shows it again.",
        ]],
        picture: { id: "stripe", caption: "A passing Stripe test shows how many affected events it found across the account." },
      },
      {
        id: "read-delivery-failures", title: "Read a delivery incident",
        paragraphs: [[
          `Staygreen polls Stripe every ${plural(limits.free.stripePollMin, "minute")} on Free or ${plural(limits.builder.stripePollMin, "minute")} on Builder. The monitor looks for failed deliveries and deliveries that stay pending past the time you set. `,
          "Stripe reports the undelivered events across the account. The selected endpoints are checked for disabled status. Staygreen can name affected event types but can’t tell which endpoint failed to deliver each event.",
        ], [
          stripeAlertCopy,
        ], [
          "The default ", control(monitor, "Critical event types"), " are ", code(STRIPE_CRITICAL.join(", ")), ". Set the count in ",
          control(monitor, "Failure threshold"), " and the time in ", control(monitor, "Failure window, minutes"), ".",
        ]],
      },
    ],
  },
  "watch-a-supabase-project": {
    need: "Your Supabase project URL and publishable API key",
    plan: `Free ${supabaseAllowance(limits.free.supabaseMonitors)}. Builder ${supabaseAllowance(limits.builder.supabaseMonitors)}.`,
    steps: [
      {
        id: "get-your-public-credentials", title: "Copy your project URL and publishable key",
        paragraphs: [[
          "Open your project’s Connect dialog in Supabase. Copy the project URL and publishable key. Use the publishable key intended for client apps and keep your secret or service-role key in Supabase. ",
          link("https://supabase.com/docs/guides/api/api-keys", "Supabase’s API key instructions"),
        ]],
      },
      {
        id: "test-auth-and-storage", title: "Test Auth and Storage",
        paragraphs: [[
          "In ", link("/app/monitors/new", "the add-monitor form"), ", choose ", control(monitor, "Supabase"), ". Fill ",
          control(monitor, "Project URL"), " and ", control(monitor, "Publishable key"), ". Run ", control(monitor, "Test"),
          " and add the monitor once the checks verify. Staygreen stores the key encrypted and never shows it again.",
        ]],
        picture: { id: "supabase", caption: "The test checks Auth and Storage separately. A database read is checked only if you configured one." },
      },
      {
        id: "decide-whether-to-read-the-database", title: "Decide whether to add a database read",
        paragraphs: [[
          "If you need to check the database too, enter a table, view or read-only function set up for anonymous reads in ",
          control(monitor, "Database read"), ". Use a dedicated health result with no user data. Auth and Storage checks alone don’t touch the database or keep a Free Supabase project awake.",
        ], [
          "When Supabase’s project hostname no longer resolves, the monitor reports that the project may be paused or deleted. Open the project dashboard to check which happened.",
        ]],
      },
    ],
  },
  [AGENT_GUIDE_SLUG]: {
    need: "Claude Code or Codex and admin access to the Staygreen workspace you want to connect",
    plan: bothPlans,
    steps: [
      {
        id: "get-the-server-url", title: "Get your MCP address",
        paragraphs: [[
          "Open ", link("/app/agents", "Agents and API"), " and choose ", control(agents, "Copy MCP URL"),
          ". MCP is how your coding agent calls Staygreen tools. The address for this instance is ", code(mcpUrl), ".",
        ]],
        picture: { id: "agent", caption: "Agents and API shows the MCP address and the access a signed-in client receives." },
      },
      {
        id: "connect-claude-code", title: "Connect in Claude Code",
        paragraphs: [[
          "Run this command for your MCP address. Open ", code("/mcp"),
          " in Claude Code, select Staygreen and follow the browser sign-in. Choose the workspace in the consent screen. ",
          link("https://code.claude.com/docs/en/mcp", "Claude Code’s MCP instructions"),
        ]],
        command: `claude mcp add --transport http staygreen ${mcpUrl}`,
      },
      {
        id: "connect-codex", title: "Connect in Codex",
        paragraphs: [[
          "If you use Codex, run these commands to add Staygreen and sign in. Choose the workspace when the browser asks for consent. ",
          link("https://learn.chatgpt.com/docs/extend/mcp?surface=cli", "Codex’s MCP instructions"),
        ]],
        command: `codex mcp add staygreen --url ${mcpUrl}\ncodex mcp login staygreen`,
      },
      {
        id: "check-its-access", title: "Try a read and review what it can change",
        paragraphs: [[
          "Ask your agent to read the workspace’s current status using ", tool("get_status"), ". Sign-in grants read and write access in the workspace you selected. Your agent can set up an app, add a monitor, pause checks temporarily and draft an incident update.",
        ], [
          "Publishing updates, deleting resources, changing alert channels or teammates, and managing plans or tokens stay in the dashboard. For a read-only credential or a CI job, see ", link(guidePath("use-the-rest-api"), "Use the REST API"), ".",
        ]],
      },
    ],
  },
  "use-the-rest-api": {
    need: "A workspace admin and a place to store a secret for your script or CI job",
    plan: planLimit("apiPerMin", "call", " a minute across REST and MCP"),
    steps: [
      {
        id: "create-a-token", title: "Create a token with the access you need",
        paragraphs: [[
          "Open ", link("/app/agents", "Agents and API"), ". Under ", control(agents, "API tokens for CI"),
          ", choose ", control(agents, "Create token"), " and name the script or pipeline that will use it. Pick ",
          control(agents, "Read only"), " to check status or read incidents. Pick ", control(agents, "Read and write"),
          " if the job needs to set up an app, add monitors, pause checks temporarily or draft updates.",
        ], [
          "Copy the token into your secret settings. Staygreen shows it once and stores a keyed hash of the secret. Revoke a token you no longer need.",
        ]],
        picture: { id: "token", caption: "The token form names the caller and lets you choose read-only or read-and-write access." },
      },
      {
        id: "call-a-tool", title: "Call a read tool",
        paragraphs: [[
          "Set ", code("STAYGREEN_API_TOKEN"), " from your secret settings. Send a POST to the tool’s URL with your token in the Authorization header and the tool’s arguments as JSON. This call reads your workspace’s current status.",
        ]],
        command: `curl --request POST ${new URL("/api/v1/get_status", mcpUrl).href} \\
  --header "Authorization: Bearer $STAYGREEN_API_TOKEN" \\
  --header "Content-Type: application/json" \\
  --data '{}'`,
      },
      {
        id: "retry-safely", title: "Keep the same request ID when retrying a write",
        paragraphs: [[
          "Give each write a new UUID in ", code("request_id"), ". If the response is lost, reuse that ID with the same token and arguments. Staygreen returns the saved result if the first write went through. See ", control(agents, "What your agent can do"),
          " in the dashboard for the tools, or use the ", link(`${GITHUB_REPO}#connect-an-agent-mcp`, "API examples in the repository"), ".",
        ]],
      },
    ],
  },
});
