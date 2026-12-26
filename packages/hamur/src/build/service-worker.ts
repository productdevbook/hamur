import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, isAbsolute, join, resolve, sep } from "node:path"
import { shownPath } from "../config/errors.ts"
import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { findPublicFile } from "./layers.ts"
import { generatedServiceWorkerEntry, serviceWorkerEntry } from "../scan/service-worker.ts"
import { importsPlugin, mapImport } from "./imports.ts"
import { buildAssetPlugin, buildAssetUrl, loaderGuard, preprocessorGuard } from "./assets.ts"
import type { HamurContext } from "./context.ts"
import type { PrerenderedPage } from "./prerender.ts"
import { queryGuard, queryPlugin } from "./query.ts"
import { serviceWorkerModulePlugin, type ServiceWorkerManifest } from "./service-worker-types.ts"
import { clientOutDir } from "./client.ts"
import { defines } from "./shared.ts"
import { assetsBase, publicPath } from "./asset-name.ts"
import { cachePrefix, deleteCaches } from "../app/service-worker-precache.ts"
import { clientSourcemap } from "./sourcemap.ts"
import { wasmPlugin } from "./wasm.ts"
import { runWorkerBuild, workerBuildConfig, type BuiltWorker } from "./workers.ts"

/** The file of the service worker in the public directory and at `<baseURL>`. */
export const SERVICE_WORKER_FILE = "sw.js"

/** The chunk key of the registration script. */
export const REGISTER_SW_CHUNK = "register-sw"

export const REGISTER_SW = join(import.meta.dir, "../runtime/register-sw.ts")

/** The `sw.js` of `generate: "unregister"`, and what `hamur dev` answers under `serviceWorker.dev: false`, so a worker `hamur preview` left on the origin removes itself. */
export function unregisterWorker(hamur: HamurContext): string {
  const assets = assetsBase(hamur)
  const absolute = assets === undefined ? "undefined" : `new URL(${JSON.stringify(assets)}, self.location.origin).href`
  return [
    `const deleteCaches = ${deleteCaches.toString()};`,
    `self.addEventListener("install", () => self.skipWaiting());`,
    `self.addEventListener("activate", (event) => {`,
    `  event.waitUntil(deleteCaches(self.caches, ${JSON.stringify(cachePrefix(hamur.options.app.baseURL))}, ${absolute}, []).then(() => self.registration.unregister()));`,
    `});`,
    "",
  ].join("\n")
}

const SCRIPT = /\.[cm]?[jt]sx?$/
const SCRIPT_LOADERS: Record<string, Bun.JavaScriptLoader> = {
  js: "js",
  mjs: "js",
  cjs: "js",
  jsx: "jsx",
  ts: "ts",
  mts: "ts",
  cts: "ts",
  tsx: "tsx",
}
const STATIC_KINDS = new Set<string>(["import-statement", "require-call", "require-resolve"])
const ALLOWED_MODULE = "#hamur/service-worker"

/** The entry of the worker build: `app/sw.ts`, or the file `writeGeneratedEntry` writes for `generate: "precache"`. */
export function serviceWorkerOf(hamur: HamurContext): string | undefined {
  const { srcDir, buildDir, serviceWorker } = hamur.options
  return (
    serviceWorkerEntry(srcDir) ??
    (serviceWorker.generate === "precache" ? generatedServiceWorkerEntry(buildDir) : undefined)
  )
}

/** Writes `import { precache } from "#hamur/service-worker"; precache();` below `buildDir` when `generate` is `"precache"` and the app has no `app/sw.ts`. */
export async function writeGeneratedEntry(hamur: HamurContext): Promise<void> {
  const { srcDir, buildDir, serviceWorker } = hamur.options
  if (serviceWorkerEntry(srcDir) !== undefined || serviceWorker.generate !== "precache") return
  const file = generatedServiceWorkerEntry(buildDir)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, `import { precache } from "#hamur/service-worker";\n\nprecache();\n`)
}

/** Whether the registration script registers the worker: there is one, `serviceWorker.register` is not `false`, and a dev run asks for it with `serviceWorker.dev`. */
export function registersServiceWorker(hamur: HamurContext): boolean {
  const { serviceWorker, dev } = hamur.options
  return serviceWorker.register && (!dev || serviceWorker.dev) && serviceWorkerOf(hamur) !== undefined
}

