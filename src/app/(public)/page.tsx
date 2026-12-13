import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Cable, CreditCard, Database, Globe, HeartPulse, ShieldCheck } from "lucide-react";
import { ClarityCopy } from "@/components/ClarityCopy";
import { LandingPicture } from "@/components/guide/LandingPictures";
import { SetupSpecimen } from "@/components/guide/SetupSpecimen";
import { SpecimenFigure } from "@/components/guide/SpecimenFigure";
import { AlertChannels } from "@/components/landing/AlertChannels";
import { PlanCards } from "@/components/landing/PlanCards";
import { checkedFromNow, every, list, locationsNow } from "@/components/landing/plan-copy";
import { SIGN_IN_PROVIDERS } from "@/lib/dependency-detect";
import { plural } from "@/lib/format";
import { guidePath, publishedGuide } from "@/lib/guides";
import { limits } from "@/lib/plans";
import { productPages } from "@/lib/product-pages";
import { HOME_DESCRIPTION, HOME_TITLE, homeStructuredData, jsonLd, publicPageMetadata } from "@/lib/public-metadata";
import { destinations, publishedProductPaths } from "@/lib/site-navigation";
import { stripeAlertCopy } from "@/lib/stripe-alert-copy";

export const metadata: Metadata = {
  ...publicPageMetadata("/"),
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
};

const free = limits.free;
const builder = limits.builder;
const second = destinations.scan.built ? destinations.scan : { ...destinations.pricing, label: "See pricing" };
const setupGuide = publishedGuide("add-your-app");
const infrastructureGuide = publishedGuide("watch-certificates-dns-and-ports");
const infrastructurePath = infrastructureGuide && guidePath(infrastructureGuide.slug);
const agentsGuide = publishedGuide(productPages.agents.guide);

const catches = [
  {
    href: destinations.uptime.href, Icon: Globe,
    title: "Your app says OK while its database is down",
    detail: "Read the database result even when the website loads.",
  },
  {
    href: destinations.cron.href, Icon: HeartPulse,
    title: "Your nightly job never checked in",
    detail: "Hear when a check-in is late or the job reports a failure.",
  },
  {
    href: destinations.stripe.href, Icon: CreditCard,
    title: "A customer paid and your app never heard",
    detail: stripeAlertCopy,
  },
  {
    href: destinations.supabase.href, Icon: Database,
    title: "Your Supabase project stops answering",
    detail: "Watch Auth, Storage and whether the project’s address still resolves.",
  },
  {
    href: infrastructurePath, Icon: ShieldCheck,
    title: "Your certificate quietly stopped renewing",
    detail: "Get a warning before your certificate expires.",
  },
  {
    href: infrastructurePath, Icon: Cable,
    title: "Your WebSocket server stops taking connections",
    detail: "Watch for refused connections and changes to your DNS records.",
  },
];

function StartFree() {
  return <Link href={destinations.start.href} className="btn btn-primary btn-lg">{destinations.start.label}</Link>;
}

