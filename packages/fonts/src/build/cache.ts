import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { replaceFile } from "hamur/server/internal"
import type { FontResolution } from "../types.ts"

export interface MetaCache {
  get(key: string): Promise<FontResolution | undefined>
  set(key: string, value: FontResolution): Promise<void>
}

export const sha256 = (data: string | Uint8Array): string => new Bun.CryptoHasher("sha256").update(data).digest("hex")

const sorted = (_key: string, value: unknown): unknown =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value

/** `meta/<SHA-256 of provider, family, options>.json`. */
export const metaKey = (provider: string, family: string, options: unknown): string =>
  sha256(JSON.stringify([provider, family, options], sorted))

let writes = 0

export async function writeAtomic(target: string, data: string | Uint8Array): Promise<void> {
  await mkdir(join(target, ".."), { recursive: true })
  const part = `${target}.${process.pid}.${++writes}.part`
  await writeFile(part, data)
  await replaceFile(part, target, data)
}

export function createMetaCache(dir: string): MetaCache {
  return {
    async get(key) {
      try {
        const value: unknown = JSON.parse(await readFile(join(dir, `${key}.json`), "utf8"))
        return typeof value === "object" && value !== null && Array.isArray((value as FontResolution).fonts)
          ? (value as FontResolution)
          : undefined
      } catch {
        return undefined
      }
    },
    async set(key, value) {
      await writeAtomic(join(dir, `${key}.json`), JSON.stringify(value))
    },
  }
}

/** The directory of the font cache; with `fonts.cache: false` it is the build directory, which the asset pipeline needs. */
export const fontsDirOf = (cache: boolean, hamur: { options: { cacheDir: string; buildDir: string } }): string =>
  join(cache ? hamur.options.cacheDir : hamur.options.buildDir, "fonts")
