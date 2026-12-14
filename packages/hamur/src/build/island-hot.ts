import { join } from "node:path"
import type { HamurContext } from "./context.ts"
import { islandOfFile } from "./islands.ts"
import type { ChainStep } from "./transform-chain.ts"

const ISLAND_HOT = join(import.meta.dir, "../runtime/island-hot.ts")

/**
 * `hamur dev`'s client: an island's module accepts its own hot update and hands its new default export to `replaceIsland`, which
 * mounts the island's elements again, or reloads the page when none of them started; an edit of a file the island imports reaches
 * it as Bun walks the importers.
 */
export function islandHotStep(hamur: HamurContext): ChainStep {
  return {
    name: "hamur:island-hot",
    files: /\.(?:[cm]?[jt]sx?|vue|svelte)$/,
    sees: (path, namespace) => namespace === "file" && islandOfFile(hamur, path) !== undefined,
    version: (id) => islandOfFile(hamur, id)?.key ?? "",
    transform(code, { path }) {
      const island = islandOfFile(hamur, path)
      if (!island) return undefined
      return [
        code,
        // After the body, so the module's lines keep their numbers.
        `import { replaceIsland as __hamurReplaceIsland } from ${JSON.stringify(ISLAND_HOT)};`,
        `if (import.meta.hot) import.meta.hot.accept((next) => { if (next && !__hamurReplaceIsland(${JSON.stringify(island.key)}, next.default)) location.reload(); });`,
        "",
      ].join("\n")
    },
  }
}
