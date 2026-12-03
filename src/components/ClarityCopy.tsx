/** Our own words, which Clarity may record as text: the root layout masks everything else
 *  (`src/lib/clarity.ts`). Only the home and pricing pages use it, and nothing inside it may show
 *  what a person typed or stored. `display: contents`, so the wrapper changes no layout. */
export function ClarityCopy({ children }: { children: React.ReactNode }) {
  return (
    <div className="clarity-copy" data-clarity-unmask="True">
      {children}
    </div>
  );
}
