/* Microsoft Clarity, cookieless (`docs/integrations.md § Analytics`).

   Two halves make it cookieless, and only one of them is code: the Clarity project has cookies
   switched off (Settings, Setup), and every page that starts it tells it first that analytics and
   advertising storage are both denied (`src/components/Clarity.tsx`). Clarity then gives each page
   load its own id, sets no cookie, and can't tell two visits from the same browser apart.

   What it may see is decided here and in the root layout:
   - **Where it starts.** A document starts the tag only when its first address is one of
     Staygreen's own pages (the public site, sign-in and sign-up, and the dashboard). Never a status
     page, whose visitors are the builder's, and never the page an alert email's confirm or
     unsubscribe link opens, whose address is its credential (its incident link opens the
     dashboard, recorded like any dashboard page). Clarity follows the visitor through client-side navigation once it runs, so
     the decision is made once per document, from the address the document was loaded at.
   - **What address it records.** Clarity sends the page's address and the referrer as they are.
     So the tag stays off when the address carries a query parameter other than a campaign tag
     (Clerk's invitation ticket, a sign-in's `redirect_url`, an ad click id), a campaign value
     that isn't a plain word (an email address, a phrase), a fragment other than a plain anchor, a
     same-site referrer that would fail the same test, or another site's referrer longer than its
     origin.
   - **Where it never follows.** Once running, Clarity follows client-side navigation. So every
     way from a tagged page into a status or incident page is a full page load, and the new
     document never starts it. From the dashboard it is a button that opens a new tab
     (`OpenOutside`), because a clicked link's address reaches Clarity whatever the mask.
   - **What text it records.** The root layout masks the whole body (`data-clarity-mask`), so the
     dashboard, Clerk's forms and their pop-ups are sent as shapes, never text. Only the home and
     pricing pages unmask their own content (`data-clarity-unmask`): those words are ours. Anything
     inside them that reads the session masks itself again, as the plans and Clerk's pricing table
     do (`OrganizationPlans`), since a signed-in builder sees their workspace there. Clarity masks
     what is typed into inputs whatever the attribute says. The page title is sent unmasked, so a
     dashboard tab names the screen, never the item (`PageHead`'s `doc`).

   Empty id: no script, no request, no CSP origin, and the privacy page says no analytics runs. */

import { GUIDE_INDEX, guidePath, publishedGuides } from "./guides";
import { publishedProductPaths } from "./site-navigation";

/** The Clarity project id, inlined at build (`docs/variables.md`). */
export function clarityProjectId(): string {
  return process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim() ?? "";
}

/** The origins Clarity's tag talks to, admitted by the CSP only while an id is set. Clarity's docs
 *  name `*.clarity.ms` and `c.bing.com` (read 2026-10-29); AskOne runs these in production. The
 *  scripts themselves need no entry: `'strict-dynamic'` trusts what a nonced script inserts. */
export const CLARITY_ORIGINS = ["https://*.clarity.ms", "https://c.bing.com"] as const;

/** Staygreen's own pages a document may start the tag on, besides the dashboard (`/app/…`). */
const SITE_PAGES = new Set([
  "/", "/pricing", "/scan", "/support", "/bot", "/brand", "/legal/privacy", "/legal/terms", "/sign-in", "/sign-up",
  ...publishedProductPaths, GUIDE_INDEX.href, ...publishedGuides().map(({ slug }) => guidePath(slug)),
]);

/** Campaign tags and a referring site's own `ref`: what a link to Staygreen is allowed to carry. */
const CAMPAIGN_PARAM = /^(?:utm_[a-z_]+|ref)$/;

/** A campaign value Clarity may see: one short plain word such as `chatgpt.com` or `dec-launch`.
 *  An email address, a phrase or a long opaque id keeps the tag off. */
const CAMPAIGN_VALUE = /^[A-Za-z0-9._-]{1,64}$/;

/** A plain in-page anchor, such as `/#main`. */
const ANCHOR = /^#[A-Za-z][\w-]*$/;

export function taggedPath(pathname: string): boolean {
  return SITE_PAGES.has(pathname) || pathname === "/app" || pathname.startsWith("/app/");
}

/** Whether Clarity may record this address as it is. */
export function cleanAddress(url: URL): boolean {
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.username || url.password) return false;
  if (url.hash && !ANCHOR.test(url.hash)) return false;
  for (const [key, value] of url.searchParams) if (!CAMPAIGN_PARAM.test(key) || !CAMPAIGN_VALUE.test(value)) return false;
  return taggedPath(url.pathname);
}

/** Whether a document loaded at `href`, arriving from `referrer`, starts Clarity. A referrer from
 *  another site is the source the growth plan reads, and is recorded only as an origin, which is
 *  what browsers send by default: a site that sends its whole address (`unsafe-url`) may be
 *  sending an invitation or a token in it, so the tag stays off. One from this site must pass the
 *  same test as the address, because `strict-origin-when-cross-origin` sends it whole. */
export function mayRecord(href: string, referrer: string): boolean {
  let here: URL;
  try {
    here = new URL(href);
  } catch {
    return false;
  }
  if (!cleanAddress(here)) return false;
  if (!referrer) return true;
  let from: URL;
  try {
    from = new URL(referrer);
  } catch {
    return false;
  }
  if (from.protocol !== "https:" && from.protocol !== "http:") return false;
  if (from.origin === here.origin) return cleanAddress(from);
  return !from.username && !from.password && from.pathname === "/" && !from.search && !from.hash;
}
