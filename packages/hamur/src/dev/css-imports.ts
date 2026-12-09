import type { BunPlugin, ImportKind } from "bun"
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import { importHook, withImportHooks } from "../build/import-hooks.ts"
import { mapImport } from "../build/imports.ts"
import { realPath } from "../build/paths.ts"

const SCRIPT_KINDS: readonly ImportKind[] = ["import-statement", "dynamic-import", "require-call"]

/**
 * Bun 1.4.5's dev bundler drops a stylesheet from the page when the page is requested while the stylesheet fails to build,
 * if a plugin's `onResolve` matched the script import that names it, and fixing the file does not bring it back. Hamur matches
 * every `#` import, so a script's `#` import of a stylesheet resolves to a module in `dir` that imports the file by a relative path.
 */
export function cssImportsPlugin(dir: string): BunPlugin {
  return withImportHooks({ name: "hamur-css-imports", setup() {} }, [
    importHook({
      name: "hamur:dev-css-imports",
      filter: { id: /^#[^?]*\.css$/, kind: SCRIPT_KINDS },
      resolve: ({ path, importer }) => {
        if (!importer || path.endsWith(".module.css")) return undefined
        const target = mapImport(path, dirname(importer))
        if (target === path) return undefined
        let css: string
        try {
          css = Bun.resolveSync(target, dirname(importer))
        } catch {
          if (!existsSync(target)) return undefined
          css = target
        }
        mkdirSync(dir, { recursive: true })
        const real = realPath(dir)
        const proxy = join(real, `${Bun.hash(realPath(css)).toString(36)}.js`)
        const specifier = relative(real, realPath(css)).split(sep).join("/")
        if (!existsSync(proxy))
          writeFileSync(proxy, `import ${JSON.stringify(specifier.startsWith(".") ? specifier : `./${specifier}`)};\n`)
        return { path: proxy }
      },
    }),
  ])
}
