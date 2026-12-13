// The logo: the green mark and the name, the same on the site and in the app shell. It is never
// a status light (owner, 2026-10-22, `docs/product/decisions.md`): a mark that turns grey or red
// stops reading as the logo, and a state already has its own shape, word and colour wherever one
// is shown (`State.tsx`), the app row under this logo included.

import { markCenter, markDotRadius, markRing, markSize, markViewBox, wordmarkName } from "@/lib/staygreen-mark";

export function Mark({ size = markSize }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox={markViewBox} aria-hidden="true" style={{ flex: "none" }}>
      <circle cx={markCenter} cy={markCenter} r={markRing.radius} fill="none" stroke="var(--up)" strokeWidth={markRing.width} opacity={markRing.opacity} />
      <circle cx={markCenter} cy={markCenter} r={markDotRadius} fill="var(--up)" />
    </svg>
  );
}

export function Logo({ size = markSize, word = true }: { size?: number; word?: boolean }) {
  return (
    <span className="logo">
      <Mark size={size} />
      {word && <span className="logo-word">{wordmarkName}</span>}
    </span>
  );
}
