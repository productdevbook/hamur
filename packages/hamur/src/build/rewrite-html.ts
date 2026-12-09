import { readFileSync } from "node:fs"
import { shownPath } from "../config/errors.ts"
import { runtimeName } from "../presets/index.ts"
import type { HamurContext } from "./context.ts"
import { sourceFile } from "./env-reads.ts"
import { DEFINE } from "./door.ts"
import { fromRealPath } from "./paths.ts"
import { findCalls, jsxOf, mask, parseImports } from "./source-scan.ts"

/** The runtimes with a global `HTMLRewriter`; a static build prerenders on bun and ships no server. */
export const hasRewriter = (preset: string): boolean => ["bun", "cloudflare", "static"].includes(runtimeName(preset))

const SOURCE = /\.[cm]?[jt]sx?$/
const NAMED = /(?<![\w$.])const\s+([\w$]+)\s*(?::[^=]+)?=\s*$/

/** The local names `source` binds to `rewriteHTML` from `hamur/server`. */
function rewriteNames(source: string, masked: string): string[] {
  return parseImports(source, masked)
    .filter((statement) => statement.specifier === "hamur/server" && !statement.typeOnly)
    .flatMap((statement) =>
      statement.bindings
        .filter((binding) => binding.kind === "named" && binding.imported === "rewriteHTML")
        .map((binding) => binding.local),
    )
}

/** The definitions of `source` whose body names one of `locals`, and `[]` when the use is outside any definition. */
function usingDefinitions(masked: string, locals: string[]): string[] {
  const use = new RegExp(`(?<![\\w$.])(?:${locals.map((name) => name.replace(/\$/g, "\\$")).join("|")})(?![\\w$])`)
  const names: string[] = []
  for (const call of findCalls(masked, [DEFINE])) {
    const name = NAMED.exec(masked.slice(0, call.start))?.[1]
    if (name !== undefined && use.test(masked.slice(call.open, call.close + 1))) names.push(name)
  }
  return names
}

/**
 * A preset without `HTMLRewriter` refuses a server file that imports `rewriteHTML`, naming the definition that
 * uses it, else the file. The files are the inputs of the server bundle's metafile; Hamur's own files import it by a relative path.
 */
export function rewriteHTMLProblems(hamur: HamurContext, metafile: Bun.BuildMetafile | undefined): string[] {
  if (hasRewriter(hamur.options.preset) || !metafile) return []
  const problems: string[] = []
  const seen = new Set<string>()
  for (const input of Object.keys(metafile.inputs)) {
    const file = sourceFile(input)
    if (!file || !SOURCE.test(file) || seen.has(file)) continue
    seen.add(file)
    const source = readFileSync(file, "utf8")
    if (!source.includes("rewriteHTML")) continue
    const masked = mask(source, { jsx: jsxOf(file) })
    const locals = rewriteNames(source, masked)
    if (!locals.length) continue
    const shown = shownPath(hamur.options.rootDir, fromRealPath([hamur.options.rootDir])(file))
    const definitions = usingDefinitions(masked, locals)
    for (const label of definitions.length ? definitions.map((name) => `${shown}#${name}`) : [shown]) {
      problems.push(`${label} uses rewriteHTML, which needs HTMLRewriter (bun or cloudflare preset)`)
    }
  }
  return problems
}
