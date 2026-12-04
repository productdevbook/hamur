import { readdir, readFile } from "node:fs/promises"
import { join, sep } from "node:path"
import { normalizeKey } from "../keys.ts"
import type { AssetSource } from "./assets.ts"

const MISSING = new Set(["ENOENT", "EISDIR", "ENOTDIR"])

/** `hamur dev`: the directories (highest priority first) are read on every call, so an edit shows at once. */
export function liveSource(dirs: string[]): AssetSource {
  return {
    async keys() {
      const keys = new Set<string>()
      for (const dir of dirs) {
        const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
        for (const entry of entries) {
          if (entry.isFile())
            keys.add(
              join(entry.parentPath, entry.name)
                .slice(dir.length + 1)
                .split(sep)
                .join(":"),
            )
        }
      }
      return [...keys]
    },
    async read(key) {
      const segments = normalizeKey(key).split(":")
      for (const dir of dirs) {
        try {
          return new Uint8Array(await readFile(join(dir, ...segments)))
        } catch (error) {
          if (!MISSING.has((error as NodeJS.ErrnoException).code ?? "")) throw error
        }
      }
      return undefined
    },
  }
}
