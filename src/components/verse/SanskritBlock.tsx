import type { Verse } from "@/lib/content/types";

export function SanskritBlock({ verse, size = "lg", showIast = true }: { verse: Verse; size?: "lg" | "sm"; showIast?: boolean }) {
  return (
    <div>
      {verse.speakerTag && <p lang="sa" className="deva mb-1 text-sm text-saffron">{verse.speakerTag}</p>}
      <p lang="sa" className={size === "lg" ? "sanskrit-verse" : "deva text-lg leading-loose text-navy"}>
        {verse.sanskrit.map((l, i) => <span key={i} className="block">{l}</span>)}
      </p>
      {showIast && (
        <p className={`iast mt-2 text-muted ${size === "lg" ? "text-lg" : "text-sm"}`} lang="sa-Latn">
          {verse.iast.map((l, i) => <span key={i} className="block">{l}</span>)}
        </p>
      )}
    </div>
  );
}
