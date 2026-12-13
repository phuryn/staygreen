import { GuideList } from "@/components/landing/GuideList";
import { GUIDE_INDEX, guideGroups, publishedGuides } from "@/lib/guides";
import { publicPageMetadata } from "@/lib/public-metadata";

export const metadata = {
  title: GUIDE_INDEX.title,
  description: GUIDE_INDEX.description,
  ...publicPageMetadata(GUIDE_INDEX.href),
};

export default function GuidesIndex() {
  const guides = publishedGuides();
  return (
    <div className="wrap">
      <div className="reading-flow">
        <header className="prose">
          <h1 className="t-title">{GUIDE_INDEX.title}</h1>
          <p className="t-lead">{GUIDE_INDEX.description}</p>
        </header>
        {guideGroups.map(group => {
          const entries = guides.filter(guide => guide.group === group);
          if (!entries.length) return null;
          return (
            <section key={group} className="guide-group">
              <h2 className="t-section">{group}</h2>
              <GuideList entries={entries} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
