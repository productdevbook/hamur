import { readdir, readFile, rm } from "node:fs/promises"
import { join } from "node:path"

const LINK = /["'`(]\/([\w-]+)/g

/**
 * Leaves in `app/pages` of a copied conformance app only `names`, the home page and the pages they link to, by the first segment of
 * their path: a test that builds the app for a page or two does not pay for the others, which the conformance builds check.
 */
export async function keepPages(root: string, names: readonly string[]): Promise<void> {
  const dir = join(root, "app/pages")
  const sources = new Map<string, string[]>()
  for (const file of (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())) {
    const path = join(file.parentPath, file.name)
    const name = path
      .slice(dir.length + 1)
      .split(/[\\/]/)[0]!
      .split(".")[0]!
    sources.set(name, [...(sources.get(name) ?? []), path])
  }
  const kept = new Set(["index", "bare", ...names])
  for (const name of kept)
    for (const path of sources.get(name) ?? [])
      for (const [, linked] of (await readFile(path, "utf8")).matchAll(LINK))
        if (sources.has(linked!)) kept.add(linked!)
  for (const [name, paths] of sources) if (!kept.has(name)) await Promise.all(paths.map((path) => rm(path)))
}

/**
 * `ignore` globs of the pages of a conformance app that a static build cannot write: they refuse, throw, redirect by a middleware, carry
 * a nonce or have params no build knows. Each reads a handler, and the static preset stops at such a page without a file.
 */
export const NOT_STATIC = [
  "app/pages/(app)*",
  "app/pages/blog",
  "app/pages/boom.*",
  "app/pages/dash/*",
  "app/pages/deferred*",
  "app/pages/k77-{away,missing}.*",
  "app/pages/k78-{chain,load}*",
  "app/pages/shop",
]
