// Accent-insensitive "every word must appear in the name" search, run on the server.
//
// Product names are full of accents (Kérastase, Première, Lancôme) and Vietnamese
// diacritics that people rarely type. Each typed letter becomes a regex class of
// that letter and its accented forms ("e" -> "[eéèêë…]"), sent as PostgREST
// `imatch` (Postgres `~*`), so "kerastase premiere" matches "Kérastase - Première".

const REGEX_SPECIAL = /[\\^$.*+?()[\]{}|-]/g

// base letter -> every accented variant in Latin-1 Supplement .. Latin Extended Additional
const VARIANTS = buildVariants()

function buildVariants() {
  const map = new Map()
  const add = (base, char) => {
    if (!map.has(base)) map.set(base, new Set([base]))
    map.get(base).add(char)
  }

  for (let code = 0x00c0; code <= 0x1eff; code += 1) {
    const char = String.fromCodePoint(code)
    const lower = char.toLowerCase()
    if (lower !== char) continue
    const base = lower.normalize('NFD').replace(/\p{Diacritic}/gu, '')
    if (/^[a-z]$/.test(base) && base !== lower) add(base, lower)
  }
  add('d', 'đ')

  return map
}

function stripAccents(text) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[đĐ]/g, 'd')
}

function wordPattern(word) {
  return [...stripAccents(word).toLowerCase()]
    .map((char) => {
      const variants = VARIANTS.get(char)
      if (variants) return `[${[...variants].join('')}]`
      return char.replace(REGEX_SPECIAL, (c) => `\\${c}`)
    })
    .join('')
}

/** One case-insensitive regex per word (words shorter than 2 characters are skipped). */
export function nameWordPatterns(text) {
  return (text ?? '')
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 1)
    .map(wordPattern)
}

/** A query of 4+ digits is treated as an EAN / barcode fragment. */
export function eanFragment(text) {
  const trimmed = (text ?? '').trim()
  return /^\d{4,14}$/.test(trimmed) ? trimmed : null
}

/** Applies the search filter to a PostgREST query builder. */
export function applyProductSearch(query, text, { allowEan = false } = {}) {
  const ean = allowEan ? eanFragment(text) : null
  if (ean) return query.like('ean', `%${ean}%`)

  return nameWordPatterns(text).reduce((builder, pattern) => builder.filter('name', 'imatch', pattern), query)
}
