import { layoutRenderKey, ROOT_RENDER_KEY } from "../shared/render-keys.ts"
import { readFile, rm } from "node:fs/promises"
import { barrelNames } from "./barrel-names.ts"
import { restoreCssDirFiles } from "./css-dir.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { isAbsolute, join, resolve, sep } from "node:path"
import { metafilePath, realPath } from "./paths.ts"
import { createRouteRules } from "../shared/route-rules.ts"
import { buildLogger } from "../log/index.ts"
import { removedAliasPlugin } from "./imports.ts"
import { buildAssetPlugin, buildAssetUrl, fileHash, loaderGuard, preprocessorGuard, sqliteGuardStep } from "./assets.ts"
import { queryGuard, queryPlugin } from "./query.ts"
import { answeredByChild } from "../app/routes.ts"
import { readMetaLayout } from "./typegen-pages.ts"
import { wasmPlugin } from "./wasm.ts"
import { pluginsFor } from "../scan/plugins.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { SriAlgorithm } from "../config/types.ts"
import type { HamurContext, Manifest } from "./context.ts"
import { warnComputedImports } from "./dynamic-import.ts"
import { envReadMessage, findEnvReads } from "./env-reads.ts"
import { routelessHandlers } from "./functions.ts"
import {
  applyEdits,
  hashCssFiles,
  importEditor,
  stableChunks,
  withGraph,
  withoutIdentifiers,
  withoutPrefetch,
  withoutTrailer,
  writeChunkGraph,
  type RenderImports,
} from "./chunks.ts"
import { shownType } from "../adapter/load.ts"
import { adapterLabelOf } from "../kit/context.ts"
import { isPlainObject } from "../shared/merge.ts"
import {
  CLIENT_ENTRY_INPUT,
  chunkSpecifiers,
  clientIntegrity,
  COMPONENT_CHUNKS_INPUT,
  createManifest,
  cssKeys,
  entryCssError,
  entryImports,
  inlineStyleTexts,
  ROUTE_CHUNKS_INPUT,
  heldStyles,
  unlinkRepeatedStyles,
} from "./manifest.ts"
import { discoversLazily } from "./route-manifest.ts"
import { defines, plugins, runBuild } from "./shared.ts"
import { assetsPath, publicPath } from "./asset-name.ts"
import { preparePageStyles } from "./page-styles.ts"
import { lazyStylesOf, splitLazyStyles, type LazyStyles } from "./lazy-styles.ts"
import { precacheExclusion } from "./precache-exclude.ts"
import { pageComponentFile, serverStyleEntries, serverStyleModule, type ServerStyleEntry } from "./server-only-pages.ts"
import {
  buildsIslandPages,
  foreignIslands,
  holdsDocuments,
  hydratesDocuments,
  islandAppLibraries,
  islandChunkEntries,
  islandPluginTable,
  islandServerDir,
} from "./islands.ts"
import { COMPONENT_CHUNKS } from "./markdown-pages.ts"
import { resumes } from "./module-parts.ts"
import { registrationEntries } from "./service-worker.ts"
import { joinStart } from "./start-chunks.ts"
import { buildWorkers } from "./workers.ts"
import {
  bundlesOnce,
  checkBundleWorkers,
  hashSingleBundle,
  islandsBundleError,
  singleManifest,
} from "./client-bundle.ts"
import { chainPlugin } from "./transform-chain.ts"
import { importScanOf } from "./import-guard.ts"
import { contentMemo } from "./memo.ts"
import { VIRTUAL_NAMESPACE } from "./vfs.ts"
import { clientSourcemap } from "./sourcemap.ts"

export interface ClientBuild {
  output: Bun.BuildOutput
  manifest: Manifest
  /** Under `app.routeDiscovery: "lazy"`, the chunk specifier of each file by its real path, for `routeManifest`. */
  specifiers?: Map<string, string>
}

export function clientOutDir(hamur: HamurContext): string {
  return join(hamur.options.outputDir, "public", assetsPath(hamur))
}