export default function Landing() {
  const structuredData = homeStructuredData();
  const freeLocations = locationsNow().filter(id => free.locations.includes(id)).length;
  const statusPageAllowance = plural(free.statusPages, "status page");
  return (
    <ClarityCopy>
      {structuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />}
      <section className="wrap lp-hero" aria-labelledby="hero-h">
        <p className="lp-kicker">For apps you build with Claude Code, Codex or Cursor</p>
        <h1 id="hero-h" className="lp-h1">
          <span>Your app is up.</span>{" "}
          <span>Is it working?</span>
        </h1>
        <div className="lp-hero-row">
          <div className="lp-hero-copy">
            <p className="lp-lead">
              Give Staygreen your app&rsquo;s address. It proposes monitors, checks your site from {freeLocations === 2 ? "two places" : plural(freeLocations, "place")}, and alerts you when it confirms a problem. Your users get a status page you can share.
            </p>
            <div className="cluster">
              <StartFree />
              <Link href={second.href} className="btn btn-lg">{second.label}</Link>
            </div>
            <p className="lp-free">Free for {plural(free.monitors, "monitor")}, with commercial use. No card.</p>
            {destinations.alerts.built && <AlertChannels label="Alerts on" />}
          </div>
          <LandingPicture id="result" />
        </div>
      </section>

      <section className="lp-sec lp-tone" aria-labelledby="setup-h">
        <div className="wrap">
          <div className="lp-head">
            <h2 id="setup-h" className="lp-h2">Set up in three steps</h2>
            <p className="lp-lead">Start with the address your users visit.</p>
          </div>
          <ol className="lp-steps">
            <li>
              <h3>Paste your app&rsquo;s address</h3>
              <p>Give it a name you&rsquo;ll recognise.</p>
              <SpecimenFigure id="add-app" caption="An example app name and address.">
                <SetupSpecimen id="add-app" />
              </SpecimenFigure>
            </li>
            <li>
              <h3>Keep the monitors it proposes</h3>
              <p>Keep checks for the website, health responses and certificate. Staygreen can also suggest checks for DNS, mail server ports and sign-in services it finds, like {list(SIGN_IN_PROVIDERS, "or")}.</p>
              <SpecimenFigure id="suggestions" caption="Example website, certificate and health checks.">
                <SetupSpecimen id="suggestions" />
              </SpecimenFigure>
            </li>
            <li>
              <h3>Choose where alerts go</h3>
              <p>Pick your inbox, a chat or a signed webhook for another tool.</p>
              {destinations.alerts.built && <AlertChannels />}
            </li>
          </ol>
          {destinations.agents.built && <p className="lp-setup-agent">Or ask your <Link className="link" href={destinations.agents.href}>coding agent</Link> to set it up.</p>}
          <div className="cluster lp-setup-actions">
            <StartFree />
            {setupGuide && <Link href={guidePath(setupGuide.slug)} className="btn btn-lg">Read the setup guide</Link>}
          </div>
        </div>
      </section>

      {destinations.alerts.built && (
        <section className="lp-sec lp-black theme-dark" aria-labelledby="alert-h">
          <div className="wrap lp-split lp-alert-layout">
            <div className="lp-text">
              <h2 id="alert-h" className="lp-h2">Alerts that say what broke</h2>
              <p className="lp-lead">Staygreen checks a website failure again from a second location before sending an alert.</p>
              <AlertChannels />
              <ul className="lp-points">
                <li>See which monitor failed and why.</li>
                <li>Open the incident for the evidence.</li>
                <li>Get another message when it recovers.</li>
              </ul>
              <p><Link className="link" href={destinations.alerts.href}>How alerts work</Link></p>
            </div>
            <LandingPicture id="telegram" />
          </div>
        </section>
      )}

      {destinations.statusPages.built && (
        <section className="lp-sec lp-cobalt" aria-labelledby="users-h">
          <div className="wrap lp-split">
            <div className="lp-text">
              <h2 id="users-h" className="lp-h2">Your users see it too</h2>
              <p className="lp-lead">
                <strong>A status page on your own domain, in your colours.</strong> Show published updates in a banner inside your app.
              </p>
              <p className="lp-lead">
                You write the update{destinations.agents.built && ", or your agent drafts it for you to publish"}. Free includes {statusPageAllowance} with HTTPS on your domain.
              </p>
              <p><Link className="lp-link" href={destinations.statusPages.href}>More about status pages</Link></p>
            </div>
            <LandingPicture id="askone-status" />
          </div>
        </section>
      )}

      <section className="wrap lp-sec" aria-labelledby="checks-h">
        <div className="lp-head">
          <h2 id="checks-h" className="lp-h2">What a ping misses</h2>
          <p className="lp-lead">Your homepage can still load when something your users depend on has stopped working.</p>
        </div>
        <ul className="lp-checks" role="list">
          {catches.map(({ href, Icon, title, detail }) => {
            if (!href || (href !== infrastructurePath && !publishedProductPaths.some(path => path === href))) return null;
            return (
              <li key={title}>
                <Link className="panel lp-check" href={href} aria-label={title}>
                  <Icon aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{detail}</p>
                  <span className="lp-check-more" aria-hidden="true">How it works <ArrowRight /></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {destinations.agents.built && (
        <section className="wrap lp-agent-band" aria-labelledby="agent-h">
          <div className="lp-agent">
            <div>
              <h2 id="agent-h">Your coding agent can set it up</h2>
              <p>Ask Claude Code or Codex to add monitors for your app or read what went wrong when a check fails.</p>
            </div>
            <Link href={destinations.agents.href} className="btn btn-lg">Connect your agent</Link>
          </div>
        </section>
      )}

      <section className="lp-sec" aria-labelledby="price-h">
        <div className="wrap">
          <div className="lp-head">
            <h2 id="price-h" className="lp-h2">Free for most apps</h2>
            <p className="lp-lead">Builder is for when you run several apps or want HTTP checks {every(builder.httpIntervalMin)}.</p>
          </div>
          <PlanCards />
          <p className="lp-plans-foot"><Link href={destinations.pricing.href} className="link">Compare plans and prices</Link></p>
        </div>
      </section>

      <section className="lp-sec lp-tone" aria-labelledby="faq-h">
        <div className="wrap">
          <div className="lp-head">
            <h2 id="faq-h" className="lp-h2">Questions people ask first</h2>
          </div>
          <dl className="faq">
            <div>
              <dt>Do I need to install anything?</dt>
              <dd>Website checks run from outside. Scheduled jobs send a check-in when they finish. The optional in-app banner uses a script.</dd>
            </div>
            <div>
              <dt>Where do the checks come from?</dt>
              <dd>From {checkedFromNow()}. Scheduled HTTP checks run {every(free.httpIntervalMin)} on Free and {every(builder.httpIntervalMin)} on Builder.</dd>
            </div>
            <div>
              <dt>Will a blip wake me up?</dt>
              <dd>HTTP failures need confirmation from a second location and recover after two passes. Scheduled jobs wait through the grace period you set and recover on the next good check-in.</dd>
            </div>
            <div>
              <dt>What does Free include?</dt>
              <dd>{plural(free.apps, "app")}, {plural(free.monitors, "monitor")}, {plural(free.heartbeats, "heartbeat")} and {statusPageAllowance} on your own domain. Commercial use is included. No card or trial period.</dd>
            </div>
            {destinations.stripe.built && destinations.supabase.built && (
              <div>
                <dt>What can Staygreen read from Stripe and Supabase?</dt>
                <dd>Stripe needs a restricted key that reads Events and Webhook Endpoints. Supabase uses your project&rsquo;s publishable key. Saved keys are encrypted, never shown again and deleted with the monitor.</dd>
              </div>
            )}
            {destinations.agents.built && (
              <div>
                <dt>What can my coding agent do?</dt>
                <dd>With write access it can add monitors, pause them temporarily and draft updates for you to publish.{agentsGuide && <> See the <Link className="link" href={guidePath(agentsGuide.slug)}>connection guide</Link>.</>}</dd>
              </div>
            )}
            <div>
              <dt>How do I sign in?</dt>
              <dd>Use Google or an email address and password with an emailed code. Clerk handles sign-in. Staygreen stores your account and workspace identifiers. See the <Link className="link" href={destinations.privacy.href}>Privacy Policy</Link>.</dd>
            </div>
          </dl>
          {destinations.alerts.built && <p className="lp-credit t-meta">Slack is a trademark of Salesforce, Inc.</p>}
        </div>
      </section>

      <section className="wrap lp-close" aria-labelledby="close-h">
        <h2 id="close-h" className="lp-h2">Know it works, not just that it&rsquo;s up</h2>
        <div className="cluster">
          <StartFree />
          <Link href={second.href} className="btn btn-lg">{second.label}</Link>
        </div>
      </section>
    </ClarityCopy>
  );
}
