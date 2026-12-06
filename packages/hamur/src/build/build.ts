import { cp, mkdir, rm, stat } from "node:fs/promises"
import { basename, join, relative, sep } from "node:path"
import pkg from "../../package.json" with { type: "json" }
import { copyModulePublic, discardEmits, writeEmitted } from "../kit/assets.ts"
import { formatLinkFindings } from "../shared/link-report.ts"
import { PROBE_FILE } from "../dev/watch.ts"
import { buildLogger } from "../log/index.ts"
import { compressPublic } from "../presets/compress.ts"
import { writePublicAssets } from "../presets/public-assets.ts"
import { hasRewriter, rewriteHTMLProblems } from "./rewrite-html.ts"
import {
  checkPreset,
  getPreset,
  hasEdgeRule,
  presetContext,
  presetSource,
  runtimeName,
  type Preset,
} from "../presets/index.ts"
import { appRuleNameProblems, isrCookieProblems, shellRuleProblems } from "../config/validate.ts"
import { isPublicPath } from "../shared/static.ts"
import { unknownDocuments } from "../scan/documents.ts"
import { unknownLayouts } from "../scan/layouts.ts"
import { hiddenChildren } from "../scan/outlets.ts"
import { ambiguousRoutes, revalidatePathClash } from "../scan/server.ts"
import { REVALIDATE_PATH } from "../server/revalidate-endpoint.ts"
import type { RouteRecord } from "../scan/types.ts"
import { hasNoPages, pagesLabel, publicDirs } from "./layers.ts"
import { buildCacheDir, openBuildCache } from "./build-cache.ts"
import { buildClient, clientOutDir } from "./client.ts"
import { inlineDocuments } from "./client-bundle.ts"
import { closeUnreachedHandlers, metaWithoutRoute, unexportedRoutes, unreachedWarning } from "./functions.ts"
import { graphqlOffWarning } from "./graphql.ts"
import { checkManifest } from "./web-manifest.ts"
import { emitIcons, scanIcons } from "./icons.ts"
import { checkMetadataImages, emitMetadataImages } from "./metadata-images.ts"
import { writeFixedParams } from "./fixed-params.ts"
import { writeShells } from "./shells.ts"
import { prerender, type PrerenderOptions, type PrerenderRun } from "./prerender.ts"
import { checkRedirectFiles } from "./redirects.ts"
import { writeRouteManifest } from "./route-manifest.ts"
import { buildServiceWorker, checkServiceWorkerConflict } from "./service-worker.ts"
import { checkVersionFile, writeVersionFile } from "./version-file.ts"
import { sourceDateEpoch } from "./source-date.ts"
import { writePayloadList } from "./payload-files.ts"
import { keepBuilds } from "./skew.ts"
import { routeManifest } from "./modules.ts"
import { scriptsWarnings } from "./scripts.ts"
import type { BuildOutputs, HamurContext, Manifest } from "./context.ts"
import { copyServerAssets, serverAssetsWarning } from "./server-assets.ts"
import { writeAnalyze, type RouteInsight } from "./analyze.ts"
import { writeLicenses } from "./license.ts"
import { buildServer, edgeOutDir, serverOutDir } from "./server.ts"
import { serverBundles } from "./server-bundles.ts"
import { modeNoindexWarning } from "./site-env.ts"
import { transportFiles } from "./transport.ts"
import { setPhase, type BuildPhase, type PhaseTime } from "./phases.ts"
import { createReport, clientSizes, type BuildReport, type ClientSizes } from "./route-report.ts"
import { vercelDeploymentId } from "./skew-protection.ts"
import { STATIC_HINT, staticWouldDo } from "./static-hint.ts"
import { cachedPaths } from "./warm.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

function routePaths(routes: RouteRecord[]): string[] {
  return routes.flatMap((route) => [...(route.pathless ? [] : [route.path]), ...routePaths(route.children)])
}