/** `generate: "unregister"` makes the registration script remove the registration of `<baseURL>`. */
export function unregistersServiceWorker(hamur: HamurContext): boolean {
  return hamur.options.serviceWorker.generate === "unregister" && serviceWorkerEntry(hamur.options.srcDir) === undefined
}

/** What the registration script does on a page that ships scripts, or `false` when no document carries it. */
export function registrationMode(hamur: HamurContext): "register" | "unregister" | false {
  const { app, dev, serviceWorker } = hamur.options
  if (!app.scripts) return false
  if (registersServiceWorker(hamur)) return "register"
  return unregistersServiceWorker(hamur) && (!dev || serviceWorker.dev) ? "unregister" : false
}

/** The chunk key and file of the registration script, a client entry of its own; empty when `registrationMode` is `false`. */
export function registrationEntries(hamur: HamurContext): Array<{ key: string; file: string }> {
  return registrationMode(hamur) === false ? [] : [{ key: REGISTER_SW_CHUNK, file: REGISTER_SW }]
}

/** `app.scripts: false` with a worker that `serviceWorker.register` would register: no page runs the script that does it. */
export function checkServiceWorkerRegistered(hamur: HamurContext): void {
  const { app, dev, serviceWorker } = hamur.options
  if (app.scripts || dev || !serviceWorker.register || serviceWorkerOf(hamur) === undefined) return
  const worker = serviceWorkerEntry(hamur.options.srcDir) !== undefined ? "app/sw.ts" : "serviceWorker.generate"
  throw new DiagnosticError("HAMUR_E1366", diagnostic("HAMUR_E1366", { worker }))
}

/** `app/sw.ts` beside `serviceWorker.generate`, and `public/sw.js` beside either, are two definitions of one file. */
export function checkServiceWorkerConflict(hamur: HamurContext): void {
  const { srcDir, serviceWorker } = hamur.options
  const app = serviceWorkerEntry(srcDir) !== undefined
  if (app && serviceWorker.generate !== false) throw new DiagnosticError("HAMUR_E1382", diagnostic("HAMUR_E1382", {}))
  if ((app || serviceWorker.generate !== false) && findPublicFile(hamur.options, SERVICE_WORKER_FILE) !== undefined)
    throw new DiagnosticError(
      "HAMUR_E1383",
      diagnostic("HAMUR_E1383", { other: app ? "app/sw.ts" : "serviceWorker.generate" }),
    )
}

const inside = (file: string, dir: string): boolean => file === dir || file.startsWith(`${dir}${sep}`)

