/** `a/b:c` → `a:b:c`; refuses `.`, `..` and NUL in a segment, so no driver can be walked out of its base. */
export function normalizeKey(key: string, allowEmpty = false): string {
  if (typeof key !== "string") throw new TypeError("A storage key must be a string")
  const segments = key.split(/[:/\\]+/).filter(Boolean)
  for (const segment of segments) {
    if (segment === "." || segment === ".." || segment.includes("\0"))
      throw new TypeError(`Invalid storage key ${JSON.stringify(key)}`)
  }
  const normalized = segments.join(":")
  if (!normalized && !allowEmpty) throw new TypeError("A storage key must not be empty")
  return normalized
}

/** True when `key` is `prefix` or below it; a prefix ending in `:` (`clear` of a view) matches only keys below it, never the key named like it. */
export function underPrefix(key: string, prefix: string): boolean {
  if (prefix.endsWith(":")) return key.startsWith(prefix)
  return prefix === "" || key === prefix || key.startsWith(`${prefix}:`)
}
