import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import type { CacheSeed } from "../server/cache.ts"

/** The presets that keep a prerendered `isr` path as a seed below `.output/server/isr/`. */
export const ISR_SEED_PRESETS = new Set(["bun", "node"])

/** The presets whose build stores the answer of a prerendered `isr` path there: the seeds, and vercel's prerender fallbacks. */
export const ISR_STORED_PRESETS = new Set([...ISR_SEED_PRESETS, "vercel"])

/** The directory below `.output/server/` that holds the seed of an app path as the request spells it (percent-encoded, so no dot segment). */
export function isrSeedDir(path: string): string {
  return join("isr", ...path.split("/").filter(Boolean))
}

interface Listed {
  paths: Set<string>
  mtime: number
}

/**
 * Reads the seed of an app path that `hamur.json` lists under `isr` from `<serverDir>/isr/<path>/`, its `mtime` being the
 * build's `buildTime`; a path the build did not list is never read.
 */
export function isrSeedReader(serverDir: URL): (path: string) => Promise<CacheSeed | undefined> {
  const root = fileURLToPath(serverDir)
  let listed: Promise<Listed> | undefined
  const list = () =>
    (listed ??= readFile(join(root, "..", "hamur.json"), "utf8").then(
      (text) => {
        const info = JSON.parse(text) as { isr?: unknown; buildTime?: unknown }
        const paths = Array.isArray(info.isr) ? info.isr.filter((path): path is string => typeof path === "string") : []
        return {
          paths: new Set(paths),
          mtime: typeof info.buildTime === "string" ? Date.parse(info.buildTime) : Number.NaN,
        }
      },
      (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return { paths: new Set<string>(), mtime: Number.NaN }
        throw error
      },
    ))
  return async (path) => {
    const { paths, mtime } = await list()
    if (!paths.has(path) || !Number.isFinite(mtime)) return undefined
    const dir = join(root, isrSeedDir(path))
    const [body, meta] = await Promise.all([
      readFile(join(dir, "index.html")),
      readFile(join(dir, "index.json"), "utf8"),
    ])
    const { status, headers, tags } = JSON.parse(meta) as {
      status: number
      headers: [string, string][]
      tags?: unknown
    }
    return {
      status,
      headers,
      body,
      mtime,
      ...(Array.isArray(tags) ? { tags: tags.filter((tag): tag is string => typeof tag === "string") } : {}),
    }
  }
}
