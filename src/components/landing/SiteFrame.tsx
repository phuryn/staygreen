import { Logo } from "@/components/Logo";
import { isBuilt } from "@/lib/launch";
import { COMPANY } from "@/lib/legal";
import { destinations, legalLinks, publicFooterGroups } from "@/lib/site-navigation";
import { checkedFromNow } from "./plan-copy";
import { SiteHeader } from "./SiteHeader";
import { SiteLink } from "./SiteLink";

// The session-free frame shared by the public layout and the root 404.

// What a visitor can't yet rely on, read from what this build runs. Gone once both are built.
function stillBeingBuilt(): string | null {
  if (!isBuilt("probes")) return "You can sign up and set up monitors, but nothing checks them yet, so no alerts go out.";
  if (!isBuilt("alerts")) return "Monitors are checked, but alerts don't go out yet.";
  return null;
}

export function Copyright() {
  return <span>© {new Date().getFullYear()} {COMPANY.name}</span>;
}

export function SiteFrame({ children }: { children: React.ReactNode }) {
  const building = stillBeingBuilt();
  return (
    <div className="site">
      <a href="#main" className="skip">Skip to content</a>
      <SiteHeader />
      <main id="main">{children}</main>
      <footer className="site-foot">
        <div className="wrap">
          <div className="site-foot-map">
            <div className="stack-sm">
              <Logo />
              <p className="site-foot-line">Monitoring for apps you built yourself, checked from {checkedFromNow()}. Made by <a href={destinations.maker.href} rel="noreferrer">{destinations.maker.label}</a>.</p>
            </div>
            <nav aria-label="Footer" className="site-foot-cols">
              {publicFooterGroups.map((group) => (
                <div key={group.id}>
                  <h2>{group.label}</h2>
                  <ul role="list">
                    {group.links.map((link) => <li key={link.href}><SiteLink destination={link} className="foot-link" /></li>)}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
          {building && <p className="t-meta proto-note">Staygreen is still being built. {building} The examples on this site use sample data.</p>}
          <div className="site-foot-bottom">
            <Copyright />
            <nav aria-label="Legal">
              {legalLinks.map((link) => <SiteLink key={link.href} destination={link} className="foot-link" />)}
            </nav>
          </div>
          <span className="site-word" aria-hidden="true">Staygreen</span>
        </div>
      </footer>
    </div>
  );
}
