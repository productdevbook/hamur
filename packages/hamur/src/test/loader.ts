import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { existsSync } from "node:fs"
import { dirname, isAbsolute, join, resolve, sep } from "node:path"
import type {
  BunPlugin,
  ImportKind,
  JavaScriptLoader,
  Loader,
  OnLoadArgs,
  OnLoadCallback,
  OnLoadResult,
  OnResolveCallback,
  OnResolveResult,
  OnStartCallback,
  PluginBuilder,
  PluginConstraints,
} from "bun"
import type { Adapter } from "../adapter/types.ts"
import { importsPlugin } from "../build/imports.ts"
import { loaderGuard, preprocessorGuard } from "../build/assets.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { kitState } from "../kit/context.ts"
import { realPath } from "../build/paths.ts"
import { queryGuard } from "../build/query.ts"
import { dropCss } from "../build/server.ts"
import { defines, plugins } from "../build/shared.ts"
import { matches, scriptLoader } from "../build/transform-chain.ts"
import { VIRTUAL_NAMESPACE, virtualFileName } from "../build/vfs.ts"
import { createDevAssets } from "../dev/assets.ts"
import { ssrBuildConfig } from "../dev/ssr.ts"
import { TEST_BUILD_ENV } from "./build-env.ts"
import { testRoot, testTarget, type LoaderTarget } from "./render-store.ts"

/** The test preload's plugin, registered for one app root in this process. */
export interface TestLoader {
  rootDir: string
  target: LoaderTarget
  hamur: HamurContext
  /** Imports a module through the plugin: `#hamur/<id>` or a file of the app. */
  load<T>(specifier: string): Promise<T>
  /** Loads `file`, which lies outside the served dirs (a test's mock component), with the build's transforms from now on. */
  serveFile(file: string): Promise<void>
  /** The id of a server entry whose route table is the one record `path` of `renderComponent`. */
  componentEntry(path: string): Promise<string>
  /** The id of a server entry whose route table is the route stub `id`. */
  stubEntry(id: string): Promise<string>
}

interface Registration {
  rootDir: string
  loader: Promise<TestLoader>
}

const KEY = Symbol.for("hamur.test.loader")
const registry = globalThis as typeof globalThis & { [KEY]?: Registration }
const RENDER_APP = join(import.meta.dir, "render-app.ts")
const ROUTE_STUB = join(import.meta.dir, "route-stub.ts")
const HAMUR_DIR = realPath(join(import.meta.dir, "../.."))
const ROUTES_IMPORT = `import routes, { notFound, notFoundHydrate } from "#hamur/routes";`
const TEST_FILE = /[/\\][^/\\]*\.(?:test|spec)\.[^/\\]*$/
const SCRIPT_LOADERS = new Set(["js", "jsx", "ts", "tsx"])
const q = JSON.stringify
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** The plugin of `HAMUR_TEST_ROOT` for `HAMUR_TEST_TARGET`, registered on the first call in this process. */
export function useTestLoader(): Promise<TestLoader> {
  const rootDir = testRoot()
  const registered = registry[KEY]
  if (registered) {
    if (registered.rootDir !== rootDir)
      throw new DiagnosticError(
        "HAMUR_E1345",
        diagnostic("HAMUR_E1345", { served: registered.rootDir, directory: rootDir }),
      )
    return registered.loader
  }
  const loader = register(rootDir, testTarget())
  registry[KEY] = { rootDir, loader }
  return loader
}

const withSlash = (dir: string) => (dir.endsWith(sep) ? dir : dir + sep)

/** Both spellings of each dir, with a trailing separator: Bun reports a file under a symlinked root by its real path. */
function spellings(dirs: string[]): string[] {
  return [...new Set(dirs.flatMap((dir) => [dir, realPath(dir)]).map(withSlash))]
}

/** The folder of the package that holds `file`: the nearest one with a `package.json`. */
function packageRoot(file: string): string {
  let dir = dirname(file)
  while (!existsSync(join(dir, "package.json")) && dirname(dir) !== dir) dir = dirname(dir)
  return dir
}

function adapterDirs(hamur: HamurContext): string[] {
  const adapters: Adapter[] = [hamur.adapter, ...(hamur.islandLibraries ?? [])]
  return adapters.flatMap((adapter) => {
    try {
      return [packageRoot(realPath(Bun.resolveSync(adapter.serverEntry, hamur.options.rootDir)))]
    } catch {
      return []
    }
  })
}

