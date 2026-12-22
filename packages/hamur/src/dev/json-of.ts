/** `value` as JSON: functions left out, a cycle written `"[circular]"`, a class instance as its text. */
export function jsonOf(value: unknown, seen = new Set<object>()): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value === "bigint") return String(value)
  if (typeof value !== "object") return undefined
  if (seen.has(value)) return "[circular]"
  if (value instanceof Date) return value.toISOString()
  if (value instanceof RegExp || value instanceof URL) return String(value)
  seen.add(value)
  try {
    if (Array.isArray(value) || value instanceof Set) return [...value].map((item) => jsonOf(item, seen) ?? null)
    const entries =
      value instanceof Map ? [...value].map(([key, item]) => [String(key), item] as const) : Object.entries(value)
    const result: Record<string, unknown> = {}
    for (const [key, item] of entries) {
      const json = jsonOf(item, seen)
      if (json !== undefined) result[key] = json
    }
    return result
  } finally {
    seen.delete(value)
  }
}
