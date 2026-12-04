import { realpathSync } from "node:fs"
import { dirname, extname, join, relative, sep } from "node:path"
import { pathToFileURL } from "node:url"

/** The import statement a value of a config file came from. */
export interface ImportSource {
  /** As written in the import statement: `"@hamur/db"`, `"./modules/sitemap.ts"`. */
  specifier: string
  file: string
}

const sources = new WeakMap<object, ImportSource>()
const read = new Set<string>()
const LOADERS: Record<string, Bun.JavaScriptLoader> = {
  ".ts": "ts",
  ".mts": "ts",
  ".cts": "ts",
  ".tsx": "tsx",
  ".js": "js",
  ".mjs": "js",
  ".cjs": "js",
  ".jsx": "jsx",
}

/**
 * Records each value that the modules `file` imports export, by the specifier of its import statement. `file` has been
 * imported already, so each import resolves to the module instance it holds and importing it again runs nothing.
 */
export async function readImportSources(file: string): Promise<void> {
  if (read.has(file)) return
  read.add(file)
  let imports: Bun.Import[]
  try {
    imports = new Bun.Transpiler({ loader: LOADERS[extname(file)] ?? "ts" }).scanImports(await Bun.file(file).text())
  } catch {
    return
  }
  const dir = dirname(file)
  const realDir = realpathSync(dir)
  for (const { path: specifier, kind } of imports) {
    if (kind !== "import-statement") continue
    let target: string
    let exports: Record<string, unknown>
    try {
      target = Bun.resolveSync(specifier, dir)
      exports = (await import(pathToFileURL(target).href)) as Record<string, unknown>
    } catch {
      continue
    }
    for (const value of Object.values(exports)) {
      if ((typeof value === "object" && value !== null) || typeof value === "function") {
        if (!sources.has(value))
          sources.set(value, {
            specifier,
            file: target.startsWith(realDir + sep) ? join(dir, relative(realDir, target)) : target,
          })
      }
    }
  }
}

export function importSource(value: unknown): ImportSource | undefined {
  return (typeof value === "object" && value !== null) || typeof value === "function" ? sources.get(value) : undefined
}

export const isPackageSpecifier = (specifier: string): boolean =>
  !specifier.startsWith(".") && !specifier.startsWith("/") && !/^[a-z]+:/i.test(specifier)

export function packageNameOf(specifier: string): string {
  const parts = specifier.split("/")
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!
}

/** The name an import of `specifier` binds in the messages and edits: `@hamur/og-image` → `ogImage`, `./modules/a/module.ts` → `a`. */
export function importName(specifier: string): string {
  const parts = specifier
    .split(/[?#]/)[0]!
    .split("/")
    .filter((part) => part !== "" && part !== "." && part !== "..")
  let base = (parts.at(-1) ?? "module").replace(/\.[cm]?[jt]sx?$/, "")
  if ((base === "index" || base === "module") && parts.length > 1) base = parts.at(-2)!.replace(/^@/, "")
  const name = base.replace(/[^A-Za-z0-9_]+(.)?/g, (_, next: string | undefined) => (next ?? "").toUpperCase())
  return name === "" ? "module" : /^[0-9]/.test(name) ? `_${name}` : name
}
