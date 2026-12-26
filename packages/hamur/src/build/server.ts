import { readdir, readFile, rm, writeFile } from "node:fs/promises"
import { importHook, withImportHooks } from "./import-hooks.ts"
import { buildLogger } from "../log/index.ts"
import { join } from "node:path"
import { getPreset, runtimeName, serverTargetOf } from "../presets/index.ts"
import { withholdsGuardedFiles, writeGuardedModule } from "../presets/access-rules.ts"
import { removedAliasPlugin } from "./imports.ts"
import { buildAssetPlugin, buildAssetUrl, loaderGuard, preprocessorGuard } from "./assets.ts"
import { queryGuard, queryPlugin } from "./query.ts"
import { relinkWasm, wasmPlugin } from "./wasm.ts"
import type { HamurContext } from "./context.ts"
import { serverBundles, writeServerBundleEntries } from "./server-bundles.ts"
import { trimsServer } from "./file-only.ts"
import { defines, plugins, runBuild } from "./shared.ts"
import { chainPlugin } from "./transform-chain.ts"
import { cssModulesPlugin } from "./css-modules.ts"
import { importScanOf } from "./import-guard.ts"
import { resetIslandOnly } from "./island-only.ts"
import { SOURCE_CONDITION } from "./source-condition.ts"
import { externalPackages, nativePackages, traceExternals } from "./trace-externals.ts"
import { resolveSourcemap, sourcemapWarning } from "./sourcemap.ts"
import { VIRTUAL_NAMESPACE } from "./vfs.ts"

/** An app's Durable Object class imports `cloudflare:workers`, a module only workerd has. */
const workersModules: Bun.BunPlugin = withImportHooks(
  { name: "hamur-workers-modules", setup() {} },
  [
    importHook({
      name: "hamur:workers-modules",
      filter: { id: /^cloudflare:/ },
      resolve: ({ path }) => ({ path, external: true }),
    }),
  ],
  "server",
)

/** The table of the files under an access rule stays beside the entry: `output/guarded` writes it after the bundle is built. */
const guardedFilesModule: Bun.BunPlugin = withImportHooks(
  { name: "hamur-guarded-files", setup() {} },
  [
    importHook({
      name: "hamur:guarded-files",
      filter: { id: /^\.\/guarded-files\.mjs$/, importer: { include: /server-entry(?:-edge)?(?:\.[cm]?[jt]s)?$/ } },
      resolve: ({ path }) => ({ path, external: true }),
    }),
  ],
  "server",
)

/** Workers have no node:http. Keep the unsupported-preset diagnostic without importing the bridge. */
export const workerBridge: Bun.BunPlugin = {
  name: "hamur-worker-bridge",
  setup(build) {
    if (build.config.target !== "browser") return
    build.onLoad({ filter: /\/presets\/node-bridge\.ts$/, namespace: "file" }, ({ path }) => {
      if (path === join(import.meta.dir, "../presets/node-bridge.ts"))
        return { contents: "export const runNodeHandler = undefined", loader: "js" }
    })
  },
}

export const dropCss: Bun.BunPlugin = {
  name: "hamur-server-drop-css",
  setup(build) {
    build.onLoad({ filter: /\.css$/, namespace: "file" }, () => ({ contents: "", loader: "js" }))
  },
}

/** A chunk of a bun-preset build runs before the entry's own statements, so every output file starts with the check. */
const BUN_ONLY = `if (typeof Bun === "undefined") { console.error("This server was built with the bun preset; run it with bun (bun .output/server/index.mjs) or build with --preset node"); process.exit(1); }`

export function serverOutDir(hamur: HamurContext): string {
  return join(hamur.options.outputDir, "server")
}

/** Where the second bundle of a vercel build with `function: { runtime: "edge" }` rules goes. */
export function edgeOutDir(hamur: HamurContext): string {
  return join(hamur.options.outputDir, "server-edge")
}

export const serverConditions = (hamur: HamurContext, target: Bun.Target): string[] => [
  ...(target === "browser" ? ["workerd", "worker"] : []),
  ...(target === "node" ? [SOURCE_CONDITION] : []),
  ...(hamur.options.build.conditions.server ?? []),
]

/** The plugins of a build of the server's graph, with `styles` for its stylesheets; `completeServerConfig` adds the guards. */
export const serverPlugins = (
  hamur: HamurContext,
  assetUrl: (file: string) => Promise<string>,
  assets: Bun.BunPlugin,
  styles: Bun.BunPlugin[],
  styleMarks = false,
): Bun.BunPlugin[] => [
  queryPlugin(hamur, assetUrl, "server"),
  wasmPlugin(hamur, assetUrl, "server"),
  assets,
  ...styles,
  ...(runtimeName(hamur.options.preset) === "cloudflare" ? [workersModules] : []),
  guardedFilesModule,
  workerBridge,
  ...plugins(hamur, "server", assetUrl, styleMarks),
  removedAliasPlugin(hamur.options.rootDir),
]

