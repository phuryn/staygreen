import { Download } from "lucide-react";
import { brandArchive, brandBackgrounds, brandColors, brandLogos } from "@/lib/brand-files";
import palette from "@/lib/brand-palette.generated.json";
import { publicPageMetadata } from "@/lib/public-metadata";
import { destinations } from "@/lib/site-navigation";

const destination = destinations.brand;

export const metadata = {
  title: destination.label,
  description: "Download Staygreen’s wordmark and mark as SVG or PNG, with versions for light and dark backgrounds.",
  ...publicPageMetadata(destination.href),
};

export default function BrandPage() {
  return (
    <div className="wrap">
      <div className="reading-flow">
        <header className="prose">
          <h1 className="t-title">{destination.label}</h1>
          <p className="t-lead">Staygreen logos for articles, product pages and READMEs.</p>
          <a className="btn btn-primary" href={brandArchive.href} download><Download aria-hidden="true" />{brandArchive.label}</a>
        </header>
        <section className="stack" aria-labelledby="brand-logos">
          <h2 className="t-section" id="brand-logos">Logos</h2>
          <p className="prose">Choose the version that matches your background. Keep the mark’s colour and proportions. Show monitoring status separately.</p>
          <div className="brand-grid">
            {brandBackgrounds.map((background) => (
              <section key={background} className="panel stack" aria-labelledby={`brand-${background}`}>
                <h3 id={`brand-${background}`}>{background === "light" ? "Light backgrounds" : "Dark backgrounds"}</h3>
                {brandLogos.filter((logo) => logo.background === background).map(({ kind, name, svg, pngs }) => (
                  <div key={kind} className="stack-sm">
                    <h4>{name}</h4>
                    <div className={`brand-preview theme-${background}`}>
                      <img className={`brand-${kind}`} src={svg.href} alt={`Staygreen ${kind} for ${background} backgrounds`} />
                    </div>
                    <div className="brand-format-links">
                      <a href={svg.href} download aria-label={svg.label}>SVG</a>
                      <span className="t-meta">PNG</span>
                      {pngs.map(({ href, width, label }) => <a key={href} href={href} download aria-label={label}>{width} px</a>)}
                    </div>
                  </div>
                ))}
              </section>
            ))}
          </div>
        </section>
        <section className="stack" aria-labelledby="brand-colours">
          <h2 className="t-section" id="brand-colours">Colours</h2>
          <div className="brand-grid">
            {brandBackgrounds.map((background) => (
              <section key={background} className="panel stack" aria-labelledby={`brand-colours-${background}`}>
                <h3 id={`brand-colours-${background}`}>{background === "light" ? "Light palette" : "Dark palette"}</h3>
                <dl className="brand-swatches">
                  {brandColors.map(({ name, token }) => (
                    <div key={token}>
                      <dt><span aria-hidden="true" className={`theme-${background}`} style={{ backgroundColor: `var(${token})` }} />{name}</dt>
                      <dd><code>{palette[background][token]}</code></dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
