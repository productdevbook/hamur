import { existsSync, readdirSync, readFileSync } from "node:fs"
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
  /** The identifier a row's `message` names, when it is not a string. */
  constant?: string
  messages: boolean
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
 * wrong with a row's text constant.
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
    else rows.push(...readTable(readFileSync(join(dir, `${name}.ts`), "utf8"), file, problems, root))
  }
  return { rows, strays, problems }
}

interface TextConstant {
  name: string
  /** The module of its own a constant is imported from, when it is not written in the block file. */
  file?: string
  code?: string
  message?: string
  line: number
}

/** The `export const HAMUR_… = { code, message } as const` of a block file, by name. */
function readConstants(kept: string, blank: string, before: number): Map<string, TextConstant> {
  const constants = new Map<string, TextConstant>()
  for (const match of blank.slice(0, before).matchAll(/\bexport\s+const\s+(HAMUR_\w+)\s*=\s*\{/g)) {
    const body = match.index! + match[0].length
    const end = blank.indexOf("}", body)
    const fields = [kept.slice(body, end), blank.slice(body, end)] as const
    constants.set(match[1]!, {
      name: match[1]!,
      code: field(...fields, "code"),
      message: field(...fields, "message"),
      line: lineOf(kept, match.index! + match[0].indexOf(match[1]!)),
    })
  }
  return constants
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

/** The constants a block file imports one per module, `import { HAMUR_… } from "./<block>/HAMUR_….ts"`, read from those modules. */
function importedConstants(kept: string, blank: string, file: string, root: string): Map<string, TextConstant> {
  const constants = new Map<string, TextConstant>()
  for (const match of blank.matchAll(/\bimport\s*\{\s*(HAMUR_[EW]\d{4})\s*\}\s*from\s*/g)) {
    const specifier = /^["'](\.\/[^"']+)["']/.exec(kept.slice(match.index! + match[0].length))?.[1]
    if (!specifier) continue
    const path = join(dirname(file), specifier)
    if (!existsSync(join(root, path))) continue
    const text = readFileSync(join(root, path), "utf8")
    const own = readConstants(
      mask(text, { jsx: false, keepStrings: true }),
      mask(text, { jsx: false }),
      text.length,
    ).get(match[1]!)
    if (own) constants.set(own.name, { ...own, file: path })
  }
  return constants
}

function readTable(text: string, file: string, problems: Violation[] = [], root?: string): Row[] {
  const kept = mask(text, { jsx: false, keepStrings: true })
  const blank = mask(text, { jsx: false })
  const open = /\bDIAGNOSTICS\s*=\s*\{/.exec(blank)
  if (!open) return []
  const constants = new Map([
    ...(root === undefined ? [] : importedConstants(kept, blank, file, root)),
    ...readConstants(kept, blank, open.index),
  ])
  const named = new Set<string>()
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
      const constant = /(?:^|[\s,{])message\s*:\s*([\w$]+)/.exec(fields[1])?.[1]
      const own = constant === code ? constants.get(constant) : undefined
      if (constant !== undefined) named.add(constant)
      if (constant !== undefined && !own)
        problems.push({
          file,
          line,
          detail: `"${code}" has message: ${constant}; a row's message is a string or the constant named by its code`,
        })
      const messages = /(?:^|[\s,{])messages\s*:/.test(fields[1])
      if (messages && (constant !== undefined || field(...fields, "message") !== undefined))
        problems.push({ file, line, detail: `"${code}" has message and messages; drop messages` })
      rows.push({
        code,
        file,
        line,
        title: field(...fields, "title"),
        message: own ? own.message : field(...fields, "message"),
        ...(constant !== undefined ? { constant } : {}),
        messages,
        cause: field(...fields, "cause"),
        fix: field(...fields, "fix"),
        retired: /\bretired\s*:\s*true\b/.test(fields[1]),
        usage: /\busage\s*:\s*true\b/.test(fields[1]),
      })
    }
  }
  for (const constant of constants.values()) {
    if (constant.code !== constant.name)
      problems.push({
        file: constant.file ?? file,
        line: constant.line,
        detail: `the constant ${constant.name} has code "${constant.code ?? ""}"; a constant has the code it is named by`,
      })
    if (!named.has(constant.name))
      problems.push({
        file: constant.file ?? file,
        line: constant.line,
        detail: `the constant ${constant.name} is the message of no row`,
      })
  }
  return rows
}

const PLAIN_DIR = "scripts/plain-errors"

/** The list file of the package a source path belongs to. */
export function plainFile(path: string): string {
  return `${PLAIN_DIR}/${path.split("/")[1] ?? path}.json`
}
export const REASONS = ["fault", "protocol", "rethrow", "unreviewed"] as const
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
  const texts = new Map<string, string>()
  for (const row of rows) if (row.message !== undefined) texts.set(template(row.message), row.code)
  const textFor = (path: string, line: number, code: string | undefined) => {
    const row = code === undefined ? undefined : byCode.get(code)
    if (row?.constant !== undefined)
      add(path, line, `${code} has its message in ${row.file}; pass its values, not a text`)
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
        else if (first && !VALUES_OR_FILLED.test(rest.slice(first[0].length))) textFor(path, line, code)
      }
      for (const match of masked.matchAll(REQUIRE_APP_CALL)) {
        const line = lineOf(masked, match.index!)
        const argument = REQUIRE_APP_CODE.exec(masked.slice(match.index! + match[0].length))
        const code = argument?.[3] ?? argument?.[4]
        if (!code)
          add(path, line, "requireApp() needs a code literal as its second argument, so this check can read it")
        else if (code.startsWith("HAMUR_W"))
          add(path, line, `"${code}" is a warning code; an error takes a HAMUR_E code`)
        else if (argument?.[3]) textFor(path, line, code)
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
        else if (!VALUES_OR_FILLED.test(rest.slice(first[0].length))) textFor(path, line, first[2])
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
  const violations = [...checkDiagnostics(process.cwd()), ...checkPlainErrors(process.cwd())]
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