/** Runs `build:server:config` on `config`, then puts the guards after every plugin. */
export async function completeServerConfig(hamur: HamurContext, config: Bun.BuildConfig): Promise<void> {
  const { options } = hamur
  const listed = new Set(config.plugins)
  const importScan = importScanOf(config.plugins ?? [])
  await hamur.hooks.callHook("build:server:config", config)
  // A plugin the hook added is outside the chain; the import scan still reads every file it loads.
  const checked = (plugin: Bun.BunPlugin) =>
    listed.has(plugin) || !importScan
      ? plugin
      : chainPlugin([importScan], plugin, { target: "server", dev: options.dev, rootDir: options.rootDir })
  config.plugins = [...(config.plugins ?? []).map(checked), preprocessorGuard(), loaderGuard(hamur), queryGuard(hamur)]
}

/** The config of a build of the server's graph as `build:server:config` receives it; `branched` are the bundles of a build with branches. */
export function serverConfig(
  hamur: HamurContext,
  plugins: Bun.BunPlugin[],
  { edge = false, branched }: { edge?: boolean; branched?: ReturnType<typeof serverBundles> } = {},
): Bun.BuildConfig {
  const { options, adapter } = hamur
  const target = edge ? "browser" : serverTargetOf(options)
  const maps = resolveSourcemap(options)
  const conditions = serverConditions(hamur, target)
  const config: Bun.BuildConfig = {
    entrypoints: branched
      ? [branched.main, ...[...branched.branches.values()].map((branch) => branch.entry)]
      : [edge ? "#hamur/server-entry-edge" : "#hamur/server-entry"],
    // The entry naming's [dir] is relative to root, which puts each branch at <id>/index.mjs
    root: branched ? branched.dir : options.rootDir,
    outdir: edge ? edgeOutDir(hamur) : serverOutDir(hamur),
    target,
    format: "esm",
    // A Worker is one file unless it has branches: they are uploaded beside it as modules
    splitting: target !== "browser" || !!branched,
    // Workers resolve "workerd" and "worker" before "browser", which UI libraries map to their client builds
    ...(conditions.length ? { conditions } : {}),
    // No syntax pass: Bun 1.4.5 turns a reassigned `let x = require("react")` into an assignment to the binding a server chunk imports, a TypeError at run time
    minify: options.build.minify ? { whitespace: true, syntax: false, identifiers: false, keepNames: true } : false,
    naming: {
      entry: branched ? "[dir]/[name].mjs" : "index.mjs",
      // The prerender keeps the first build's chunks loaded in this process, and Bun's chunk hash leaves out the names a chunk imports
      chunk: trimsServer(hamur) ? "chunks/_[hash].mjs" : "chunks/[hash].mjs",
      asset: "assets/[name]-[hash].[ext]",
    },
    ...(!edge && options.preset === "bun" ? { banner: BUN_ONLY } : {}),
    sourcemap: edge ? "none" : maps.server,
    define: defines(hamur, "server"),
    plugins,
    external: options.build.external,
  }
  if (adapter.jsx) config.jsx = adapter.jsx
  return config
}

