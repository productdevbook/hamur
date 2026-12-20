const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isEmpty = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  value === false ||
  value === "" ||
  (isRecord(value) ? Object.values(value).every(isEmpty) : Array.isArray(value) && !value.length)

/** JSON equality of two values of a field, keys in any order; a field left out is one with nothing in it, as a form sends `false`, `""` or `[]` for it. */
export function sameField(a: unknown, b: unknown): boolean {
  if (a === b || (isEmpty(a) && isEmpty(b))) return true
  if (Array.isArray(a))
    return Array.isArray(b) && a.length === b.length && a.every((item, index) => sameField(item, b[index]))
  if (!isRecord(a) || !isRecord(b)) return false
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => sameField(a[key], b[key]))
}
