import { namedDriver, type StorageDriver } from "../index.ts"

/** Writes are dropped and reads are empty, so a mount on it is turned off by config. */
export function nullDriver(_options: Record<string, unknown> = {}): StorageDriver {
  return namedDriver("null", {
    getItem: async () => undefined,
    setItem: async () => {},
    hasItem: async () => false,
    removeItem: async () => {},
    getKeys: async () => [],
    clear: async () => {},
    getMeta: async () => undefined,
    increment: async (_key, by) => by,
  })
}

export default nullDriver
