import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { basename, dirname, join, posix, relative } from "node:path"
import { jsxOf, mask } from "../packages/hamur/src/build/source-scan.ts"
import { PACKAGE_BLOCKS } from "../packages/hamur/src/shared/diagnostics/blocks.ts"
import { lineOf, packageDirs, sourceFiles } from "./lib/source.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

export const TABLE_DIR = "packages/hamur/src/shared/diagnostics"
/** Files of the table's folder that hold no rows: the join, the row type and the blocks of the packages. */
const NO_ROWS = new Set(["index", "row", "blocks"])
const FORMATTER = "packages/hamur/src/shared/diagnostic-link.ts"
/** Builds its error from a parameter; the code is read at each call of `requireApp` instead. */
const REQUIRE_APP = "packages/hamur/src/adapter/require-app.ts"
/** Pages that replace the one the docs site writes from a row at `/errors/<code>`. */
export const PAGES = "apps/web/content/errors"

/** Files whose plain errors in `src/config/`, `src/scan/` or `src/cli/` wait for a code; empty. */
export const PENDING: string[] = []

interface Block {
  package: string
  /** The area of `hamur`, whose rows are in the file of that name in the table's folder, or the package's directory. */
  file: string
  from: number
  to: number
}

const CORE_AREAS: Array<[string, number, number]> = [
  ["config", 1, 999],
  ["build", 1001, 1999],
  ["server", 2001, 2999],
  ["client", 3001, 3999],
]

/** A block's numbers run from `from` with no gap. */
export const BLOCKS: Block[] = [
  ...CORE_AREAS.map(([file, from, to]) => ({ package: "hamur", file, from, to })),
  ...Object.entries(PACKAGE_BLOCKS).map(([name, from]) => ({ package: name, file: name, from, to: from + 99 })),
]

export const packageTable = (dir: string): string => `packages/${dir}/src/diagnostics.ts`
const packageTexts = (dir: string): string => `packages/${dir}/src/diagnostics`
const range = (block: Block): string => `${digits(block.from)} – ${digits(block.to)}`
const tableOf = (block: Block): string =>
  block.package === "hamur" ? `${TABLE_DIR}/${block.file}.ts` : packageTable(block.package)

