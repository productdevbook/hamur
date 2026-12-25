import { existsSync, readFileSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"
import type { HamurContext } from "./context.ts"
import { fileLibraries, type FileLibraries, type LibraryFolder } from "./island-plugins.ts"
import { foreignIslands, islandOfFile } from "./islands.ts"
import { sourceDirs } from "./layers.ts"
import { jsxOf, mask, scriptBlocks } from "./source-scan.ts"
import { realPath } from "./paths.ts"
import type { ChainStep } from "./transform-chain.ts"

const SPECIFIERS = /(?:\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\1/g

export function* islandSpecifiers(source: string, file?: string): Generator<string> {
  const blocks =
    file && /\.(?:vue|svelte)$/.test(file) ? scriptBlocks(source) : [{ start: 0, end: source.length, lang: undefined }]
  for (const { start, end, lang } of blocks) {
    const code = mask(source.slice(start, end), { jsx: lang === undefined ? jsxOf(file ?? "") : lang.endsWith("x") })
    for (const match of code.matchAll(SPECIFIERS)) {
      const close = start + match.index + match[0].length - 1
      yield source.slice(close - match[2]!.length, close)
    }
  }
}

const COMPONENT = /\.(?:[jt]sx|vue|svelte)$/
const EXTENSION = /\.[cm]?[jt]sx?$|\.vue$|\.svelte$/

/** The `package.json` `imports` key of `root` whose target is `./<srcDir>/*`, as its prefix (`#app/`); `undefined` without one. */
export function srcImportsKey(root: string, srcDir: string): string | undefined {
  const file = join(root, "package.json")
  if (!existsSync(file)) return undefined
  let imports: Record<string, unknown> = {}
  try {
    imports = (JSON.parse(readFileSync(file, "utf8")) as { imports?: Record<string, unknown> }).imports ?? {}
  } catch {
    return undefined
  }
  const wanted = `./${slashPath(relative(root, srcDir))}/*`
  for (const [key, target] of Object.entries(imports)) {
    const value = typeof target === "string" ? target : (target as { default?: unknown } | null)?.default
    if (key.endsWith("/*") && value === wanted) return key.slice(0, -1)
  }
  return undefined
}

/** The path an error names a file by: relative to the project root, reached through a symlink or not. */
function shownFrom(rootDir: string): (file: string) => string {
  const realRoot = realPath(rootDir)
  return (file) => slashPath(relative(file.startsWith(`${realRoot}${sep}`) ? realRoot : rootDir, file))
}

/** A file of the library folder `from` takes no component file of the app that another library compiles. */
function refuseOtherLibrary(
  libraries: FileLibraries,
  from: LibraryFolder,
  shown: (file: string) => string,
  importer: string,
  file: string,
): void {
  if (!COMPONENT.test(file)) return
  const library = libraries.of(file)
  if (library !== undefined && library !== from.library)
    throw new DiagnosticError(
      "HAMUR_E1356",
      diagnostic("HAMUR_E1356", { file: shown(importer), module: shown(file), library, own: from.library }),
    )
}

/**
 * The matches a glob in `importer` holds, under the same rules as an import: of a library folder the importer is not in,
 * only its islands; a glob inside a library folder that matches a component file another library compiles fails.
 */
export function libraryGlobFiles<T extends readonly [file: string, ...rest: unknown[]]>(
  hamur: HamurContext,
  importer: string,
  matches: T[],
): T[] {
  if (!hamur.islandLibraries?.length) return matches
  const libraries = fileLibraries(hamur)
  const from = libraries.folderOf(importer)
  const shown = shownFrom(hamur.options.rootDir)
  return matches.filter(([file]) => {
    const to = libraries.folderOf(file)
    if (to) return to.library === from?.library || islandOfFile(hamur, file) !== undefined
    if (from) refuseOtherLibrary(libraries, from, shown, importer, file)
    return true
  })
}

/**
 * The check of imports across a library folder: from outside it only its islands, by the `imports` specifier without an
 * extension; from inside it no app file another library compiles.
 */
export function islandImportsStep(hamur: HamurContext): ChainStep {
  const { rootDir } = hamur.options
  const libraries = fileLibraries(hamur)
  const islands = new Map(
    foreignIslands(hamur).flatMap((entry) =>
      [...new Set([entry.file, realPath(entry.file)])].map((file) => [file, entry]),
    ),
  )
  const srcDirs = sourceDirs(hamur.options).flatMap(({ srcDir }) => [...new Set([srcDir, realPath(srcDir)])])
  const keys = new Map<string, string | undefined>()
  const keyOf = (root: string, srcDir: string) => {
    if (!keys.has(srcDir)) keys.set(srcDir, srcImportsKey(root, srcDir))
    return keys.get(srcDir)
  }
  const shown = shownFrom(rootDir)
  return {
    name: "hamur:island-imports",
    check: true,
    files: /\.(?:[cm]?[jt]sx?|vue|svelte)$/,
    sees: (path, namespace) =>
      namespace === "file" &&
      !path.includes(`${sep}node_modules${sep}`) &&
      srcDirs.some((dir) => path.startsWith(`${dir}${sep}`)),
    transform(code, { path, source }) {
      const from = libraries.folderOf(path)
      for (const specifier of islandSpecifiers(source ?? code, path)) {
        if (!/^[.#/]/.test(specifier)) continue
        let file: string
        try {
          file = realPath(Bun.resolveSync(specifier, dirname(path)))
        } catch {
          continue
        }
        const to = libraries.folderOf(file)
        if (to && to.library !== from?.library) {
          const island = islands.get(file)
          const folder = `${shown(to.dir)}/`
          if (!island)
            throw new DiagnosticError(
              "HAMUR_E1354",
              diagnostic("HAMUR_E1354", { file: shown(path), module: shown(file), folder }),
            )
          if (/^[./]/.test(specifier) || EXTENSION.test(specifier)) {
            const layer = sourceDirs(hamur.options).find(({ srcDir }) => to.dir.startsWith(`${srcDir}${sep}`))
            const srcDir = layer?.srcDir ?? hamur.options.srcDir
            const root =
              [hamur.options.rootDir, ...hamur.options.layers.map((entry) => entry.rootDir)].find((dir) =>
                srcDir.startsWith(`${dir}${sep}`),
              ) ?? rootDir
            const key = keyOf(root, srcDir)
            const name = slashPath(relative(srcDir, island.file)).replace(EXTENSION, "")
            const values = { importer: shown(path), island: shown(island.file), specifier: JSON.stringify(specifier) }
            throw new DiagnosticError(
              "HAMUR_E1355",
              diagnostic("HAMUR_E1355", {
                ...values,
                fix: key
                  ? `import an island of another library as "${key}${name}", without an extension`
                  : `add "#${slashPath(relative(root, srcDir))}/*": "./${slashPath(relative(root, srcDir))}/*" to imports in package.json and import it as "#${slashPath(relative(root, srcDir))}/${name}"`,
              }),
            )
          }
          continue
        }
        if (from && !to) refuseOtherLibrary(libraries, from, shown, path, file)
      }
      return undefined
    },
  }
}
