import { appFooterLinks } from "@/lib/site-navigation";
import { Copyright } from "./landing/SiteFrame";
import { SiteLink } from "./landing/SiteLink";

export function AppFooter() {
  return (
    <footer className="app-foot">
      <nav aria-label="Footer">
        {appFooterLinks.map((link) => <SiteLink key={link.href} destination={link} className="foot-link" newTab />)}
      </nav>
      <Copyright />
    </footer>
  );
}