const CODED_CLASSES = [
  "DiagnosticError",
  "ContentError",
  "ConfigError",
  "ScanError",
  "CliError",
  "PresetError",
  "EnvError",
  "DoorImportError",
]
const FORM = /^HAMUR_[EW]\d{4}$/
const LITERAL = /(["'`])(HAMUR_[EW]\d*)\1/g
const NEW_CODED = new RegExp(`(?<![\\w$.])new\\s+(${CODED_CLASSES.join("|")})\\s*\\(`, "g")
const REQUIRE_APP_CALL = /(?<![\w$.])(?<!function\s)requireApp\s*\(/g
const REQUIRE_APP_CODE =
  /^\s*(?:(["'`])[^"'`]*\1|[\w$]+)\s*,\s*(?:(["'`])(HAMUR_[^"'`\s]*)\2|(HAMUR_[EW]\d{4})(?![\w$]))/
const DIAGNOSTIC_CALL = /(?<![\w$.])diagnostic\s*\(/g
const FIRST_LITERAL = /^\s*(["'`])(HAMUR_[^"'`\s]*)\1/
/** A code's text constant, which a run-time file imports from its block file. */
const CONSTANT = /(?<![\w$.])HAMUR_[EW]\d{4}(?![\w$])/g
const FIRST_CONSTANT = /^\s*(HAMUR_[EW]\d{4})(?![\w$])/
/** A second argument that passes values, or a text the table's `diagnostic(code, values)` filled in. */
const VALUES_OR_FILLED = /^\s*,\s*(?:\{|diagnostic\s*\()/
/** `diagnostic(code, { … })` builds a text from the row, for an error as well as a warning. */
const VALUES_ARGUMENT = /^\s*,\s*\{/
/** A second argument written as a string, or joined from strings with `+`. */
const TEXT_ARGUMENT = /^\s*,\s*(?:["'`]|[^,(){}]*(?:["'`]\s*\+|\+\s*["'`]))/
/** Where a row's `{name}` or a template's `${…}` stands. */
const HOLE = "\u0000"
const PLAIN_ERROR = /(?<![\w$.])throw\s+new\s+Error\s*\(/g
const PLAIN_ERROR_DIRS = ["config/", "scan/", "cli/"]
const PLAIN_THROW = /(?<![\w$.])throw\s+new\s+(Error|TypeError|RangeError)\s*\(/g
const COMPONENT_OR_SOURCE = /\.(?:[cm]?[jt]s|[jt]sx|svelte|vue)$/
const TEST_FILE = /(?:\.test|(?:^|\/)test-helpers)\.[cm]?[jt]sx?$/

export interface Row {
  code: string
  file: string
  package: string
  line: number
  title?: string
  message?: string
  /** Whether a source file imports the row's text from a module of its own. */
  constant?: true
  cause?: string
  fix?: string
  retired: boolean
  usage: boolean
}

interface Use {
  code: string
  file: string
  line: number
  packageName: string
}

const BLOCK_START = /^(?:#{1,6}(?:\s|$)|[-*+]\s|\d+[.)]\s|```|~~~)/
/** A cause or a fix is one line of inline Markdown. */
const isLine = (text: string | undefined): boolean =>
  text !== undefined && text.trim() !== "" && !/[\r\n]/.test(text) && !BLOCK_START.test(text.trimStart())
const bare = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
const numberOf = (code: string) => Number(code.slice("HAMUR_E".length))
export const blockOf = (number: number) => BLOCKS.find((block) => number >= block.from && number <= block.to)
const shownCode = (letter: string, number: number) => `HAMUR_${letter}${String(number).padStart(4, "0")}`
export const digits = (number: number) => String(number).padStart(4, "0")

/** `message` with each `{name}` written as {@link HOLE} and `{{` and `}}` as one brace: the text a site's literal would hold. */
const template = (message: string): string =>
  message.replace(/\{\{|\}\}|\{\w+\}/g, (match) => (match.length === 2 ? match[0]! : HOLE))

/**
 * The rows of every table: the block files of `hamur`'s folder in the order of the files, then the table of each package;
 * the files of the folder that are no block, and what is wrong with a row's message.
 */
export function readRows(root: string): { rows: Row[]; strays: string[]; problems: Violation[] } {
  const dir = join(root, TABLE_DIR)
  const names = existsSync(dir)
    ? readdirSync(dir)
        .filter((name) => name.endsWith(".ts"))
        .map((name) => name.slice(0, -3))
        .sort()
    : []
  const rows: Row[] = []
  const strays: string[] = []
  const problems: Violation[] = []
  for (const name of names) {
    if (NO_ROWS.has(name)) continue
    const file = `${TABLE_DIR}/${name}.ts`
    if (!CORE_AREAS.some(([area]) => area === name)) strays.push(file)
    else rows.push(...readTable(readFileSync(join(root, file), "utf8"), file, "hamur", problems))
  }
  for (const name of Object.keys(PACKAGE_BLOCKS)) {
    const file = packageTable(name)
    if (existsSync(join(root, file)))
      rows.push(...readTable(readFileSync(join(root, file), "utf8"), file, name, problems))
  }
  return { rows, strays, problems }
}

/** A string field of a row, read where `blank` (strings blanked) shows it, so a word inside another field's text never matches. */
function field(kept: string, blank: string, name: string): string | undefined {
  const at = new RegExp(`(?:^|[\\s,{])${name}\\s*:\\s*["']`).exec(blank)
  if (!at) return undefined
  const rest = kept.slice(at.index + at[0].length - 1)
  if (rest.startsWith('"')) {
    const literal = /^"(?:[^"\\\n]|\\.)*"/.exec(rest)
    return literal ? (JSON.parse(literal[0]) as string) : undefined
  }
  const literal = /^'((?:[^'\\\n]|\\.)*)'/.exec(rest)
  return literal
    ? (JSON.parse(
        `"${literal[1]!.replace(/\\(.)|"/g, (match, escaped) => (escaped === undefined ? '\\"' : escaped === "'" ? "'" : match))}"`,
      ) as string)
    : undefined
}

function readTable(text: string, file: string, owner: string, problems: Violation[] = []): Row[] {
  const kept = mask(text, { jsx: false, keepStrings: true })
  const blank = mask(text, { jsx: false })
  const open = /\bDIAGNOSTICS\s*=\s*\{/.exec(blank)
  if (!open) return []
  const rows: Row[] = []
  const start = open.index + open[0].length
  const end = blank.indexOf("} as const", start)
  let entry = start
  let depth = 0
  let body = 0
  for (let at = start; at < end; at++) {
    const char = blank[at]
    if (char === "," && depth === 0) entry = at + 1
    else if (char === "{" && depth++ === 0) body = at + 1
    else if (char === "}" && --depth === 0) {
      const key = /^\s*(["']?)(HAMUR_\w*)\1\s*:\s*\{$/.exec(kept.slice(entry, body))
      if (!key) continue
      const fields = [kept.slice(body, at), blank.slice(body, at)] as const
      const code = key[2]!
      const line = lineOf(kept, entry + key[0].indexOf(code))
      const named = /(?:^|[\s,{])message\s*:\s*([\w$]+)/.exec(fields[1])?.[1]
      if (named !== undefined)
        problems.push({ file, line, detail: `"${code}" has message: ${named}; a row's message is a string` })
      rows.push({
        code,
        file,
        package: owner,
        line,
        title: field(...fields, "title"),
        message: field(...fields, "message"),
        cause: field(...fields, "cause"),
        fix: field(...fields, "fix"),
        retired: /\bretired\s*:\s*true\b/.test(fields[1]),
        usage: /\busage\s*:\s*true\b/.test(fields[1]),
      })
    }
  }
  return rows
}

const PLAIN_DIR = "scripts/plain-errors"

/** The list file of the package a source path belongs to. */
export function plainFile(path: string): string {
  return `${PLAIN_DIR}/${path.split("/")[1] ?? path}.json`
}
export const REASONS = ["fault", "protocol", "rethrow"] as const
export type PlainReason = (typeof REASONS)[number]
export type PlainList = Record<string, Array<{ message: string; reason: PlainReason }>>

export interface PlainThrow {
  file: string
  line: number
  class: string
  message: string
}

/** The first argument of the call whose `(` is at `open`, as written, with a lone string literal unquoted. */
function firstArgument(kept: string, blank: string, open: number): string {
  let depth = 0
  let end = open + 1
  for (; end < blank.length; end++) {
    const char = blank[end]
    if (char === "(" || char === "[" || char === "{") depth++
    else if (char === ")" || char === "]" || char === "}") {
      if (depth-- === 0) break
    } else if (char === "," && depth === 0) break
  }
  const text = kept
    .slice(open + 1, end)
    .replace(/\s+/g, " ")
    .trim()
  const lone = /^(["'`])((?:(?!\1).)*)\1$/.exec(text)
  return lone && !(lone[1] === "`" && lone[2]!.includes("${")) ? lone[2]! : text
}

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", 0: "\0" }
const unescape = (raw: string): string =>
  raw.replace(
    /\\(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|\r?\n|([\s\S]))/g,
    (_, braced, u, x, char) =>
      braced || u || x
        ? String.fromCodePoint(parseInt(braced ?? u ?? x, 16))
        : char === undefined
          ? ""
          : (ESCAPES[char] ?? char),
  )

/**
 * Every string and template literal of a file, its text unescaped and each `${…}` written as {@link HOLE}. `blank` (strings
 * blanked) shows where each starts and ends, since only real quotes are left in it.
 */
function stringLiterals(kept: string, blank: string): Array<{ at: number; text: string }> {
  const found: Array<{ at: number; text: string }> = []
  const literal = (at: number): number => {
    const quote = blank[at]!
    if (quote !== "`") {
      const end = blank.indexOf(quote, at + 1)
      const close = end === -1 ? blank.length : end
      found.push({ at, text: unescape(kept.slice(at + 1, close)) })
      return close + 1
    }
    const parts: string[] = []
    let from = at + 1
    let i = from
    while (i < blank.length && blank[i] !== "`") {
      if (blank[i] === "$" && blank[i + 1] === "{") {
        parts.push(unescape(kept.slice(from, i)))
        i = expression(i + 2)
        from = i + 1
      }
      i++
    }
    parts.push(unescape(kept.slice(from, i)))
    found.push({ at, text: parts.join(HOLE) })
    return i + 1
  }
  const expression = (start: number): number => {
    let depth = 0
    let i = start
    while (i < blank.length) {
      const char = blank[i]
      if (char === '"' || char === "'" || char === "`") {
        i = literal(i)
        continue
      }
      if (char === "{") depth++
      else if (char === "}" && depth-- === 0) return i
      i++
    }
    return i
  }
  for (let i = 0; i < blank.length;) {
    const char = blank[i]
    i = char === '"' || char === "'" || char === "`" ? literal(i) : i + 1
  }
  return found
}

export function plainThrows(root: string): PlainThrow[] {
  const found: PlainThrow[] = []
  for (const dir of packageDirs(root)) {
    for (const file of sourceFiles(join(dir, "src"), COMPONENT_OR_SOURCE)) {
      const path = relative(root, file).split("\\").join("/")
      if (TEST_FILE.test(path)) continue
      const text = readFileSync(file, "utf8")
      // A component file is read whole, and as JSX its markup would hide the script.
      const jsx = !/\.(?:svelte|vue)$/.test(file) && jsxOf(file)
      const kept = mask(text, { jsx, keepStrings: true })
      const blank = mask(text, { jsx })
      for (const match of blank.matchAll(PLAIN_THROW))
        found.push({
          file: path,
          line: lineOf(kept, match.index!),
          class: match[1]!,
          message: firstArgument(kept, blank, match.index! + match[0].length - 1),
        })
    }
  }
  return found
}

export function readPlainList(root: string): PlainList {
  const dir = join(root, PLAIN_DIR)
  const list: PlainList = {}
  if (!existsSync(dir)) return list
  for (const name of readdirSync(dir).sort())
    if (name.endsWith(".json")) Object.assign(list, JSON.parse(readFileSync(join(dir, name), "utf8")) as PlainList)
  return list
}

export function checkPlainErrors(root: string, list: PlainList = readPlainList(root)): Violation[] {
  const violations: Violation[] = []
  const add = (file: string, line: number, detail: string) => violations.push({ file, line, detail })
  const unused = new Map<string, Map<string, number>>()
  for (const [file, entries] of Object.entries(list)) {
    const counts = new Map<string, number>()
    for (const entry of entries) {
      if (!REASONS.includes(entry.reason))
        add(plainFile(file), 1, `${file}: "${entry.message}" has reason "${entry.reason}"; use ${REASONS.join(", ")}`)
      counts.set(entry.message, (counts.get(entry.message) ?? 0) + 1)
    }
    unused.set(file, counts)
  }
  for (const found of plainThrows(root)) {
    const counts = unused.get(found.file)
    const left = counts?.get(found.message) ?? 0
    if (left > 0) counts!.set(found.message, left - 1)
    else
      add(
        found.file,
        found.line,
        `a plain ${found.class}: throw a coded error, or list it in ${plainFile(found.file)} with its reason`,
      )
  }
  for (const [file, counts] of unused)
    for (const [message, left] of counts)
      for (let i = 0; i < left; i++) add(file, 1, `"${message}" is listed but not thrown`)
  return violations
}

/** Counts of the listed plain errors by package and reason, as lines of text. */
export function plainCounts(list: PlainList): string[] {
  const table = new Map<string, Record<string, number>>()
  for (const [file, entries] of Object.entries(list)) {
    const name = file.split("/")[1] ?? file
    const row = table.get(name) ?? {}
    for (const entry of entries) row[entry.reason] = (row[entry.reason] ?? 0) + 1
    table.set(name, row)
  }
  return [...table.entries()].sort().map(([name, row]) => {
    const total = Object.values(row).reduce((sum, n) => sum + n, 0)
    return `${name}: ${total} (${REASONS.filter((r) => row[r])
      .map((r) => `${r} ${row[r]}`)
      .join(", ")})`
  })
}

const TEXT_IMPORT = /\bfrom\s*(["'])\.\.?\/(?:[^"'\n]*\/)?diagnostics\/([\w-]+)\/(HAMUR_[EW]\d{4})(?:\.ts)?\1/g
const OWN_TEXT_IMPORT = /\bfrom\s*(["'])(\.\.?\/(?:[^"'\n]*\/)?diagnostics\/(HAMUR_[EW]\d{4})(?:\.ts)?)\1/g
const SPECIFIER = /\b(?:from|import)\s*\(?\s*(["'])([^"'\n]+)\1/g
const BLOCK_IMPORT =
  /\bimport\s*(?:type\s+)?\{([^}]*)\}\s*from\s*(["'])[^"'\n]*\/diagnostics\/texts\/([\w-]+)(?:\.ts)?\2/g
const TEXT_FILE = /^HAMUR_[EW]\d{4}\.ts$/
const WRITE_HINT = "bun scripts/check-diagnostics.ts --write"
const FORMAT_WIDTH = 120
/** The one folder whose files are only ever in a server bundle, so each reads its codes from one module of the block. */
const SERVER_DIR = "packages/hamur/src/server/"
const TEXTS_DIR = `${TABLE_DIR}/texts`

interface TextImport {
  code: string
  block: string
  file: string
  line: number
  /** Imported from the block's module `texts/<block>` rather than the module of its own. */
  grouped: boolean
  own?: true
}

/** Every import of a code's text by a source file: in `hamur` from its module `<table folder>/<block>/<code>` or the block's `texts/<block>`, in a package from its own `src/diagnostics/<code>`. */
function textImports(root: string): TextImport[] {
  const found: TextImport[] = []
  for (const dir of packageDirs(root)) {
    const name = basename(dir)
    const own = name !== "hamur"
    for (const file of sourceFiles(join(dir, "src"))) {
      const text = readFileSync(file, "utf8")
      if (!text.includes("diagnostics/")) continue
      const path = relative(root, file).split("\\").join("/")
      if (own) {
        for (const match of text.matchAll(OWN_TEXT_IMPORT))
          if (resolved(path, match[2]!) === `${packageTexts(name)}/${match[3]}`)
            found.push({
              code: match[3]!,
              block: name,
              file: path,
              line: lineOf(text, match.index!),
              grouped: false,
              own: true,
            })
        continue
      }
      for (const match of text.matchAll(TEXT_IMPORT))
        found.push({
          code: match[3]!,
          block: match[2]!,
          file: path,
          line: lineOf(text, match.index!),
          grouped: false,
        })
      for (const match of text.matchAll(BLOCK_IMPORT))
        for (const name of match[1]!.split(",").map((part) => part.trim().split(/\s+/)[0]!))
          if (/^HAMUR_[EW]\d{4}$/.test(name))
            found.push({ code: name, block: match[3]!, file: path, line: lineOf(text, match.index!), grouped: true })
    }
  }
  return found
}

const resolved = (from: string, specifier: string): string =>
  posix.join(posix.dirname(from), specifier).replace(/\.[cm]?[jt]s$/, "")

/** A string literal as the formatter writes it: double quotes, single ones when that escapes fewer. */
function literal(text: string): string {
  const doubles = text.split('"').length - 1
  const singles = text.split("'").length - 1
  const quote = doubles > singles ? "'" : '"'
  const body = text.replace(/[\\\n\r\t"'\u0000-\u001f]/g, (char) =>
    char === quote || char === "\\"
      ? `\\${char}`
      : char === "\n"
        ? "\\n"
        : char === "\r"
          ? "\\r"
          : char === "\t"
            ? "\\t"
            : char === '"' || char === "'"
              ? char
              : `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )
  return `${quote}${body}${quote}`
}

/** The module of a code's text, as the formatter leaves it: what a bundle imports so that it carries the codes it writes and none of the table. */
export function textModule(code: string, message: string): string {
  const text = literal(message)
  const line = `  message: ${text},`
  return `export const ${code} = {\n  code: "${code}",\n${line.length > FORMAT_WIDTH ? `  message:\n    ${text},` : line}\n} as const\n`
}

const importTable = (use: TextImport): string => (use.own ? packageTable(use.block) : `${TABLE_DIR}/${use.block}.ts`)
const importPath = (use: TextImport): string =>
  use.grouped
    ? `${TEXTS_DIR}/${use.block}.ts`
    : use.own
      ? `${packageTexts(use.block)}/${use.code}.ts`
      : `${TABLE_DIR}/${use.block}/${use.code}.ts`

type RowsByCode = ReadonlyMap<string, Row>

function rowsByCode(rows: readonly Row[]): Map<string, Row> {
  const byCode = new Map<string, Row>()
  for (const row of rows) if (!byCode.has(row.code)) byCode.set(row.code, row)
  return byCode
}

/** The text modules the sources import, by path, written from the rows: one for each code, and one for each block a file of `src/server` imports from. */
function textModules(rows: RowsByCode, imports: readonly TextImport[]): Map<string, string> {
  const modules = new Map<string, string>()
  const grouped = new Map<string, Set<string>>()
  for (const use of imports) {
    const row = rows.get(use.code)
    if (row?.message === undefined || row.file !== importTable(use)) continue
    if (use.grouped) grouped.set(use.block, (grouped.get(use.block) ?? new Set()).add(use.code))
    else modules.set(importPath(use), textModule(use.code, row.message))
  }
  for (const [block, codes] of grouped)
    modules.set(
      `${TEXTS_DIR}/${block}.ts`,
      [...codes]
        .sort()
        .map((code) => textModule(code, rows.get(code)!.message!))
        .join("\n"),
    )
  return modules
}

/** The text modules on disk, by path. */
function textFiles(root: string): string[] {
  const dir = join(root, TABLE_DIR)
  const own = Object.keys(PACKAGE_BLOCKS).flatMap((name) => {
    const folder = join(root, packageTexts(name))
    return existsSync(folder)
      ? readdirSync(folder)
          .filter((file) => TEXT_FILE.test(file))
          .map((file) => `${packageTexts(name)}/${file}`)
      : []
  })
  if (!existsSync(dir)) return own.sort()
  return [
    ...readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((entry) =>
        readdirSync(join(dir, entry.name))
          .filter((name) => (entry.name === "texts" ? name.endsWith(".ts") : TEXT_FILE.test(name)))
          .map((name) => `${TABLE_DIR}/${entry.name}/${name}`),
      ),
    ...own,
  ].sort()
}

function checkTextModules(
  root: string,
  rows: RowsByCode,
  imports: readonly TextImport[],
  add: (file: string, line: number, detail: string) => void,
): void {
  const expected = textModules(rows, imports)
  for (const use of imports) {
    const row = rows.get(use.code)
    const library = !TEST_FILE.test(use.file)
    const server = use.file.startsWith(SERVER_DIR)
    if (library && use.grouped && !server)
      add(
        use.file,
        use.line,
        `${use.code} is imported from texts/${use.block}, which only a file of src/server imports`,
      )
    else if (library && !use.grouped && server)
      add(
        use.file,
        use.line,
        `${use.code} is imported from its own module; a file of src/server imports texts/${use.block}`,
      )
    if (!row) continue
    if (row.file !== importTable(use))
      add(use.file, use.line, `${use.code} is imported from ${use.block}, but its row is in ${row.file}`)
    else if (row.message === undefined) add(use.file, use.line, `${use.code} is imported, but its row has no message`)
  }
  const reported = new Set<string>()
  for (const path of imports.map(importPath)) {
    const text = expected.get(path)
    if (text === undefined || reported.has(path)) continue
    reported.add(path)
    const current = existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : undefined
    if (current === undefined) add(path, 1, `is missing; run ${WRITE_HINT}`)
    else if (current !== text) add(path, 1, `differs from the message of its row; run ${WRITE_HINT}`)
  }
  for (const path of textFiles(root))
    if (!expected.has(path)) add(path, 1, `is imported by no file, or its row has no message; run ${WRITE_HINT}`)
}

/** Writes the text modules the sources import and removes the ones no source imports; the paths it changed. */
export function writeTextModules(root: string): string[] {
  const expected = textModules(rowsByCode(readRows(root).rows), textImports(root))
  const changed: string[] = []
  for (const [path, text] of expected) {
    if (existsSync(join(root, path)) && readFileSync(join(root, path), "utf8") === text) continue
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
    changed.push(path)
  }
  for (const path of textFiles(root))
    if (!expected.has(path)) {
      rmSync(join(root, path))
      changed.push(path)
    }
  return changed
}

export function checkDiagnostics(root: string, pending: readonly string[] = PENDING, pages = true): Violation[] {
  const violations: Violation[] = []
  const add = (file: string, line: number, detail: string) => violations.push({ file, line, detail })
  const { rows, strays, problems } = readRows(root)
  for (const stray of strays) add(stray, 1, "is no block of BLOCKS; name the file after its block")
  violations.push(...problems)
  const byCode = rowsByCode(rows)
  for (const row of rows) {
    const first = byCode.get(row.code)!
    if (first !== row) add(row.file, row.line, `${row.code} is also defined in ${first.file}:${first.line}`)
  }
  const imports = textImports(root)
  for (const use of imports) {
    const row = byCode.get(use.code)
    if (row) row.constant = true
  }
  const ownerOf = (code: string): string => {
    const number = Number(code.slice("HAMUR_E".length))
    return Object.entries(PACKAGE_BLOCKS).find(([, from]) => number >= from && number < from + 100)?.[0] ?? "hamur"
  }
  const texts = new Map<string, string[]>()
  for (const row of rows) {
    if (row.message === undefined) continue
    if (template(row.message) === HOLE) {
      add(row.file, row.line, `"${row.code}" has a message that is one placeholder; write the message`)
      continue
    }
    texts.set(template(row.message), [...(texts.get(template(row.message)) ?? []), row.code])
  }
  const textFor = (path: string, line: number, code: string | undefined, rest: string) => {
    const row = code === undefined ? undefined : byCode.get(code)
    if (!row) return
    const text =
      row.constant !== undefined ? !VALUES_OR_FILLED.test(rest) : row.message !== undefined && TEXT_ARGUMENT.test(rest)
    if (text) add(path, line, `${code} has its message in ${row.file}; pass its values, not a text`)
  }
  const uses: Use[] = []
  const seenPending = new Set<string>()
  const asCode = (path: string, line: number, code: string) =>
    add(path, line, `writes "${code}" as a code; import ${code} from src/diagnostics/${code}.ts and pass it`)

  for (const dir of packageDirs(root)) {
    const packageName = basename(dir)
    const strict = packageName !== "hamur"
    for (const file of sourceFiles(join(dir, "src"))) {
      const path = relative(root, file).split("\\").join("/")
      if (
        TEST_FILE.test(path) ||
        path.startsWith(`${TABLE_DIR}/`) ||
        path === FORMATTER ||
        path === packageTable(packageName) ||
        path.startsWith(`${packageTexts(packageName)}/`)
      )
        continue
      const source = readFileSync(file, "utf8")
      const masked = mask(source, { jsx: jsxOf(file), keepStrings: true })
      const blank = mask(source, { jsx: jsxOf(file) })
      for (const match of strict ? masked.matchAll(SPECIFIER) : []) {
        const specifier = match[2]!
        const line = lineOf(masked, match.index!)
        if (specifier === "hamur/diagnostics" || specifier.startsWith("hamur/diagnostics/")) {
          const code = /(HAMUR_[EW]\d{4})$/.exec(specifier)?.[1] ?? "<code>"
          add(path, line, `imports ${specifier}; a package imports its own src/diagnostics/${code}.ts`)
        } else if (
          specifier === `@hamur/${packageName}/diagnostics` ||
          (specifier.startsWith(".") && resolved(path, specifier) === packageTable(packageName).slice(0, -".ts".length))
        )
          add(
            path,
            line,
            `imports src/diagnostics.ts, the table of @hamur/${packageName}; import the module of the code, src/diagnostics/<code>.ts`,
          )
      }
      for (const literal of stringLiterals(masked, blank)) {
        const code = texts.get(literal.text)?.find((candidate) => ownerOf(candidate) === packageName)
        if (code)
          add(path, lineOf(masked, literal.at), `repeats the text of ${code}; call diagnostic("${code}", { … })`)
      }
      for (const match of masked.matchAll(LITERAL)) {
        const code = match[2]!
        const line = lineOf(masked, match.index!)
        if (!FORM.test(code)) add(path, line, `"${code}" is not HAMUR_E or HAMUR_W and four digits`)
        else uses.push({ code, file: path, line, packageName })
      }
      for (const match of blank.matchAll(CONSTANT))
        uses.push({ code: match[0], file: path, line: lineOf(masked, match.index!), packageName })
      for (const match of path === REQUIRE_APP ? [] : masked.matchAll(NEW_CODED)) {
        const line = lineOf(masked, match.index!)
        const rest = masked.slice(match.index! + match[0].length)
        const first = FIRST_LITERAL.exec(rest)
        const constant = FIRST_CONSTANT.exec(rest)
        const code = first?.[2] ?? constant?.[1]
        if (first && strict) asCode(path, line, first[2]!)
        if (!code)
          add(path, line, `new ${match[1]}() needs a code literal as its first argument, so this check can read it`)
        else if (code.startsWith("HAMUR_W"))
          add(path, line, `"${code}" is a warning code; an error takes a HAMUR_E code`)
        else if (first) textFor(path, line, code, rest.slice(first[0].length))
      }
      for (const match of masked.matchAll(REQUIRE_APP_CALL)) {
        const line = lineOf(masked, match.index!)
        const argument = REQUIRE_APP_CODE.exec(masked.slice(match.index! + match[0].length))
        const code = argument?.[3] ?? argument?.[4]
        if (argument?.[3] && strict) asCode(path, line, argument[3])
        if (!code)
          add(path, line, "requireApp() needs a code literal as its second argument, so this check can read it")
        else if (code.startsWith("HAMUR_W"))
          add(path, line, `"${code}" is a warning code; an error takes a HAMUR_E code`)
        else if (argument?.[3]) textFor(path, line, code, "")
      }
      for (const match of masked.matchAll(DIAGNOSTIC_CALL)) {
        const line = lineOf(masked, match.index!)
        const rest = masked.slice(match.index! + match[0].length)
        const first = FIRST_LITERAL.exec(rest)
        const constant = FIRST_CONSTANT.exec(rest)?.[1]
        if (first && strict) asCode(path, line, first[2]!)
        if (constant?.startsWith("HAMUR_E"))
          add(
            path,
            line,
            `diagnostic(${constant}, …) writes a warning; give it a HAMUR_W code, or throw new DiagnosticError(${constant}, { … })`,
          )
        else if (constant) continue
        else if (!first)
          add(path, line, "diagnostic() needs a code literal as its first argument, so this check can read it")
        else if (first[2]!.startsWith("HAMUR_E") && !VALUES_ARGUMENT.test(rest.slice(first[0].length)))
          add(
            path,
            line,
            `diagnostic("${first[2]}", …) writes a warning; give it a HAMUR_W code, or throw a DiagnosticError`,
          )
        else textFor(path, line, first[2], rest.slice(first[0].length))
      }
      if (packageName !== "hamur") continue
      const name = path.slice("packages/hamur/src/".length)
      if (!PLAIN_ERROR_DIRS.some((entry) => name.startsWith(entry))) continue
      const plain = [...masked.matchAll(PLAIN_ERROR)]
      if (pending.includes(name)) {
        if (plain.length) seenPending.add(name)
        continue
      }
      for (const match of plain)
        add(
          path,
          lineOf(masked, match.index!),
          `a plain Error in src/${name.slice(0, name.indexOf("/"))}/; throw ${name.startsWith("cli/") ? "CliError" : name.startsWith("scan/") ? "ScanError" : "ConfigError"} with a code`,
        )
    }
  }

  for (const use of uses) {
    const row = byCode.get(use.code)
    const number = numberOf(use.code)
    const block = blockOf(number)
    if (!row) {
      const table = block && block.package !== "hamur" ? packageTable(block.package) : `${TABLE_DIR}/`
      add(use.file, use.line, `"${use.code}" is not in ${table}`)
      continue
    }
    if (row.retired) add(use.file, use.line, `"${use.code}" is retired; give this message a new code`)
    const own = BLOCKS.filter((entry) => entry.package === use.packageName)
    if (own.some((entry) => number >= entry.from && number <= entry.to)) continue
    if (use.packageName !== "hamur" && block && block.package !== "hamur")
      add(
        use.file,
        use.line,
        `${use.code} is a code of @hamur/${block.package} (${range(block)}); a package writes the codes of its own block`,
      )
    else {
      const numbers = own.length
        ? `${shownCode("E", own[0]!.from).slice(7)} – ${shownCode("E", own.at(-1)!.to).slice(7)}`
        : "none"
      add(use.file, use.line, `"${use.code}" is outside the numbers of ${use.packageName} (${numbers})`)
    }
  }

  for (const name of Object.keys(PACKAGE_BLOCKS)) {
    if (existsSync(join(root, packageTable(name)))) continue
    const written = uses.find((use) => use.packageName === name)
    if (written) add(`packages/${name}`, 0, `@hamur/${name} writes ${written.code} and has no src/diagnostics.ts`)
  }
  const titles = new Map<string, Row>()
  const lastInBlock = new Map<Block, Row>()
  let previousNumber = 0
  let previousFile = ""
  for (const row of rows) {
    if (row.file !== previousFile) previousNumber = 0
    previousFile = row.file
    if (!FORM.test(row.code)) {
      add(row.file, row.line, `"${row.code}" is not HAMUR_E or HAMUR_W and four digits`)
      continue
    }
    if (row.title !== undefined) {
      const key = row.title.trim().toLowerCase()
      const other = titles.get(key)
      if (other)
        add(
          row.file,
          row.line,
          `"${row.code}" has the same title as "${other.code}" (line ${other.line}); one problem has one code`,
        )
      else titles.set(key, row)
    }
    if (row.usage && row.code.startsWith("HAMUR_W"))
      add(row.file, row.line, `"${row.code}" is a warning; usage is for errors`)
    if (row.message !== undefined && /[{}]/.test(row.message.replace(/\{\{|\}\}|\{\w+\}/g, "")))
      add(
        row.file,
        row.line,
        `"${row.code}" has a "{" or "}" in its message outside a {name} placeholder; write a literal one as {{ or }}`,
      )
    if (!isLine(row.cause)) add(row.file, row.line, `"${row.code}" has no cause`)
    if (!isLine(row.fix)) add(row.file, row.line, `"${row.code}" has no fix`)
    if (row.fix !== undefined && row.cause !== undefined && bare(row.fix) === bare(row.cause))
      add(row.file, row.line, `"${row.code}" has a fix that repeats its cause`)
    if (row.cause !== undefined && row.title !== undefined && bare(row.cause) === bare(row.title))
      add(row.file, row.line, `"${row.code}" has a cause that repeats its title`)
    const number = numberOf(row.code)
    const block = blockOf(number)
    if (!block) {
      add(row.file, row.line, `"${row.code}" is in no block of BLOCKS`)
      continue
    }
    if (row.file !== tableOf(block)) {
      const own = BLOCKS.find((entry) => row.file === tableOf(entry))!
      add(row.file, row.line, `${row.code} is outside ${range(own)}`)
      continue
    }
    const previous = lastInBlock.get(block)
    const expected = previous ? numberOf(previous.code) + 1 : block.from
    if (number !== expected || number < previousNumber) {
      const after = previous ? `the next code after "${previous.code}" is` : "its first code is"
      add(
        row.file,
        row.line,
        `"${row.code}" breaks the order of its block; ${after} ${shownCode(row.code[6]!, expected)}`,
      )
    }
    lastInBlock.set(block, row)
    previousNumber = Math.max(previousNumber, number)
    if (!row.retired && !uses.some((use) => use.code === row.code))
      add(row.file, row.line, `"${row.code}" is used nowhere; set retired: true`)
  }

  checkTextModules(root, byCode, imports, add)

  if (pages) {
    const pageDir = join(root, PAGES)
    const written = new Set(
      existsSync(pageDir)
        ? readdirSync(pageDir)
            .filter((name) => name.endsWith(".md"))
            .map((name) => name.slice(0, -".md".length))
        : [],
    )
    for (const name of [...written].sort()) {
      const page = `${PAGES}/${name}.md`
      if (!byCode.has(name)) add(page, 1, `${page} has no row in ${TABLE_DIR}/`)
      if (readFileSync(join(pageDir, `${name}.md`), "utf8").startsWith("# "))
        add(page, 1, `${page} starts with its own heading; the heading is generated from the title`)
    }
  }

  for (const name of pending) {
    if (seenPending.has(name)) continue
    const file = `packages/hamur/src/${name}`
    const detail = existsSync(join(root, file))
      ? "has no plain Error left; remove it from PENDING in scripts/check-diagnostics.ts"
      : "does not exist; remove it from PENDING in scripts/check-diagnostics.ts"
    add(file, 1, detail)
  }
  return violations
}

if (import.meta.main) {
  if (process.argv.includes("--plain")) {
    const list = readPlainList(process.cwd())
    for (const line of plainCounts(list)) console.log(line)
    console.log(`total: ${Object.values(list).reduce((sum, entries) => sum + entries.length, 0)}`)
    process.exit(0)
  }
  if (process.argv.includes("--write")) {
    const changed = writeTextModules(process.cwd())
    for (const path of changed) console.log(path)
    console.log(`${changed.length} text modules written or removed`)
    process.exit(0)
  }
  const violations = [...checkDiagnostics(process.cwd()), ...checkPlainErrors(process.cwd())]
  for (const v of violations) console.error(v.line === 0 ? `${v.file}: ${v.detail}` : `${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