/** The package of each module, and of each plugin, middleware, layout, page, route, tool, door, task and GraphQL file a module added from outside the app's own files, where its code imports its `#hamur/<id>` virtuals. */
function moduleDirs(hamur: HamurContext): string[] {
  const root = withSlash(realPath(hamur.options.rootDir))
  const framework = withSlash(realPath(HAMUR_DIR))
  const state = kitState(hamur)
  const paths = [
    ...hamur.plugins.map(({ src }) => src),
    ...hamur.middleware.map(({ path }) => path),
    ...hamur.tools.map(({ path }) => path),
    ...hamur.layouts.flatMap(({ file, loader }) => [file, ...(loader ? [loader] : [])]),
    ...hamur.routes.flatMap(({ file, loader }) => [file, ...(loader ? [loader] : [])]),
    ...hamur.serverRoutes.map(({ file }) => file),
    ...state.modules.flatMap(({ file }) => (file ? [file] : [])),
    ...state.serverDoors.map(({ file }) => file),
    ...state.tasks.map(({ file }) => file),
    ...state.graphql.flatMap(({ schema, resolvers }) => [schema, resolvers]),
  ]
  const files = paths.flatMap((file) => (isAbsolute(file) ? [realPath(file)] : []))
  const own = (file: string) =>
    file.startsWith(framework) ||
    (file.startsWith(root) && !`${sep}${file.slice(root.length)}`.includes(`${sep}node_modules${sep}`))
  return [...new Set(files.filter((file) => !own(file)).map(packageRoot))]
}

interface Scope {
  /** A file the build's plugins load: the app's and its layers' source dirs and the adapters, never their `node_modules` or a test file. */
  source(path: string): boolean
  /** A file of Hamur's own runtime, which reads the `import.meta` defines. */
  framework(path: string): boolean
  /** The dirs both checks look below: the only files the plugin's `onLoad` takes. */
  dirs: string[]
}

function createScope(hamur: HamurContext): Scope {
  const { options } = hamur
  const sources = spellings([
    options.srcDir,
    options.serverDir,
    join(options.rootDir, "shared"),
    ...options.layers.flatMap((layer) => [layer.srcDir, layer.serverDir]),
    ...adapterDirs(hamur),
    ...moduleDirs(hamur),
  ])
  const outputs = spellings([options.buildDir, options.outputDir])
  const framework = withSlash(HAMUR_DIR)
  const tooling = ["test", "build", "dev", "cli"].map((dir) => withSlash(join(HAMUR_DIR, "src", dir)))
  const below = (path: string, dirs: string[]) => dirs.find((dir) => path.startsWith(dir))
  const clean = (path: string, dir: string) =>
    !`${sep}${path.slice(dir.length)}`.includes(`${sep}node_modules${sep}`) && !TEST_FILE.test(path)
  return {
    dirs: [...sources, framework],
    source(path) {
      const dir = below(path, sources)
      return dir !== undefined && !below(path, outputs) && clean(path, dir)
    },
    framework(path) {
      return path.startsWith(framework) && !below(path, tooling) && clean(path, framework)
    },
  }
}

/** The build's `define` as a text replacement: Bun's runtime has no `define`, and the app and the runtime read `import.meta.server`. */
function defineReplacer(define: Record<string, string>): (code: string) => string {
  const keys = Object.keys(define).sort((a, b) => b.length - a.length)
  if (!keys.length) return (code) => code
  const pattern = new RegExp(`(?<![\\w$.])(?:${keys.map(escape).join("|")})(?![\\w$])`, "g")
  return (code) => code.replace(pattern, (key) => define[key]!)
}

/** A test run is a place where deprecations warn. */
const TEST_DEFINES = { "import.meta.deprecations": "true" }

