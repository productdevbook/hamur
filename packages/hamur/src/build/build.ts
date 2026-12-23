import { cp, mkdir, readdir, rename, rm, stat } from "node:fs/promises"
import { basename, join, relative, sep } from "node:path"
import pkg from "../../package.json" with { type: "json" }
import { copyModulePublic, discardEmits, writeEmitted } from "../kit/assets.ts"
import { formatLinkFindings } from "../shared/link-report.ts"
import { PROBE_FILE } from "../dev/watch.ts"
import { buildLogger } from "../log/index.ts"
import { compressPublic } from "../presets/compress.ts"
import { warnOutputLimit } from "../presets/output-limit.ts"
import { pageFiles, writePublicAssets } from "../presets/public-assets.ts"
import { withholdGuardedFiles, withholdsGuardedFiles } from "../presets/access-rules.ts"
import { rewriteHTMLProblems } from "./rewrite-html.ts"
import { getPreset, hasEdgeRule, outputLimitOf, presetSource, runtimeName, type Preset } from "../presets/index.ts"
import { checkPreset } from "../presets/check.ts"
import { presetContext } from "./preset-context.ts"
import { appRuleNameProblems, isrCookieProblems, isrTenantProblems, shellRuleProblems } from "../config/validate.ts"
import { slashPath } from "../shared/slash-path.ts"
import { isPublicPath, routeOfFile } from "../shared/static.ts"
import { unknownDocuments } from "../scan/documents.ts"
import { unknownLayouts } from "../scan/layouts.ts"
import { hiddenOutlets } from "../scan/outlets.ts"
import { ambiguousRoutes, revalidatePathClash } from "../scan/server.ts"
import { REVALIDATE_PATH } from "../server/revalidate-endpoint.ts"
import type { RouteRecord } from "../scan/types.ts"
import { hasNoPages, pagesLabel, publicDirs } from "./layers.ts"
import { buildCacheDir, openBuildCache } from "./build-cache.ts"
import { contentMemo } from "./memo.ts"
import { scanPublicFiles } from "./client-paths.ts"
import { buildClient, clientOutDir } from "./client.ts"
import { inlineDocuments } from "./client-bundle.ts"
import { closeUnreachedHandlers, metaWithoutRoute, unexportedRoutes, unreachedWarning } from "./functions.ts"
import { graphqlOffWarning } from "./graphql.ts"
import { checkManifest } from "./web-manifest.ts"
import { emitIcons, scanIcons } from "./icons.ts"
import { checkMetadataImages, emitMetadataImages } from "./metadata-images.ts"
import { writeFixedParams } from "./fixed-params.ts"
import { writeShells } from "./shells.ts"
import { checkStaticReads } from "./page-reads.ts"
import { leaves, prerender, type PrerenderOptions, type PrerenderRun } from "./prerender.ts"
import { checkRedirectFiles } from "./redirects.ts"
import { writeRouteManifest } from "./route-manifest.ts"
import { buildServiceWorker, checkServiceWorkerConflict, checkServiceWorkerRegistered } from "./service-worker.ts"
import { checkVersionFile, writeVersionFile } from "./version-file.ts"
import { sourceDateEpoch } from "./source-date.ts"
import { writePayloadList } from "./payload-files.ts"
import { keepBuilds } from "./skew.ts"
import { routeManifest } from "./route-values.ts"
import { scriptsWarnings } from "./scripts.ts"
import type { BuildOutputs, HamurContext, Manifest } from "./context.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import { copyServerAssets, serverAssetsWarning } from "./server-assets.ts"
import {
  directoryBytes,
  fileOnlyRecords,
  onDemandCall,
  servesPageFiles,
  withFileOnly,
  type OnDemandCall,
} from "./file-only.ts"
import { formatSize } from "./report.ts"
import { writeAnalyze, type RouteInsight } from "./analyze.ts"
import { writeLicenses } from "./license.ts"
import { serverBuilds } from "./shared.ts"
import { buildServer, edgeOutDir, serverOutDir } from "./server.ts"
import { reportIslandOnly } from "./island-only.ts"
import { serverBundles } from "./server-bundles.ts"
import { modeNoindexWarning } from "./site-env.ts"
import { transportFiles } from "./transport.ts"
import { phasesOf } from "./phases.ts"
import { tailwindWarning } from "./tailwind-directives.ts"
import type { TraceArgs } from "./trace.ts"
import { routePageScripts } from "./page-script-report.ts"
import {
  addPageScriptSizes,
  auditFacts,
  createReport,
  writeReport,
  clientSizes,
  type BuildReport,
  type ClientSizes,
} from "./route-report.ts"
import { vercelDeploymentId } from "./skew-protection.ts"
import { STATIC_HINT, staticWouldDo } from "./static-hint.ts"
import { cachedPaths } from "./warm.ts"
import { servesTenants } from "../kit/context.ts"
import { diagnostic as link } from "../shared/diagnostic-link.ts"
import { HAMUR_W1238 } from "../shared/diagnostics/build/HAMUR_W1238.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"

