import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import type { SiteDestination } from "@/lib/site-navigation";

export function SiteLink({ destination, className, children, current, describedBy, newTab = false }: {
  destination: SiteDestination;
  className?: string;
  children?: ReactNode;
  current?: boolean;
  describedBy?: string;
  newTab?: boolean;
}) {
  const { href, label, external } = destination;
  const content = children ?? label;
  if (newTab || external) {
    return (
      <a href={href} className={className} target="_blank" rel="noopener noreferrer">
        {content}
        <ArrowUpRight className="outside-icon" aria-hidden="true" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }
  return <Link href={href} className={className} aria-current={current ? "page" : undefined}
    aria-label={describedBy ? label : undefined} aria-describedby={describedBy}>{content}</Link>;
}
