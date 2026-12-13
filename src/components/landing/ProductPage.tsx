import Link from "next/link";
import { notFound } from "next/navigation";
import { GuidePicture, SAMPLE_HEALTH_ADDRESS } from "@/components/guide/GuidePicture";
import { guidePath, publishedGuide } from "@/lib/guides";
import { productPages, type ProductKey } from "@/lib/product-pages";
import { destinations } from "@/lib/site-navigation";
import { Disagree } from "./Disagree";

export function ProductPage({ product }: { product: ProductKey }) {
  const destination = destinations[product];
  const page = productPages[product];
  const guide = publishedGuide(page.guide);
  if (!destination.built || !guide) notFound();

  const { start, scan } = destinations;
  return (
    <>
      <div className="wrap">
        <section className="product-hero" aria-labelledby="product-heading">
          <div className="product-hero-copy">
            <p className="product-kicker">{destination.label}</p>
            <h1 id="product-heading">{page.headline}</h1>
            <p className="lp-lead">{page.lead}</p>
            <div className="cluster">
              <Link href={start.href} className="btn btn-primary btn-lg">{start.label}</Link>
              <Link href={guidePath(guide.slug)} className="btn btn-lg">Read the guide</Link>
            </div>
          </div>
          {page.picture === "disagree"
            ? <Disagree address={SAMPLE_HEALTH_ADDRESS} />
            : <GuidePicture picture={page.picture} hero />}
        </section>
        <div className="product-points">
          {page.points.map(({ title, text }) => (
            <section className="stack-sm" key={title}>
              <h2 className="t-section">{title}</h2>
              <p>{text}</p>
            </section>
          ))}
        </div>
      </div>
      <section className="wrap lp-close" aria-labelledby="product-close">
        <h2 className="lp-h2" id="product-close">{page.closing}</h2>
        <div className="cluster">
          <Link href={start.href} className="btn btn-primary btn-lg">{start.label}</Link>
          {scan.built && <Link href={scan.href} className="btn btn-lg">{scan.label}</Link>}
        </div>
      </section>
    </>
  );
}
