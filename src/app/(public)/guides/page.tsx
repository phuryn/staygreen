import { Activity, Bell, BellRing, CodeXml, CreditCard, Database, Globe, HeartPulse, PanelsTopLeft, Plug, ShieldCheck, Terminal, type LucideIcon } from "lucide-react";
import { GUIDE_INDEX, guideGroups, guidePath, publishedGuides, type GuideSlug } from "@/lib/guides";
import { publicPageMetadata } from "@/lib/public-metadata";

export const metadata = {
  title: GUIDE_INDEX.title,
  description: GUIDE_INDEX.description,
  ...publicPageMetadata(GUIDE_INDEX.href),
};

const icons: Record<GuideSlug, LucideIcon> = {
  "add-your-app": Globe,
  "check-a-health-route": Activity,
  "watch-a-cron-job": HeartPulse,
  "watch-certificates-dns-and-ports": ShieldCheck,
  "choose-where-alerts-go": Bell,
  "handle-an-incident": BellRing,
  "publish-a-status-page": PanelsTopLeft,
  "add-the-banner-and-badge": CodeXml,
  "watch-stripe-webhooks": CreditCard,
  "watch-a-supabase-project": Database,
  "connect-a-coding-agent": Plug,
  "use-the-rest-api": Terminal,
};

export default function GuidesIndex() {
  const guides = publishedGuides();
  return (
    <div className="wrap">
      <div className="reading-flow">
        <header className="prose">
          <h1 className="t-title">{GUIDE_INDEX.title}</h1>
          <p className="t-lead">{GUIDE_INDEX.description}</p>
        </header>
        {guideGroups.map(group => {
          const entries = guides.filter(guide => guide.group === group);
          if (!entries.length) return null;
          return (
            <section key={group} className="guide-group">
              <h2 className="t-section">{group}</h2>
              <ul role="list">
                {entries.map(({ slug, title, description }) => {
                  const Icon = icons[slug];
                  return <li key={slug}>
                    <a className="guide-index-row" href={guidePath(slug)}>
                      <Icon aria-hidden="true" />
                      <span className="guide-index-title">{title}</span>
                      <span className="t-2 guide-index-description">{description}</span>
                    </a>
                  </li>;
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
