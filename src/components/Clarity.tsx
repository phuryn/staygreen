"use client";

import { useEffect } from "react";
import { mayRecord } from "@/lib/clarity";

/* Microsoft Clarity, with no cookies (`src/lib/clarity.ts` says what it may see and why).

   Mounted once, in the root layout, so it runs once per document: the effect decides from the
   address the document was loaded at, and a later client-side move never starts it. Nothing is
   rendered and nothing loads without a project id. Never replace this with Clarity's stock
   snippet: the denial below must be queued before the tag exists. */

type ClarityQueue = ((...args: unknown[]) => void) & { q?: unknown[][] };

const TAG_ID = "clarity-tag";

export function Clarity({ projectId }: { projectId: string }) {
  useEffect(() => {
    if (!projectId || !mayRecord(window.location.href, document.referrer)) return;
    startClarity(projectId);
  }, [projectId]);
  return null;
}

/** Queues the storage denial, then adds the tag. Clarity's tag reads the queue when it loads, so the
 *  first thing it is told is that analytics and advertising storage are both denied. Called before
 *  the queue exists, the denial would throw, and nothing else would notice. */
export function startClarity(projectId: string): void {
  if (document.getElementById(TAG_ID)) return;
  const w = window as unknown as { clarity?: ClarityQueue };
  w.clarity =
    w.clarity ??
    function queue(...args: unknown[]) {
      (w.clarity!.q = w.clarity!.q ?? []).push(args);
    };
  w.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
  const tag = document.createElement("script");
  tag.id = TAG_ID;
  tag.async = true;
  tag.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
  document.head.appendChild(tag);
}
