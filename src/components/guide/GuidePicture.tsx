import { AlertRouting } from "@/app/(app)/app/alerts/ChannelSettings";
import { AgentConnection, TokenFields } from "@/app/(app)/app/agents/AgentsScreen";
import { Evidence } from "@/app/(app)/app/incidents/[id]/IncidentScreen";
import { BannerPreview, PillPreview } from "@/app/(app)/app/widget/pieces";
import { HeartbeatUrl } from "@/components/HeartbeatUrl";
import { DomainRecord } from "@/components/PageDomain";
import { StatusPageView } from "@/components/status/StatusPageView";
import { TestResult } from "@/components/TestResult";
import { ACCENT_PRESETS } from "@/lib/accents";
import { env } from "@/lib/env";
import type { GuideStep } from "@/lib/guide-content";
import type { TestOutcome } from "@/lib/test-result";
import { SAMPLE_APP_HOST as host, SAMPLE_APP_NAME as name, SAMPLE_HEALTH_ADDRESS, SetupSpecimen } from "./SetupSpecimen";
import { SpecimenFigure } from "./SpecimenFigure";

export { SAMPLE_HEALTH_ADDRESS } from "./SetupSpecimen";

const origin = `https://${host}`;
const health = `https://${SAMPLE_HEALTH_ADDRESS}`;
const address = "192.0.2.10";
const now = Date.UTC(2026, 11, 13, 12);
const passing = { ok: true, ms: 96, at: now, timeoutSec: 15 };
const failedAssertion = { path: "$.database", op: "==", expected: "ok", got: "unavailable", pass: false };

function Result({ outcome }: { outcome: TestOutcome }) {
  return <div className="panel"><TestResult outcome={outcome} from="the scheduled check locations" stale={false} /></div>;
}

type Picture = NonNullable<GuideStep["picture"]>;

function Specimen({ id }: { id: Picture["id"] }) {
  switch (id) {
    case "add-app":
    case "suggestions":
      return <SetupSpecimen id={id} />;
    case "health":
      return <Result outcome={{
        ...passing, ok: false, type: "http",
        failure: { kind: "assertion", message: "The database assertion did not pass." },
        http: {
          method: "GET", url: health, expect: "2xx", slowMs: 2000, status: 200, statusOk: true,
          redirects: [], headers: [], assertions: [failedAssertion],
          body: {
            bytes: 26, truncated: false, contentType: "application/json", kind: "json",
            text: '{"database":"unavailable"}',
            json: { t: "object", entries: [{ k: "database", n: { t: "string", v: "unavailable" } }], more: 0 },
          },
        },
      }} />;
    case "heartbeat":
      // Reserved domain plus a string that cannot pass the receiver's token format.
      return <div className="panel"><HeartbeatUrl url="https://in.larkspur.example/EXAMPLE-NOT-A-TOKEN" name="Nightly backup" only="shell" copy={false} /></div>;
    case "ssl":
      return <Result outcome={{
        ...passing, type: "ssl",
        ssl: { host, names: [host], issuer: "Larkspur Example CA", nameMatches: true, trusted: true, expiresAt: "2027-02-13T12:00:00Z", daysLeft: 62 },
      }} />;
    case "dns":
      return <Result outcome={{
        ...passing, type: "dns",
        dns: {
          record: "A", name: host, expected: address,
          resolvers: [
            { id: "cloudflare", label: "Cloudflare", answers: [address], matches: true },
            { id: "google", label: "Google", answers: [address], matches: true },
          ],
        },
      }} />;
    case "tcp":
      return <Result outcome={{ ...passing, type: "tcp", tcp: { host, port: 443, tls: true, address } }} />;
    case "routing":
      return <AlertRouting initialSeverity="incident" s={{
        features: ["alert_rules"], monitors: [],
        apps: [{ id: "sample-app", name, url: origin, logoUrl: null, blurb: "", channelIds: [] }],
      }} view={{
        routes: [{ appId: "sample-app", monitorId: null, severity: "incident", channelIds: ["sample-slack"] }],
        channels: [{ id: "sample-slack", kind: "slack", label: "Larkspur on-call", audience: null, state: "on", waitingSince: null, createdByYou: false, appsOff: [] }],
      }} />;
    case "incident":
      return <Evidence i={{
        title: "Larkspur health check failed",
        evidence: {
          request: `GET ${health}`, summary: "The database assertion did not pass.", status: 200,
          assertion: "$.database == ok", got: "unavailable", locations: ["tor1", "sfo3"], snippet: '{"database":"unavailable"}',
        },
      }} />;
    case "status":
      return <div className="panel panel-flush"><StatusPageView embedded view={{
        now, updatedAt: now,
        page: {
          slug: "larkspur-example", name: "Larkspur status", logoText: name, logoUrl: null, faviconUrl: null,
          homepage: "", accent: ACCENT_PRESETS[0].hex, theme: "visitor", poweredBy: false, noindex: true, historyDays: 30,
        },
        components: [{ key: "website", name: "Website", inApp: true, state: "up", daily: Array(30).fill(100) }],
        incidents: [],
      }} /></div>;
    case "domain":
      return <div className="panel"><DomainRecord copy={false} domain={{ host: `status.${host}`, name: "status", cnameTarget: `claim.domains.${host}` }} /></div>;
    case "widget":
      return <div className="panel stack">
        <BannerPreview state="degraded" text="Larkspur is running slowly. We’re investigating." example />
        <div><PillPreview state="degraded" title="Degraded performance" /></div>
      </div>;
    case "stripe":
      return <Result outcome={{
        ...passing, type: "stripe",
        service: { saveable: true, summary: "0 affected events across the account; 0 pending.", steps: [] },
      }} />;
    case "supabase":
      return <Result outcome={{
        ...passing, type: "supabase",
        service: {
          saveable: true, summary: "Auth and Storage answered; the configured database read answered too, when present.",
          steps: [{ name: "Auth health", ok: true, status: 200 }, { name: "Storage status", ok: true, status: 200 }],
        },
      }} />;
    case "agent":
    case "agent-transcript": {
      const mcpUrl = new URL("/mcp", env().APP_URL).href;
      if (id === "agent") return <AgentConnection mcpUrl={mcpUrl} copy={false} />;
      return (
        <pre className="terminal lp-terminal">
          <span className="tool">{`Connected to ${mcpUrl}`}</span>{"\n\n"}
          <span className="you">{`> What broke in ${name}?`}</span>{"\n\n"}
          <span className="tool">{'staygreen: get_incidents(state: "open")'}</span>{"\n"}
          {`The health check for ${host} found a database error. /health returned 200, but $.database was "unavailable".\n\n`}
          <span className="you">{"> Draft a status update."}</span>{"\n\n"}
          <span className="ok">Draft saved. You can review and publish it in the dashboard.</span>
        </pre>
      );
    }
    case "token":
      return <div className="panel stack-sm"><TokenFields name="Larkspur CI" scope="read" /></div>;
  }
}

export function GuidePicture({ picture, hero = false }: { picture: Picture; hero?: boolean }) {
  const framed = picture.id === "routing" || picture.id === "agent";
  return <SpecimenFigure id={picture.id} caption={picture.caption} hero={hero} framed={framed}>
    <Specimen id={picture.id} />
  </SpecimenFigure>;
}
