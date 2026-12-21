import type { WordMeaning } from "@/lib/content/types";

export function WordMeanings({ words }: { words: WordMeaning[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-sand">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Word-by-word meanings</caption>
        <thead className="bg-parchment text-navy">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">Sanskrit word</th>
            <th scope="col" className="px-3 py-2 font-semibold">English</th>
            <th scope="col" className="px-3 py-2 font-semibold" lang="mr">मराठी</th>
          </tr>
        </thead>
        <tbody>
          {words.map((w, i) => (
            <tr key={i} className="border-t border-sand/70 odd:bg-cream even:bg-white/60">
              <td className="iast px-3 py-2 text-navy">{w.iast}</td>
              <td className="px-3 py-2">{w.en}</td>
              <td lang="mr" className="px-3 py-2">{w.mr}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