async function publishable(publicDir: string, source: string): Promise<boolean> {
  const path = relative(publicDir, source).split(sep).join("/")
  if (basename(source) === PROBE_FILE) return false
  if (path === "" || isPublicPath(path)) return true
  if (path === ".well-known" && (await stat(source)).isDirectory()) return true
  buildLogger("hamur").warn(
    diagnostic("HAMUR_W1185", `public/${path} is not published (dotfiles are skipped; only public/.well-known/ is)`),
  )
  return false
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
}

interface Compiled {
  client: Bun.BuildOutput
  server: Bun.BuildOutput
  edge?: Bun.BuildOutput
  analyzed?: string[]
  sizes: ClientSizes
}

/** The client and server builds and what they write before the prerender; the build cache stores this part. */
async function compile(
  hamur: HamurContext,
  edge: boolean,
  metafiles: boolean,
  analyze: BuildOptions["analyze"],
): Promise<Compiled> {
  const { options } = hamur
  const log = buildLogger("hamur")
  await copyPublic(hamur)
  const clientStart = performance.now()
  const client = await buildClient(hamur)
  setPhase(hamur.phases, "client", clientStart, performance.now())
  hamur.manifest = client.manifest
  const deploymentId = vercelDeploymentId(hamur)
  if (deploymentId) hamur.manifest.deploymentId = deploymentId
  if (client.specifiers) hamur.manifest.routeManifest = routeManifest(hamur, client.specifiers)
  await hamur.hooks.callHook("build:manifest", hamur.manifest)
  emitIcons(hamur)
  emitMetadataImages(hamur)
  await closeUnreachedHandlers(hamur, clientOutDir(hamur))
  const sizes = await clientSizes(hamur)
  const unreached = unreachedWarning(hamur)
  if (unreached) log.warn(diagnostic("HAMUR_W1186", unreached))
  const assetsWarning = await serverAssetsWarning(hamur)
  if (assetsWarning) log.warn(diagnostic("HAMUR_W1187", assetsWarning))
  const serverStart = performance.now()
  const server = await buildServer(hamur, false, metafiles || analyze !== undefined || !hasRewriter(options.preset))
  setPhase(hamur.phases, "server", serverStart, performance.now())
  const refused = rewriteHTMLProblems(hamur, server.metafile)
  if (refused.length) throw new Error(refused.join("\n"))
  const license = options.build.license
  await writeLicenses(hamur, [
    client.output.metafile,
    ...(license && license !== true && license.includeServer ? [server.metafile] : []),
  ])
  const analyzed =
    analyze && analyze.mode !== "text"
      ? await writeAnalyze({
          mode: analyze.mode,
          dir: join(options.buildDir, "analyze"),
          client: {
            metafile: client.output.metafile!,
            outdir: clientOutDir(hamur),
            rootDir: options.rootDir,
            importMap: hamur.manifest.importMap,
          },
          ...(server.metafile
            ? { server: { metafile: server.metafile, outdir: serverOutDir(hamur), rootDir: options.rootDir } }
            : {}),
          insights: analyze.insights,
        })
      : undefined
  const edgeBuild = edge ? await buildServer(hamur, true, metafiles) : undefined
  if (edge) setPhase(hamur.phases, "server", serverStart, performance.now())
  await writeRouteManifest(hamur)
  await copyServerAssets(hamur, serverOutDir(hamur))

  await Bun.write(join(serverOutDir(hamur), "manifest.json"), `${JSON.stringify(hamur.manifest, null, 2)}\n`)
  return {
    client: client.output,
    server,
    ...(edgeBuild ? { edge: edgeBuild } : {}),
    ...(analyzed ? { analyzed } : {}),
    sizes,
  }
}

const notBuilt = (): Bun.BuildOutput => ({ outputs: [], success: true, logs: [] })

