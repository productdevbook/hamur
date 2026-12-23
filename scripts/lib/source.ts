import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { mask } from "../../packages/hamur/src/build/source-scan.ts"
import { slashPath } from "../../packages/hamur/src/shared/slash-path.ts"

const SOURCE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/

/** `ui` and `ui-*` under `packages/`, `apps/`, `tests/` and `scripts/` are the UI libraries, with their own tooling (`scripts/ui/`) and no part in the checks of the server packages or in their releases. */
export const UI_FOLDER = /(?:^|[\\/])(?:packages|apps|tests|scripts)[\\/]ui(?:-[^\\/]+)?$/

export function isUiFolder(path: string): boolean {
  return UI_FOLDER.test(path)
}

/** `to` as seen from `from`, with `/` on every platform: what a check reports and what a manifest or a module names. */
export function relativePath(from: string, to: string): string {
  return slashPath(relative(from, to))
}

export function sourceFiles(dir: string, pattern: RegExp = SOURCE_FILE): string[] {
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return []
  }
  const out: string[] = []
  for (const name of entries.sort()) {
    if (name === "node_modules") continue
    const path = join(dir, name)
    if (isUiFolder(path)) continue
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path, pattern))
    else if (pattern.test(name)) out.push(path)
  }
  return out
}

export function packageDirs(root: string): string[] {
  const base = join(root, "packages")
  let names: string[]
  try {
    names = readdirSync(base)
  } catch {
    return []
  }
  return names
    .sort()
    .map((name) => join(base, name))
    .filter((dir) => statSync(dir).isDirectory() && !isUiFolder(dir))
}

/** The packages a release builds and publishes: `packageDirs` without those whose manifest says `"private": true`, which are not released yet. */
export function releasedDirs(root: string): string[] {
  return packageDirs(root).filter((dir) => readPackageJson(dir)?.private !== true)
}

export function packageSourceFiles(packageDir: string): string[] {
  return [...sourceFiles(join(packageDir, "src")), ...sourceFiles(join(packageDir, "bin"))]
}

export function readPackageJson(dir: string): Record<string, unknown> | undefined {
  try {
    return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
  } catch {
    return undefined
  }
}

export function lineOf(text: string, index: number): number {
  let line = 1
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++
  return line
}

export function lineOfKey(text: string, key: string): number {
  const index = text.indexOf(`"${key}"`)
  return index === -1 ? 1 : lineOf(text, index)
}

export interface JsdocBlock {
  /** Offset of the opening `/**`. */
  index: number
  text: string
}

/** The `/** … *\/` blocks of a source text; a `/**` inside a string is not one. */
export function jsdocBlocks(text: string, jsx: boolean): JsdocBlock[] {
  const masked = mask(text, { jsx, keepStrings: true })
  const blocks: JsdocBlock[] = []
  let from = 0
  for (;;) {
    const index = text.indexOf("/**", from)
    if (index === -1) return blocks
    const end = text.indexOf("*/", index + 3)
    const stop = end === -1 ? text.length : end + 2
    if (masked[index] === " ") blocks.push({ index, text: text.slice(index, stop) })
    from = stop
  }
}