function routePaths(routes: RouteRecord[]): string[] {
  return routes.flatMap((route) => [...(route.pathless ? [] : [route.path]), ...routePaths(route.children)])
}

async function publishable(publicDir: string, source: string): Promise<boolean> {
  const path = relative(publicDir, source).split(sep).join("/")
  if (basename(source) === PROBE_FILE) return false
  if (path === "" || isPublicPath(path)) return true
  if (path === ".well-known" && (await stat(source)).isDirectory()) return true
  buildLogger("hamur").warn(diagnostic("HAMUR_W1185", diagnostic("HAMUR_W1185", { path })))
  return false
}

/** One warning for each HTML file of `public/` that stands for the path of a page, which it answers instead of the page. */
async function hiddenPages(hamur: HamurContext): Promise<string[]> {
  const { rootDir, publicDir } = hamur.options
  const shown = (file: string) => slashPath(relative(rootDir, file))
  const pages = new Map(leaves(hamur.routes).map((route) => [route.path, route.file]))
  return (await scanPublicFiles(publicDirs(hamur.options))).flatMap((file) => {
    const path = file.endsWith(".html") ? routeOfFile(file) : undefined
    const page = path && pages.get(path)
    return path && page
      ? [diagnostic("HAMUR_W1509", { file: `${shown(publicDir)}${file}`, path, page: shown(page) })]
      : []
  })
}

async function copyPublic(hamur: HamurContext): Promise<void> {
  const target = join(hamur.options.outputDir, "public")
  await mkdir(target, { recursive: true })
  for (const dir of publicDirs(hamur.options).toReversed()) {
    const isDirectory = await stat(dir).then(
      (info) => info.isDirectory(),
      () => false,
    )
    if (isDirectory) await cp(dir, target, { recursive: true, filter: (source) => publishable(dir, source) })
  }
  await copyModulePublic(hamur, target)
}

export interface BuildOptions extends Omit<PrerenderOptions, "checkOnly"> {
  /** `--check-links`: after the build, crawl every static route in process without writing files. */
  checkLinks?: boolean
  /** `--analyze`: the report mode and, for html, the per-route co-loading read from `--insights`; `text` is printed by the CLI from the client metafile. */
  analyze?: { mode: "text" | "html" | "json"; insights?: RouteInsight[] }
  /** Builds a preset that `refused` stops: for `--docker`, whose image brings its own Node, and for the preset's own tests. */
  buildRefused?: boolean
}

// A large split bundle leaves the previous pass's working data pending collection.
// Count artifacts in constant time without walking a metafile or charging small builds for a full GC.
const LARGE_BUNDLE_ARTIFACTS = 10_000

interface Compiled {
  client?: Bun.BuildOutput
  server?: Bun.BuildOutput
  cache: BuildReport["cache"]
  onDemand: OnDemandCall | null
  analyzed?: string[]
  sizes: ClientSizes
}

