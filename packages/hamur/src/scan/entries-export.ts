import { dropUnusedImports, identifiers, mask, scriptBlocks } from "../build/source-scan.ts"
import { mdxEsm, mdxScript } from "./markdown-pages.ts"
import { skipLiteral } from "./page-meta.ts"
import { skip, valueAt } from "./page-reads.ts"

type ScriptLoader = "js" | "jsx" | "ts" | "tsx"

const GAP = String.raw`(?:\s|/\*[\s\S]*?\*/|//[^\n]*\n)+`
const START = new RegExp(String.raw`\bexport${GAP}const${GAP}entries(?![\w$])`, "g")
const MARK = "hamur:entries"
const DECLARED = "var entries;"

const transpilers = new Map<string, Bun.Transpiler>()

function transpiler(loader: ScriptLoader, use: "eliminate" | "trim" | "mark" | "scan"): Bun.Transpiler {
  const key = `${loader} ${use}`
  let found = transpilers.get(key)
  if (!found) {
    found = new Bun.Transpiler({
      loader,
      ...(use === "mark" ? { define: { entries: JSON.stringify(MARK) } } : {}),
      ...(use === "eliminate" || use === "trim"
        ? { exports: { eliminate: ["entries"] }, deadCodeElimination: false, trimUnusedImports: use === "trim" }
        : {}),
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

/** The module Bun's parser prints for `code` without its `entries` export, and with `trim` without the imports nothing uses; `undefined` when it cannot. */
function eliminated(code: string, loader: ScriptLoader, use: "eliminate" | "trim" = "eliminate"): string | undefined {
  try {
    return transpiler(loader, use).transformSync(code)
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
 * does not parse. An import of a name in `used` stays.
 */
export function withoutEntries(
  code: string,
  loader: ScriptLoader,
  used?: ReadonlySet<string>,
): WithoutEntries | undefined {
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
      return { code: withoutImports(declared, identifiers(statement).difference(used ?? new Set()), loader), read }
    }
  return undefined
}

/** The module without the imports nothing uses, each import on one line: Bun keeps the lines a clause was written on. */
const printed = (code: string, loader: ScriptLoader): string | undefined =>
  eliminated(code, loader, "trim")?.replace(/^import\b[^"']*/gm, (clause) => clause.replace(/\s+/g, " "))

function withoutImports(code: string, names: ReadonlySet<string>, loader: ScriptLoader): string {
  const dropped = dropUnusedImports(code, names, loader.endsWith("x"), true)
  return printed(dropped, loader) === printed(code, loader) ? dropped : code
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

/** `code` with what its comments say blanked, their marks kept, as a line left blank may end a statement of MDX. A comment for a compiler (`@jsx …`, `#__PURE__`) stays with `directives`. */
export function withoutComments(code: string, directives = false): string {
  const masked = mask(code, { jsx: true, keepStrings: true })
  let result = ""
  let kept = 0
  for (let at = code.indexOf("/"); at !== -1; at = code.indexOf("/", at + 1)) {
    if (masked[at] !== " ") continue
    const line = code[at + 1] === "/"
    const close = code.indexOf(line ? "\n" : "*/", at + 2)
    const end = close === -1 ? code.length : close
    const text = code.slice(at + 2, end)
    if (!directives || !/^[*!]?\s*[@#]/.test(text)) {
      result += code.slice(kept, at + 2) + blank(text)
      kept = end
    }
    at = line ? end : end + 1
  }
  return result + code.slice(kept)
}

/** What stands for a statement taken out of an `.mdx` file: with no ESM in its place, the text around it would read differently. */
const NOTHING = "export {};"

const sameModule = (one: string, other: string): boolean => {
  const [a, b] = [one, other].map((code) =>
    eliminated(withoutComments(code), "tsx")
      ?.replace(/^export \{\};$/gm, "")
      .replace(/\n+/g, "\n")
      .trim(),
  )
  return a !== undefined && a === b
}

/**
 * The text of an `.mdx` file as written without its `entries`, each line in its place: for MDX to compile, and for a source map. MDX
 * puts the comments of a block of ESM at the top of its output, so those beside what is taken out go with it. Empty when that text cannot be made.
 */
export function mdxWithoutEntries(source: string): string {
  if (!/\bentries\b/.test(source)) return source
  try {
    const { lines, blocks } = mdxEsm(source)
    const text = (from: number, to: number) => lines.slice(from, to).join("\n")
    if (blocks.some(({ start, end, parsed }) => !parsed && /\bentries\b/.test(text(start, end)))) return ""
    const script = mdxScript(source)
    const prose = blocks.reduceRight((rest, { start, end }) => rest.toSpliced(start, end - start), lines)
    const left = withoutEntries(script, "tsx", identifiers(prose.join("\n")))
    if (!left || left.read) return ""
    if (left.code === script) return source
    const written = source.split("\n")
    const before = script.split("\n")
    const after = left.code.split("\n")
    for (const { start, end } of blocks) {
      const own = after.slice(start, end)
      const removed = own.map((line, index) => line !== before[start + index])
      if (!removed.includes(true)) continue
      const code = withoutComments(own.join("\n")).split("\n")
      const last = code.findLastIndex((line) => line.trim() !== "")
      const empty = own.map((_, index) => before[start + index]!.trim() === "")
      const below = [...removed]
      for (let at = below.length - 2; at >= 0; at--) if (empty[at]) below[at] = below[at + 1]!
      let above = false
      for (const [index, line] of code.entries()) {
        if (!empty[index]) above = removed[index]!
        const gap = line.trim() === "" && above && below[index] && index < last
        const indent = line.length - line.trimStart().length
        const opens = index === 0 && (indent > 0 || line === "")
        const end = written[start + index]!.endsWith("\r") ? "\r" : ""
        written[start + index] = (opens || gap ? NOTHING.padEnd(indent) + line.slice(indent) : line) + end
      }
    }
    const result = written.join("\n")
    return sameModule(mdxScript(result), left.code) ? result : ""
  } catch {
    return ""
  }
}

/**
 * A text a source map of an `.mdx` page holds, without its `entries`: the file itself, or what a compiler of the app made of it. Empty
 * when the text still writes the export and is neither.
 */
export function mdxMapSource(text: string): string {
  if (!/\bentries\b/.test(text)) return text
  try {
    const found = withoutEntries(text, "tsx")
    if (!found) return ""
    return found.code === text ? text : withoutComments(found.code, true)
  } catch {
    const left = mdxWithoutEntries(text)
    return left === text && text.search(START) !== -1 ? "" : left
  }
}

/** Whether `code` exports `entries`, or what Bun says of code it does not parse. */
export function exportsEntries(code: string, lang: ScriptLoader): boolean | { unparsed: string } {
  let unparsed: string | undefined
  for (const loader of new Set<ScriptLoader>([lang, "ts", "tsx"]))
    try {
      return exportsOf(code, loader).includes("entries")
    } catch (error) {
      unparsed ??= (error as Error).message
    }
  return { unparsed: unparsed! }
}

/** The array literal that opens at `open`, up to its bracket. */
function arrayAt(code: string, open: number): string | undefined {
  let depth = 0
  for (let at = open; at < code.length;) {
    const next = skipLiteral(code, at)
    if (next !== at) {
      at = next
      continue
    }
    if ("{[(".includes(code[at]!)) depth++
    else if ("}])".includes(code[at]!) && --depth === 0) return code.slice(open, at + 1)
    at++
  }
  return undefined
}

/** Whether an array literal of `code` has the value of `list`; `printed` gives one as plain JavaScript. */
function holdsValue(code: string, list: readonly unknown[], printed: (array: string) => string | undefined): boolean {
  const first = typeof list[0] === "object" && list[0] !== null && !Array.isArray(list[0]) ? "{" : undefined
  for (let at = code.indexOf("["); at !== -1; at = code.indexOf("[", at + 1)) {
    if (first && code[skip(code, at + 1)] !== first) continue
    const written = arrayAt(code, at)
    const array = written && printed(written)
    if (!array) continue
    const found = valueAt(`${array})`, 0, [], new Map(), { params: [], search: false })
    if (found.held === undefined && Bun.deepEquals(found.value, list)) return true
  }
  return false
}

/** Whether the script `code` holds an array of the value of `list`, however it is written: Bun prints both sides, so a comment, a type or a key set to `undefined` hides none. */
export const holdsList = (code: string, loader: ScriptLoader, list: readonly unknown[]): boolean =>
  list.length > 0 && holdsValue(eliminated(code, loader) ?? code, list, (array) => array)

const PRINTED = "export default "

/** An array of a template as Bun prints it. */
function printedArray(array: string): string | undefined {
  const code = eliminated(PRINTED + array, "ts")
  return code?.startsWith(PRINTED) ? code.slice(PRINTED.length).replace(/;\s*$/, "") : undefined
}

/** `holdsList` of a page file as written: of a `.vue` or `.svelte` file, with no `loader`, each script block and the markup. */
export function sourceHoldsList(source: string, loader: ScriptLoader | undefined, list: readonly unknown[]): boolean {
  if (loader) return holdsList(source, loader, list)
  if (!list.length) return false
  let markup = ""
  let at = 0
  for (const { start, end, lang } of scriptBlocks(source)) {
    if (holdsList(source.slice(start, end), lang, list)) return true
    markup += source.slice(at, start)
    at = end
  }
  return holdsValue((markup + source.slice(at)).replace(/<!--[\s\S]*?-->/g, ""), list, printedArray)
}
