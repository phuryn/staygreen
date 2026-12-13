import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { GuidePicture } from "@/components/guide/GuidePicture";
import { env } from "@/lib/env";
import { guideContent } from "@/lib/guide-content";
import { GUIDE_INDEX, guidePath, publishedGuide, publishedGuides } from "@/lib/guides";
import { publicPageMetadata } from "@/lib/public-metadata";
import { destinations } from "@/lib/site-navigation";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return publishedGuides().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = publishedGuide((await params).slug);
  if (!guide) return {};
  return { title: guide.title, description: guide.description, ...publicPageMetadata(guidePath(guide.slug)) };
}

export default async function GuidePage({ params }: Props) {
  const guide = publishedGuide((await params).slug);
  if (!guide) notFound();

  const { need, plan, steps } = guideContent(new URL("/mcp", env().APP_URL).href)[guide.slug];
  const published = publishedGuides();
  const next = published[published.findIndex(({ slug }) => slug === guide.slug) + 1];
  const product = destinations[guide.product];

  return (
    <div className="wrap">
      <article className="reading-flow">
        <header className="prose">
          <a className="reading-link" href={GUIDE_INDEX.href}>All guides</a>
          <h1 className="t-title">{guide.title}</h1>
          <p className="t-lead">{guide.description}</p>
        </header>
        <dl className="guide-facts">
          <div><dt>What you need</dt><dd>{need}</dd></div>
          <div><dt>Plan</dt><dd>{plan}</dd></div>
        </dl>
        <nav className="guide-contents" aria-labelledby="guide-contents-title">
          <h2 id="guide-contents-title" className="t-section">In this guide</h2>
          <ol role="list">
            {steps.map(({ id, title }) => <li key={id}><a className="reading-link" href={`#${id}`}>{title}</a></li>)}
          </ol>
        </nav>
        <ol className="guide-steps" role="list">
          {steps.map(({ id, title, paragraphs, picture, command }, index) => (
            <li key={id} id={id} className="guide-step">
              <div className="guide-step-heading">
                <span className="step-n num" aria-hidden="true">{index + 1}</span>
                <h2 className="t-section">{title}</h2>
              </div>
              <div className="prose guide-copy">
                {paragraphs.map((parts, paragraph) => <p key={paragraph}>
                  {parts.map((part, item) => {
                    if (typeof part === "string") return <Fragment key={item}>{part}</Fragment>;
                    if (part.kind === "control") return <strong key={item}>{part.text}</strong>;
                    if (part.kind === "code") return <code key={item} className="code wrap-anywhere">{part.text}</code>;
                    return <a key={item} className="reading-link" href={part.href}>{part.text}</a>;
                  })}
                </p>)}
                {command && <pre className="snippet wrap"><code>{command}</code></pre>}
              </div>
              {picture && <GuidePicture picture={picture} />}
            </li>
          ))}
        </ol>
        <nav className="guide-next" aria-label="Continue reading">
          {product.built && <a className="reading-link" href={product.href}>{product.label}</a>}
          {next ? <a className="reading-link" href={guidePath(next.slug)}>Next guide · {next.title}</a>
            : <a className="reading-link" href={GUIDE_INDEX.href}>All guides</a>}
        </nav>
      </article>
    </div>
  );
}
