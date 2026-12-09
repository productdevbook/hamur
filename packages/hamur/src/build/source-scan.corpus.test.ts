import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { isUiFolder } from "../../../../scripts/lib/source.ts"
import { SCRIPT_LOADERS } from "../scan/pages.ts"
import { jsxOf, mask } from "./source-scan.ts"

const ROOT = join(import.meta.dir, "../../../..")
const SOURCE = /\.(ts|tsx|js|jsx|mjs|mts)$/
const STATIC = /(?<![\w$.])(import|export)(?![\w$])(?=([^"'`;()]*?)(["']))/g

function files(dir: string, found: string[] = []): string[] {
  let names: string[]
  try {
    names = readdirSync(dir)
  } catch {
    return found
  }
  for (const name of names.sort()) {
    if (name === "node_modules") continue
    const path = join(dir, name)
    if (statSync(path).isDirectory()) files(path, found)
    else if (SOURCE.test(name)) found.push(path)
  }
  return found
}

function lineBreaks(text: string): number[] {
  const at: number[] = []
  for (let i = 0; i < text.length; i++) if (text[i] === "\n" || text[i] === "\r") at.push(i)
  return at
}

function balanced(masked: string): boolean {
  let depth = 0
  for (const c of masked) {
    if (c === "(" || c === "[" || c === "{") depth++
    else if ((c === ")" || c === "]" || c === "}") && --depth < 0) return false
  }
  return depth === 0
}

/** The specifier of each `import "…"`, `import … from "…"` and `export … from "…"` of masked code. */
function staticSpecifiers(source: string, masked: string): Set<string> {
  const found = new Set<string>()
  for (const match of masked.matchAll(STATIC)) {
    const clause = match[2]!
    if (!/(?<![\w$])from\s*$/.test(clause) && (match[1] === "export" || clause.trim() !== "")) continue
    const open = match.index + match[0].length + clause.length
    found.add(source.slice(open + 1, masked.indexOf(match[3]!, open + 1)))
  }
  return found
}

/** What is wrong with the masked text of `file`, or `undefined`; a file Bun refuses is not read. */
function problem(file: string): string | undefined {
  const source = readFileSync(file, "utf8")
  const transpiler = new Bun.Transpiler({ loader: SCRIPT_LOADERS[SOURCE.exec(file)![1]!]! })
  let imports: string[]
  try {
    transpiler.transformSync(source)
    imports = transpiler
      .scan(source)
      .imports.filter((entry) => entry.kind === "import-statement")
      .map((entry) => entry.path)
  } catch {
    return undefined
  }
  const masked = mask(source, { jsx: jsxOf(file) })
  if (masked.length !== source.length) return `length ${masked.length}, not ${source.length}`
  if (lineBreaks(masked).join() !== lineBreaks(source).join()) return "line breaks moved"
  if (!balanced(masked)) return "brackets do not balance"
  const specifiers = staticSpecifiers(source, masked)
  // Bun adds the JSX runtime's import, which the source does not write.
  const missing = imports.filter((path) => !specifiers.has(path) && source.includes(path))
  return missing.length ? `imports ${missing.join(", ")} not found` : undefined
}

const ROOTS = [
  ...readdirSync(join(ROOT, "packages"))
    .filter((name) => !isUiFolder(join(ROOT, "packages", name)))
    .flatMap((name) => [`packages/${name}/src`, `packages/${name}/bin`]),
  "apps/web/samples",
  "apps/playground",
  "examples",
  "tests/fixtures",
]

describe("mask over the repository's sources", () => {
  for (const root of ["packages", "apps/web/samples", "apps/playground", "examples", "tests/fixtures"])
    test(`${root}: same length and line breaks, balanced brackets, every static import`, () => {
      const found: string[] = []
      for (const dir of ROOTS.filter((each) => each === root || each.startsWith(`${root}/`)))
        for (const file of files(join(ROOT, dir))) {
          const wrong = problem(file)
          if (wrong) found.push(`${relative(ROOT, file)}: ${wrong}`)
        }
      expect(found).toEqual([])
    }, 120_000)
})
