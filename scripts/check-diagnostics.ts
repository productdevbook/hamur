import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { basename, dirname, join, relative } from "node:path"
import { jsxOf, mask } from "../packages/hamur/src/build/source-scan.ts"
import { lineOf, packageDirs, sourceFiles } from "./lib/source.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

export const TABLE_DIR = "packages/hamur/src/shared/diagnostics"
/** Files of the table's folder that hold no rows: the joins and the row type. */
const JOINS = new Set(["index", "row", "core", "adapters", "modules"])
const FORMATTER = "packages/hamur/src/shared/diagnostic-link.ts"
/** Builds its error from a parameter; the code is read at each call of `requireApp` instead. */
const REQUIRE_APP = "packages/hamur/src/adapter/require-app.ts"
/** Pages that replace the one the docs site writes from a row at `/errors/<code>`. */
export const PAGES = "apps/web/content/errors"

/** Files whose plain errors in `src/config/`, `src/scan/` or `src/cli/` wait for a code; empty. */
export const PENDING: string[] = []

interface Block {
  package: string
  /** The file of the block in the table's folder, without its extension. */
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
const HUNDREDS: Array<[string, number]> = [
  ["adapter-react", 4001],
  ["adapter-vue", 4101],
  ["adapter-svelte", 4201],
  ["adapter-solid", 4301],
  ["adapter-preact", 4401],
  ["adapter-html", 4501],
  ["adapter-angular", 4601],
  ["adapter-qwik", 4701],
  ["alpine", 5001],
  ["auth", 5101],
  ["blob", 5201],
  ["content", 5301],
  ["css", 5401],
  ["db", 5501],
  ["devtools", 5601],
  ["fonts", 5701],
  ["i18n", 5801],
  ["icon", 5901],
  ["image", 6001],
  ["og-image", 6101],
  ["pwa", 6201],
  ["scripts", 6301],
  ["seo", 6401],
  ["test-utils", 6501],
  ["vite-compat", 6601],
  ["mail", 6701],
  ["notifications", 6801],
  ["fumadocs", 6901],
  ["tailwind", 7001],
]

/** A block's numbers run from `from` with no gap. */
export const BLOCKS: Block[] = [
  ...CORE_AREAS.map(([file, from, to]) => ({ package: "hamur", file, from, to })),
  ...HUNDREDS.map(([name, from]) => ({ package: name, file: name, from, to: from + 99 })),
]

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
 * The rows of every block file of the table's folder, in the order of the files, the files that are no block, and what is
 * wrong with a row's message.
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
    if (JOINS.has(name)) continue
    const file = `${TABLE_DIR}/${name}.ts`
    if (!BLOCKS.some((block) => block.file === name)) strays.push(file)
    else rows.push(...readTable(readFileSync(join(dir, `${name}.ts`), "utf8"), file, problems))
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

function readTable(text: string, file: string, problems: Violation[] = []): Row[] {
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

const TEXT_IMPORT = /\bfrom\s*(["'])[^"'\n]*\/diagnostics\/([\w-]+)\/(HAMUR_[EW]\d{4})(?:\.ts)?\1/g
const BLOCK_IMPORT =
  /\bimport\s*(?:type\s+)?\{([^}]*)\}\s*from\s*(["'])[^"'\n]*\/diagnostics\/texts\/([\w-]+)(?:\.ts)?\2/g
const TEXT_FILE = /^HAMUR_[EW]\d{4}\.ts$/
const WRITE_HINT = "bun scripts/check-diagnostics.ts --write"
const FORMAT_WIDTH = 120
/** The one folder whose files are only ever in a server bundle, so each reads its codes from one module of the block. */
const SERVER_DIR = "packages/hamur/src/server/"
const TEXTS_DIR = `${TABLE_DIR}/texts`
const ENTRIES_DIR = `${TABLE_DIR}/entries`
/** The codes whose own module a release has published, by block: `hamur/diagnostics/<block>/<code>` and the name from `hamur/diagnostics/<block>` stay for good. */
export const PUBLISHED_TEXTS = "scripts/diagnostic-text-exports.json"
const NOT_ENTRIES = new Set(["index", "row"])

interface TextImport {
  code: string
  block: string
  file: string
  line: number
  /** Imported from the block's module `texts/<block>` rather than the module of its own. */
  grouped: boolean
}

/** Every import of a code's text, from its module `<table folder>/<block>/<code>` or the block's `texts/<block>`, by a source file of a package. */
function textImports(root: string): TextImport[] {
  const found: TextImport[] = []
  for (const dir of packageDirs(root)) {
    for (const file of sourceFiles(join(dir, "src"))) {
      const text = readFileSync(file, "utf8")
      if (!text.includes("/diagnostics/")) continue
      const path = relative(root, file).split("\\").join("/")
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

type Published = Readonly<Record<string, readonly string[]>>

function readPublished(root: string): Published | undefined {
  const file = join(root, PUBLISHED_TEXTS)
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Published) : undefined
}

/** What `hamur/diagnostics/<name>` exports: the table of the file and the text of each published code, so a name a release exported stays. */
function entryModule(name: string, codes: readonly string[]): string {
  const joined = !BLOCKS.some((block) => block.file === name)
  if (joined) return `export * from "../${name}.ts"\n`
  return [
    `export { DIAGNOSTICS } from "../${name}.ts"`,
    ...codes.map((code) => `export { ${code} } from "../${name}/${code}.ts"`),
    "",
  ].join("\n")
}

/** The text modules the sources import or a release has published, by path, written from the rows: one for each code, one for each block a source imports from, and the entry of each file of the table. */
function textModules(
  root: string,
  byCode: ReadonlyMap<string, Row>,
  imports: readonly TextImport[],
  published: Published | undefined,
): Map<string, string> {
  const modules = new Map<string, string>()
  for (const [block, codes] of Object.entries(published ?? {}))
    for (const code of codes) {
      const row = byCode.get(code)
      if (row?.message !== undefined && row.file === `${TABLE_DIR}/${block}.ts`)
        modules.set(`${TABLE_DIR}/${block}/${code}.ts`, textModule(code, row.message))
    }
  if (published) {
    const dir = join(root, TABLE_DIR)
    const names = existsSync(dir)
      ? readdirSync(dir)
          .filter((file) => file.endsWith(".ts"))
          .map((file) => file.slice(0, -3))
          .sort()
      : []
    for (const name of names) {
      const codes = (published[name] ?? []).filter((code) => modules.has(`${TABLE_DIR}/${name}/${code}.ts`))
      if (!NOT_ENTRIES.has(name)) modules.set(`${ENTRIES_DIR}/${name}.ts`, entryModule(name, codes))
    }
  }
  const grouped = new Map<string, Set<string>>()
  for (const use of imports) {
    const row = byCode.get(use.code)
    if (row?.message === undefined || row.file !== `${TABLE_DIR}/${use.block}.ts`) continue
    if (use.grouped) grouped.set(use.block, (grouped.get(use.block) ?? new Set()).add(use.code))
    else modules.set(`${TABLE_DIR}/${use.block}/${use.code}.ts`, textModule(use.code, row.message))
  }
  for (const [block, codes] of grouped)
    modules.set(
      `${TEXTS_DIR}/${block}.ts`,
      [...codes]
        .sort()
        .map((code) => textModule(code, byCode.get(code)!.message!))
        .join("\n"),
    )
  return modules
}

/** The text modules on disk, by path. */
function textFiles(root: string): string[] {
  const dir = join(root, TABLE_DIR)
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) =>
      readdirSync(join(dir, entry.name))
        .filter((name) =>
          entry.name === "texts" || entry.name === "entries" ? name.endsWith(".ts") : TEXT_FILE.test(name),
        )
        .map((name) => `${TABLE_DIR}/${entry.name}/${name}`),
    )
    .sort()
}

function checkTextModules(
  root: string,
  byCode: ReadonlyMap<string, Row>,
  imports: readonly TextImport[],
  add: (file: string, line: number, detail: string) => void,
): void {
  const published = readPublished(root)
  const expected = textModules(root, byCode, imports, published)
  for (const [block, codes] of Object.entries(published ?? {}))
    for (const code of codes) {
      const row = byCode.get(code)
      if (row?.message === undefined || row.file !== `${TABLE_DIR}/${block}.ts`)
        add(
          PUBLISHED_TEXTS,
          1,
          `${code} is published from ${block}, but has no row with a message there; a release does not remove a module`,
        )
    }
  for (const use of imports) {
    const row = byCode.get(use.code)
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
    if (row.file !== `${TABLE_DIR}/${use.block}.ts`)
      add(use.file, use.line, `${use.code} is imported from ${use.block}, but its row is in ${row.file}`)
    else if (row.message === undefined) add(use.file, use.line, `${use.code} is imported, but its row has no message`)
  }
  const paths = [
    ...imports.map((use) =>
      use.grouped ? `${TEXTS_DIR}/${use.block}.ts` : `${TABLE_DIR}/${use.block}/${use.code}.ts`,
    ),
    ...[...expected.keys()].filter((path) => !path.startsWith(TEXTS_DIR)),
  ]
  const reported = new Set<string>()
  for (const path of paths) {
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
  const { rows } = readRows(root)
  const byCode = new Map(rows.map((row) => [row.code, row]))
  const expected = textModules(root, byCode, textImports(root), readPublished(root))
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
  const byCode = new Map<string, Row>()
  for (const row of rows) {
    const first = byCode.get(row.code)
    if (first) add(row.file, row.line, `${row.code} is also defined in ${first.file}:${first.line}`)
    else byCode.set(row.code, row)
  }
  const imports = textImports(root)
  for (const use of imports) {
    const row = byCode.get(use.code)
    if (row) row.constant = true
  }
  const texts = new Map<string, string>()
  for (const row of rows) if (row.message !== undefined) texts.set(template(row.message), row.code)
  const textFor = (path: string, line: number, code: string | undefined, rest: string) => {
    const row = code === undefined ? undefined : byCode.get(code)
    if (!row) return
    const text =
      row.constant !== undefined ? !VALUES_OR_FILLED.test(rest) : row.message !== undefined && TEXT_ARGUMENT.test(rest)
    if (text) add(path, line, `${code} has its message in ${row.file}; pass its values, not a text`)
  }
  const uses: Use[] = []
  const seenPending = new Set<string>()

  for (const dir of packageDirs(root)) {
    const packageName = basename(dir)
    for (const file of sourceFiles(join(dir, "src"))) {
      const path = relative(root, file).split("\\").join("/")
      if (TEST_FILE.test(path) || path.startsWith(`${TABLE_DIR}/`) || path === FORMATTER) continue
      const source = readFileSync(file, "utf8")
      const masked = mask(source, { jsx: jsxOf(file), keepStrings: true })
      const blank = mask(source, { jsx: jsxOf(file) })
      for (const literal of stringLiterals(masked, blank)) {
        const code = texts.get(literal.text)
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
    if (!row) {
      add(use.file, use.line, `"${use.code}" is not in ${TABLE_DIR}/`)
      continue
    }
    if (row.retired) add(use.file, use.line, `"${use.code}" is retired; give this message a new code`)
    const number = numberOf(use.code)
    const own = BLOCKS.filter((block) => block.package === use.packageName)
    if (!own.some((block) => number >= block.from && number <= block.to)) {
      const range = own.length
        ? `${shownCode("E", own[0]!.from).slice(7)} – ${shownCode("E", own.at(-1)!.to).slice(7)}`
        : "none"
      add(use.file, use.line, `"${use.code}" is outside the numbers of ${use.packageName} (${range})`)
    }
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
    if (!row.file.endsWith(`/${block.file}.ts`)) {
      const own = BLOCKS.find((entry) => row.file.endsWith(`/${entry.file}.ts`))!
      add(row.file, row.line, `${row.code} is outside ${digits(own.from)} – ${digits(own.to)}`)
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
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
