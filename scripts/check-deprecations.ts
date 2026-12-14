import { existsSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { exitOnRootProblems, rootProblems } from "./lib/roots.ts"
import { jsxOf, mask } from "../packages/hamur/src/build/source-scan.ts"
import { jsdocBlocks, lineOf, sourceFiles } from "./lib/source.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

const SOURCE = "packages/hamur/src"
const PAGE = "apps/web/content/16-deprecations.md"
const DEFINITION = "shared/deprecate.ts"
const FIXES = "packages/hamur/src/cli/migrate/deprecations.ts"
const FIX_KEY = /^\s+"([^"]+)":/

/** Files whose old-style `@deprecated` tags wait for a removal; empty. */
export const PENDING: string[] = []

const TEST_FILE = /\.test\.[cm]?[jt]sx?$/
const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/
const CALL = /(?<![\w$.])deprecate\s*\(/g
const GUARD = /if\s*\(\s*import\.meta\.deprecations\s*!==\s*false(?:\s*&&[^)]*)?\s*\)\s*\{?\s*$/

interface Use {
  id: string
  file: string
  line: number
  kind: "tag" | "call"
}

interface Row {
  id: string
  line: number
  cells: string[]
}

function readRows(text: string): Row[] {
  const rows: Row[] = []
  text.split("\n").forEach((raw, index) => {
    const line = raw.trim()
    if (!line.startsWith("|")) return
    const cells = line
      .slice(1, line.endsWith("|") ? -1 : undefined)
      .split("|")
      .map((cell) => cell.trim().replaceAll("`", ""))
    if (cells.length < 7 || !raw.trim().startsWith("| `")) return
    rows.push({ id: cells[0]!, line: index + 1, cells })
  })
  return rows
}

export const missingRoots = (root: string): string[] =>
  rootProblems("check-deprecations.ts", root, [[SOURCE, "**/*.ts"], PAGE])

export function checkDeprecations(root: string, pending: readonly string[] = PENDING): Violation[] {
  const base = join(root, SOURCE)
  const violations: Violation[] = []
  const add = (file: string, line: number, detail: string) => violations.push({ file, line, detail })
  const uses: Use[] = []
  const seenPending = new Set<string>()

  for (const file of sourceFiles(base)) {
    const name = relative(base, file).split("\\").join("/")
    if (TEST_FILE.test(name) || name === DEFINITION) continue
    const path = `${SOURCE}/${name}`
    const text = readFileSync(file, "utf8")
    const blocks = jsdocBlocks(text, jsxOf(file))
    const hasTag = blocks.some((block) => block.text.includes("@deprecated"))
    if (pending.includes(name)) {
      if (hasTag) seenPending.add(name)
      continue
    }

    for (const block of blocks) {
      block.text.split("\n").forEach((raw, offset) => {
        const found = /@deprecated\b(.*)$/.exec(raw.replace(/\*\/\s*$/, ""))
        if (!found) return
        const line = lineOf(text, block.index) + offset
        const tag = /^([^\s:]+):(?:\s|$)/.exec(found[1]!.trim())
        if (!tag) return add(path, line, '@deprecated has no id; write "@deprecated <id>: <what to use instead>"')
        const id = tag[1]!
        if (!KEBAB.test(id))
          add(path, line, `deprecation id "${id}" is not kebab-case (a-z, 0-9 and "-", starting with a letter)`)
        uses.push({ id, file: path, line, kind: "tag" })
      })
    }

    const masked = mask(text, { jsx: jsxOf(file), keepStrings: true })
    for (const match of masked.matchAll(CALL)) {
      const line = lineOf(masked, match.index!)
      const arg = /^\s*(["'])([^"'\\\n]*)\1/.exec(masked.slice(match.index! + match[0].length))
      if (!arg) {
        add(path, line, "deprecate() needs a string literal as its first argument, so this check can read the id")
        continue
      }
      const id = arg[2]!
      if (!KEBAB.test(id))
        add(path, line, `deprecation id "${id}" is not kebab-case (a-z, 0-9 and "-", starting with a letter)`)
      const lineStart = masked.lastIndexOf("\n", masked.lastIndexOf("\n", match.index! - 1) - 1) + 1
      if (!GUARD.test(masked.slice(lineStart, match.index!))) {
        add(
          path,
          line,
          `deprecate("${id}", …) must be the body of "if (import.meta.deprecations !== false)", so a production build drops its message`,
        )
      }
      uses.push({ id, file: path, line, kind: "call" })
    }
  }

  const pagePath = join(root, PAGE)
  const rows = existsSync(pagePath) ? readRows(readFileSync(pagePath, "utf8")) : []
  const rowIds = new Map<string, Row>()
  const reported = new Set<string>()

  for (const use of uses) {
    if (rows.some((row) => row.id === use.id) || reported.has(use.id)) continue
    reported.add(use.id)
    add(use.file, use.line, `deprecation "${use.id}" is not listed in ${PAGE}`)
  }

  for (const row of rows) {
    const [id, deprecated, useInstead, since, removed, optIn, warns] = row.cells as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ]
    if (!KEBAB.test(id))
      add(PAGE, row.line, `deprecation id "${id}" is not kebab-case (a-z, 0-9 and "-", starting with a letter)`)
    const first = rowIds.get(id)
    if (first) add(PAGE, row.line, `"${id}" is listed twice (also at line ${first.line})`)
    else rowIds.set(id, row)
    const tags = uses.filter((use) => use.id === id && use.kind === "tag")
    const calls = uses.filter((use) => use.id === id && use.kind === "call")
    const unused = !tags.length && !calls.length
    if (unused) {
      add(
        PAGE,
        row.line,
        `"${id}" is listed but no @deprecated tag or deprecate() call uses it; delete the row when the API is removed (the changelog keeps the history)`,
      )
    }
    if (!useInstead) add(PAGE, row.line, `"${id}" has an empty "Use instead" cell`)
    const sinceOk = /^\d+\.\d+$/.test(since)
    if (!sinceOk) add(PAGE, row.line, `"${id}": "Since" must be like 1.0, got "${since}"`)
    if (deprecated.replaceAll("`", "").startsWith("experimental.")) {
      const [major, minor] = since.split(".").map(Number) as [number, number]
      const next = `${major}.${minor + 1}`
      if (sinceOk && removed !== next)
        add(
          PAGE,
          row.line,
          `"${id}": an experimental key is "Removed in" the minor after Since, ${next}, got "${removed}"`,
        )
    } else {
      const removedOk = /^\d+\.0$/.test(removed) && Number.parseInt(removed) > (sinceOk ? Number.parseInt(since) : 1)
      if (!removedOk)
        add(PAGE, row.line, `"${id}": "Removed in" must be a major after Since, like 2.0, got "${removed}"`)
    }
    if (optIn !== "–" && !/^future\.[A-Za-z][\w]*$/.test(optIn))
      add(PAGE, row.line, `"${id}": "Opt in" must be "–" or a flag like future.name, got "${optIn}"`)
    if (warns !== "yes" && warns !== "editor")
      add(PAGE, row.line, `"${id}": "Warns" must be "yes" or "editor", got "${warns}"`)
    else if (!unused && warns === "yes" && !calls.length)
      add(PAGE, row.line, `"${id}" is listed with Warns "yes" but no deprecate("${id}", …) call exists`)
    else if (!unused && warns === "editor") {
      if (calls.length)
        add(PAGE, row.line, `"${id}" is listed with Warns "editor" but deprecate("${id}", …) is called; write "yes"`)
      if (!tags.length) add(PAGE, row.line, `"${id}" is listed with Warns "editor" but no @deprecated tag carries it`)
    }
  }

  const fixFile = join(root, FIXES)
  if (existsSync(fixFile)) {
    let inside = false
    readFileSync(fixFile, "utf8")
      .split("\n")
      .forEach((text, index) => {
        if (text.startsWith("export const fixes")) inside = true
        else if (inside && text.startsWith("}")) inside = false
        const id = inside ? FIX_KEY.exec(text)?.[1] : undefined
        if (id !== undefined && !rowIds.has(id)) add(FIXES, index + 1, `fix "${id}" has no row in ${PAGE}`)
      })
  }

  for (const name of pending) {
    if (seenPending.has(name)) continue
    const detail = existsSync(join(base, name))
      ? "has no @deprecated left; remove it from PENDING in scripts/check-deprecations.ts"
      : "does not exist; remove it from PENDING in scripts/check-deprecations.ts"
    add(`${SOURCE}/${name}`, 1, detail)
  }
  return violations
}

if (import.meta.main) {
  exitOnRootProblems(missingRoots(process.cwd()))
  const violations = checkDeprecations(process.cwd())
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
