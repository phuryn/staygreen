"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { appLogoForm } from "@/lib/page-asset-prepare";
import { checkPageAssetSource } from "@/lib/page-assets";
import type { Suggestions } from "@/lib/suggestions";
import { useActs, type Acts } from "@/lib/workspace-store";
import { SuggestedChecksView, suggestionHost } from "./SuggestedChecksView";

/* The step after an app gets an address, or Find missing checks (`docs/flows.md § Suggested checks`): the server tries the
   address once (`suggestChecks`), and what answered is offered here, ticked as the run proposes
   (the address, the health route whose body says the most, a Supabase project's checks), with
   what it got and the assertions it would check, while what failed is offered unticked with why.
   One button adds the ticked ones; the add form stays one link away, and so does leaving without
   adding anything. The brand colour the run found is said here, and is the builder's to change
   where it is used. */

type Phase = { k: "running" } | { k: "refused"; reason: string } | { k: "done"; s: Suggestions };

/** `skip` is the screen's way out without adding anything; `onDone` runs once checks are added. */
export function SuggestedChecks({ appId, address, skip, onDone }: { appId: string; address: string; skip: React.ReactNode; onDone: () => void }) {
  const acts = useActs();
  const [phase, setPhase] = useState<Phase>({ k: "running" });
  // One run per address: each spends one use of the test budget, and a development build mounts
  // every effect twice.
  const started = useRef(false);
  const host = suggestionHost(address);
  const form = `/app/monitors/new?app=${appId}`;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void acts.suggestChecks(appId).then((r) => {
      if (!r.ok) return setPhase({ k: "refused", reason: r.reason });
      const s = r.suggestions;
      setPhase({ k: "done", s });
      if (s.icon) void importIcon(acts, appId, s.icon.base64);
    });
  }, [acts, appId]);

  if (phase.k === "running") {
    return (
      <div className="sg" aria-busy="true">
        <p role="status" className="t-2">Trying {host}…</p>
        <p className="t-meta">Staygreen checks the address, its certificate, health routes, the linked app, API and sign-in dependencies. It also looks for SMTP, the website, and the app&apos;s icon and brand colour. It can take up to 25 seconds.</p>
      </div>
    );
  }

  const elsewhere = (
    <div className="cluster">
      <Link href={form} className="btn btn-primary">Add a monitor</Link>
      {skip}
    </div>
  );
  if (phase.k === "refused") {
    return (
      <div className="sg">
        <p className="callout callout-warn" role="alert">{phase.reason}</p>
        <p className="t-2">You can still add a monitor for {host} yourself.</p>
        {elsewhere}
      </div>
    );
  }

  return <SuggestedChecksResult appId={appId} s={phase.s} skip={skip} onDone={onDone} />;
}

/** The completed scan: only missing checks can be selected; coverage is a separate disclosure. */
export function SuggestedChecksResult({ appId, s, skip, onDone }: { appId: string; s: Suggestions; skip: React.ReactNode; onDone: () => void }) {
  const acts = useActs();
  return <SuggestedChecksView s={s} dashboard={{ appId, acts, skip, onDone }} />;
}

/** The site's icon, made into the app's logo the way a chosen image is: checked, resized in the
 *  browser with its favicon copy beside it (`appLogoForm`), checked again on the server, and kept
 *  only where the app has no logo yet. Best effort: any failure leaves the app with its letter,
 *  and nothing is said. */
async function importIcon(acts: Acts, appId: string, base64: string) {
  try {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const source = checkPageAssetSource(bytes, "app");
    if (!source.ok) return;
    const prepared = await appLogoForm(new File([bytes], "icon", { type: source.type }));
    if (!prepared.ok) return;
    await acts.uploadAppLogo(appId, prepared.form, { keep: true });
  } catch {
    // Nothing to tell: the logo can be chosen in Settings.
  }
}
