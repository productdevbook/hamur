import {
  createStorage,
  namedDriver,
  readOnlyError,
  readsFiles,
  setStorage,
  type Storage,
  type StorageDriver,
} from "../index.ts"
import { underPrefix } from "../keys.ts"

/** What a server assets mount reads: the keys (`/` turned into `:`) and the bytes of one. */
export interface AssetSource {
  keys(): string[] | Promise<string[]>
  read(key: string): Promise<Uint8Array | undefined>
}

/** A source over a fixed table: the build's inlined and copied files. */
export function entriesSource(entries: Record<string, () => Promise<Uint8Array>>): AssetSource {
  return {
    keys: () => Object.keys(entries),
    read: async (key) => (Object.hasOwn(entries, key) ? entries[key]!() : undefined),
  }
}

export function assetsDriver(mount: string, source: AssetSource): StorageDriver {
  const readOnly = () => {
    throw readOnlyError(`${mount} is read-only`)
  }
  return readsFiles(
    namedDriver("assets", {
      getItem: (key) => source.read(key),
      setItem: async () => readOnly(),
      hasItem: async (key) => (await source.read(key)) !== undefined,
      removeItem: async () => readOnly(),
      getKeys: async (prefix) => (await source.keys()).filter((key) => underPrefix(key, prefix)).sort(),
      clear: async () => readOnly(),
    }),
  )
}

/** The assets driver is marked `readsFiles`, so its `Storage` reads files as values. */
export function mountAssets(mount: string, source: AssetSource): Storage {
  const driver = assetsDriver(mount, source)
  const mounted = createStorage(driver, mount)
  setStorage(mount, mounted, driver)
  return mounted
}
