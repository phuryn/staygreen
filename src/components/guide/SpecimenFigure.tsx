import type { ReactNode } from "react";

export function SpecimenFigure({ id, caption, children, hero = false, framed = false }: {
  id: string;
  caption: string;
  children: ReactNode;
  hero?: boolean;
  framed?: boolean;
}) {
  return (
    <figure className={hero ? "guide-figure guide-figure-hero" : "guide-figure"}>
      <div className={framed ? "guide-specimen guide-specimen-framed" : "guide-specimen"} inert aria-hidden="true" data-guide-picture={id}>
        {children}
      </div>
      <figcaption className="t-meta">{caption}</figcaption>
    </figure>
  );
}
