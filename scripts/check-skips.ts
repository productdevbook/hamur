import { readFileSync } from "node:fs"
import { relative } from "node:path"
import { exitOnRootProblems, rootProblems } from "./lib/roots.ts"
import { lineOf, sourceFiles } from "./lib/source.ts"

export interface Skip {
  file: string
  line: number
  name: string
}

export interface Violation {
  file: string
  line: number
  detail: string
}

const ROOTS = ["tests", "packages"]
export const missingRoots = (root: string): string[] =>
  rootProblems(
    "check-skips.ts",
    root,
    ROOTS.map((base) => [base, "**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"] as const),
  )

const TEST_FILE = /\.test\.[cm]?[jt]sx?$/
const SKIP =
  /\b(?:test|it|describe)\.skipIf\(\s*process\.platform\s*===\s*"win32"\s*\)\(\s*("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)/g
const REASON = /\(skipped on Windows: [^)]+\)$/

export function windowsSkips(root: string): Skip[] {
  const skips: Skip[] = []
  for (const base of ROOTS) {
    for (const file of sourceFiles(`${root}/${base}`)) {
      if (!TEST_FILE.test(file)) continue
      const text = readFileSync(file, "utf8")
      for (const match of text.matchAll(SKIP)) {
        skips.push({
          file: relative(root, file).split("\\").join("/"),
          line: lineOf(text, match.index!),
          name: match[1]!.slice(1, -1),
        })
      }
    }
  }
  return skips
}

export function checkSkips(root: string): { skips: Skip[]; violations: Violation[] } {
  const skips = windowsSkips(root)
  const violations = skips
    .filter((skip) => !REASON.test(skip.name))
    .map((skip) => ({
      file: skip.file,
      line: skip.line,
      detail: 'a Windows skip names its reason: end the test name with "(skipped on Windows: <reason>)"',
    }))
  return { skips, violations }
}

if (import.meta.main) {
  exitOnRootProblems(missingRoots(process.cwd()))
  const { skips, violations } = checkSkips(process.cwd())
  for (const skip of skips) console.log(`${skip.file}:${skip.line} ${skip.name}`)
  console.log(`${skips.length} test${skips.length === 1 ? "" : "s"} skipped on Windows`)
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
