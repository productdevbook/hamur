import { readFileSync } from "node:fs"
import { relative, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { jsxOf, mask } from "../build/source-scan.ts"

const CALL = /(?<![\w$.])fromNodeHandler\s*\(/

/** The routes, as `server/x.ts#name`, whose file calls `fromNodeHandler`, read from the source without running it. */
export function nodeHandlerRoutes(hamur: HamurContext): string[] {
  const calls = new Map<string, boolean>()
  const found: string[] = []
  for (const { fn } of hamur.serverRoutes) {
    let uses = calls.get(fn.file)
    if (uses === undefined) {
      try {
        uses = CALL.test(mask(readFileSync(fn.file, "utf8"), { jsx: jsxOf(fn.file) }))
      } catch {
        uses = false
      }
      calls.set(fn.file, uses)
    }
    const label = `${relative(hamur.options.rootDir, fn.file).split(sep).join("/")}#${fn.export}`
    if (uses && !found.includes(label)) found.push(label)
  }
  return found
}

/** One build error line per route that calls `fromNodeHandler` where the preset has no `node:http`. */
export function nodeHandlerProblems(
  hamur: HamurContext,
  presetName: string,
  serverTarget: "bun" | "node" | "browser",
): string[] {
  if (serverTarget !== "browser") return []
  return nodeHandlerRoutes(hamur).map(
    (label) => `fromNodeHandler in ${label} needs a node or bun preset; the "${presetName}" preset has no node:http`,
  )
}
