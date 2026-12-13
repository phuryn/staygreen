import Link from "next/link";
import { typeLabel, type Monitor } from "@/lib/model";
import { TypeIcon } from "./TypeIcon";

/** Shared monitor identity, without a state/history claim. Previews omit the link and may
 * withhold the target entirely; dashboard rows retain their existing target formatting. */
export function MonitorIdentity({ monitor: m, href }: {
  monitor: Pick<Monitor, "name" | "type"> & Partial<Pick<Monitor, "target">>; href?: string;
}) {
  return <div className="mon-name">
    <TypeIcon type={m.type} />
    <span className="sr-only">{typeLabel[m.type]}: </span>
    <div className="grow">
      {href ? <Link href={href}>{m.name}</Link> : <span className="mon-title">{m.name}</span>}
      {m.target !== undefined && <span className="mon-target addr">{m.type === "heartbeat" ? m.target : m.target.replace(/^https:\/\//, "")}</span>}
    </div>
  </div>;
}