function buildConfig(hamur: HamurContext, target: LoaderTarget): Bun.BuildConfig {
  const assets = createDevAssets(hamur)
  const outdir = join(hamur.options.buildDir, "test")
  if (target === "server") {
    const config = ssrBuildConfig(hamur, outdir, [assets.serverQuery, assets.serverWasm, assets.plugin], assets.url)
    return { ...config, define: { ...config.define, ...TEST_DEFINES } }
  }
  return {
    entrypoints: ["#hamur/client-entry"],
    root: hamur.options.rootDir,
    outdir,
    target: "browser",
    format: "esm",
    define: { ...defines(hamur, "client"), ...TEST_DEFINES },
    plugins: [
      assets.query,
      assets.wasm,
      assets.plugin,
      dropCss,
      ...plugins(hamur, "client", assets.url),
      importsPlugin(hamur.options.rootDir),
      preprocessorGuard(),
      loaderGuard(hamur),
      queryGuard(hamur),
    ],
    external: hamur.options.build.external,
    ...(hamur.adapter.jsx ? { jsx: hamur.adapter.jsx } : {}),
  }
}

/** The page route table wraps each lazy `load`; the app plugins and the server doors each start with the one that applies a render's overrides. */
async function wrapAppModules(hamur: HamurContext, target: LoaderTarget): Promise<void> {
  const { vfs } = hamur
  vfs.set("#hamur/test-app-routes", await vfs.source("#hamur/routes", target))
  vfs.set(
    "#hamur/routes",
    [
      `import routes, { notFound, notFoundHydrate } from "#hamur/test-app-routes";`,
      `import { pageRoutes } from ${q(RENDER_APP)};`,
      "export default pageRoutes(routes);",
      "export { notFound, notFoundHydrate };",
      "",
    ].join("\n"),
  )
  vfs.set("#hamur/test-app-plugins", await vfs.source("#hamur/plugins", target))
  vfs.set(
    "#hamur/plugins",
    [
      `import plugins from "#hamur/test-app-plugins";`,
      `import { testPlugin } from ${q(RENDER_APP)};`,
      "export default [testPlugin, ...plugins];",
      "",
    ].join("\n"),
  )
  vfs.set("#hamur/test-app-server-root", await vfs.source("#hamur/server-root", target))
  vfs.set(
    "#hamur/server-root",
    [
      `import roots from "#hamur/test-app-server-root";`,
      `import { testServerRoot } from ${q(RENDER_APP)};`,
      "export default [testServerRoot, ...roots];",
      "",
    ].join("\n"),
  )
}

interface Hook<C> {
  constraints: PluginConstraints
  callback: C
}

const SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/
const MODULE_PREFIX = "#hamur-test/"
const isScript = (loader: string): loader is JavaScriptLoader => SCRIPT_LOADERS.has(loader)
const FILE_LOADERS: Record<string, Loader> = {
  json: "json",
  jsonc: "jsonc",
  toml: "toml",
  yaml: "yaml",
  yml: "yaml",
  css: "css",
  txt: "text",
  html: "html",
  wasm: "wasm",
  node: "napi",
}
const fileLoader = (path: string): Loader =>
  scriptLoader(path) ?? FILE_LOADERS[path.slice(path.lastIndexOf(".") + 1)] ?? "file"
const importPattern = (specifier: string) =>
  new RegExp(`(\\bfrom\\s*|\\bimport\\s*\\(?\\s*)(["'])${escape(specifier)}\\2`, "g")

