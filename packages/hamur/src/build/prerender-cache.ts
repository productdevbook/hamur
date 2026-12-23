import type { Dirent } from "node:fs"
import { copyFile, mkdir, readdir, rename, rm } from "node:fs/promises"
import { dirname, join, relative, resolve, sep } from "node:path"

/** One written path in `.hamur/cache/prerender/index.json`; `files` are relative to `.output/public/`. */
export interface StoredPage {
  cacheKey: string
  status: number
  files: string[]
  links: string[]
  /** The paths `prerenderRoutes` named while the page rendered. */
  handed?: string[]
  /** Where the links of `fillLazyMark` stand in the page's document: at `at`, `length` characters in place of `mark`. */
  lazy?: { at: number; length: number; mark: string }
}

/** `crawl` is kept with the store because `links` hold the links the crawl followed, which depend on it. */
export interface PrerenderIndex {
  bundle: string
  crawl: boolean
  /** The ids of the `import()`s the server had run once every page was rendered. */
  lazyRan?: string[]
  pages: Record<string, StoredPage>
}

export const prerenderCacheDir = (buildDir: string) => join(buildDir, "cache", "prerender")

/** The stored copy of a file the prerender wrote, or `undefined` when the name would leave the store. */
export function storedFile(dir: string, name: string): string | undefined {
  const files = resolve(dir, "files")
  const target = resolve(files, name)
  return target.startsWith(`${files}${sep}`) ? target : undefined
}

/** SHA-256 over every file of the server bundle, by path, and the client manifest. */
export async function bundleHash(serverDir: string, manifest: unknown): Promise<string> {
  const hasher = new Bun.CryptoHasher("sha256")
  const entries: Dirent[] = await readdir(serverDir, { recursive: true, withFileTypes: true }).catch(() => [])
  const names = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(serverDir, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .toSorted()
  for (const name of names) {
    hasher.update(`${name}\0`)
    hasher.update(await Bun.file(join(serverDir, name)).bytes())
    hasher.update("\0")
  }
  hasher.update(JSON.stringify(manifest))
  return hasher.digest("hex")
}

const isLazy = (value: unknown): boolean => {
  if (typeof value !== "object" || value === null) return false
  const { at, length, mark } = value as Record<string, unknown>
  return Number.isInteger(at) && Number.isInteger(length) && typeof mark === "string"
}

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string")

function isStoredPage(value: unknown): value is StoredPage {
  if (typeof value !== "object" || value === null) return false
  const page = value as Record<string, unknown>
  return (
    typeof page.cacheKey === "string" &&
    Number.isInteger(page.status) &&
    isStrings(page.files) &&
    isStrings(page.links) &&
    (page.handed === undefined || isStrings(page.handed)) &&
    (page.lazy === undefined || isLazy(page.lazy))
  )
}

/** The store's index, or `undefined` when it is missing or not one: the prerender then renders every path. */
export async function readPrerenderIndex(dir: string): Promise<PrerenderIndex | undefined> {
  let value: unknown
  try {
    value = await Bun.file(join(dir, "index.json")).json()
  } catch {
    return undefined
  }
  if (typeof value !== "object" || value === null) return undefined
  const { bundle, crawl, lazyRan, pages } = value as Record<string, unknown>
  if (
    typeof bundle !== "string" ||
    typeof crawl !== "boolean" ||
    (lazyRan !== undefined && !isStrings(lazyRan)) ||
    typeof pages !== "object" ||
    pages === null ||
    Array.isArray(pages)
  )
    return undefined
  if (!Object.values(pages).every(isStoredPage)) return undefined
  return { bundle, crawl, ...(lazyRan ? { lazyRan } : {}), pages: pages as Record<string, StoredPage> }
}

/**
 * Replaces the store with `index` and the files it lists, copied from `publicDir`. The new store is written beside the old
 * one and swapped in by rename once its index is written, so an interrupted build leaves the old store or none, never a partial one.
 */
export async function writePrerenderCache(dir: string, index: PrerenderIndex, publicDir: string): Promise<void> {
  const suffix = `${process.pid}-${Math.random().toString(36).slice(2)}`
  const next = `${dir}.tmp-${suffix}`
  const old = `${dir}.old-${suffix}`
  try {
    const pages: Record<string, StoredPage> = {}
    for (const [path, page] of Object.entries(index.pages)) {
      const copied: string[] = []
      for (const name of page.files) {
        const target = storedFile(next, name)
        if (!target) continue
        await mkdir(dirname(target), { recursive: true })
        if (
          await copyFile(join(publicDir, name), target).then(
            () => true,
            () => false,
          )
        )
          copied.push(name)
      }
      if (copied.length === page.files.length) pages[path] = page
    }
    await mkdir(next, { recursive: true })
    await Bun.write(join(next, "index.json"), `${JSON.stringify({ ...index, pages })}\n`)
    await mkdir(dirname(dir), { recursive: true })
    await rename(dir, old).catch(() => {})
    await rename(next, dir)
  } finally {
    await rm(next, { recursive: true, force: true })
    await rm(old, { recursive: true, force: true })
  }
}
