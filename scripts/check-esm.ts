import { readFileSync } from "node:fs"
import { relative } from "node:path"
import { jsxOf, mask } from "../packages/hamur/src/build/source-scan.ts"
import { lineOf, lineOfKey, packageDirs, packageSourceFiles, readPackageJson } from "./lib/source.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

const FORBIDDEN: { pattern: RegExp; label: string }[] = [
  { pattern: /(?<![\w.$])require\s*\(/g, label: "require(" },
  { pattern: /(?<![\w$])module\s*\.\s*exports\b/g, label: "module.exports" },
  { pattern: /(?<![\w.$])exports\s*\.\s*[\w$]+\s*=(?!=)/g, label: "exports.x =" },
  { pattern: /(?<![\w.$])__dirname\b/g, label: "__dirname" },
  { pattern: /(?<![\w.$])__filename\b/g, label: "__filename" },
]

const ALLOWED_CONDITIONS = new Set(["import", "types", "default"])

function exportConditions(value: unknown, out: Set<string>): void {
  if (!value || typeof value !== "object") return
  for (const [key, child] of Object.entries(value)) {
    if (!key.startsWith(".")) out.add(key)
    exportConditions(child, out)
  }
}

export function checkEsm(root: string): Violation[] {
  const violations: Violation[] = []
  for (const dir of packageDirs(root)) {
    const manifest = readPackageJson(dir)
    if (manifest) {
      const file = relative(root, `${dir}/package.json`)
      const text = readFileSync(`${dir}/package.json`, "utf8")
      if (manifest.type !== "module") {
        violations.push({ file, line: lineOfKey(text, "type"), detail: 'missing "type": "module"' })
      }
      const conditions = new Set<string>()
      exportConditions(manifest.exports, conditions)
      for (const condition of conditions) {
        if (!ALLOWED_CONDITIONS.has(condition)) {
          violations.push({
            file,
            line: lineOfKey(text, condition) === 1 ? lineOfKey(text, "exports") : lineOfKey(text, condition),
            detail: `exports condition "${condition}"`,
          })
        }
      }
    }
    for (const file of packageSourceFiles(dir)) {
      const masked = mask(readFileSync(file, "utf8"), { jsx: jsxOf(file) })
      for (const { pattern, label } of FORBIDDEN) {
        for (const match of masked.matchAll(pattern)) {
          violations.push({ file: relative(root, file), line: lineOf(masked, match.index!), detail: label })
        }
      }
    }
  }
  return violations
}

if (import.meta.main) {
  const violations = checkEsm(process.cwd())
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
