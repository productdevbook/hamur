import { readFileSync } from "node:fs"
import { readFile, stat } from "node:fs/promises"
import { dirname, isAbsolute, relative, sep } from "node:path"
import { pathToFileURL } from "node:url"
import type { BunPlugin } from "bun"
import { addBunPlugin, defineModule, DiagnosticError } from "hamur/kit"
import type { Compiler, Scanner, Source, TailwindNode, TailwindOxide } from "./types.ts"
import { HAMUR_E7001 } from "./diagnostics/HAMUR_E7001.ts"
import { HAMUR_E7002 } from "./diagnostics/HAMUR_E7002.ts"

const DIRECTIVES =
  /@import\s+(?:url\()?["']tailwindcss(?:["'/])|@(?:apply|theme|source|utility|variant|plugin|custom-variant|config)\b/
const COMMENT = /\/\*[\s\S]*?\*\//g

/** Whether a stylesheet is Tailwind's: it imports `tailwindcss` or uses one of its directives. */
export const usesTailwind = (css: string): boolean => DIRECTIVES.test(css.replace(COMMENT, ""))

const missing = (name: string) => new DiagnosticError(HAMUR_E7001, { name })

function resolveFrom(name: string, rootDir: string): string | undefined {
  try {
    return Bun.resolveSync(name, rootDir)
  } catch {
    return undefined
  }
}

/** The installed `tailwindcss` must be version 4. */
export function checkTailwindVersion(rootDir: string): string {
  const file = resolveFrom("tailwindcss/package.json", rootDir)
  if (file === undefined) throw missing("tailwindcss")
  const { version } = JSON.parse(readFileSync(file, "utf8")) as { version?: unknown }
  const found = typeof version === "string" ? version : "unknown"
  if (!found.startsWith("4.")) throw new DiagnosticError(HAMUR_E7002, { version: found })
  return found
}

async function importFromRoot<T>(name: string, rootDir: string): Promise<T> {
  const file = resolveFrom(name, rootDir)
  if (file === undefined) throw missing(name)
  return (await import(pathToFileURL(file).href)) as T
}

interface Sheet {
  text: string
  compiler: Compiler
  scanner: Scanner
  candidates: Set<string>
  dependencies: Map<string, number | null>
  css: string
}

const mtime = async (file: string): Promise<number | null> => {
  try {
    return (await stat(file)).mtimeMs
  } catch {
    return null
  }
}

async function stale(sheet: Sheet): Promise<boolean> {
  for (const [file, time] of sheet.dependencies) if ((await mtime(file)) !== time) return true
  return false
}

export interface TailwindSetup {
  rootDir: string
  /** Directories of the app that are written by builds, kept out of the scan. */
  ignored: string[]
}

/** The `.css` files that use Tailwind compile through `@tailwindcss/node` with the candidates of `@tailwindcss/oxide`; every other file is left to Bun. */
export function tailwindPlugin({ rootDir, ignored }: TailwindSetup): BunPlugin {
  const sheets = new Map<string, Sheet>()
  const libraries = Promise.all([
    importFromRoot<TailwindNode>("@tailwindcss/node", rootDir),
    importFromRoot<TailwindOxide>("@tailwindcss/oxide", rootDir),
  ])
  libraries.catch(() => {})
  const features = (node: TailwindNode) =>
    node.Features.AtApply |
    node.Features.JsPluginCompat |
    node.Features.ThemeFunction |
    node.Features.Utilities |
    node.Features.Variants

  async function create(path: string, text: string): Promise<Sheet | undefined> {
    const [node, oxide] = await libraries
    const dependencies = new Map<string, number | null>()
    const reading: Promise<void>[] = []
    const compiler = await node.compile(text, {
      base: dirname(path),
      shouldRewriteUrls: true,
      onDependency: (file) => void reading.push(mtime(file).then((time) => void dependencies.set(file, time))),
    })
    await Promise.all(reading)
    if (!(compiler.features & features(node))) return undefined
    const roots: Source[] =
      compiler.root === "none"
        ? []
        : compiler.root === null
          ? [{ base: rootDir, pattern: "**/*", negated: false }]
          : [{ ...compiler.root, negated: false }]
    const skipped = ignored.map((directory) => ({ base: rootDir, pattern: `${directory}/**`, negated: true }))
    const scanner = new oxide.Scanner({ sources: [...roots, ...compiler.sources, ...(roots.length ? skipped : [])] })
    return { text, compiler, scanner, candidates: new Set(), dependencies, css: "" }
  }

  return {
    name: "hamur-tailwind",
    setup(build) {
      // The server build drops CSS itself; the plugin is in `build.plugins` so the `?inline` child process gets it too.
      if (build.config?.define?.["import.meta.server"] === "true") return
      build.onLoad({ filter: /\.css$/, namespace: "file" }, async ({ path }) => {
        const text = await readFile(path, "utf8")
        if (!usesTailwind(text)) return undefined
        let sheet = sheets.get(path)
        if (!sheet || sheet.text !== text || (await stale(sheet))) {
          sheet = await create(path, text)
          if (!sheet) {
            sheets.delete(path)
            return undefined
          }
          sheets.set(path, sheet)
        }
        const before = sheet.candidates.size
        for (const candidate of sheet.scanner.scan()) sheet.candidates.add(candidate)
        if (sheet.css === "" || sheet.candidates.size !== before)
          sheet.css = sheet.compiler.build([...sheet.candidates])
        return { contents: sheet.css, loader: "css" }
      })
    },
  }
}

export default defineModule<Record<string, never>>({
  meta: {
    name: "tailwind",
    compatibility: { frameworks: ["angular", "html", "preact", "qwik", "react", "solid", "svelte", "vue"] },
  },
  setup(_, hamur) {
    const { rootDir, buildDir, outputDir } = hamur.options
    checkTailwindVersion(rootDir)
    const ignored = [buildDir, outputDir].flatMap((directory) => {
      const path = isAbsolute(directory) ? relative(rootDir, directory) : directory
      return path === "" || path.startsWith("..") || isAbsolute(path) ? [] : [path.split(sep).join("/")]
    })
    addBunPlugin(tailwindPlugin({ rootDir, ignored }), { client: true, server: true })
  },
})