/** Whether the worker may not import `specifier` from `importer`. */
function refusedImport(hamur: HamurContext, specifier: string, importer: string): boolean {
  if (specifier === ALLOWED_MODULE) return false
  if (specifier.startsWith("#hamur/") || /^#server(?:\/|$)/.test(specifier)) return true
  if (/^(?:hamur|@hamur\/adapter-[^/]+)(?:\/|$)/.test(specifier)) return true
  const { srcDir, serverDir } = hamur.options
  const mapped = mapImport(specifier, importer)
  const path = mapped.startsWith(".") ? resolve(dirname(importer), mapped) : isAbsolute(mapped) ? mapped : undefined
  if (path === undefined) return false
  if (inside(path, serverDir)) return true
  return inside(path, srcDir) && !inside(path, join(srcDir, "sw"))
}

/** Throws the build error for a static import the worker may not make. */
export function checkServiceWorkerImport(hamur: HamurContext, specifier: string, importer: string): void {
  if (!refusedImport(hamur, specifier, importer)) return
  throw new DiagnosticError(
    "HAMUR_E1384",
    diagnostic("HAMUR_E1384", { importer: shownPath(hamur.options.rootDir, importer), specifier }),
  )
}

/** Reads the imports of every app file the worker build loads, since the spec refuses `import()` in a service worker and the guard sees each specifier before Bun resolves it. */
export function serviceWorkerGuard(hamur: HamurContext): Bun.BunPlugin {
  return {
    name: "hamur-service-worker-guard",
    setup(build) {
      build.onLoad({ filter: SCRIPT }, async ({ path }) => {
        if (path.includes(`${sep}node_modules${sep}`)) return undefined
        const loader = SCRIPT_LOADERS[path.slice(path.lastIndexOf(".") + 1)]
        if (!loader) return undefined
        let imports: Bun.Import[]
        try {
          imports = new Bun.Transpiler({ loader }).scanImports(await readFile(path, "utf8"))
        } catch {
          return undefined
        }
        for (const { path: specifier, kind } of imports) {
          if (kind === "dynamic-import")
            throw new DiagnosticError(
              "HAMUR_E1385",
              diagnostic("HAMUR_E1385", { file: shownPath(hamur.options.rootDir, path), specifier }),
              { at: "app/sw.ts" },
            )
          if (STATIC_KINDS.has(kind)) checkServiceWorkerImport(hamur, specifier, path)
        }
        return undefined
      })
    },
  }
}

/** The build's client options the worker build starts from: the client's `minify`, `define`, conditions and asset plugins, none of its transforms. */
function clientOptions(hamur: HamurContext, entry: string): Bun.BuildConfig {
  const { options, adapter } = hamur
  const assetUrl = buildAssetUrl(hamur)
  const conditions = [...(options.dev ? [] : ["browser", "production"]), ...(options.build.conditions.client ?? [])]
  return {
    entrypoints: [entry],
    minify: options.build.minify,
    define: defines(hamur, "client"),
    plugins: [
      queryPlugin(hamur, assetUrl, "client"),
      wasmPlugin(hamur, assetUrl, "client"),
      buildAssetPlugin(hamur),
      importsPlugin(hamur.options.rootDir),
      preprocessorGuard(),
      loaderGuard(hamur),
      queryGuard(hamur),
    ],
    publicPath: publicPath(hamur),
    ...(conditions.length ? { conditions } : {}),
    ...(adapter.jsx ? { jsx: adapter.jsx } : {}),
  }
}

/** The worker build of `workerBuildConfig` as one classic script, with the service-worker guard and `#hamur/service-worker` first; `client` is the build's or the dev server's client options. */
export function serviceWorkerConfig(
  hamur: HamurContext,
  entry: string,
  client: Bun.BuildConfig,
  sourcemap: boolean,
  manifest: ServiceWorkerManifest,
): Bun.BuildConfig {
  return {
    ...workerBuildConfig(
      hamur,
      entry,
      {
        ...client,
        plugins: [serviceWorkerGuard(hamur), serviceWorkerModulePlugin(manifest), ...(client.plugins ?? [])],
      },
      sourcemap,
    ),
    format: "iife",
  }
}

export function runServiceWorkerBuild(
  hamur: HamurContext,
  config: Bun.BuildConfig,
  entry: string,
): Promise<BuiltWorker> {
  return runWorkerBuild(hamur, config, entry, "a service worker")
}

/** After the prerender, writes `<outputDir>/public/sw.js` (and its map) when the app has `app/sw.ts` or `serviceWorker.generate`. */
export async function buildServiceWorker(hamur: HamurContext, pages: readonly PrerenderedPage[]): Promise<void> {
  const { options } = hamur
  if (options.serviceWorker.generate === "unregister" && serviceWorkerEntry(options.srcDir) === undefined) {
    await mkdir(join(options.outputDir, "public"), { recursive: true })
    await writeFile(join(options.outputDir, "public", SERVICE_WORKER_FILE), unregisterWorker(hamur))
    return
  }
  const entry = serviceWorkerOf(hamur)
  if (entry === undefined) return
  await writeGeneratedEntry(hamur)
  const sourcemap = clientSourcemap(options)
  const maps = sourcemap === "linked" || sourcemap === "external"
  const { serviceWorkerManifest } = await import("./service-worker-module.ts")
  const manifest = await serviceWorkerManifest(hamur, pages)
  const built = await runServiceWorkerBuild(
    hamur,
    serviceWorkerConfig(hamur, entry, clientOptions(hamur, entry), maps, manifest),
    entry,
  )
  const publicDir = join(options.outputDir, "public")
  await mkdir(publicDir, { recursive: true })
  const linked = sourcemap === "linked" && built.map !== undefined
  await Promise.all([
    writeFile(
      join(publicDir, SERVICE_WORKER_FILE),
      linked ? `${built.code.replace(/\n*$/, "\n")}//# sourceMappingURL=${SERVICE_WORKER_FILE}.map\n` : built.code,
    ),
    ...(maps && built.map ? [writeFile(join(publicDir, `${SERVICE_WORKER_FILE}.map`), built.map)] : []),
    ...built.assets.map(async (asset) => {
      const file = join(clientOutDir(hamur), asset.path)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, asset.bytes)
    }),
  ])
}