/** The crawl of every static route with nothing written; a module reports through `prerender:done`, else the core reports the 4xx answers. */
async function checkLinksPass(hamur: HamurContext, preset: Preset, debug: boolean): Promise<void> {
  const result = await prerender(hamur, preset, { debug, checkOnly: true })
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
    throw new Error(
      `link checker found ${findings.length} error${findings.length === 1 ? "" : "s"} (prerender.failOnError)`,
    )
}

async function runSteps(
  hamur: HamurContext,
  { force = false, debug = false, analyze, checkLinks = false }: BuildOptions,
  covered: { open: boolean },
): Promise<BuildOutputs> {
  const { options } = hamur
  const log = buildLogger("hamur")
  const checksStart = performance.now()
  const preset = getPreset(options.preset)
  await checkPreset(hamur, preset)
  if (options.build.extractAsyncDataHandlers && runtimeName(options.preset) !== "static")
    log.warn(diagnostic("HAMUR_W1188", "build.extractAsyncDataHandlers applies to the static preset only"))
  await checkManifest(hamur)
  checkServiceWorkerConflict(hamur)
  checkVersionFile(hamur)
  scanIcons(hamur)
  checkMetadataImages(hamur)
  await transportFiles(hamur)
  covered.open = true
  await hamur.hooks.callHook("build:before")
  if (hasNoPages(hamur))
    log.warn(diagnostic("HAMUR_W1189", `No pages in ${pagesLabel(options)}; the build serves server routes only`))
  for (const warning of await unknownLayouts(hamur.routes, hamur.layouts, options.rootDir))
    log.warn(diagnostic("HAMUR_W1190", warning))
  for (const warning of await unknownDocuments(hamur.routes, hamur.documents, options.rootDir))
    log.warn(diagnostic("HAMUR_W1191", warning))
  for (const warning of hiddenChildren(hamur.routes, options.rootDir)) log.warn(diagnostic("HAMUR_W1238", warning))
  const ruleProblems = [
    ...appRuleNameProblems(
      hamur.routeRules,
      hamur.layouts.map((layout) => layout.name),
    ),
    ...shellRuleProblems(hamur.routeRules, Boolean(options.experimental.islands), hamur.adapter),
    ...isrCookieProblems(hamur.routeRules, preset.name),
  ]
  if (ruleProblems.length) throw new Error(ruleProblems.join("\n"))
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
    "hamur.json",
    "report.json",
    "wrangler.json",
    ".hamur-license.md",
  ])
    await rm(join(options.outputDir, owned), { recursive: true, force: true })

  if (force) await rm(buildCacheDir(options.cacheDir), { recursive: true, force: true })
  const edge = options.preset === "vercel" && options.vercel.runtime !== "edge" && hasEdgeRule(hamur.routeRules)
  const cacheStart = performance.now()
  setPhase(hamur.phases, "checks", checksStart, cacheStart)
  const cache = options.build.cache && !analyze ? await openBuildCache(hamur) : undefined
  let built: Compiled | undefined
  let sizes: ClientSizes
  const lookup = cache ? await cache.restore() : undefined
  const cacheEnd = performance.now()
  setPhase(hamur.phases, "cache", cacheStart, cache ? cacheEnd : cacheStart)
  if (lookup && !lookup.restored) log.debug(`Build cache: miss, ${lookup.reason}`)
  if (cache && lookup?.restored) {
    hamur.manifest = (await Bun.file(join(serverOutDir(hamur), "manifest.json")).json()) as Manifest
    await closeUnreachedHandlers(hamur, clientOutDir(hamur))
    sizes = await clientSizes(hamur)
    const unreached = unreachedWarning(hamur)
    if (unreached) log.warn(diagnostic("HAMUR_W1186", unreached))
    log.info(`Build cache: restored the client and server build (${cache.key.slice(0, 12)})`)
    for (const phase of ["client", "server", "store"] as const) setPhase(hamur.phases, phase, cacheEnd)
  } else {
    built = await compile(hamur, edge, cache !== undefined, analyze)
    sizes = built.sizes
    const storeStart = performance.now()
    await cache?.store([built.client.metafile, built.server.metafile, built.edge?.metafile])
    setPhase(hamur.phases, "store", storeStart, cache ? performance.now() : storeStart)
  }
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
  const prerenderStart = performance.now()
  await writeInfo()

  const prerendered = await prerender(hamur, preset, { force, debug })
  await writePayloadList(hamur, prerendered.payloads)
  await writeFixedParams(hamur, serverOutDir(hamur))
  await writeShells(hamur, serverOutDir(hamur))
  if (edge) {
    await writeFixedParams(hamur, edgeOutDir(hamur))
    await writeShells(hamur, edgeOutDir(hamur))
  }
  await checkRedirectFiles(hamur, prerendered.pages)
  if (preset.prerender === undefined && staticWouldDo(hamur, prerendered.routes)) log.info(STATIC_HINT)
  const servedFiles = new Set([...prerendered.routes, ...prerendered.isr]).size
  if (preset.prerender === undefined && options.site.tenants?.length && servedFiles)
    log.warn(
      diagnostic(
        "HAMUR_W1199",
        `site.tenants: ${servedFiles} prerendered ${servedFiles === 1 ? "path renders" : "paths render"} on demand for a tenant host; the prerendered files carry the base site`,
      ),
    )
  const cached = cachedPaths(hamur)
  if (prerendered.routes.length || prerendered.isr.length || cached.length) {
    info.prerendered = prerendered.routes.toSorted()
    if (prerendered.isr.length) info.isr = prerendered.isr
    if (cached.length) info.cached = cached
    await writeInfo()
  }
  const checkPass = checkLinks && preset.prerender === undefined
  if (checkLinks && !checkPass) log.info("--check-links: the static preset checks links while it prerenders")
  const outputStart = performance.now()
  setPhase(hamur.phases, "prerender", prerenderStart, outputStart)
  await hamur.hooks.callHook("prerender:done", prerendered.pages, {
    checkOnly: false,
    checkNext: checkPass,
    failed: prerendered.failed,
    exists: prerendered.exists,
    linksReported: false,
  })
  covered.open = false
  await writeEmitted(hamur, join(options.outputDir, "public"))
  if (options.build.clientBundle === "inline" && options.app.scripts) await inlineDocuments(hamur)
  await buildServiceWorker(hamur, prerendered.pages)
  const versionTime = await writeVersionFile(hamur, Date.parse(info.buildTime))
  if (versionTime !== undefined) await keepBuilds(hamur, versionTime)
  if (options.build.compressPublic && preset.serveStatic)
    await compressPublic(join(options.outputDir, "public"), options.build.compressPublic)
  if (preset.serveStatic)
    await writePublicAssets(join(options.outputDir, "public"), join(serverOutDir(hamur), "public-assets.json"))
  if (preset.finalize) await preset.finalize(await presetContext(hamur, prerendered.pages))
  if (checkPass) await checkLinksPass(hamur, preset, debug)
  if (preset.prerender) await rm(serverOutDir(hamur), { recursive: true, force: true })

  setPhase(hamur.phases, "output", outputStart, performance.now())
  const outputs = {
    client: built?.client ?? notBuilt(),
    server: built?.server ?? notBuilt(),
    ...(built?.analyzed ? { analyzed: built.analyzed } : {}),
    report: {
      ...createReport(hamur, sizes, prerendered.routes),
      phases: { ...hamur.phases } as Record<BuildPhase, PhaseTime>,
      cache: !cache ? "off" : lookup?.restored ? "hit" : "miss",
    } satisfies BuildReport,
  }
  const { routeFilter } = hamur
  if (routeFilter)
    log.warn(
      diagnostic(
        "HAMUR_W1200",
        `--routes: this output serves ${routeFilter.served} of ${routeFilter.total} pages and is not for deployment`,
      ),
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
    throw error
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
