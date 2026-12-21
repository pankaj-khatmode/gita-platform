/** Loose Latin folding so "karmanye", "karmaṇye" and "Karmanye" match; also folds common ITRANS-ish spellings. */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[|'’`~.,;:!?"()\-–—]/g, " ")
    .replace(/sh/g, "s")
    .replace(/ch/g, "c")
    .replace(/w/g, "v")
    .replace(/aa/g, "a")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/ri/g, "r")
    .replace(/\s+/g, " ")
    .trim();
}
