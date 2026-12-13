import { BannerPreview } from "@/app/(app)/app/widget/pieces";
import { MonitorIdentity } from "@/components/MonitorIdentity";
import { StateBadge, StateIcon } from "@/components/State";
import { PublicFrame, StatusOverview } from "@/components/status/StatusPageView";
import { ACCENT_PRESETS } from "@/lib/accents";
import type { Monitor, State } from "@/lib/model";
import type { PublicView } from "@/lib/public-page";
import { firstCity, secondCity } from "@/components/landing/plan-copy";
import { SpecimenFigure } from "./SpecimenFigure";

const openedAt = Date.UTC(2026, 11, 13, 14, 2);
const update = "Live voting is having problems. We’re restarting the service.";
const status: PublicView = {
  page: {
    slug: "askone-example", name: "AskOne status", logoText: "AskOne status", logoUrl: null, faviconUrl: null,
    homepage: "", accent: ACCENT_PRESETS[0].hex, theme: "light", poweredBy: false, noindex: true, historyDays: 30,
  },
  now: openedAt,
  updatedAt: null,
  components: [
    { key: "website", name: "Website", state: "up", inApp: true, daily: [] },
    { key: "rooms", name: "Live Q&A rooms", state: "up", inApp: true, daily: [] },
    { key: "voting", name: "Live voting", state: "down", inApp: true, daily: [] },
    { key: "sign-in", name: "Sign-in", state: "up", inApp: true, daily: [] },
  ],
  incidents: [],
};

const monitors = [
  { name: "Website", type: "http", state: "up", result: "Answered in 182 ms" },
  { name: "Sign-in", type: "http", state: "up", result: "Sign-in service answered" },
  { name: "Live voting", type: "http", state: "down", result: "Database check failed" },
  { name: "Nightly digest", type: "heartbeat", state: "up", result: "Checked in at 02:00" },
  { name: "Certificate", type: "ssl", state: "up", result: "Expires in 64 days" },
] satisfies (Pick<Monitor, "name" | "type" | "state"> & { result: string })[];

function AskOneMonitors() {
  return (
    <div className="panel panel-flush lp-monitors">
      <div className="lp-picture-head">
        <strong>AskOne monitors</strong>
        <span className="t-meta">{monitors.filter(monitor => monitor.state === "up").length} of {monitors.length} working</span>
      </div>
      <ul className="lp-monitor-list">
        {monitors.map(monitor => (
          <li key={monitor.name} data-state={monitor.state}>
            <MonitorIdentity monitor={monitor} />
            <span className="t-meta lp-monitor-result">{monitor.result}</span>
            <StateBadge state={monitor.state} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function AlertMessage({ state, time, title, children }: {
  state: Extract<State, "up" | "down">;
  time: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="al-msg">
      <div className="al-from"><strong>Staygreen · Telegram</strong><span className="num">{time}</span></div>
      <p className="al-title"><StateIcon state={state} size={20} />{title}</p>
      {children}
    </div>
  );
}

function AskOneAlert({ recovery = false }: { recovery?: boolean }) {
  return (
    <div className={recovery ? "al" : "al theme-dark"}>
      <AlertMessage state="down" time="14:02" title="AskOne: Live voting is down">
        {recovery && <p>The site still loads, but the voting health check reports a database problem.</p>}
        <p className="t-meta">Seen from {secondCity} and {firstCity}.</p>
      </AlertMessage>
      {recovery && (
        <AlertMessage state="up" time="14:08" title="AskOne: Live voting recovered">
          <p>Down for 6 minutes. The check passed twice in a row.</p>
        </AlertMessage>
      )}
    </div>
  );
}

function AskOneStatus({ compact = false }: { compact?: boolean }) {
  return (
    <div className="lp-status-example">
      {!compact && <BannerPreview state="down" text={update} example />}
      <PublicFrame page={status.page} embedded>
        <p className="t-meta lp-status-address">status.askone.org</p>
        <StatusOverview view={status} embedded />
        {!compact && (
          <ul className="lp-status-rows">
            {status.components.map(component => (
              <li key={component.key}>
                <span>{component.name}</span>
                <StateBadge state={component.state} publicFacing />
              </li>
            ))}
          </ul>
        )}
        <p className="lp-status-update">{update}</p>
      </PublicFrame>
    </div>
  );
}

export function LandingPicture({ id }: { id: "result" | "telegram" | "askone-status" }) {
  if (id === "result") {
    return (
      <SpecimenFigure id={id} caption="AskOne example. Voting is down in the monitor list, Telegram alert and public status page.">
        <div className="lp-collage">
          <AskOneMonitors />
          <AskOneAlert />
          <AskOneStatus compact />
        </div>
      </SpecimenFigure>
    );
  }
  if (id === "telegram") {
    return (
      <SpecimenFigure id={id} caption="Example Telegram alerts for a voting outage and its recovery six minutes later.">
        <AskOneAlert recovery />
      </SpecimenFigure>
    );
  }
  return (
    <SpecimenFigure id={id} caption="AskOne example. The banner reports a voting outage. The status page shows which services are still working.">
      <AskOneStatus />
    </SpecimenFigure>
  );
}
