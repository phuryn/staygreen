"use client";

import type { ReactNode } from "react";

/* A way out of the dashboard to an address that is a credential or the builder's own data: a
   Telegram pairing link, a monitored Supabase project, a status page's custom domain, and any
   status or incident page, whose slug can be a members-only page's (the dashboard's own
   addresses carry ids, never slugs).

   It is a button, never a link, so the address is never in the page. It opens a new tab: a new
   document, where Clarity never starts, so the status page's visitors are never recorded. Clarity records the address
   of any link that is clicked, and masking doesn't cover it: masking empties a link's `href` in
   the recorded page, but the click itself is sent with the link's full address (`click.ts` and
   `encode.ts` in Microsoft's `clarity` repository, read 2026-12-03). A unit test
   (`tests/unit/clarity.test.ts`) refuses a link built from a value anywhere in the dashboard. */
export function OpenOutside({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.open(href, "_blank", "noopener,noreferrer")}>
      {children}
    </button>
  );
}
