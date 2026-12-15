import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { packageDirs, relativePath, sourceFiles } from "./lib/source.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

const DECLARATION = /declare\s+module\s+["'](#hamur\/[^"']+)["']/g
const REFERENCE = /^\s*\/\/\/\s*<reference\s+path=["'][^"']*env\.d\.ts["']/m
const isTest = (file: string) => /\.test\.[cm]?[jt]sx?$|[\\/]test[\\/]|\.d\.ts$/.test(file)

/** A package's `#hamur/…` declarations must reach every program that reads a file importing them, by its type template or by the importing file. */
export function checkModuleTypes(root: string): Violation[] {
  const violations: Violation[] = []
  for (const dir of packageDirs(root)) {
    const env = join(dir, "src/env.d.ts")
    if (!existsSync(env)) continue
    const specifiers = [...readFileSync(env, "utf8").matchAll(DECLARATION)].map((match) => match[1]!)
    if (!specifiers.length) continue
    const files = sourceFiles(join(dir, "src")).filter((file) => !isTest(file))
    const texts = new Map(files.map((file) => [file, readFileSync(file, "utf8")]))
    if ([...texts.values()].some((text) => text.includes("addTypeTemplate(") && /env\.d\.ts/.test(text))) continue
    for (const [file, text] of texts) {
      if (REFERENCE.test(text)) continue
      const lines = text.split("\n")
      lines.forEach((line, at) => {
        for (const specifier of specifiers) {
          const quoted = `["']${specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']`
          if (
            !/^\s*(?:(?:import|export)\b|\})/.test(line) ||
            !new RegExp(`(?:\\bfrom\\s*|^\\s*import\\s*|\\bimport\\s*\\(\\s*)${quoted}`).test(line)
          )
            continue
          violations.push({
            file: relativePath(root, file),
            line: at + 1,
            detail: `imports "${specifier}", declared in ${relativePath(root, env)}, which nothing references`,
          })
        }
      })
    }
  }
  return violations
}

if (import.meta.main) {
  const violations = checkModuleTypes(process.cwd())
  for (const v of violations) console.error(`check:module-types: ${v.file}:${v.line}: ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
