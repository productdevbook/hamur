import { dropUnusedImports, identifiers, scriptBlocks } from "../build/source-scan.ts"
import { skipLiteral } from "./page-meta.ts"

type ScriptLoader = "js" | "jsx" | "ts" | "tsx"

const GAP = String.raw`(?:\s|/\*[\s\S]*?\*/|//[^\n]*\n)+`
const START = new RegExp(String.raw`\bexport${GAP}const${GAP}entries(?![\w$])`, "g")
const MARK = "hamur:entries"
const DECLARED = "var entries;"

const transpilers = new Map<string, Bun.Transpiler>()

function transpiler(loader: ScriptLoader, use: "eliminate" | "mark" | "scan"): Bun.Transpiler {
  const key = `${loader} ${use}`
  let found = transpilers.get(key)
  if (!found) {
    found = new Bun.Transpiler({
      loader,
      ...(use === "mark" ? { define: { entries: JSON.stringify(MARK) } } : {}),
      ...(use === "eliminate" ? { exports: { eliminate: ["entries"] }, deadCodeElimination: false } : {}),
    })
    transpilers.set(key, found)
  }
  return found
}

const blank = (text: string) => text.replace(/[^\n]/g, " ")

/** The offsets a statement that starts at `from` may end at, nearest first. */
function* endsOf(code: string, from: number): Generator<number> {
  let depth = 0
  for (let at = from; at < code.length;) {
    const next = skipLiteral(code, at)
    if (next !== at) {
      at = next
      continue
    }
    const char = code[at]!
    if ("{[(".includes(char)) depth++
    else if ("}])".includes(char) && --depth < 0) return
    else if (depth === 0 && char === "\n") yield at
    at++
    if (depth === 0 && char === ";") yield at
  }
  yield code.length
}

const exportsOf = (code: string, loader: ScriptLoader): string[] =>
  transpiler(loader, "scan").scan(code).exports.toSorted()

/** The module Bun's parser prints for `code` without its `entries` export; `undefined` when it cannot. */
function eliminated(code: string, loader: ScriptLoader): string | undefined {
  try {
    return transpiler(loader, "eliminate").transformSync(code)
  } catch {
    return undefined
  }
}

/** Whether `code`, which declares no `entries` of its own at the top, still reads that name. */
export const readsEntries = (code: string, loader: ScriptLoader): boolean =>
  /\bentries\b/.test(code) && transpiler(loader, "mark").transformSync(code).includes(MARK)

/** Code without its `entries` export; `read` when the rest of it still names `entries`. */
export interface WithoutEntries {
  code: string
  read: boolean
}

/**
 * `code` with its `export const entries = …` blanked where it stands, so no other line or column moves, and without the imports only
 * that statement used. Where the statement ends is no guess: Bun's parser takes the export out by itself, and a blanked text is
 * taken only when it is that same module. `undefined` when none is; `code` itself when it exports no `entries`. Throws for code Bun
 * does not parse.
 */
export function withoutEntries(code: string, loader: ScriptLoader): WithoutEntries | undefined {
  if (!/\bentries\b/.test(code)) return { code, read: false }
  const exported = exportsOf(code, loader)
  if (!exported.includes("entries")) return { code, read: false }
  const wanted = eliminated(code, loader)
  if (wanted === undefined) return undefined
  const kept = exported.filter((name) => name !== "entries")
  const starts = [...code.matchAll(START)].map(({ index }) => index)
  for (const [index, start] of starts.entries())
    for (const end of endsOf(code, start)) {
      if (end > (starts[index + 1] ?? code.length)) break
      const statement = code.slice(start, end)
      const rest = code.slice(0, start) + blank(statement) + code.slice(end)
      if (eliminated(rest, loader) !== wanted || !Bun.deepEquals(exportsOf(rest, loader), kept)) continue
      const read = readsEntries(rest, loader)
      const line = blank(statement).split("\n", 1)[0]!.length
      const declared = read ? rest.slice(0, start) + DECLARED.padEnd(line) + rest.slice(start + line) : rest
      return { code: withoutImports(declared, statement, loader), read }
    }
  return undefined
}

function withoutImports(code: string, statement: string, loader: ScriptLoader): string {
  const dropped = dropUnusedImports(code, identifiers(statement), loader.endsWith("x"), true)
  return eliminated(dropped, loader) === eliminated(code, loader) ? dropped : code
}

/** The text of a page file as written, `.vue` and `.svelte` included, without its `entries`: for a source map. Empty when that text cannot be made. */
export function sourceWithoutEntries(source: string, loader: ScriptLoader | undefined): string {
  if (!/\bentries\b/.test(source)) return source
  try {
    if (loader) return withoutEntries(source, loader)?.code ?? ""
    let result = ""
    let at = 0
    for (const { start, end, lang } of scriptBlocks(source)) {
      const script = withoutEntries(source.slice(start, end), lang)
      if (!script) return ""
      result += source.slice(at, start) + script.code
      at = end
    }
    return result + source.slice(at)
  } catch {
    return ""
  }
}

const compact = (text: string) => text.replace(/["'`\s]/g, "").replace(/,(?=[\]}])/g, "")

/** Whether `code` holds `list` as an array, however it is quoted and spaced. */
export const holdsList = (code: string, list: readonly unknown[]): boolean =>
  list.length > 0 && compact(code).includes(compact(JSON.stringify(list)))
