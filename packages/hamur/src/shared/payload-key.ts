/** `search` with only `keys`, sorted by key, each key's values in URL order. */
export function narrowSearch(search: string, keys: Iterable<string>): string {
  const wanted = new Set(keys)
  const query = new URLSearchParams(search)
  for (const key of [...new Set(query.keys())]) if (!wanted.has(key)) query.delete(key)
  query.sort()
  const text = query.toString()
  return text ? `?${text}` : ""
}

/** The payload key of the page at `path` for `query`, a narrowed query without `?`: `/docs/dialog?framework=vue`, or the path alone. */
export function payloadKey(path: string, query: string): string {
  return query ? `${path}?${query}` : path
}

const encoder = new TextEncoder()

/**
 * `query` as the name of a folder: each character outside `a-z0-9._-` as `~` and the uppercase hex digits of its UTF-8 bytes, so
 * `Vue` and `vue` stay two names on a file system that ignores case.
 */
export function queryFolder(query: string): string {
  return query.replace(/[^a-z0-9._-]/gu, (char) =>
    [...encoder.encode(char)].map((byte) => `~${byte.toString(16).toUpperCase().padStart(2, "0")}`).join(""),
  )
}

/** The query `queryFolder` wrote `name` from; `undefined` for a name it cannot have written. */
export function folderQuery(name: string): string | undefined {
  if (!/^(?:[a-z0-9._-]|~[0-9A-F]{2})+$/.test(name)) return undefined
  try {
    return decodeURIComponent(name.replaceAll("~", "%"))
  } catch {
    return undefined
  }
}
