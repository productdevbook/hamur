import { existsSync } from "node:fs"
import { dirname, join, sep } from "node:path"
import type { Adapter, AdapterBuildContext } from "../adapter/types.ts"
import type { HamurContext } from "./context.ts"
import { realPath } from "./paths.ts"
import type { ChainStep } from "./transform-chain.ts"

const JSX_FILE = /\.[jt]sx$/
const JSX_PRAGMA = /@jsx(?:ImportSource|Runtime|Frag)?\b/

/** The source with a `@jsxImportSource` pragma on its first line, so the lines of a source map stay where they are; a file with its own pragma is left alone. */
export function withJsxImportSource(source: string, importSource: string): string {
  return JSX_PRAGMA.test(source) ? source : `/** @jsxImportSource ${importSource} */ ${source}`
}

export interface IslandScope {
  /** Whether `path` is under `app/islands/`. */
  inIslands(path: string): boolean
  /** Whether a hook of a second library's plugin runs for a file or an importer: an island file, code in `node_modules` or in the adapter's own package, and any module outside the file namespace the plugin made itself. */
  applies(path: string, namespace: string | undefined): boolean
}

/** The directory of the package holding `file`, the first with a `package.json` above it. */
function packageDir(file: string): string {
  let dir = dirname(file)
  while (!existsSync(join(dir, "package.json")) && dirname(dir) !== dir) dir = dirname(dir)
  return dir
}

export function islandScope(hamur: HamurContext, adapter: Adapter): IslandScope {
  const dir = join(hamur.options.srcDir, "islands")
  const prefixes = [...new Set([dir, realPath(dir)])].map((prefix) => prefix + sep)
  const own = packageDir(realPath(Bun.resolveSync(adapter.serverEntry, hamur.options.rootDir))) + sep
  const inIslands = (path: string) => prefixes.some((prefix) => path.startsWith(prefix))
  return {
    inIslands,
    applies: (path, namespace) =>
      (namespace !== undefined && namespace !== "file") ||
      inIslands(path) ||
      path.startsWith(own) ||
      path.includes(`${sep}node_modules${sep}`),
  }
}

/**
 * `plugin` with its `onLoad` and `onResolve` hooks limited to `scope`, so no file of the app outside `app/islands/` passes
 * through it. A result of `onLoad` for a JSX island file gets the library's JSX import source (`jsx`).
 */
function scoped(plugin: Bun.BunPlugin, scope: IslandScope, jsx: string | undefined): Bun.BunPlugin {
  return {
    ...plugin,
    setup(build) {
      const limited = new Proxy(build, {
        get(target, key) {
          if (key === "onLoad") {
            return (constraints: Bun.PluginConstraints, callback: Bun.OnLoadCallback) =>
              target.onLoad(constraints, async (args) => {
                if (!scope.applies(args.path, args.namespace)) return undefined
                const result = (await callback(args)) as Bun.OnLoadResultSourceCode | Bun.OnLoadResultObject | undefined
                if (
                  jsx &&
                  result &&
                  typeof result === "object" &&
                  "contents" in result &&
                  typeof result.contents === "string" &&
                  scope.inIslands(args.path) &&
                  JSX_FILE.test(args.path) &&
                  (result.loader === "tsx" || result.loader === "jsx")
                ) {
                  return { ...result, contents: withJsxImportSource(result.contents, jsx) }
                }
                return result
              })
          }
          if (key === "onResolve") {
            return (constraints: Bun.PluginConstraints, callback: Bun.OnResolveCallback) =>
              target.onResolve(constraints, (args) =>
                scope.applies(args.importer, args.namespace) ? callback(args) : undefined,
              )
          }
          const value = Reflect.get(target, key, target)
          return typeof value === "function" ? value.bind(target) : value
        },
      })
      return plugin.setup(limited)
    },
  }
}

/** A loader step giving a `.tsx` or `.jsx` island of `adapter` its JSX import source, whatever plugin loaded it, while the code is still JSX. */
export function islandJsxSteps(adapter: Adapter, scope: IslandScope): ChainStep[] {
  const importSource = adapter.jsx?.importSource
  if (!importSource) return []
  return [
    {
      name: `hamur-island-jsx-${adapter.name}`,
      files: JSX_FILE,
      sees: (path, namespace) =>
        namespace === "file" &&
        JSX_FILE.test(path) &&
        scope.inIslands(path) &&
        adapter.extensions.some((extension) => path.endsWith(extension)),
      transform: (code, { loader }) =>
        loader === "tsx" || loader === "jsx" ? withJsxImportSource(code, importSource) : undefined,
    },
  ]
}

/**
 * The compiler plugins of the second libraries on both targets, each limited to the files under `app/islands/`
 * and given the library's JSX settings (`adapter.jsx`); html pages and every other file never pass through them.
 */
export function islandLibraryPlugins(hamur: HamurContext, ctx: AdapterBuildContext): Bun.BunPlugin[] {
  return (hamur.islandLibraries ?? []).flatMap((adapter) => {
    const scope = islandScope(hamur, adapter)
    return (adapter.plugins?.(ctx) ?? []).map((plugin) => scoped(plugin, scope, adapter.jsx?.importSource))
  })
}
