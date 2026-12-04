import { readdirSync, readFileSync, type Dirent } from "node:fs"
import { join, relative, sep } from "node:path"
import { normalizeName } from "../name.ts"

/** The files the scan reads, the ones that hold string literals of the app. */
export const SCAN_EXTENSIONS = /\.(?:[cm]?[jt]sx?|vue|svelte|css|html|mdx?)$/
const DECLARATIONS = /\.d\.[cm]?ts$/
const LITERAL = /"([^"\\\n]*)"|'([^'\\\n]*)'|`([^`\\$]*)`/g

export interface ScanRoot {
  /** The app's or a layer's directory; `include` and `exclude` are globs from here. */
  rootDir: string
  /** The folders below it to read. */
  dirs: string[]
  /** Folders inside `dirs` that are not read. */
  skip: string[]
}

export interface ScanRules {
  include: string[]
  exclude: string[]
}

export interface ScanSource {
  file: string
  /** From the app's `rootDir`. */
  relative: string
}

const MARKUP_SEPARATORS = /[\s"'<>=]+/

function* literalTokens(text: string, separator: RegExp = /\s+/): Generator<string> {
  for (const match of text.matchAll(LITERAL)) {
    for (const token of (match[1] ?? match[2] ?? match[3] ?? "").split(separator)) if (token !== "") yield token
  }
}

/** The icon names (`prefix:name`) that are string literals of `text` with a known prefix, in the order found. */
export function scanText(text: string, prefixes: readonly string[], selectorPrefix: string): string[] {
  const found = new Set<string>()
  for (const token of literalTokens(text)) {
    const name = normalizeName(token, prefixes, selectorPrefix)
    if (name && prefixes.includes(name.prefix)) found.add(`${name.prefix}:${name.name}`)
  }
  return [...found]
}

/** An icon class of the app: the class as written (`i-mdi-home`, `i-mdi:home`) and the icon it names (`mdi:home`). */
export interface IconClass {
  class: string
  name: string
}

/** The class tokens of the literals of `text` and, in a stylesheet, the `.i-…` selectors (`\:` for the colon), that name an icon of a known prefix. */
export function scanClassText(
  text: string,
  prefixes: readonly string[],
  selectorPrefix: string,
  stylesheet = false,
): IconClass[] {
  const found = new Map<string, IconClass>()
  const add = (token: string): void => {
    if (selectorPrefix === "" || !token.startsWith(selectorPrefix) || found.has(token)) return
    const name = normalizeName(token, prefixes, selectorPrefix)
    if (name && prefixes.includes(name.prefix)) found.set(token, { class: token, name: `${name.prefix}:${name.name}` })
  }
  if (stylesheet) {
    const escaped = selectorPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    for (const match of text.matchAll(new RegExp(`\\.(${escaped}[a-z0-9_-]+(?:\\\\:[a-z0-9_-]+)?)`, "gi")))
      add(match[1]!.replace("\\", ""))
  } else for (const token of literalTokens(text, MARKUP_SEPARATORS)) add(token)
  return [...found.values()]
}

function walk(dir: string, skip: ReadonlySet<string>, out: string[]): void {
  let entries: Dirent[]
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const path = join(dir, entry.name)
    if (entry.name.startsWith(".") || entry.name === "node_modules" || skip.has(path)) continue
    if (entry.isDirectory()) walk(path, skip, out)
    else if (SCAN_EXTENSIONS.test(entry.name) && !DECLARATIONS.test(entry.name)) out.push(path)
  }
}

/** The files below the `dirs` of each root, each once, narrowed by `include` and `exclude`. */
export function findSources(roots: ScanRoot[], appRoot: string, rules: ScanRules): ScanSource[] {
  const include = rules.include.map((pattern) => new Bun.Glob(pattern))
  const exclude = rules.exclude.map((pattern) => new Bun.Glob(pattern))
  const seen = new Set<string>()
  const out: ScanSource[] = []
  for (const root of roots) {
    const files: string[] = []
    for (const dir of root.dirs) walk(dir, new Set(root.skip), files)
    for (const file of files) {
      if (seen.has(file)) continue
      const own = relative(root.rootDir, file).split(sep).join("/")
      if ((include.length > 0 && !include.some((glob) => glob.match(own))) || exclude.some((glob) => glob.match(own)))
        continue
      seen.add(file)
      out.push({ file, relative: relative(appRoot, file).split(sep).join("/") })
    }
  }
  return out
}

/** Each icon name the sources write, with the first file that does. */
export function scanSources(
  sources: ScanSource[],
  prefixes: readonly string[],
  selectorPrefix: string,
): Map<string, string> {
  const found = new Map<string, string>()
  for (const source of sources) {
    let text: string
    try {
      text = readFileSync(source.file, "utf8")
    } catch {
      continue
    }
    for (const name of scanText(text, prefixes, selectorPrefix)) if (!found.has(name)) found.set(name, source.relative)
  }
  return found
}

/** Each icon class the sources write, with the icon it names and the first file that writes it. */
export function scanClassSources(
  sources: ScanSource[],
  prefixes: readonly string[],
  selectorPrefix: string,
): Map<string, { name: string; file: string }> {
  const found = new Map<string, { name: string; file: string }>()
  for (const source of sources) {
    let text: string
    try {
      text = readFileSync(source.file, "utf8")
    } catch {
      continue
    }
    for (const entry of scanClassText(text, prefixes, selectorPrefix, source.file.endsWith(".css")))
      if (!found.has(entry.class)) found.set(entry.class, { name: entry.name, file: source.relative })
  }
  return found
}
