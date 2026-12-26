/** Keeps a key while its value is held elsewhere. Some edge runtimes have no weak references. */
export function weakValues<T extends object>() {
  const entries = new Map<string, { deref(): T | undefined }>()
  const forget =
    typeof FinalizationRegistry === "function"
      ? new FinalizationRegistry<string>((key) => {
          if (!entries.get(key)?.deref()) entries.delete(key)
        })
      : undefined
  return {
    get: (key: string) => entries.get(key)?.deref(),
    set(key: string, value: T) {
      entries.set(key, typeof WeakRef === "function" ? new WeakRef(value) : { deref: () => value })
      forget?.register(value, key)
    },
  }
}