/** Bun's runtime calls `onResolve` only for relative and absolute specifiers, never for `#hamur/…` or `#server`, so the plugin resolves the imports of the files it serves itself. */
async function register(rootDir: string, target: LoaderTarget): Promise<TestLoader> {
  process.env[TEST_BUILD_ENV] = "1"
  const hamur = await createContext({ rootDir, overrides: { preset: "bun" } })
  const { vfs, options } = hamur
  await wrapAppModules(hamur, target)
  const config = buildConfig(hamur, target)
  const scope = createScope(hamur)
  // `hamur build --debug` writes the virtual modules to their paths; a test never loads one of those files
  const testKey = (id: string) => join(options.buildDir, "test", "virtual", target, virtualFileName(id, vfs.loader(id)))
  const starts: OnStartCallback[] = []
  const resolvers: Hook<OnResolveCallback>[] = []
  const loads: Hook<OnLoadCallback>[] = []
  const modules = new Set<string>()
  const transpilers = new Map<JavaScriptLoader, Bun.Transpiler>()
  let replace: (code: string) => string = (code) => code
  let runtimeBuild: PluginBuilder | undefined
  const jsx = hamur.adapter.jsx?.importSource
  const inNamespace = (constraints: PluginConstraints, namespace: string) =>
    (constraints.namespace ?? "file") === namespace

  const resolveImport = async (
    specifier: string,
    importer: string,
    namespace: string,
    kind: ImportKind,
  ): Promise<OnResolveResult | undefined> => {
    const virtual = namespace === VIRTUAL_NAMESPACE
    const resolveDir = virtual
      ? dirname(vfs.path(importer, target))
      : namespace === "file"
        ? dirname(importer)
        : options.rootDir
    for (const { constraints, callback } of resolvers) {
      if (
        !matches(constraints.filter, specifier) ||
        !(inNamespace(constraints, "file") || inNamespace(constraints, namespace))
      )
        continue
      const result = await callback({ path: specifier, importer, namespace, resolveDir, kind })
      if (result) return result
    }
    if (namespace === "file" || SCHEME.test(specifier)) return undefined
    if (virtual && /^\.\.?\//.test(specifier)) {
      try {
        return { path: Bun.resolveSync(specifier, resolveDir) }
      } catch {
        return { path: resolve(resolveDir, specifier) }
      }
    }
    try {
      return { path: Bun.resolveSync(specifier, virtual ? options.rootDir : resolveDir) }
    } catch {
      return undefined
    }
  }

  const serve = (key: string, namespace: string, path: string) => {
    if (modules.has(key)) return
    const builder = runtimeBuild
    if (!builder) throw new Error("hamur/test: the test plugin is not registered yet")
    modules.add(key)
    builder.module(key, () => loadModule(namespace, path))
  }

  const specifierOf = (result: OnResolveResult): string | undefined => {
    if (result.external) return undefined
    const namespace = result.namespace ?? "file"
    if (namespace === VIRTUAL_NAMESPACE) {
      const key = testKey(result.path)
      serve(key, namespace, result.path)
      return key
    }
    if (namespace === "file" && (!isAbsolute(result.path) || existsSync(result.path))) return result.path
    const key = `${MODULE_PREFIX}${namespace}/${result.path}`
    serve(key, namespace, result.path)
    return key
  }

  const rewriteImports = async (code: string, loader: JavaScriptLoader, importer: string, namespace: string) => {
    let transpiler = transpilers.get(loader)
    if (!transpiler) transpilers.set(loader, (transpiler = new Bun.Transpiler({ loader })))
    const imports = new Map(transpiler.scanImports(code).map((entry): [string, ImportKind] => [entry.path, entry.kind]))
    let rewritten = code
    for (const [specifier, kind] of imports) {
      const result = await resolveImport(specifier, importer, namespace, kind)
      const next = result ? specifierOf(result) : undefined
      if (next !== undefined && next !== specifier)
        rewritten = rewritten.replace(importPattern(specifier), (_match: string, lead: string) => lead + q(next))
    }
    return rewritten
  }

  const finishCode = async (
    code: string,
    loader: JavaScriptLoader,
    importer: string,
    namespace: string,
    source: boolean,
  ) => {
    const pragma =
      source && jsx && (loader === "tsx" || loader === "jsx") && !code.includes("@jsxImportSource")
        ? `/** @jsxImportSource ${jsx} */ `
        : ""
    const replaced = pragma + replace(code)
    return source ? rewriteImports(replaced, loader, importer, namespace) : replaced
  }

  const finish = async (
    result: OnLoadResult,
    path: string,
    importer: string,
    namespace: string,
  ): Promise<OnLoadResult> => {
    if (!result || !("contents" in result) || typeof result.contents !== "string") return result
    const loader = result.loader ?? scriptLoader(path)
    if (!loader || !isScript(loader)) return result
    const contents = await finishCode(result.contents, loader, importer, namespace, true)
    return contents === result.contents ? result : { ...result, contents }
  }

  const loadModule = async (namespace: string, path: string): Promise<OnLoadResult> => {
    if (namespace === VIRTUAL_NAMESPACE && vfs.loader(path) === "css") return { contents: "", loader: "js" }
    for (const { constraints, callback } of loads) {
      if (!inNamespace(constraints, namespace) || !matches(constraints.filter, path)) continue
      const result = await callback({ path, namespace, loader: scriptLoader(path) ?? "js", defer: async () => {} })
      if (result) return finish(result, path, path, namespace)
    }
    throw new Error(`hamur/test: no plugin of the build loads ${path} (namespace ${namespace})`)
  }

  const loadFile = async (args: OnLoadArgs, source: boolean): Promise<OnLoadResult> => {
    const { path } = args
    if (source) {
      for (const { constraints, callback } of loads) {
        if (!inNamespace(constraints, "file") || !matches(constraints.filter, path)) continue
        const result = await callback(args)
        if (result) return finish(result, path, path, "file")
      }
    }
    const loader = fileLoader(path)
    if (!isScript(loader)) return { contents: await Bun.file(path).bytes(), loader }
    const code = await Bun.file(path).text()
    return {
      contents: source || scope.framework(path) ? await finishCode(code, loader, path, "file", source) : code,
      loader,
    }
  }

  const runtime: BunPlugin = {
    name: "hamur-test",
    target: "bun",
    async setup(build) {
      runtimeBuild = build
      const shim = {} as PluginBuilder
      Object.assign(shim, {
        config: { ...config, plugins: config.plugins ?? [] },
        onStart(callback: OnStartCallback) {
          starts.push(callback)
          return shim
        },
        onEnd() {
          return shim
        },
        onBeforeParse() {
          return shim
        },
        module(specifier: string, callback: () => OnLoadResult | Promise<OnLoadResult>) {
          build.module(specifier, callback)
          return shim
        },
        onResolve(constraints: PluginConstraints, callback: OnResolveCallback) {
          resolvers.push({ constraints, callback })
          return shim
        },
        onLoad(constraints: PluginConstraints, callback: OnLoadCallback) {
          loads.push({ constraints, callback })
          return shim
        },
      })
      for (const plugin of config.plugins ?? []) await plugin.setup(shim)
      replace = defineReplacer(shim.config.define ?? {})
      // Bun's runtime onLoad must answer every path its filter matches, so the filter is the served dirs and a file no plugin takes is read here.
      build.onLoad(
        { filter: new RegExp(`^(?:${scope.dirs.map(escape).join("|")})`), namespace: "file" },
        (args: OnLoadArgs) => loadFile(args, scope.source(args.path)),
      )
    },
  }
  await Bun.plugin(runtime)
  for (const start of starts) await start()

  const entries = new Map<string, string>()
  const served = new Set<string>()
  let entrySource: string | undefined
  let count = 0
  const pageFile = join(options.srcDir, "pages", "__hamur-test__")
  const routesEntry = async (key: string, imports: string, routes: string): Promise<string> => {
    const known = entries.get(key)
    if (known) return known
    entrySource ??= await vfs.source("#hamur/server-entry", "server")
    if (!entrySource.includes(ROUTES_IMPORT)) throw new Error(`hamur/test: the server entry has no ${ROUTES_IMPORT}`)
    const id = count++
    vfs.set(
      `#hamur/test-component-routes-${id}`,
      [imports, routes, "export const notFound = undefined;", "export const notFoundHydrate = undefined;", ""].join(
        "\n",
      ),
    )
    vfs.set(
      `#hamur/test-component-entry-${id}`,
      entrySource.replace(
        ROUTES_IMPORT,
        `import routes, { notFound, notFoundHydrate } from ${q(`#hamur/test-component-routes-${id}`)};`,
      ),
    )
    entries.set(key, `#hamur/test-component-entry-${id}`)
    return `#hamur/test-component-entry-${id}`
  }
  return {
    rootDir,
    target,
    hamur,
    async load(specifier) {
      if (!specifier.startsWith("#hamur/")) return import(specifier)
      const key = testKey(specifier)
      serve(key, VIRTUAL_NAMESPACE, specifier)
      return import(key)
    },
    async serveFile(file) {
      if (served.has(file) || scope.dirs.some((dir) => file.startsWith(dir))) return
      served.add(file)
      await Bun.plugin({
        name: `hamur-test-file:${file}`,
        target: "bun",
        setup(build) {
          build.onLoad({ filter: new RegExp(`^${escape(file)}$`), namespace: "file" }, (args: OnLoadArgs) =>
            loadFile(args, true),
          )
        },
      })
    },
    componentEntry(path) {
      return routesEntry(
        `component:${path}`,
        `import { componentRoutes } from ${q(RENDER_APP)};`,
        `export default componentRoutes(${q(path)}, ${q(pageFile)});`,
      )
    },
    stubEntry(stub) {
      return routesEntry(
        `stub:${stub}`,
        `import { stubRoutes } from ${q(ROUTE_STUB)};`,
        `export default stubRoutes(${q(stub)}, ${q(pageFile)});`,
      )
    },
  }
}
