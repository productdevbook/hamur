import { readFileSync } from "node:fs"
import { relative } from "node:path"
import { exitOnRootProblems, rootProblems } from "./lib/roots.ts"
import { jsxOf, mask } from "../packages/hamur/src/build/source-scan.ts"
import { lineOf, sourceFiles } from "./lib/source.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

const ROOTS = ["tests", "packages", "scripts", "apps", "examples"]
export const missingRoots = (root: string): string[] =>
  rootProblems(
    "check-clocks.ts",
    root,
    ROOTS.map((base) => [base, "**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"] as const),
  )

const TEST_FILE = /(?:\.test\.[cm]?[jt]sx?$|(?:^|[\\/])tests[\\/](?:conformance|utils)[\\/][^\\/]+\.[cm]?[jt]s$)/
const CLOCK = /\b(?:performance\.now|Date\.now|Bun\.nanoseconds|process\.hrtime(?:\.bigint)?)\s*\(/
const DURATION_PROPERTY = /\.(?:ms|duration|elapsed|took|(?!(?:m|a|c|birth)time)\w+Ms)$/
const COMPARATOR =
  /^\s*\.(?:not\.)?(toBeLessThan|toBeLessThanOrEqual|toBeGreaterThan|toBeGreaterThanOrEqual|toBeCloseTo)\(/
const REAL_CLOCK = /\/\/\s*real clock:\s*\S/
export const MESSAGE =
  "asserts elapsed time; assert order or counts, use a fake clock, or, when speed is the behaviour under test, put `// real clock: <reason>` on the line above"

function closing(text: string, open: number): number {
  let depth = 0
  for (let i = open; i < text.length; i++) {
    const ch = text[i]
    if (ch === "(" || ch === "[" || ch === "{") depth++
    else if (ch === ")" || ch === "]" || ch === "}") {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

function clockFunctions(code: string): Set<string> {
  const names = new Set<string>()
  const declaration =
    /\b(?:function\s*\*?\s*(\w+)|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*(?::[^=]+)?=>|\w+\s*=>))/g
  for (const match of code.matchAll(declaration)) {
    const open = code.indexOf("{", match.index! + match[0].length - 1)
    const arrowBody = /=>\s*$/.test(match[0])
    const start = match.index! + match[0].length
    const end = arrowBody && code[start] !== "{" ? code.indexOf("\n", start) : open === -1 ? -1 : closing(code, open)
    if (end === -1) continue
    if (CLOCK.test(code.slice(match.index!, end))) names.add(match[1] ?? match[2]!)
  }
  return names
}

interface Assignment {
  name: string
  index: number
  timed: boolean
}

const isTimed = (all: Assignment[], name: string, before: number): boolean => {
  let latest: Assignment | undefined
  for (const entry of all) if (entry.name === name && entry.index < before) latest = entry
  return latest?.timed ?? false
}

function assignments(code: string): Assignment[] {
  const found: Assignment[] = []
  const functions = clockFunctions(code)
  const assignment =
    /(?:^|[\s;{(])(?:(?:const|let|var)\s+)?(\w+|\{[^}=]*\}|\[[^\]=]*\])\s*(?:\?\?|\|\|)?=(?!=)(?=\s*([^;\n]*))/g
  for (const match of code.matchAll(assignment)) {
    const rhs = match[2]!
    const derived =
      /^[\w$!\s+\-*/]+$/.test(rhs.trim()) &&
      (rhs.match(/[A-Za-z_$][\w$]*/g) ?? []).some((name) => isTimed(found, name, match.index!))
    const timed =
      derived ||
      (CLOCK.test(rhs) && rhs.includes("-")) ||
      [...functions].some((name) => new RegExp(`\\b${name}\\s*\\(`).test(rhs))
    for (const name of match[1]!.match(/\w+/g) ?? []) found.push({ name, index: match.index!, timed })
  }
  return found
}

export function clockViolations(file: string, text: string): Violation[] {
  const code = mask(text, { jsx: jsxOf(file) })
  const all = assignments(code)
  const lines = text.split("\n")
  const found: Violation[] = []
  const flagged = new Set<number>()
  for (const match of code.matchAll(/\bexpect\s*\(/g)) {
    const open = match.index! + match[0].length - 1
    const close = closing(code, open)
    if (close === -1) continue
    const matcher = COMPARATOR.exec(code.slice(close + 1))
    if (!matcher) continue
    const subject = code.slice(open + 1, close)
    const argument = code.slice(close + 1 + matcher[0].length, closing(code, close + matcher[0].length))
    if (/^\s*0\s*$/.test(argument)) continue
    const first = subject.split(",")[0]!.trim()
    const roots = /^[\w$!\s+\-*/]+$/.test(first) ? (first.match(/[A-Za-z_$][\w$]*/g) ?? []) : []
    const timed =
      (CLOCK.test(subject) && subject.includes("-")) ||
      roots.some((name) => isTimed(all, name, match.index!)) ||
      DURATION_PROPERTY.test(first)
    if (timed) flagged.add(lineOf(code, match.index!))
  }
  for (const line of [...flagged].sort((a, b) => a - b)) {
    let covered = REAL_CLOCK.test(lines[line - 1]!)
    for (let above = line - 1; !covered && above >= 1; above--) {
      if (REAL_CLOCK.test(lines[above - 1]!)) covered = true
      else if (!flagged.has(above)) break
    }
    if (!covered) found.push({ file, line, detail: MESSAGE })
  }
  return found
}

export function checkClocks(root: string): Violation[] {
  const violations: Violation[] = []
  for (const base of ROOTS) {
    for (const path of sourceFiles(`${root}/${base}`)) {
      const file = relative(root, path).split("\\").join("/")
      if (!TEST_FILE.test(file)) continue
      violations.push(...clockViolations(file, readFileSync(path, "utf8")))
    }
  }
  return violations
}

if (import.meta.main) {
  exitOnRootProblems(missingRoots(process.cwd()))
  const violations = checkClocks(process.cwd())
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  console.log(
    `${violations.length} test assertion${violations.length === 1 ? "" : "s"} on elapsed time without a reason`,
  )
  if (violations.length > 0) process.exit(1)
}