/** The client and server builds and what they write before the prerender; the build cache stores this part. */
async function compile(hamur: HamurContext, edge: boolean, analyze: BuildOptions["analyze"]): Promise<Compiled> {
  const { options, trace } = hamur
  const log = buildLogger("hamur")
  const cacheStart = performance.now()
  const cached = options.build.cache && !analyze
  const opened = cached
    ? await trace.step("cache", async () => {
        const cache = await openBuildCache(hamur)
        return { cache, lookup: await cache.restore() }
      })
    : undefined
  if (!cached) trace.add("cache", cacheStart, cacheStart)
  const cache = opened?.cache
  const lookup = opened?.lookup
  const cacheEnd = performance.now()
  if (lookup && !lookup.restored) log.debug(`Build cache: miss, ${lookup.reason}`)
  if (cache && lookup?.restored) {
    hamur.manifest = (await Bun.file(join(serverOutDir(hamur), "manifest.json")).json()) as Manifest
    hamur.buildId = await buildIdOf(hamur.manifest)
    await trace.step("close-unreached", () => closeUnreachedHandlers(hamur, clientOutDir(hamur)))
    const sizesArgs: TraceArgs = {}
    const sizes = await trace.step("client-sizes", () => clientSizes(hamur, sizesArgs), sizesArgs)
    const unreached = unreachedWarning(hamur)
    if (unreached) log.warn(diagnostic("HAMUR_W1186", unreached))
    log.info(`Build cache: restored the client and server build (${cache.key.slice(0, 12)})`)
    for (const phase of ["client", "server", "store"] as const) trace.add(phase, cacheEnd, cacheEnd)
    return { sizes, onDemand: lookup.onDemand, cache: "hit" }
  }
  if (servesPageFiles(hamur)) serverBuilds.set(hamur, {})
  await trace.step("copy-public", () => copyPublic(hamur))
  const client = await trace.step("client", () => buildClient(hamur))
  hamur.manifest = client.manifest
  const deploymentId = vercelDeploymentId(hamur)
  if (deploymentId) hamur.manifest.deploymentId = deploymentId
  if (client.specifiers) hamur.manifest.routeManifest = routeManifest(hamur, client.specifiers)
  await hamur.hooks.callHook("build:manifest", hamur.manifest, { metafile: client.output.metafile! })
  hamur.buildId = await buildIdOf(hamur.manifest)
  emitIcons(hamur)
  emitMetadataImages(hamur)
  await trace.step("close-unreached", () => closeUnreachedHandlers(hamur, clientOutDir(hamur)))
  const sizesArgs: TraceArgs = {}
  const sizes = await trace.step("client-sizes", () => clientSizes(hamur, sizesArgs), sizesArgs)
  const unreached = unreachedWarning(hamur)
  if (unreached) log.warn(diagnostic("HAMUR_W1186", unreached))
  const directives = await tailwindWarning(hamur, clientOutDir(hamur), client.output.metafile!)
  if (directives) log.warn(diagnostic("HAMUR_W1508", directives))
  const assetsWarning = await trace.step("server-assets-warning", () => serverAssetsWarning(hamur))
  if (assetsWarning) log.warn(diagnostic("HAMUR_W1187", assetsWarning))
  const afterServer = async (server: Bun.BuildOutput): Promise<string[] | undefined> => {
    const refused = rewriteHTMLProblems(hamur, server.metafile)
    if (refused.length) throw new Error(refused.join("\n"))
    reportIslandOnly(hamur)
    const license = options.build.license
    await trace.step("licenses", () =>
      writeLicenses(hamur, [
        client.output.metafile,
        ...(license && license !== true && license.includeServer ? [server.metafile] : []),
      ]),
    )
    if (!analyze || analyze.mode === "text") return undefined
    const { mode, insights } = analyze
    return trace.step("analyze", () =>
      writeAnalyze({
        mode,
        dir: join(options.buildDir, "analyze"),
        client: {
          metafile: client.output.metafile!,
          outdir: clientOutDir(hamur),
          rootDir: options.rootDir,
          importMap: hamur.chunkURLs,
        },
        ...(server.metafile
          ? { server: { metafile: server.metafile, outdir: serverOutDir(hamur), rootDir: options.rootDir } }
          : {}),
        insights,
      }),
    )
  }
  const initialServer = () => {
    if (client.output.outputs.length >= LARGE_BUNDLE_ARTIFACTS) Bun.gc(true)
    return buildServer(hamur, false, true)
  }
  let server!: Bun.BuildOutput
  let analyzed: string[] | undefined
  let edgeMeta: Bun.BuildMetafile | undefined
  // The server phase ends after the edge bundle when there is one.
  if (edge)
    await trace.step("server", async () => {
      server = await initialServer()
      analyzed = await afterServer(server)
      edgeMeta = (await buildServer(hamur, true, cache !== undefined)).metafile
    })
  else {
    server = await trace.step("server", initialServer)
    analyzed = await afterServer(server)
  }
  const pageScripts = await trace.step("page-scripts", () => routePageScripts(hamur, server.metafile!))
  if (Object.keys(pageScripts).length) hamur.manifest.pageScripts = pageScripts
  await addPageScriptSizes(hamur, sizes)
  await trace.step("route-manifest", () => writeRouteManifest(hamur))
  await trace.step("server-assets", () => copyServerAssets(hamur, serverOutDir(hamur)))
  await trace.step("manifest-json", () =>
    Bun.write(join(serverOutDir(hamur), "manifest.json"), `${JSON.stringify(hamur.manifest, null, 2)}\n`),
  )
  const onDemand = server.metafile
    ? await onDemandCall(server.metafile, options.rootDir, serverOutDir(hamur))
    : "useDraftMode"
  if (cache) await trace.step("store", () => cache.store([client.output.metafile, server.metafile, edgeMeta], onDemand))
  else {
    const storeStart = performance.now()
    trace.add("store", storeStart, storeStart)
  }
  return {
    cache: cache ? "miss" : "off",
    client: client.output,
    server,
    onDemand,
    ...(analyzed ? { analyzed } : {}),
    sizes,
  }
}

