import { existsSync, readdirSync, readFileSync } from "node:fs"
import { basename, join, relative } from "node:path"
import { jsxOf, mask } from "../packages/hamur/src/build/source-scan.ts"
import { lineOf, packageDirs, sourceFiles } from "./lib/source.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

const TABLE = "packages/hamur/src/shared/diagnostics.ts"
const FORMATTER = "packages/hamur/src/shared/diagnostic-link.ts"
/** Builds its error from a parameter; the code is read at each call of `requireApp` instead. */
const REQUIRE_APP = "packages/hamur/src/adapter/require-app.ts"
/** Pages that replace the one the docs site writes from a row at `/errors/<code>`. */
export const PAGES = "apps/web/content/errors"

/** Files whose plain errors in `src/config/`, `src/scan/` or `src/cli/` wait for a code; empty. */
export const PENDING: string[] = []

interface Block {
  package: string
  from: number
  to: number
}

const CORE_AREAS: Array<[number, number]> = [
  [1, 999],
  [1001, 1999],
  [2001, 2999],
  [3001, 3999],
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
  ...CORE_AREAS.map(([from, to]) => ({ package: "hamur", from, to })),
  ...HUNDREDS.map(([name, from]) => ({ package: name, from, to: from + 99 })),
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
const REQUIRE_APP_CODE = /^\s*(?:(["'`])[^"'`]*\1|[\w$]+)\s*,\s*(["'`])(HAMUR_[^"'`\s]*)\2/
const DIAGNOSTIC_CALL = /(?<![\w$.])diagnostic\s*\(/g
const FIRST_LITERAL = /^\s*(["'`])(HAMUR_[^"'`\s]*)\1/
const PLAIN_ERROR = /(?<![\w$.])throw\s+new\s+Error\s*\(/g
const PLAIN_ERROR_DIRS = ["config/", "scan/", "cli/"]
const PLAIN_THROW = /(?<![\w$.])throw\s+new\s+(Error|TypeError|RangeError)\s*\(/g
const COMPONENT_OR_SOURCE = /\.(?:[cm]?[jt]s|[jt]sx|svelte|vue)$/
const TEST_FILE = /\.test\.[cm]?[jt]sx?$/

interface Row {
  code: string
  line: number
  title?: string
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
const blockOf = (number: number) => BLOCKS.find((block) => number >= block.from && number <= block.to)
const shownCode = (letter: string, number: number) => `HAMUR_${letter}${String(number).padStart(4, "0")}`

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

function readTable(text: string): Row[] {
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
      rows.push({
        code: key[2]!,
        line: lineOf(kept, entry + key[0].indexOf(key[2]!)),
        title: field(...fields, "title"),
        cause: field(...fields, "cause"),
        fix: field(...fields, "fix"),
        retired: /\bretired\s*:\s*true\b/.test(fields[1]),
        usage: /\busage\s*:\s*true\b/.test(fields[1]),
      })
    }
  }
  return rows
}

export const PLAIN_LIST = "scripts/plain-errors.json"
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
  const path = join(root, PLAIN_LIST)
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as PlainList) : {}
}

export function checkPlainErrors(root: string, list: PlainList = readPlainList(root)): Violation[] {
  const violations: Violation[] = []
  const add = (file: string, line: number, detail: string) => violations.push({ file, line, detail })
  const unused = new Map<string, Map<string, number>>()
  for (const [file, entries] of Object.entries(list)) {
    const counts = new Map<string, number>()
    for (const entry of entries) {
      if (!REASONS.includes(entry.reason))
        add(PLAIN_LIST, 1, `${file}: "${entry.message}" has reason "${entry.reason}"; use ${REASONS.join(", ")}`)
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
        `a plain ${found.class}: throw a coded error, or list it in ${PLAIN_LIST} with its reason`,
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
  const tablePath = join(root, TABLE)
  const rows = existsSync(tablePath) ? readTable(readFileSync(tablePath, "utf8")) : []
  const byCode = new Map(rows.map((row) => [row.code, row]))
  const uses: Use[] = []
  const seenPending = new Set<string>()

  for (const dir of packageDirs(root)) {
    const packageName = basename(dir)
    for (const file of sourceFiles(join(dir, "src"))) {
      const path = relative(root, file).split("\\").join("/")
      if (TEST_FILE.test(path) || path === TABLE || path === FORMATTER) continue
      const masked = mask(readFileSync(file, "utf8"), { jsx: jsxOf(file), keepStrings: true })
      for (const match of masked.matchAll(LITERAL)) {
        const code = match[2]!
        const line = lineOf(masked, match.index!)
        if (!FORM.test(code)) add(path, line, `"${code}" is not HAMUR_E or HAMUR_W and four digits`)
        else uses.push({ code, file: path, line, packageName })
      }
      for (const match of path === REQUIRE_APP ? [] : masked.matchAll(NEW_CODED)) {
        const line = lineOf(masked, match.index!)
        const first = FIRST_LITERAL.exec(masked.slice(match.index! + match[0].length))
        if (!first)
          add(path, line, `new ${match[1]}() needs a code literal as its first argument, so this check can read it`)
        else if (first[2]!.startsWith("HAMUR_W"))
          add(path, line, `"${first[2]}" is a warning code; an error takes a HAMUR_E code`)
      }
      for (const match of masked.matchAll(REQUIRE_APP_CALL)) {
        const line = lineOf(masked, match.index!)
        const code = REQUIRE_APP_CODE.exec(masked.slice(match.index! + match[0].length))?.[3]
        if (!code)
          add(path, line, "requireApp() needs a code literal as its second argument, so this check can read it")
        else if (code.startsWith("HAMUR_W"))
          add(path, line, `"${code}" is a warning code; an error takes a HAMUR_E code`)
      }
      for (const match of masked.matchAll(DIAGNOSTIC_CALL)) {
        const line = lineOf(masked, match.index!)
        const first = FIRST_LITERAL.exec(masked.slice(match.index! + match[0].length))
        if (!first)
          add(path, line, "diagnostic() needs a code literal as its first argument, so this check can read it")
        else if (first[2]!.startsWith("HAMUR_E"))
          add(
            path,
            line,
            `diagnostic("${first[2]}", …) writes a warning; give it a HAMUR_W code, or throw a DiagnosticError`,
          )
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
      add(use.file, use.line, `"${use.code}" is not in ${TABLE}`)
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
  for (const row of rows) {
    if (!FORM.test(row.code)) {
      add(TABLE, row.line, `"${row.code}" is not HAMUR_E or HAMUR_W and four digits`)
      continue
    }
    if (row.title !== undefined) {
      const key = row.title.trim().toLowerCase()
      const other = titles.get(key)
      if (other)
        add(
          TABLE,
          row.line,
          `"${row.code}" has the same title as "${other.code}" (line ${other.line}); one problem has one code`,
        )
      else titles.set(key, row)
    }
    if (row.usage && row.code.startsWith("HAMUR_W"))
      add(TABLE, row.line, `"${row.code}" is a warning; usage is for errors`)
    if (!isLine(row.cause)) add(TABLE, row.line, `"${row.code}" has no cause`)
    if (!isLine(row.fix)) add(TABLE, row.line, `"${row.code}" has no fix`)
    if (row.fix !== undefined && row.cause !== undefined && bare(row.fix) === bare(row.cause))
      add(TABLE, row.line, `"${row.code}" has a fix that repeats its cause`)
    if (row.cause !== undefined && row.title !== undefined && bare(row.cause) === bare(row.title))
      add(TABLE, row.line, `"${row.code}" has a cause that repeats its title`)
    const number = numberOf(row.code)
    const block = blockOf(number)
    if (!block) {
      add(TABLE, row.line, `"${row.code}" is in no block of BLOCKS`)
      continue
    }
    const previous = lastInBlock.get(block)
    const expected = previous ? numberOf(previous.code) + 1 : block.from
    if (number !== expected || number < previousNumber) {
      const after = previous ? `the next code after "${previous.code}" is` : "its first code is"
      add(TABLE, row.line, `"${row.code}" breaks the order of its block; ${after} ${shownCode(row.code[6]!, expected)}`)
    }
    lastInBlock.set(block, row)
    previousNumber = Math.max(previousNumber, number)
    if (!row.retired && !uses.some((use) => use.code === row.code))
      add(TABLE, row.line, `"${row.code}" is used nowhere; set retired: true`)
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
      if (!byCode.has(name)) add(page, 1, `${page} has no row in ${TABLE}`)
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
