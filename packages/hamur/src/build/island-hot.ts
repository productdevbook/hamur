import { readFileSync } from "node:fs"
import { dirname, join, sep } from "node:path"
import type { IslandEntry } from "../scan/islands.ts"
import type { HamurContext } from "./context.ts"
import { islandSpecifiers } from "./island-imports.ts"
import { islandOfFile } from "./islands.ts"
import type { ChainStep } from "./transform-chain.ts"

const ISLAND_HOT = join(import.meta.dir, "../runtime/island-hot.ts")

const MODULE = /\.(?:[cm]?[jt]sx?|vue|svelte)$/

/**
 * The chunk keys of the islands of its own library that `island`'s file imports, directly or through files that are no island; one of
 * another library is a reference, not its code.
 */
function importedIslands(hamur: HamurContext, island: IslandEntry, path: string, code: string): string[] {
  const keys = new Set<string>()
  const seen = new Set<string>()
  const read = (from: string, text: string): void => {
    for (const specifier of islandSpecifiers(text, from === path ? undefined : from)) {
      if (!/^[.#/]/.test(specifier)) continue
      try {
        const file = Bun.resolveSync(specifier, dirname(from))
        if (seen.has(file) || !MODULE.test(file) || file.includes(`${sep}node_modules${sep}`)) continue
        seen.add(file)
        const found = islandOfFile(hamur, file)
        if (!found) read(file, readFileSync(file, "utf8"))
        else if (found !== island && found.library === island.library) keys.add(found.key)
      } catch {
        continue
      }
    }
  }
  read(path, code)
  return [...keys]
}

/**
 * `hamur dev`'s client: an island's module accepts its own hot update and hands its new default export to `replaceIsland`, which
 * mounts the island's elements again, or reloads the page when it uses the file outside an island; an edit of a file the island
 * imports reaches it as Bun walks the importers.
 */
export function islandHotStep(hamur: HamurContext): ChainStep {
  return {
    name: "hamur:island-hot",
    files: MODULE,
    sees: (path, namespace) => namespace === "file" && islandOfFile(hamur, path) !== undefined,
    version: (id) => islandOfFile(hamur, id)?.key ?? "",
    transform(code, { path }) {
      const island = islandOfFile(hamur, path)
      if (!island) return undefined
      const key = JSON.stringify(island.key)
      return [
        code,
        // After the body, so the module's lines keep their numbers.
        `import { noteIslandImports as __hamurNoteImports, replaceIsland as __hamurReplaceIsland } from ${JSON.stringify(ISLAND_HOT)};`,
        `__hamurNoteImports(${key}, ${JSON.stringify(importedIslands(hamur, island, path, code))});`,
        `if (import.meta.hot) import.meta.hot.accept((next) => { if (next && !__hamurReplaceIsland(${key}, next.default)) location.reload(); });`,
        "",
      ].join("\n")
    },
  }
}