/** What the server build writes beside what later steps add below `.output/server/` (the isr seeds, a module's files). */
const REBUILT = ["index.mjs", "index.mjs.map", "chunks", "assets", "node_modules", "bundles.json", "manifest.json"]

interface Trimmed {
  before: number
  after: number
  output: Bun.BuildOutput
  /** The first build, kept for the `--check-links` pass, which renders every page. */
  untrimmed?: string
}

/** The `trim` phase: the server built again with `fileOnly` left out, in place of the first build, which the prerender imported. */
async function trimServer(hamur: HamurContext, fileOnly: Set<RouteRecord>, keep: boolean): Promise<Trimmed> {
  const dir = serverOutDir(hamur)
  const first = join(hamur.options.outputDir, "server-untrimmed")
  const before = await directoryBytes(dir)
  await rm(first, { recursive: true, force: true })
  await rename(dir, first)
  const scope = serverBuilds.get(hamur)
  if (scope) scope.trimming = true
  const output = await withFileOnly(hamur, fileOnly, () => buildServer(hamur, false, true))
  const rebuilt = new Set([...REBUILT, ...Object.keys(hamur.options.build.serverBundles)])
  const written = new Set(await readdir(dir))
  for (const entry of await readdir(first))
    if (!rebuilt.has(entry) && !written.has(entry))
      await (keep
        ? cp(join(first, entry), join(dir, entry), { recursive: true })
        : rename(join(first, entry), join(dir, entry)))
  if (!keep) await rm(first, { recursive: true, force: true })
  await copyServerAssets(hamur, dir)
  await Bun.write(join(dir, "manifest.json"), `${JSON.stringify(hamur.manifest, null, 2)}\n`)
  await writeFixedParams(hamur, dir)
  await writeShells(hamur, dir)
  return { before, after: await directoryBytes(dir), output, ...(keep ? { untrimmed: first } : {}) }
}

const notBuilt = (): Bun.BuildOutput => ({ outputs: [], success: true, logs: [] })

/** The crawl of every static route with nothing written; a module reports through `prerender:done`, else the core reports the 4xx answers. */
async function checkLinksPass(hamur: HamurContext, preset: Preset, debug: boolean, server?: string): Promise<void> {
  const result = await prerender(hamur, preset, { debug, checkOnly: true, ...(server ? { server } : {}) })
  const run: PrerenderRun = {
    checkOnly: true,
    checkNext: false,
    failed: result.failed,
    exists: result.exists,
    linksReported: false,
  }
  await discardEmits(hamur, () => hamur.hooks.callHook("prerender:done", result.pages, run))
  if (run.linksReported) return
  const log = buildLogger("hamur")
  if (!result.failed.length) {
    log.info(`link checker: no findings on ${result.pages.length} page${result.pages.length === 1 ? "" : "s"}`)
    return
  }
  const findings = result.failed.map(({ path, status, from }) => ({
    page: from ?? path,
    rule: "broken",
    level: "error" as const,
    link: path,
    message: `link to ${path} answers ${status}`,
  }))
  log.warn(diagnostic("HAMUR_W1201", formatLinkFindings(findings)))
  if (hamur.options.prerender.failOnError)
    throw new DiagnosticError(
      "HAMUR_E1436",
      diagnostic("HAMUR_E1436", { count: findings.length, plural: findings.length === 1 ? "" : "s" }),
    )
}

