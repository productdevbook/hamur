import { existsSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { jsxOf, mask } from "../packages/hamur/src/build/source-scan.ts"
import { lineOf, sourceFiles } from "./lib/source.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

const SOURCE = "packages/hamur/src"

/** The logger itself, the preset sinks, the client logger, the dev client that forwards and prints the browser console, a probe script whose stdout is its answer, and the fake command whose module prints. */
export const ALLOWED = [
  "log/",
  "presets/telemetry.ts",
  "app/client-log.ts",
  "runtime/dev-console.ts",
  "build/peer-probe.ts",
  "build/sub-build.ts",
  "cli/fixtures/output/command.ts",
]

/** Files still waiting to move to a logger; empty. */
export const PENDING: string[] = []

const CONSOLE = /(?<![\w$.])console\s*\./g
const TEST_FILE = /(?:\.test|(?:^|\/)test-helpers)\.[cm]?[jt]sx?$/

export function checkConsole(root: string, pending: readonly string[] = PENDING): Violation[] {
  const base = join(root, SOURCE)
  const violations: Violation[] = []
  const seen = new Set<string>()
  for (const file of sourceFiles(base)) {
    const name = relative(base, file).split("\\").join("/")
    if (
      TEST_FILE.test(name) ||
      ALLOWED.some((entry) => (entry.endsWith("/") ? name.startsWith(entry) : name === entry))
    )
      continue
    const masked = mask(readFileSync(file, "utf8"), { jsx: jsxOf(file) })
    const matches = [...masked.matchAll(CONSOLE)]
    if (!matches.length) continue
    if (pending.includes(name)) {
      seen.add(name)
      continue
    }
    for (const match of matches)
      violations.push({
        file: `${SOURCE}/${name}`,
        line: lineOf(masked, match.index!),
        detail: "console. outside the logger; use a logger",
      })
  }
  for (const name of pending) {
    if (seen.has(name)) continue
    const detail = existsSync(join(base, name))
      ? "has no console. left; remove it from PENDING in scripts/check-console.ts"
      : "does not exist; remove it from PENDING in scripts/check-console.ts"
    violations.push({ file: `${SOURCE}/${name}`, line: 1, detail })
  }
  return violations
}

if (import.meta.main) {
  const violations = checkConsole(process.cwd())
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