/** With `edge`, the browser-target bundle of the `function: { runtime: "edge" }` rules of a vercel build: one file, no branches. */
export async function buildServer(hamur: HamurContext, edge = false, metafile = false): Promise<Bun.BuildOutput> {
  const { options } = hamur
  if (!edge) resetIslandOnly(hamur)
  const target = edge ? "browser" : serverTargetOf(options)
  const bundles = edge ? undefined : serverBundles(hamur)
  const branched = bundles?.branches.size ? bundles : undefined
  if (branched) await writeServerBundleEntries(branched)

  const maps = resolveSourcemap(options)
  if (edge) warnEdgeSourcemap(hamur)
  else warnSourcemap(hamur)
  const assetUrl = buildAssetUrl(hamur)
  const config = serverConfig(
    hamur,
    serverPlugins(hamur, assetUrl, buildAssetPlugin(hamur), [cssModulesPlugin(hamur, "server"), dropCss]),
    { edge, branched },
  )

  await completeServerConfig(hamur, config)
  // a preset that prerenders drops the server directory, and `bun-compile` embeds what it bundles
  const trace =
    !edge &&
    !options.dev &&
    target !== "browser" &&
    !getPreset(options.preset).prerender &&
    options.preset !== "bun-compile"
  const license = options.build.license
  if (trace || metafile || (!edge && license && license !== true && license.includeServer)) config.metafile = true
  const phase = trimsServer(hamur) ? "trim" : "server"
  let output = await runBuild(config, "server", hamur, edge ? "server/edge" : `${phase}/bun-build`)
  let traced = options.build.external
  if (trace) {
    const native = nativePackages(output.metafile).filter((name) => !externalPackages(traced).includes(name))
    if (native.length) {
      // the first pass only finds which packages hold a `.node` file; it is built again with them left bare
      await rm(serverOutDir(hamur), { recursive: true, force: true })
      traced = [...traced, ...native.flatMap((name) => [name, `${name}/*`])]
      output = await runBuild({ ...config, external: traced }, "server", hamur, `${phase}/bun-build-native`)
    }
    const names = externalPackages(traced)
    if (names.length || options.build.traceInclude.length)
      await hamur.trace.step(
        `${phase}/trace-externals`,
        () => traceExternals(options.rootDir, serverOutDir(hamur), names, options.build.traceInclude),
        { packages: names.length },
      )
  }
  if (target === "browser") await relinkWasm(config.outdir!)
  if (!edge)
    await hamur.trace.step(`${phase}/source-maps`, () =>
      trimServerMaps(serverOutDir(hamur), "#hamur/manifest", maps.serverSources),
    )
  if (branched)
    await Bun.write(join(serverOutDir(hamur), "bundles.json"), `${JSON.stringify(branched.table, null, 2)}\n`)
  // the entry imports the table, which output/guarded fills after the prerender
  if (withholdsGuardedFiles(getPreset(options.preset)))
    await writeGuardedModule(edge ? edgeOutDir(hamur) : serverOutDir(hamur))
  return output
}

const warned = new WeakSet<HamurContext>()

const warnedEdge = new WeakSet<HamurContext>()

/** The Edge Function bundle of a `function: { runtime: "edge" }` rule writes no map, whatever runtime the rest of the app has. */
function warnEdgeSourcemap(hamur: HamurContext): void {
  const { options } = hamur
  if (options.vercel.runtime === "edge" || warnedEdge.has(hamur)) return
  const warning = sourcemapWarning(
    { ...options, vercel: { ...options.vercel, runtime: "edge" } },
    'the Edge Function of a routeRules function: { runtime: "edge" } rule',
  )
  if (!warning) return
  warnedEdge.add(hamur)
  buildLogger("hamur").warn(warning)
}

function warnSourcemap(hamur: HamurContext): void {
  const warning = sourcemapWarning(hamur.options)
  if (!warning || warned.has(hamur)) return
  warned.add(hamur)
  buildLogger("hamur").warn(warning)
}

// A large app writes tens of thousands of maps; opening them all at once runs out of file handles.
const MAP_CONCURRENCY = 32

interface ServerMap {
  sources?: string[]
  sourcesContent?: Array<string | null>
}

/**
 * Writes `null` as the `sourcesContent` of the virtual module `contentless` (`#hamur/manifest`) in each map below `outdir` (not under
 * `node_modules`). Without `keepSources` every `sourcesContent` entry is `null`: Bun 1.4.5 refuses a map that lacks the key.
 */
export async function trimServerMaps(outdir: string, contentless: string, keepSources = true): Promise<void> {
  const files = (await readdir(outdir, { recursive: true }).catch(() => []))
    .map(String)
    .filter((file) => file.endsWith(".map") && !file.split(/[\\/]/).includes("node_modules"))
  let next = 0
  const work = async () => {
    while (next < files.length) {
      const path = join(outdir, files[next++]!)
      const map = JSON.parse(await readFile(path, "utf8")) as ServerMap
      if (!map.sources) continue
      let changed = false
      for (const [at, source] of map.sources.entries()) {
        if (typeof map.sourcesContent?.[at] !== "string" || source !== `${VIRTUAL_NAMESPACE}:${contentless}`) continue
        map.sourcesContent[at] = null
        changed = true
      }
      const content = map.sourcesContent
      if (
        !keepSources &&
        (!content || content.length !== map.sources.length || content.some((entry) => entry !== null))
      ) {
        map.sourcesContent = map.sources.map(() => null)
        changed = true
      }
      if (changed) await writeFile(path, JSON.stringify(map))
    }
  }
  await Promise.all(Array.from({ length: Math.min(MAP_CONCURRENCY, files.length) }, work))
}