async function runSteps(
  hamur: HamurContext,
  { force = false, debug = false, analyze, checkLinks = false, buildRefused = false }: BuildOptions,
  covered: { open: boolean },
): Promise<BuildOutputs> {
  const { options, trace } = hamur
  const log = buildLogger("hamur")
  const memo = contentMemo(hamur)
  const preset = await trace.step("checks", async () => {
    const preset = getPreset(options.preset)
    await checkPreset(hamur, preset, buildRefused)
    if (options.build.extractAsyncDataHandlers && runtimeName(options.preset) !== "static")
      log.warn(diagnostic("HAMUR_W1188", diagnostic("HAMUR_W1188", {})))
    await checkManifest(hamur)
    checkServiceWorkerConflict(hamur)
    checkServiceWorkerRegistered(hamur)
    checkVersionFile(hamur)
    scanIcons(hamur)
    checkMetadataImages(hamur)
    await transportFiles(hamur)
    covered.open = true
    await hamur.hooks.callHook("build:before")
    if (hasNoPages(hamur))
      log.warn(diagnostic("HAMUR_W1189", diagnostic("HAMUR_W1189", { label: pagesLabel(options) })))
    for (const warning of await unknownLayouts(hamur.routes, hamur.layouts, options.rootDir))
      log.warn(diagnostic("HAMUR_W1190", warning))
    for (const warning of await unknownDocuments(hamur.routes, hamur.documents, options.rootDir))
      log.warn(diagnostic("HAMUR_W1191", warning))
    for (const { parent, child } of hiddenOutlets(hamur.routes, options.rootDir))
      log.warn(link(HAMUR_W1238, { parent, child }))
    const ruleProblems = [
      ...appRuleNameProblems(
        hamur.routeRules,
        hamur.layouts.map((layout) => layout.name),
      ),
      ...shellRuleProblems(hamur.routeRules, Boolean(options.islands), hamur.adapter),
      ...isrCookieProblems(hamur.routeRules, preset.name, options.app.caseSensitive),
      ...isrTenantProblems(hamur.routeRules, preset.name, servesTenants(hamur)),
    ]
    if (ruleProblems.length) throw new Error(ruleProblems.join("\n"))
    for (const warning of await hiddenPages(hamur)) log.warn(diagnostic("HAMUR_W1509", warning))
    const graphqlWarning = await graphqlOffWarning(hamur)
    if (graphqlWarning) log.warn(diagnostic("HAMUR_W1192", graphqlWarning))
    for (const warning of await scriptsWarnings(hamur)) log.warn(diagnostic("HAMUR_W1193", warning))
    for (const warning of ambiguousRoutes(hamur.routes, hamur.serverRoutes, options.rootDir))
      log.warn(diagnostic("HAMUR_W1194", warning))
    const revalidate = options.server.revalidate
    const hidden =
      revalidate &&
      revalidatePathClash(
        revalidate.path ?? REVALIDATE_PATH,
        hamur.routes,
        hamur.serverRoutes,
        options.rootDir,
        options.app.caseSensitive,
      )
    if (hidden) throw new Error(hidden)
    for (const warning of unexportedRoutes(hamur)) log.warn(diagnostic("HAMUR_W1195", warning))
    for (const warning of metaWithoutRoute(hamur)) log.warn(diagnostic("HAMUR_W1196", warning))
    for (const warning of serverBundles(hamur)?.warnings ?? []) log.warn(diagnostic("HAMUR_W1198", warning))
    const noindex = modeNoindexWarning(options, process.env)
    if (noindex) log.warn(diagnostic("HAMUR_W1243", noindex))

    for (const owned of [
      "public",
      "server",
      "server-edge",
      "server-untrimmed",
      "hamur.json",
      "report.json",
      "trace.json",
      "wrangler.json",
      ".hamur-license.md",
    ])
      await rm(join(options.outputDir, owned), { recursive: true, force: true })

    if (force) await rm(buildCacheDir(options.cacheDir), { recursive: true, force: true })
    return preset
  })
  const edge = options.preset === "vercel" && options.vercel.runtime !== "edge" && hasEdgeRule(hamur.routeRules)
  const built = await compile(hamur, edge, analyze)
  await mkdir(options.outputDir, { recursive: true })
  const source = presetSource(preset.name)
  const epoch = sourceDateEpoch(process.env)
  const info: {
    preset: string
    mode: string
    version: string
    buildTime: string
    alias?: string
    presetSource?: string
    routes: string[]
    prerendered: string[]
    isr?: string[]
    cached?: string[]
    routeFilter?: string[]
  } = {
    preset: preset.name,
    ...(preset.alias ? { alias: preset.alias } : {}),
    ...(source ? { presetSource: source } : {}),
    mode: options.mode,
    version: pkg.version,
    buildTime: new Date(epoch === undefined ? Date.now() : epoch * 1000).toISOString(),
    routes: routePaths(hamur.routes),
    prerendered: [],
    ...(hamur.routeFilter ? { routeFilter: hamur.routeFilter.patterns } : {}),
  }
  const writeInfo = () => Bun.write(join(options.outputDir, "hamur.json"), `${JSON.stringify(info, null, 2)}\n`)
  const { prerendered, checkPass, fileOnly } = await trace.step("prerender", async () => {
    await writeInfo()

    const counts: TraceArgs = {}
    const prerendered = await trace.step(
      "prerender/pages",
      async () => {
        const result = await prerender(hamur, preset, { force, debug })
        counts.pages = result.pages.length
        counts.failed = result.failed.length
        return result
      },
      counts,
    )
    await writePayloadList(hamur, prerendered.payloads, prerendered.empty, prerendered.lookups)
    await writeFixedParams(hamur, serverOutDir(hamur))
    await writeShells(hamur, serverOutDir(hamur))
    if (edge) {
      await writeFixedParams(hamur, edgeOutDir(hamur))
      await writeShells(hamur, edgeOutDir(hamur))
    }
    if (preset.prerender !== undefined) checkStaticReads(hamur, preset.name, prerendered.routes)
    await checkRedirectFiles(hamur, prerendered.pages)
    if (preset.prerender === undefined && staticWouldDo(hamur, prerendered.routes)) log.info(STATIC_HINT)
    const servedFiles = new Set([...prerendered.routes, ...prerendered.isr]).size
    if (preset.prerender === undefined && servesTenants(hamur) && servedFiles)
      log.warn(
        diagnostic(
          "HAMUR_W1199",
          diagnostic("HAMUR_W1199", {
            count: servedFiles,
            paths: servedFiles === 1 ? "path renders" : "paths render",
          }),
        ),
      )
    const cachedPathList = cachedPaths(hamur)
    if (prerendered.routes.length || prerendered.isr.length || cachedPathList.length) {
      info.prerendered = prerendered.routes.toSorted()
      if (prerendered.isr.length) info.isr = prerendered.isr
      if (cachedPathList.length) info.cached = cachedPathList
      await writeInfo()
    }
    const checkPass = checkLinks && preset.prerender === undefined
    if (checkLinks && !checkPass) log.info("--check-links: the static preset checks links while it prerenders")
    const fileOnly = await fileOnlyRecords(hamur, prerendered, built.onDemand)
    if (fileOnly.kept.length)
      log.debug(
        `Prerendered pages the server bundle keeps:\n${fileOnly.kept.map(({ path, reason }) => `  ${path}: ${reason}`).join("\n")}`,
      )
    return { prerendered, checkPass, fileOnly: fileOnly.records }
  })
  const trimStart = performance.now()
  hamur.fileOnlySummary = undefined
  const trimmed = fileOnly.size
    ? await trace.step("trim", async () => {
        // Link checks import the saved directory. Only the deployed build goes to build:done and the caller.
        const artifacts = built.server?.outputs.length ?? 0
        delete built.server
        if (artifacts >= LARGE_BUNDLE_ARTIFACTS) Bun.gc(true)
        const trimmed = await trimServer(hamur, fileOnly, checkPass)
        const pages = leaves(hamur.routes).filter((route) => fileOnly.has(route)).length
        hamur.fileOnlySummary = `${pages} prerendered ${pages === 1 ? "page is served as a file" : "pages are served as files"} only; the server bundle is ${formatSize(trimmed.after)} instead of ${formatSize(trimmed.before)}`
        return trimmed
      })
    : undefined
  serverBuilds.delete(hamur)
  if (!trimmed) trace.add("trim", trimStart, trimStart)
  await trace.step("output", async () => {
    await hamur.hooks.callHook("prerender:done", prerendered.pages, {
      checkOnly: false,
      checkNext: checkPass,
      failed: prerendered.failed,
      exists: prerendered.exists,
      linksReported: false,
    })
    covered.open = false
    const publicDir = join(options.outputDir, "public")
    await trace.step("output/emitted", () => writeEmitted(hamur, publicDir))
    if (options.build.clientBundle === "inline" && options.app.scripts) await inlineDocuments(hamur)
    await trace.step("output/service-worker", () => buildServiceWorker(hamur, prerendered.pages))
    await trace.step("output/version-file", async () => {
      const versionTime = await writeVersionFile(hamur, Date.parse(info.buildTime))
      if (versionTime !== undefined) await keepBuilds(hamur, versionTime)
    })
    const compress = options.build.compressPublic
    if (compress && preset.serveStatic) {
      const before = memo.counts("compress")
      const args: TraceArgs = {}
      await trace.step(
        "output/compress",
        async () => {
          await compressPublic(publicDir, compress, memo)
          const after = memo.counts("compress")
          args.hits = after.hits - before.hits
          args.misses = after.misses - before.misses
        },
        args,
      )
    }
    if (withholdsGuardedFiles(preset))
      await trace.step("output/guarded", () => withholdGuardedFiles(hamur, preset, pageFiles(prerendered.pages)))
    if (preset.serveStatic)
      await trace.step("output/public-assets", () =>
        writePublicAssets(publicDir, join(serverOutDir(hamur), "public-assets.json"), pageFiles(prerendered.pages)),
      )
    const finalize = preset.finalize
    if (finalize)
      await trace.step("output/finalize", async () => finalize(await presetContext(hamur, prerendered.pages)))
    if (preset.limits)
      await trace.step("output/limit", () =>
        warnOutputLimit({ ...preset, ...outputLimitOf(options) }, options.outputDir),
      )
    const untrimmed = trimmed?.untrimmed
    if (checkPass)
      try {
        await checkLinksPass(hamur, preset, debug, untrimmed)
      } finally {
        if (untrimmed) await rm(untrimmed, { recursive: true, force: true })
      }
    if (preset.prerender) await rm(serverOutDir(hamur), { recursive: true, force: true })
  })
  await memo.finish(trace)

  const report = trace.step("report", () => createReport(hamur, built.sizes, prerendered.routes, fileOnly))
  built.sizes.clear()
  built.sizes.navigation?.clear()
  const outputs = {
    client: built.client ?? notBuilt(),
    server: trimmed?.output ?? built.server ?? notBuilt(),
    ...(built.analyzed ? { analyzed: built.analyzed } : {}),
    report: {
      ...report,
      audit: auditFacts(hamur),
      phases: phasesOf(trace),
      cache: built.cache,
    } satisfies BuildReport,
  }
  await trace.step("report-json", () => writeReport(join(options.outputDir, "report.json"), outputs.report))
  const { routeFilter } = hamur
  if (routeFilter)
    log.warn(
      diagnostic("HAMUR_W1200", diagnostic("HAMUR_W1200", { served: routeFilter.served, total: routeFilter.total })),
    )
  await hamur.hooks.callHook("build:done", outputs)
  return outputs
}

