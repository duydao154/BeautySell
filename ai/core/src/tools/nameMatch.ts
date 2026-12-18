// Accent-insensitive "every word must appear in the name" matching for PostgREST ilike.
//
// Product names are full of accents (Kérastase, Première, Lancôme) that people
// rarely type. Each letter that often carries an accent becomes `_` (any single
// character), so "kerastase premiere" matches "Kérastase - Première ...".
// Requiring every word keeps the looser per-letter match precise enough.

const ACCENTABLE = /[aceinouy]/gi

function wordPattern(word: string): string {
  const plain = word.normalize('NFD').replace(/\p{Diacritic}/gu, '')
  const escaped = plain.replace(/[\\%_]/g, (c) => `\\${c}`)
  return `%${escaped.replace(ACCENTABLE, '_')}%`
}

/** One ilike pattern per word (words shorter than 2 characters are skipped). */
export function nameWordPatterns(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 1)
    .map(wordPattern)
}
