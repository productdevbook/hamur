/** Entries as an object of own properties, so `__proto__`, `constructor` or `toString` are plain data; a repeated name becomes one array, in entry order. */
export function toRecord<V>(entries: Iterable<[string, V]>): Record<string, V | V[]> {
  const result: Record<string, V | V[]> = {}
  const repeated = new Set<string>()
  for (const [key, value] of entries) {
    if (!Object.hasOwn(result, key)) {
      Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true })
    } else if (repeated.has(key)) {
      ;(result[key] as V[]).push(value)
    } else {
      repeated.add(key)
      Object.defineProperty(result, key, {
        value: [result[key] as V, value],
        enumerable: true,
        writable: true,
        configurable: true,
      })
    }
  }
  return result
}