/** Deletes the CSS bundle of the entry `input`, which holds the CSS of every chunk it imports, with its map. */
async function dropEntryCss(metafile: Bun.BuildMetafile, outdir: string, input: string): Promise<void> {
  const outputs = metafile.outputs
  const entry = Object.values(outputs).find((output) => output.entryPoint === input && output.cssBundle)
  const bundle = entry?.cssBundle
  if (!entry || !bundle) return
  delete entry.cssBundle
  if (Object.values(outputs).some((output) => output.cssBundle === bundle)) return
  delete outputs[bundle]
  const file = join(outdir, bundle.replace(/^\.\//, ""))
  await Promise.all([rm(file, { force: true }), rm(`${file}.map`, { force: true })])
}

/** `#hamur/component-chunks` only made the build emit the components' chunks: its own files are deleted before the chunks get their names. */
async function dropComponentChunks(metafile: Bun.BuildMetafile, outdir: string): Promise<void> {
  await dropEntryCss(metafile, outdir, COMPONENT_CHUNKS_INPUT)
  const { outputs } = metafile
  for (const [path, output] of Object.entries(outputs)) {
    if (output.entryPoint !== COMPONENT_CHUNKS_INPUT || !path.endsWith(".js")) continue
    delete outputs[path]
    const file = join(outdir, path.replace(/^\.\//, ""))
    await Promise.all([rm(file, { force: true }), rm(`${file}.map`, { force: true })])
  }
}

function flatten(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((route) => [
    route,
    ...flatten(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...flatten(slot.routes), ...flatten(slot.intercepts)]),
  ])
}

/** The files whose chunks, with the entry, get the compile hint. */
function compileHintFiles(hamur: HamurContext): string[] {
  const routes = flatten(hamur.routes)
  return [
    ...routes.map((route) => route.file),
    ...hamur.layouts.map((layout) => layout.file),
    ...(hamur.appRoot ? [hamur.appRoot] : []),
  ].map((file) => resolve(process.cwd(), file))
}

/** `Adapter.renderImports` of the client build, checked, with the component file of each route, layout and the root; none without the field. */
function renderImportsOf(hamur: HamurContext, metafile: Bun.BuildMetafile): RenderImports | undefined {
  const { adapter } = hamur
  if (!adapter.renderImports) return undefined
  const label = adapterLabelOf(hamur)
  const shape = (value: unknown) =>
    new DiagnosticError("HAMUR_E1350", diagnostic("HAMUR_E1350", { adapter: label, kind: shownType(value) }))
  const result: unknown = adapter.renderImports({ metafile, cwd: process.cwd() })
  if (!isPlainObject(result)) throw shape(result)
  const imports: Record<string, string[]> = {}
  for (const [module, targets] of Object.entries(result)) {
    if (!Array.isArray(targets) || targets.some((target) => typeof target !== "string")) throw shape(targets)
    for (const key of [module, ...(targets as string[])])
      if (!Object.hasOwn(metafile.inputs, key))
        throw new DiagnosticError(
          "HAMUR_E1351",
          diagnostic("HAMUR_E1351", { adapter: label, module: JSON.stringify(key) }),
        )
    if (targets.length) imports[module] = targets as string[]
  }
  const at = (file: string) => resolve(process.cwd(), file)
  const components: Record<string, string> = {}
  for (const route of flatten(hamur.routes)) components[route.name] = at(pageComponentFile(hamur, route, "client"))
  for (const layout of hamur.layouts) components[layoutRenderKey(layout.name)] = at(layout.file)
  if (hamur.appRoot) components[ROOT_RENDER_KEY] = at(hamur.appRoot)
  return { imports, components }
}

/** The entries of a build without a client entry are the files that can carry CSS; the scripts they bundle to are deleted afterwards. */
function styleEntries(hamur: HamurContext): string[] {
  return [
    "#hamur/app-modules",
    ...flatten(hamur.routes).map((route) => pageComponentFile(hamur, route, "client")),
    ...flatten(hamur.routes).flatMap((route) =>
      Object.values(route.slots ?? {}).flatMap((slot) => (slot.default ? [slot.default] : [])),
    ),
    ...new Set(
      flatten(hamur.routes).flatMap((route) =>
        [route.error, route.notFound, route.outletNotFound, route.pending].filter(
          (file): file is string => file !== undefined,
        ),
      ),
    ),
    ...new Set(flatten(hamur.routes).flatMap((route) => (route.template ? [route.template] : []))),
    ...new Set(flatten(hamur.routes).flatMap((route) => route.folderConfig ?? [])),
    ...(hamur.notFound ? [hamur.notFound] : []),
    ...hamur.layouts.map((layout) => layout.file),
    ...(hamur.appRoot ? [hamur.appRoot] : []),
  ]
}

/** `#hamur/route-chunks` only made the build emit a chunk for every page the client entry no longer imports; its own file is deleted. */
async function dropRouteChunks(
  metafile: Bun.BuildMetafile,
  chunkURLs: Record<string, string>,
  outdir: string,
  base: string,
): Promise<void> {
  for (const [path, output] of Object.entries(metafile.outputs)) {
    if (output.entryPoint !== ROUTE_CHUNKS_INPUT || !path.endsWith(".js")) continue
    const name = path.replace(/^\.\//, "")
    for (const [specifier, url] of Object.entries(chunkURLs)) if (url === `${base}${name}`) delete chunkURLs[specifier]
    delete metafile.outputs[path]
    await Promise.all([rm(join(outdir, name), { force: true }), rm(join(outdir, `${name}.map`), { force: true })])
  }
}

/** The entries of the client build that exist for the stylesheets of a server-only component, a server island or a document's component alone, with the module of each. */
const serverStyleModules = (hamur: HamurContext): ServerStyleEntry[] =>
  serverStyleEntries(hamur).flatMap(({ kind, name, file }) => {
    const module = serverStyleModule(hamur, { kind, name, file })
    return module === undefined ? [] : [{ kind, name, file: module }]
  })

/** The scripts of those entries are deleted; their CSS stays. */
async function dropStyleScripts(
  metafile: Bun.BuildMetafile,
  chunkURLs: Record<string, string>,
  outdir: string,
  base: string,
  files: string[],
): Promise<void> {
  const own = new Set(files.map(realPath))
  for (const [path, output] of Object.entries(metafile.outputs)) {
    const { entryPoint } = output
    if (!path.endsWith(".js") || entryPoint === undefined || entryPoint.startsWith("hamur-virtual:")) continue
    if (!own.has(realPath(metafilePath(entryPoint)))) continue
    const name = path.replace(/^\.\//, "")
    for (const [specifier, url] of Object.entries(chunkURLs)) if (url === `${base}${name}`) delete chunkURLs[specifier]
    delete metafile.outputs[path]
    await Promise.all([rm(join(outdir, name), { force: true }), rm(join(outdir, `${name}.map`), { force: true })])
  }
}

async function dropScripts(metafile: Bun.BuildMetafile, outdir: string): Promise<void> {
  for (const path of Object.keys(metafile.outputs)) {
    if (!path.endsWith(".js")) continue
    const file = join(outdir, path.replace(/^\.\//, ""))
    delete metafile.outputs[path]
    await Promise.all([rm(file, { force: true }), rm(`${file}.map`, { force: true })])
  }
}

/** An entry point as the metafile names it: a virtual one by its namespace, any other by its real path. */
const entryPointOf = (hamur: HamurContext) => (entry: string) =>
  entry.startsWith("#hamur/") ? `${VIRTUAL_NAMESPACE}:${entry}` : realPath(resolve(hamur.options.rootDir, entry))

/**
 * Deletes the scripts that only the style entries `styles` reach. What an entry of `shipped`, or one a hook added, reaches through
 * static and dynamic imports stays, so a chunk an island shares with a layout does too. Returns a hash of the deleted ones and the ids of the handlers they name.
 */
async function dropUnshipped(
  hamur: HamurContext,
  metafile: Bun.BuildMetafile,
  config: Bun.BuildConfig,
  { styles, shipped }: { styles: string[]; shipped: string[] },
): Promise<{ hash: string; handlers: Set<string> } | undefined> {
  const { outputs } = metafile
  const outdir = config.outdir!
  const nameOf = (path: string) => path.replace(/^\.\//, "")
  const scripts = Object.keys(outputs).filter((path) => path.endsWith(".js"))
  const byURL = new Map(scripts.map((path) => [`${publicPath(hamur)}${nameOf(path)}`, path]))
  const editor = importEditor(new Map([...byURL].map(([url]) => [url, { specifier: "" }])), hamur.options.appId)
  const lazy = new Set<string>()
  const imports = new Map<string, string[]>()
  const codes = new Map<string, string>()
  for (const path of scripts) {
    const code = await readFile(join(outdir, nameOf(path)), "utf8")
    codes.set(path, code)
    const pathsOf = (urls: string[]) => urls.flatMap((url) => byURL.get(url) ?? [])
    const urls = editor(code)
    const dynamic = [
      ...pathsOf(urls.dynamic),
      ...outputs[path]!.imports.flatMap(({ path: target, kind }) => (kind === "dynamic-import" ? target : [])),
    ]
    for (const target of dynamic) lazy.add(target)
    imports.set(path, [...dynamic, ...pathsOf(urls.bare), ...outputs[path]!.imports.map(({ path }) => path)])
  }
  const pointOf = entryPointOf(hamur)
  const styled = new Set(styles.map(pointOf))
  const asked = new Set([...shipped, ...config.entrypoints.filter((entry) => !styles.includes(entry))].map(pointOf))
  const kept = new Set(
    scripts.filter((path) => {
      const { entryPoint } = outputs[path]!
      if (entryPoint === undefined) return false
      const point = entryPoint.startsWith(`${VIRTUAL_NAMESPACE}:`) ? entryPoint : realPath(metafilePath(entryPoint))
      return asked.has(point) || (!styled.has(point) && !lazy.has(path))
    }),
  )
  for (const path of kept) for (const target of imports.get(path) ?? []) if (imports.has(target)) kept.add(target)
  const salt = hamur.options.build.hashSalt
  const ids = [...routelessHandlers(hamur)]
  const hashes: string[] = []
  const handlers = new Set<string>()
  for (const path of scripts) {
    if (kept.has(path)) continue
    const code = codes.get(path)!
    hashes.push(fileHash(withoutTrailer(applyEdits(code, editor(code).edits)), salt))
    for (const id of ids) if (code.includes(id)) handlers.add(id)
    delete outputs[path]
    const file = join(outdir, nameOf(path))
    await Promise.all([rm(file, { force: true }), rm(`${file}.map`, { force: true })])
  }
  if (!hashes.length) return undefined
  return { hash: fileHash(hashes.toSorted().join("\n"), salt), handlers }
}

function keepHandlers(manifest: Manifest, ids: string[]): void {
  if (ids.length) manifest.handlers = [...new Set(ids)].toSorted()
}

/** Whether a metafile input is an island reference, a file of `.hamur/islands/<library>/`. */
function referenceInput(hamur: HamurContext): (input: string) => string | undefined {
  const spellings = (hamur.islandLibraries ?? []).flatMap(({ name }) => {
    const dir = join(islandServerDir(hamur), name)
    return [...new Set([dir, realPath(dir)])].map((spelling) => ({ name, dir: `${spelling}${sep}` }))
  })
  return (input) => {
    if (input.includes(":") && !isAbsolute(input)) return undefined
    const path = realPath(metafilePath(input))
    return spellings.find(({ dir }) => path.startsWith(dir))?.name
  }
}

/** The `meta.layout` the literals of a route chain give, merged as `metaOf` merges at run time. */
async function chainMetaLayout(chain: RouteRecord[]): Promise<string | false | null | undefined> {
  const files = chain.flatMap((route) => [...(route.folderConfig ?? []), route.file])
  return (await Promise.all(files.map(readMetaLayout))).findLast((layout) => layout !== undefined)
}

/**
 * A `stream: true` rule cannot stream a page that is sent whole for a foreign island of its chain, its layout or the
 * app root; it warns once per route at build. `held` has the keys of `manifest.foreignIslands` and their libraries.
 */
export async function warnStreamedIslands(hamur: HamurContext, held: ReadonlyMap<string, string[]>): Promise<void> {
  const rules = createRouteRules(hamur.routeRules, hamur.options.app.caseSensitive)
  const visit = async (routes: RouteRecord[], parents: RouteRecord[]): Promise<void> => {
    for (const route of routes) {
      const chain = [...parents, route]
      const matched = rules.match(route.path)
      const streamed = matched.matches.findLast(({ rule }) => rule.stream !== undefined)
      if (!route.pathless && !answeredByChild(route) && streamed?.rule.stream === true) {
        const own = await chainMetaLayout(chain)
        // A layout only the run time knows (`null`) is not guessed at.
        const layout = own === undefined ? (matched.rule.appLayout ?? "default") : own
        const keys = ["root", ...chain.map(({ name }) => name)]
        if (typeof layout === "string") keys.push(layoutRenderKey(layout))
        const libraries = [...new Set(keys.flatMap((key) => held.get(key) ?? []))].sort()
        if (libraries.length) {
          const values = { route: route.path, library: libraries.join(", "), pattern: JSON.stringify(streamed.pattern) }
          buildLogger("hamur").warn(diagnostic("HAMUR_W1359", diagnostic("HAMUR_W1359", values)))
        }
      }
      await visit(route.children, chain)
    }
  }
  await visit(hamur.routes, [])
}

export async function buildClient(hamur: HamurContext): Promise<ClientBuild> {
  const { options, adapter } = hamur
  const handed = await preparePageStyles(hamur)
  const stylesOnly = !options.app.scripts
  const once = !stylesOnly && bundlesOnce(hamur)
  const noEntry = !stylesOnly && !once && !hydratesDocuments(hamur)
  const lazy = !noEntry && discoversLazily(hamur)
  const islands = stylesOnly ? [] : islandChunkEntries(hamur)
  const registration = stylesOnly || once ? [] : registrationEntries(hamur)
  const serverStyles = once ? [] : serverStyleModules(hamur).filter(({ kind }) => !stylesOnly || kind === "document")
  const componentChunks = !stylesOnly && !once && !options.dev && holdsDocuments(hamur)
  if (once && islands.length) throw islandsBundleError(hamur)
  const inline = once && options.build.clientBundle === "inline"
  const maps = clientSourcemap(options)
  const assetUrl = buildAssetUrl(hamur)
  const styles = stylesOnly || noEntry ? styleEntries(hamur) : []
  const shipped = [
    ...(stylesOnly || noEntry ? [] : ["#hamur/client-entry"]),
    ...(lazy ? ["#hamur/route-chunks"] : []),
    ...(componentChunks ? [COMPONENT_CHUNKS] : []),
    ...registration.map((entry) => entry.file),
    ...(islands.length
      ? [...(buildsIslandPages(hamur) ? ["#hamur/islands"] : []), ...islands.map((island) => island.file)]
      : []),
    ...serverStyles.map(({ file }) => file),
  ]
  const config: Bun.BuildConfig = {
    entrypoints: [...styles, ...shipped],
    root: options.rootDir,
    outdir: clientOutDir(hamur),
    target: "browser",
    format: "esm",
    splitting: !once,
    minify: options.build.minify,
    naming: { entry: "[name]-[hash].[ext]", chunk: "chunk-[hash].[ext]", asset: "[name]-[hash].[ext]" },
    sourcemap: inline && maps !== "none" ? "inline" : maps,
    define: defines(hamur, "client"),
    plugins: [
      queryPlugin(hamur, assetUrl, "client"),
      wasmPlugin(hamur, assetUrl, "client"),
      buildAssetPlugin(hamur),
      ...plugins(hamur, "client", assetUrl),
      removedAliasPlugin(hamur.options.rootDir),
    ],
    publicPath: publicPath(hamur),
    metafile: true,
    modulePreload: false,
    ...(options.build.minChunkSize && !once ? { minChunkSize: options.build.minChunkSize } : {}),
  }
  if (adapter.jsx) config.jsx = adapter.jsx
  const conditions = [...(options.dev ? [] : ["browser", "production"]), ...(options.build.conditions.client ?? [])]
  if (conditions.length) config.conditions = conditions

  const listed = new Set(config.plugins)
  const importScan = importScanOf(config.plugins ?? [])
  await hamur.hooks.callHook("build:client:config", config)
  const checks = [sqliteGuardStep(hamur), ...(importScan ? [importScan] : [])]
  // A plugin the hook added is outside the chain; the checks still read every file it loads.
  const checked = (plugin: Bun.BunPlugin) =>
    listed.has(plugin)
      ? plugin
      : chainPlugin(checks, plugin, { target: "client", dev: options.dev, rootDir: options.rootDir })
  config.plugins = [...(config.plugins ?? []).map(checked), preprocessorGuard(), loaderGuard(hamur), queryGuard(hamur)]
  if (!options.dev) {
    const { imports, read } = barrelNames()
    config.plugins = [...config.plugins.map(read), imports]
  }
  if (config.modulePreload !== false) throw new DiagnosticError("HAMUR_E1442", diagnostic("HAMUR_E1442", {}))
  const output = await runBuild(
    once ? config : { ...config, minify: withoutIdentifiers(config.minify) },
    "client",
    hamur,
    "client/bun-build",
  )
  await restoreCssDirFiles(output.outputs, output.metafile, config.outdir)
  const { trace } = hamur
  let lazyStyles: LazyStyles | undefined
  const cssNames = (metafile: Bun.BuildMetafile) =>
    trace.step("client/css-names", () => hashCssFiles(hamur, metafile, config.outdir!))
  const exclusion = (metafile: Bun.BuildMetafile) =>
    precacheExclusion(hamur, metafile, config.entrypoints, config.outdir!, lazyStyles?.parts)
  const integrity = (metafile: Bun.BuildMetafile, sri: SriAlgorithm) =>
    trace.step("client/integrity", () => clientIntegrity(metafile, config.outdir!, publicPath(hamur), sri))
  const components = {
    routes: hamur.routes,
    layouts: hamur.layouts,
    root: hamur.appRoot,
    notFound: hamur.notFound,
    pageFile: (route: RouteRecord) => pageComponentFile(hamur, route, "client"),
  }
  const styleManifest = async (entries: ServerStyleEntry[]) => {
    await cssNames(output.metafile!)
    return createManifest({
      metafile: output.metafile!,
      ...components,
      publicPath: publicPath(hamur),
      stylesOnly: true,
      serverStyles: entries,
    })
  }
  if (stylesOnly) {
    const manifest = await styleManifest(serverStyles)
    await unlinkRepeatedStyles(manifest, config.outdir!, publicPath(hamur))
    hamur.precacheExclusion = await exclusion(output.metafile!)
    await dropScripts(output.metafile!, config.outdir!)
    output.outputs = output.outputs.filter((artifact) => !/\.js(\.map)?$/.test(artifact.path))
    if (options.build.sri) manifest.integrity = await integrity(output.metafile!, options.build.sri)
    if (options.build.inlineStyles)
      manifest.inline = await inlineStyleTexts(manifest, config.outdir!, publicPath(hamur), options.build.inlineStyles)
    return { output, manifest }
  }
  // Before the CSS files get their names, as one of the same bytes as a layout's would then be the layout's.
  if (noEntry && componentChunks) await dropEntryCss(output.metafile!, config.outdir!, COMPONENT_CHUNKS_INPUT)
  const styled = noEntry ? await styleManifest([]) : undefined
  // Read before the scripts go, since a stylesheet is excluded with the script that imports it.
  const styleExclusion = styled && (await exclusion(output.metafile!))
  const unshipped = styled && (await dropUnshipped(hamur, output.metafile!, config, { styles, shipped }))
  const envReads = await trace.step("client/env-reads", () =>
    findEnvReads(output.metafile!, { rootDir: options.rootDir, outdir: config.outdir! }),
  )
  if (envReads.length)
    throw new DiagnosticError(
      "HAMUR_E1179",
      diagnostic("HAMUR_E1179", { reads: envReads.map((read) => envReadMessage(options.rootDir, read)).join("\n") }),
    )
  warnComputedImports(hamur, output.metafile!)
  if (once) {
    await checkBundleWorkers(hamur, output.metafile!, config.outdir!)
    const workers = await trace.step("client/workers", () =>
      buildWorkers(hamur, output.metafile!, { ...config, outdir: config.outdir! }),
    )
    await hashSingleBundle(hamur, output.metafile!, { outdir: config.outdir!, sourcemap: config.sourcemap, workers })
    await cssNames(output.metafile!)
    hamur.precacheExclusion = await exclusion(output.metafile!)
    const manifest = singleManifest(hamur, output.metafile!)
    keepHandlers(manifest, handed)
    if (Object.keys(options.app.importMap).length) manifest.importMap = { ...options.app.importMap }
    if (options.build.sri) manifest.integrity = await integrity(output.metafile!, options.build.sri)
    const inlined = inline ? Number.MAX_SAFE_INTEGER : options.build.inlineStyles
    if (inlined) manifest.inline = await inlineStyleTexts(manifest, config.outdir!, publicPath(hamur), inlined)
    return { output, manifest }
  }
  const cssError = entryCssError(output.metafile!, options.rootDir)
  if (cssError)
    throw new DiagnosticError(
      "HAMUR_E1441",
      diagnostic("HAMUR_E1441", { dependency: cssError.dependency, importer: cssError.importer }),
    )
  await dropEntryCss(output.metafile!, config.outdir!, CLIENT_ENTRY_INPUT)
  if (componentChunks) await dropComponentChunks(output.metafile!, config.outdir!)
  // Before the CSS files get their names and before each `import()` is rewritten, which says whether its chunk has CSS.
  lazyStyles =
    options.dev || noEntry || adapter.resumes
      ? undefined
      : await trace.step("client/lazy-styles", () =>
          splitLazyStyles(output.metafile!, config.outdir!, {
            rootDir: options.rootDir,
            salt: options.build.hashSalt,
            whole: new Set(
              [
                ...islands.map(({ file }) => file),
                ...serverStyles.map(({ file }) => file),
                ...registration.map(({ file }) => file),
                ...(hamur.documentComponents ?? []).map(({ file }) => file),
              ].map(realPath),
            ),
            entrypoints: config.entrypoints,
          }),
        )
  hamur.lazyImports = lazyStyles?.marks
  const render = options.dev || noEntry ? undefined : renderImportsOf(hamur, output.metafile!)
  const workers = await trace.step("client/workers", () =>
    buildWorkers(hamur, output.metafile!, { ...config, outdir: config.outdir! }),
  )
  // Without an island page every document starts the page's client, and its islands load after that.
  const inPages = buildsIslandPages(hamur) ? [] : islands.map(({ file }) => file)
  const start =
    options.dev || noEntry || resumes(hamur)
      ? undefined
      : await trace.step("client/join-start", () =>
          joinStart(hamur, output.metafile!, {
            ownDirs: [options.rootDir, ...options.layers.map((layer) => layer.rootDir)],
            // `dropComponentChunks` has deleted the file of the components' entry point.
            entrypoints: config.entrypoints.filter((entry) => entry !== COMPONENT_CHUNKS).map(entryPointOf(hamur)),
            afterStart: inPages,
            outdir: config.outdir!,
            minify: withoutIdentifiers(config.minify),
            maps: maps !== "none",
          }),
        )
  if (start) output.metafile = start.metafile
  const { metafile, importMap, urls, graph, loads, sheets, asking } = await trace.step("client/stable-chunks", () =>
    stableChunks(hamur, output, {
      ...(start ? { joined: start.joined } : {}),
      outdir: config.outdir!,
      sourcemap: config.sourcemap,
      minify: config.minify,
      workers,
      ...(options.build.compileHints ? { compileHintFiles: compileHintFiles(hamur) } : {}),
      ...(options.dev ? {} : { memo: contentMemo(hamur) }),
      ...(render ? { render } : {}),
      noEntry,
      ...(lazyStyles ? { sheets: lazyStyles.parts } : {}),
    }),
  )
  output.metafile = metafile
  await cssNames(metafile)
  hamur.precacheExclusion = await exclusion(metafile)
  if (hamur.precacheExclusion && styleExclusion)
    hamur.precacheExclusion.files = {
      ...Object.fromEntries(Object.entries(styleExclusion.files).filter(([name]) => !name.endsWith(".js"))),
      ...hamur.precacheExclusion.files,
    }
  if (lazy) await dropRouteChunks(metafile, urls, config.outdir!, publicPath(hamur))
  const held = new Map<string, string[]>()
  const manifest = createManifest({
    metafile,
    ...(styled ? { routes: [], styles: styled } : components),
    publicPath: publicPath(hamur),
    islands,
    islandAppLibraries: islandAppLibraries(hamur),
    serverStyles,
    documentComponents: hamur.documentComponents ?? [],
    ...(registration[0] ? { registration: registration[0].file } : {}),
    plugins: pluginsFor(hamur.plugins, "client").map((plugin) => plugin.src),
    chunkURLs: urls,
    asking,
    ...(foreignIslands(hamur).length && !noEntry
      ? { reference: referenceInput(hamur), onForeign: (key, libraries) => void held.set(key, libraries) }
      : {}),
  })
  if (unshipped) manifest.unshipped = unshipped.hash
  keepHandlers(manifest, [...handed, ...(unshipped?.handlers ?? [])])
  await unlinkRepeatedStyles(manifest, config.outdir!, publicPath(hamur))
  await dropStyleScripts(
    metafile,
    urls,
    config.outdir!,
    publicPath(hamur),
    serverStyles.map(({ file }) => file),
  )
  if (held.size) await warnStreamedIslands(hamur, held)
  if (manifest.islands) {
    const table = islandPluginTable(hamur, metafile, publicPath(hamur))
    if (table.length) manifest.islands.plugins = table
    const repeated = heldStyles(manifest, metafile, publicPath(hamur))
    if (repeated) manifest.islands.held = repeated
  }
  const table = lazyStyles && lazyStylesOf(manifest, lazyStyles, metafile, publicPath(hamur))
  if (table) manifest.lazyStyles = table
  const graphURL = await writeChunkGraph(
    hamur,
    withoutPrefetch(graph, new Set(Object.keys(hamur.precacheExclusion?.files ?? {}))),
    loads,
    cssKeys(manifest),
    config.outdir!,
    metafile,
    sheets,
    table,
  )
  hamur.chunkURLs = withGraph(urls, options.appId, graphURL)
  hamur.entryImports = entryImports(metafile, urls, publicPath(hamur))
  manifest.importMap = { ...options.app.importMap, ...withGraph(importMap, options.appId, graphURL) }
  if (options.build.sri) manifest.integrity = await integrity(metafile, options.build.sri)
  if (options.build.inlineStyles)
    manifest.inline = await inlineStyleTexts(manifest, config.outdir!, publicPath(hamur), options.build.inlineStyles)
  return { output, manifest, ...(lazy ? { specifiers: chunkSpecifiers(metafile, urls, publicPath(hamur)) } : {}) }
}