/** `build:error` runs once, before the error leaves `hamur build`; a hook of its own that throws is logged and the first error stands. */
export async function build(hamur: HamurContext, options: BuildOptions = {}): Promise<BuildOutputs> {
  sourceDateEpoch(process.env)
  const covered = { open: false }
  try {
    return await runSteps(hamur, options, covered)
  } catch (error) {
    if (covered.open) {
      try {
        await hamur.hooks.callHook("build:error", error)
      } catch (hookError) {
        buildLogger("hamur").error(
          `build:error hook failed: ${hookError instanceof Error ? hookError.message : String(hookError)}`,
        )
      }
    }
    await contentMemo(hamur).finish()
    throw error
  } finally {
    serverBuilds.delete(hamur)
  }
}

/** `hamur build` and `buildHamur`: `run`, then the `close` hook; when `run` fails, a failing hook is logged and `run`'s error stands. */
export async function closingAfter<T>(hamur: HamurContext, run: () => Promise<T>): Promise<T> {
  let result: T
  try {
    result = await run()
  } catch (error) {
    try {
      await hamur.hooks.callHook("close")
    } catch (hookError) {
      buildLogger("hamur").error(
        `close hook failed: ${hookError instanceof Error ? hookError.message : String(hookError)}`,
      )
    }
    throw error
  }
  await hamur.hooks.callHook("close")
  return result
}
