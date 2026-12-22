/** A code unit as a regex with the `i` flag and without `u` compares it, so folding never changes a literal's length. */
export function canonical(unit: number): number {
  const upper = String.fromCharCode(unit).toUpperCase()
  if (upper.length !== 1) return unit
  const code = upper.charCodeAt(0)
  return unit >= 128 && code < 128 ? unit : code
}

/**
 * Whether static text of a pattern matches static text of a path or of another pattern. With `caseSensitive` `false`, whatever the
 * router matches in a static or a mixed segment: equal once lower-cased, or code unit by code unit.
 */
export function sameText(a: string, b: string, caseSensitive: boolean): boolean {
  if (a === b) return true
  if (caseSensitive) return false
  if (a.toLowerCase() === b.toLowerCase()) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (canonical(a.charCodeAt(i)) !== canonical(b.charCodeAt(i))) return false
  return true
}

/**
 * Whether one text may match both `a` and `b` as `sameText` compares; unsure counts as yes. `sameText` of the two is not enough: a
 * text can match `a` once lower-cased and `b` code unit by code unit.
 */
export function mayMeet(a: string, b: string, caseSensitive: boolean): boolean {
  return a === b || (!caseSensitive && a.toLowerCase().toUpperCase() === b.toLowerCase().toUpperCase())
}
