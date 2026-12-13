import { Activity, Bell, BellRing, CodeXml, CreditCard, Database, Globe, HeartPulse, PanelsTopLeft, Plug, ShieldCheck, Terminal, type LucideIcon } from "lucide-react";
import { guidePath, type Guide, type GuideSlug } from "@/lib/guides";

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

/** One row per guide, each naming the task it walks through: the guides index and every product page. */
export function GuideList({ entries }: { entries: readonly Pick<Guide, "slug" | "title" | "description">[] }) {
  return (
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
  );
}
