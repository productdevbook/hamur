import { toRecord } from "./entries.ts"

export type QueryRecord = (params: URLSearchParams) => Record<string, string | string[]>

/** Read short unescaped fields directly. Keep the leading question mark for the platform decoder. */
export function readQuery(search: string, read: QueryRecord = toRecord): Record<string, string | string[]> {
  if (typeof search === "string") {
    const start = search.charCodeAt(0) === 63 ? 1 : 0
    if (search.length - start <= 1024) {
      const fields = plainQuery(search.slice(start))
      if (fields) return fields
    }
  }
  return read(new URLSearchParams(search))
}

function plainQuery(text: string): Record<string, string | string[]> | undefined {
  if (/[^a-zA-Z0-9._~=&-]/.test(text)) return
  const fields: Record<string, string | string[]> = {}
  for (let start = 0; start < text.length;) {
    let end = text.indexOf("&", start)
    if (end < 0) end = text.length
    if (end === start) {
      start++
      continue
    }
    // A run of flags must not scan ahead into the next field.
    let equal = start
    while (equal < end && text.charCodeAt(equal) !== 61) equal++
    const key = text.slice(start, equal)
    const value = equal === end ? "" : text.slice(equal + 1, end)
    start = end + 1
    if (!Object.hasOwn(fields, key)) {
      if (key in fields) return
      fields[key] = value
    } else {
      const previous = fields[key]!
      if (typeof previous === "string") fields[key] = [previous, value]
      else previous.push(value)
    }
  }
  return fields
}
