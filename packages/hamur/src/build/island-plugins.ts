import { existsSync, readFileSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import type { Adapter, AdapterBuildContext } from "../adapter/types.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"
import type { HamurContext } from "./context.ts"
import { realPath } from "./paths.ts"
import type { ChainStep } from "./transform-chain.ts"
import { VIRTUAL_NAMESPACE } from "./vfs.ts"

const JSX_FILE = /\.[jt]sx$/
const SVELTE_MODULE = /\.svelte\.[jt]s$/
const JSX_PRAGMA = /@jsx(?:ImportSource|Runtime|Frag)?\b/
const COMPILER_SOURCE = /\.(?:[jt]sx|mdx)$/
const NODE_MODULES = /[\\/]node_modules[\\/]/
/** The JSX libraries and the package each one's files depend on. */
const JSX_PACKAGES: ReadonlyArray<[library: string, pkg: string]> = [
  ["react", "react"],
  ["preact", "preact"],
  ["solid", "solid-js"],
]

/** The packages of each library besides its adapter, `@hamur/adapter-<library>`; a name ending in `/` is a scope. */
const LIBRARY_PACKAGES: Readonly<Record<string, readonly string[]>> = {
  react: ["react", "react-dom", "scheduler"],
  preact: ["preact"],
  vue: ["vue", "@vue/"],
  svelte: ["svelte"],
  solid: ["solid-js"],
  angular: ["@angular/"],
}

/** The source with a `@jsxImportSource` pragma on its first line, so the lines of a source map stay where they are; a file with its own pragma is left alone. */
export function withJsxImportSource(source: string, importSource: string): string {
  return JSX_PRAGMA.test(source) ? source : `/** @jsxImportSource ${importSource} */ ${source}`
}

/** A library folder, `app/islands/<library>/` of the app or of a layer. */
export interface LibraryFolder {
  library: string
  dir: string
}

export interface FileLibraries {
  framework: string
  /** The library folders of the listed libraries in the app and every layer, highest priority first. */
  folders: LibraryFolder[]
  /**
   * The library whose adapter compiles `path`: a file of a library folder is its library's; a package's `.vue` is vue's, `.svelte`, `.svelte.ts`
   * and `.svelte.js` svelte's; any file of a library's adapter or of that library's own packages (`vue`, `@vue/*`, `svelte`, ...) is that library's,
   * of the framework or a listed one; a `.tsx` or `.jsx` is the one of react, preact and solid in use that names its nearest folder
   * below the package (`solid/Button.tsx`), else the one its `package.json` names, else the framework's, and any other file of a
   * package is no library's (`undefined`); every other file is the framework's.
   */
  of(path: string): string | undefined
  /** The library folder holding `path`, if any. */
  folderOf(path: string): LibraryFolder | undefined
  /** Whether a hook of `adapter`'s plugins or transforms runs for `path` in `namespace`. */
  sees(adapter: string, path: string, namespace?: string): boolean
}

const cache = new WeakMap<HamurContext, FileLibraries>()

const inside = (dir: string, path: string): boolean => path.startsWith(dir + sep)

/** The library of every file of the app, read from paths and `package.json` files only. */
export function fileLibraries(hamur: HamurContext): FileLibraries {
  const cached = cache.get(hamur)
  if (cached) return cached
  const { options } = hamur
  const framework = options.framework
  const listed = (hamur.islandLibraries ?? []).map(({ name }) => name)
  const srcDirs = [options.srcDir, ...(options.layers ?? []).map((layer) => layer.srcDir)]
  const folders = srcDirs.flatMap((srcDir) =>
    listed.map((library) => ({ library, dir: join(srcDir, "islands", library) })),
  )
  const prefixes = folders.flatMap((folder) =>
    [...new Set([folder.dir, realPath(folder.dir)])].map((dir) => ({ folder, dir })),
  )
  const roots = [options.rootDir, ...(options.layers ?? []).map((layer) => layer.rootDir)].flatMap((root) => [
    ...new Set([root, realPath(root)]),
  ])
  const packageLibraries = [framework, ...listed].map(
    (library) =>
      [
        library,
        (name: string) =>
          name === `@hamur/adapter-${library}` ||
          (LIBRARY_PACKAGES[library] ?? []).some((pkg) => (pkg.endsWith("/") ? name.startsWith(pkg) : name === pkg)),
      ] as const,
  )
  const jsxLibraries = JSX_PACKAGES.filter(([library]) => library === framework || listed.includes(library))
  const packageDirs = new Map<string, string | undefined>()
  const manifests = new Map<string, { name?: string; names: Set<string> }>()

  const packageDir = (dir: string): string | undefined => {
    if (packageDirs.has(dir)) return packageDirs.get(dir)
    const found = existsSync(join(dir, "package.json"))
      ? dir
      : dirname(dir) === dir
        ? undefined
        : packageDir(dirname(dir))
    packageDirs.set(dir, found)
    return found
  }
  const manifest = (dir: string) => {
    let read = manifests.get(dir)
    if (!read) {
      let json: { name?: unknown; dependencies?: object; peerDependencies?: object } = {}
      try {
        json = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as typeof json
      } catch {}
      read = {
        ...(typeof json.name === "string" ? { name: json.name } : {}),
        names: new Set([...Object.keys(json.dependencies ?? {}), ...Object.keys(json.peerDependencies ?? {})]),
      }
      manifests.set(dir, read)
    }
    return read
  }
  /** The package directory of a file that belongs to no app or layer, `undefined` for one of the app or a layer. */
  const packageOf = (path: string): string | undefined => {
    const own = packageDir(dirname(path))
    for (const root of roots) {
      if (!inside(root, path)) continue
      const rest = relative(root, path).split(sep)
      if (rest.includes("node_modules")) continue
      if (own === undefined || own === root || !inside(root, own)) return undefined
    }
    return own
  }
  const folderOf = (path: string): LibraryFolder | undefined => prefixes.find(({ dir }) => inside(dir, path))?.folder

  const of = (path: string): string | undefined => {
    const folder = folderOf(path)
    if (folder) return folder.library
    const pkg = packageOf(path)
    if (pkg === undefined) return framework
    if (path.endsWith(".vue")) return "vue"
    if (path.endsWith(".svelte") || SVELTE_MODULE.test(path)) return "svelte"
    const read = manifest(pkg)
    const owner = read.name === undefined ? undefined : packageLibraries.find(([, owns]) => owns(read.name!))?.[0]
    if (owner) return owner
    if (!JSX_FILE.test(path)) return undefined
    const nearest = relative(pkg, dirname(path))
      .split(sep)
      .findLast((segment) => jsxLibraries.some(([library]) => library === segment))
    if (nearest) return nearest
    const named = jsxLibraries.filter(([, name]) => read.names.has(name))
    if (named.length > 1)
      throw new DiagnosticError(
        "HAMUR_E1357",
        diagnostic("HAMUR_E1357", {
          file: slashPath(relative(options.rootDir, path)),
          package: read.name ?? slashPath(relative(options.rootDir, pkg)),
          libraries: named.map(([, name]) => name).join(" and "),
          extension: path.slice(path.lastIndexOf(".")),
        }),
      )
    return named[0]?.[0] ?? framework
  }

  const result: FileLibraries = {
    framework,
    folders,
    of,
    folderOf,
    sees(adapter, path, namespace) {
      if ((namespace !== undefined && namespace !== "file") || !path) return true
      const library = of(path)
      if (library === adapter) return true
      return library === undefined && (adapter === framework || adapter === "angular")
    },
  }
  cache.set(hamur, result)
  return result
}

/** `AdapterBuildContext.roots` and `excluded` of `adapter`: the framework compiles its `srcDir` and each layer's but the library folders; an island library its folders. */
export function adapterRoots(hamur: HamurContext, adapter: string): Pick<AdapterBuildContext, "roots" | "excluded"> {
  const { options } = hamur
  if (adapter === options.framework) {
    const listed = new Set((hamur.islandLibraries ?? []).map(({ name }) => name))
    return {
      roots: [options.srcDir, ...(options.layers ?? []).map((layer) => layer.srcDir)],
      excluded: [options.srcDir, ...(options.layers ?? []).map((layer) => layer.srcDir)].flatMap((srcDir) =>
        [...listed].map((library) => join(srcDir, "islands", library)),
      ),
    }
  }
  return {
    roots: [options.srcDir, ...(options.layers ?? []).map((layer) => layer.srcDir)].map((srcDir) =>
      join(srcDir, "islands", adapter),
    ),
    excluded: [],
  }
}

/**
 * `plugin` with its `onLoad` and `onResolve` hooks limited to the files of `adapter`'s library (an importer's, for `onResolve`).
 * A result of `onLoad` for a JSX file of a library that is not the framework gets the library's JSX import source (`jsx`).
 */
function scoped(plugin: Bun.BunPlugin, libraries: FileLibraries, adapter: Adapter): Bun.BunPlugin {
  const jsx = adapter.name === libraries.framework ? undefined : adapter.jsx?.importSource
  // the client module of a page imports the style blocks of every library the page renders
  const styleIds = `hamur-${adapter.name}-style:`
  return {
    ...plugin,
    setup(build) {
      const limited = new Proxy(build, {
        get(target, key) {
          if (key === "onLoad") {
            return (constraints: Bun.PluginConstraints, callback: Bun.OnLoadCallback) =>
              target.onLoad(constraints, async (args) => {
                if (!libraries.sees(adapter.name, args.path, args.namespace)) return undefined
                const result = (await callback(args)) as Bun.OnLoadResultSourceCode | Bun.OnLoadResultObject | undefined
                if (
                  jsx &&
                  result &&
                  typeof result === "object" &&
                  "contents" in result &&
                  typeof result.contents === "string" &&
                  args.namespace === "file" &&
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
                args.path.startsWith(styleIds) ||
                (args.namespace === VIRTUAL_NAMESPACE
                  ? adapter.name === libraries.framework
                  : libraries.sees(adapter.name, args.importer, args.namespace))
                  ? callback(args)
                  : undefined,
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

/**
 * An export that is no component: Bun's Fast Refresh accepts, over the island's own `accept`, the update of each JSX module whose
 * every export is one, and would keep it from the island.
 */
const NO_FAST_REFRESH = "\nexport const __hamurIslandLibrary = 0;\n"

/**
 * A loader step giving a `.tsx` or `.jsx` file of island library `adapter` its JSX import source, whatever plugin loaded it, while the
 * code is still JSX; `devClient` keeps React's Fast Refresh off it.
 */
export function islandJsxSteps(adapter: Adapter, libraries: FileLibraries, devClient = false): ChainStep[] {
  const importSource = adapter.jsx?.importSource
  if (!importSource || adapter.name === libraries.framework) return []
  return [
    {
      name: `hamur-island-jsx-${adapter.name}`,
      files: JSX_FILE,
      sees: (path, namespace) => namespace === "file" && JSX_FILE.test(path) && libraries.of(path) === adapter.name,
      transform: (code, { loader }) =>
        loader === "tsx" || loader === "jsx"
          ? `${withJsxImportSource(code, importSource)}${devClient ? NO_FAST_REFRESH : ""}`
          : undefined,
    },
  ]
}

/** A loader step opting each JSX module that is not react's out of the React Compiler, which Bun sets for the whole build. */
export function reactCompilerOptOutStep(libraries: FileLibraries): ChainStep {
  return {
    name: "hamur:react-compiler-opt-out",
    files: COMPILER_SOURCE,
    // Bun compiles nothing of `node_modules`; a plugin's result may be JSX whatever its file's extension.
    sees: (path, namespace, loaded) =>
      namespace === "file" &&
      !NODE_MODULES.test(path) &&
      (loaded || COMPILER_SOURCE.test(path)) &&
      libraries.of(path) !== "react",
    transform: (code, { loader }) => (loader === "tsx" || loader === "jsx" ? `"use no memo"; ${code}` : undefined),
  }
}

/**
 * The compiler plugins of the framework and of each island library on one target, each limited to its library's files and an
 * island library's given its JSX import source; without island libraries the framework's plugins as they are.
 */
export function libraryPlugins(hamur: HamurContext, ctx: (adapter: Adapter) => AdapterBuildContext): Bun.BunPlugin[] {
  const own = hamur.adapter.plugins?.(ctx(hamur.adapter)) ?? []
  const listed = hamur.islandLibraries ?? []
  if (!listed.length) return own
  const libraries = fileLibraries(hamur)
  return [hamur.adapter, ...listed].flatMap((adapter) =>
    (adapter === hamur.adapter ? own : (adapter.plugins?.(ctx(adapter)) ?? [])).map((plugin) =>
      scoped(plugin, libraries, adapter),
    ),
  )
}
