import { statSync } from "node:fs"
import { stat } from "node:fs/promises"
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { importsPlugin } from "../build/imports.ts"
import { loaderGuard, preprocessorGuard } from "../build/assets.ts"
import { pageScriptChanged, queryDependents, queryGuard } from "../build/query.ts"
import { isIconName } from "../build/icons.ts"
import { isMetadataImageName } from "../build/metadata-images.ts"
import { runDevAnalyze } from "./analyze.ts"
import { createContext, rescanSources, scanTools, type DevChange, type HamurContext } from "../build/context.ts"
import { chainSignatures, doorRoots, doorTable } from "../build/functions.ts"
import { refreshGraphQL } from "../build/graphql.ts"
import { globDirs, globState, refreshGlobs } from "../build/glob.ts"
import { importCaseChanged } from "../build/import-case.ts"
import { dropCachedTransforms, enableInspect, inspectStoreOf, withTransforms } from "../build/transforms.ts"
import { serverOnlyFile } from "../build/import-guard.ts"
import { adapterContext, defines, DoorImportError, placedHooks, serverOnlyGuard } from "../build/shared.ts"
import { publicPath } from "../build/asset-name.ts"
import { fileLibraries, libraryPlugins } from "../build/island-plugins.ts"
import { islandOfFile, standaloneHydrateChanged } from "../build/islands.ts"
import { peerPlugin } from "../build/peers.ts"
import { hasNoPages, pagesDirs, pagesLabel, publicDirs, REMOVED_APP_CONFIG_FILES, sourceDirs } from "../build/layers.ts"
import { routeTableFile } from "../build/route-table.ts"
import { fromRealPath } from "../build/paths.ts"
import { REROUTE_FILES } from "../build/modules/reroute.ts"
import { ROUTER_OPTIONS_FILES } from "../build/modules/router-options.ts"
import { SEARCH_CODEC_FILES } from "../build/modules/search-codec.ts"
import { TRANSPORT_FILES } from "../build/transport.ts"
import { typegen } from "../build/typegen.ts"
import { compileAuthz, PolicyError } from "../build/authz.ts"
import { writePageTypes } from "../build/typegen-pages.ts"
import { createDevPageStyles } from "../build/page-styles.ts"
import { refreshServerOnlyPages, serverPageFiles } from "../build/server-only-pages.ts"
import { CONFIG_FILE_NAMES } from "../config/file-names.ts"
import {
  DEPENDENCY_FILES,
  dotenvFiles,
  inspectorUrl,
  RESTART_EXIT_CODE,
  runnerReader,
  startFailure,
  supervisorSink,
  tellSupervisor,
  type RunnerOptions,
} from "./runner-protocol.ts"
import type { DevStart } from "./plan.ts"
import { changedSince } from "./stamps.ts"
import { wasSet } from "../config/explicit.ts"
import { shownPath } from "../config/errors.ts"
import { loadRedirects, redirectsFile } from "../config/redirects.ts"
import { HamurError } from "../app/error.ts"
import { moduleFiles } from "../kit/module.ts"
import { bindPlugins, kitState } from "../kit/context.ts"
import { addBuildLogSink, buildLogger, createConsoleSink, readLogEnv, toWire, useColor } from "../log/index.ts"
import { metaLiteralsChanged } from "../scan/page-meta.ts"
import { middlewareFiles, pageReadsChanged, readsHotStep, resolvedReads } from "../build/page-reads.ts"
import { shellMetaChanged } from "../build/shell-meta.ts"
import { unusedLayouts } from "../scan/layouts.ts"
import { diagnostic as link } from "../shared/diagnostic-link.ts"
import { HAMUR_W1228 } from "../shared/diagnostics/build/HAMUR_W1228.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import type { RouteRecord } from "../scan/types.ts"
import { servePublic, type StaticFile } from "../shared/static.ts"
import { startUpdateCheck } from "./update-check.ts"
import pkg from "../../package.json" with { type: "json" }
import { publicFileGuard, publicFileHeaders } from "./public-guard.ts"
import { readEnvValues } from "../build/env.ts"
import { setEnvValues } from "../runtime/env.ts"
import { startOrigin } from "../runtime/public-path.ts"
import { qrLines } from "../cli/qr.ts"
import { serveError } from "../presets/bun-error.ts"
import { welcomePage } from "./welcome.ts"
import { stripBase } from "../shared/url.ts"
import { inspectResponse } from "./inspect.ts"
import { devRouteTable, rendersNone, routesResponse } from "./routes.ts"
import { openInEditorResponse } from "./editor.ts"
import { TASKS_PATH } from "../server/task-endpoint.ts"
import { createNonce } from "../server/csp.ts"
import { createDevAssets } from "./assets.ts"
import { publicSources, readModuleAsset } from "../kit/assets.ts"
import { devHandlerFiles, loadDevHandlers, matchesRoute, serveDevHandler } from "./dev-handlers.ts"
import { serveIcon } from "./icons.ts"
import { importMapExternals } from "../build/import-map.ts"
import { DEV_PLUGINS_KEY } from "./bridge.ts"
import { LOGS_ENDPOINT, OPEN_IN_EDITOR_PATH, OVERLAY_ENDPOINT, openInEditorEndpoint } from "../runtime/overlay.ts"
import { createLogBuffer, createLogWriter, logsResponse } from "./logs.ts"
import { createDevErrors, DEV_MCP_PATH, devMcpResponse, devMcpTools } from "./mcp.ts"
import { createDevProcesses } from "./processes.ts"
import { createDevReads } from "./reads.ts"
import { devEventMessage } from "../shared/dev-channel.ts"
import {
  bundleLoader,
  codeFrame,
  OVERLAY_HOOK_SCRIPT,
  overlayResponse,
  serverOverlayInfo,
  withOverlay,
} from "./overlay.ts"
import { createConsoleForwarder } from "./console.ts"
import { createHydrationPrinter } from "./hydration.ts"
import { openUrl } from "../cli/open.ts"
import { isWildcardHost, ListenError, networkUrls, serveOnPort } from "./listen.ts"
import { CLEAR_TERMINAL, openTarget, readShortcuts, shortcutsEnabled } from "./shortcuts.ts"
import {
  bare,
  blockedHost,
  blockedHostResponse,
  crossSiteResponse,
  isCrossSite,
  isLoopback,
  type HostOptions,
} from "./hosts.ts"
import { createDevDataGuard, createDevToken, DEV_TOKEN_ENV, DEV_TOKEN_PARAM, withoutDevCookie } from "./dev-data.ts"
import { devCertDir, devTls, usesDevCertificate } from "./tls.ts"
import { createSeen, rewriteInPlace } from "./rewrite.ts"
import { warmup } from "./warmup.ts"
import { createClientLoads } from "./client-loads.ts"
import { createSourceCss } from "./source-css.ts"
import { createPublicPatches } from "./public-patches.ts"
import { namedDirs, unreadWarner, warnMissing } from "./named-dirs.ts"
import { createSsrWorkers, ssrBuildConfig, type DevSocket, type DevSocketData } from "./ssr.ts"
import { WHOLE_BUILD } from "./units.ts"
import { createDevVirtual, RELOAD_ENDPOINT, type ReloadSocket, type ReloadSocketData } from "./virtual.ts"
import { createDevServiceWorker } from "./service-worker.ts"
import { createDevWorkers } from "./web-workers.ts"
import { ignoreOf, IGNORE_FILE } from "../scan/ignore.ts"
import { EVENTS_FILES } from "../scan/events.ts"
import {
  batchScans,
  changedBetween,
  existingDirs,
  FileSet,
  isInside,
  isWatched,
  snapshotFiles,
  watchFileList,
  watchFiles,
  wslPollNotice,
  type Watcher,
} from "./watch.ts"
import { cssModulesPlugin } from "../build/css-modules.ts"
import { markdownPagePlugin } from "../build/markdown-pages.ts"
import { slashPath } from "../shared/slash-path.ts"

const ROUTES_PATH = "/_hamur/routes"
/** `createDevMiddleware`: what `fetch` answers, with 503, once a restart file changed. */
export const STALE_MESSAGE = "The Hamur config changed; restart the host"
const INSPECT_PATH = "/_hamur/inspect"

export const SHELL_ROUTE = "/_hamur/shell"
const DEV_ENDPOINTS = new Set([RELOAD_ENDPOINT])
const CLIENT_SCRIPT = /\/_bun\/client\/[^"]+\.js/
const CLIENT_TAGS = /<link\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script>/g
const RESTART_FILES = new Set([...CONFIG_FILE_NAMES, "bunfig.toml", IGNORE_FILE])

const BUILD_ERROR_STAMP = "build-error"
/** Bun 1.4.4's page never clears a plugin error (a vue or svelte compile error), so it would not reload after the fix on its own. */
const ERROR_PAGE_RELOAD = `<script>new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + ${JSON.stringify(`${RELOAD_ENDPOINT}?stamp=${BUILD_ERROR_STAMP}`)}).onmessage = (event) => { try { if (JSON.parse(event.data).type === "reload") location.reload(); } catch {} };</script>`

const SERVER_ONLY = /\.server\.[cm]?[jt]sx?$/
const DATA_FILE = /\.(?:json5?|jsonc|toml|ya?ml|xml|txt|text|md|markdown)$/

const WATCH_ARM_MS = 3_000
/** How long a server rebuild waits for Bun's dev bundler to send an open page the update of the same save. */
const CLIENT_FIRST_MS = 5_000
/** The unit store builds in the background once Bun's dev bundler has loaded nothing for this long. */
const CLIENT_QUIET_MS = 2_000

const log = (line: string) => buildLogger("hamur").info(line)

/** True for `hamur.config.*` and `bunfig.toml` in the root or a layer root, and for a dependency file in `rootDir`; `configDir` is a root whose `hamur.config.*` `--config` replaced. */
export function isRestartFile(file: string, rootDir: string, rootDirs: Set<string>, configDir?: string): boolean {
  const dir = dirname(file)
  const name = basename(file)
  if (dir === configDir && CONFIG_FILE_NAMES.includes(name)) return false
  return (rootDirs.has(dir) && RESTART_FILES.has(name)) || (dir === rootDir && DEPENDENCY_FILES.has(name))
}

function pageFiles(routes: RouteRecord[], files = new Set<string>()): Set<string> {
  for (const route of routes) {
    files.add(route.file)
    pageFiles(route.children, files)
  }
  return files
}

function shellHtml(): string {
  return `<!doctype html>\n<html>\n  <head><meta charset="utf-8" /></head>\n  <body>\n    <div id="__hamur"></div>\n    <script type="module" src="./virtual/client-entry.ts"></script>\n  </body>\n</html>\n`
}

async function publicFile(publicFolders: string[], path: string): Promise<StaticFile | undefined> {
  for (const dir of publicFolders) {
    const file = Bun.file(join(dir, path))
    const info = await file.stat().catch(() => undefined)
    if (info?.isFile()) return { size: info.size, mtimeMs: info.mtimeMs, open: () => file }
  }
  return undefined
}

function isLoopbackBind(hostname: string | undefined): boolean {
  const name = bare(hostname ?? "localhost")
  return name === "localhost" || name.endsWith(".localhost") || isLoopback(name)
}

function commonDir(dirs: string[]): string {
  const [first = [], ...rest] = dirs.map((dir) => dir.split(sep))
  let length = first.length
  for (const parts of rest) {
    let i = 0
    while (i < length && i < parts.length && parts[i] === first[i]) i++
    length = i
  }
  return first.slice(0, length).join(sep) || sep
}

/** Hamur's sockets carry `hamur: true`, so a host server that also upgrades its own can tell them apart (`createDevMiddleware`). */
export type DevSocketsData = (DevSocketData | ReloadSocketData) & { hamur: true }

/** The dev server's parts: `hamur dev` serves them itself, `createDevMiddleware` hands them to a host `Bun.serve`. */
export interface DevParts {
  hamur: HamurContext
  shell: Bun.HTMLBundle
  /**
   * `readable` is the request whose body is read; the Bun calls (`upgrade`, `requestIP`, `timeout`) take `incoming`. `undefined` after
   * an upgrade. With `owned` false (a path that is not `/_hamur/*`, a server route or a page), `null` is "not Hamur's": a blocked host,
   * an error overlay, a startup error or a 404 then leave the request to the host.
   */
  fetch(
    incoming: Request,
    server: Bun.Server<DevSocketsData>,
    readable?: Request,
    owned?: boolean,
  ): Promise<Response | null | undefined>
  websocket: Bun.WebSocketHandler<DevSocketsData>
  /** True once a file that needs a restart changed while embedded: the host must restart. */
  stale(): boolean
  close(): Promise<void>
}

export interface RunDevHooks {
  /** `createDevMiddleware`: no server, port, signals, shortcuts or supervisor, and a restart file marks the parts stale. */
  embedded?: boolean
  /** Called as the runner's own SIGINT and SIGTERM handlers take over. */
  onSignals?(): void
}

export async function runDev(options: RunnerOptions, start: DevStart, hooks: RunDevHooks = {}): Promise<DevParts> {
  /** What the run added to the process, taken back by its `close` or by a start that failed. */
  const added: (() => void)[] = []
  const release = () => {
    for (const remove of added.splice(0)) remove()
  }
  try {
    return await startDev(options, start, hooks, added, release)
  } catch (error) {
    release()
    throw error
  }
}

async function startDev(
  options: RunnerOptions,
  { config, files: restartFiles }: DevStart,
  { embedded = false, onSignals }: RunDevHooks,
  added: (() => void)[],
  release: () => void,
): Promise<DevParts> {
  const startedAt = Date.now()
  const devToken = process.env[DEV_TOKEN_ENV] || createDevToken()
  delete process.env[DEV_TOKEN_ENV]
  /** Hamur's own errors print their message; anything else, and everything with `--debug`, its stack. */
  const report = (error: unknown) => {
    const known = error instanceof DiagnosticError || error instanceof HamurError
    if (error instanceof Error && known && !options.debug) buildLogger("hamur").error(error.message)
    else buildLogger().error(error)
  }
  const reader = runnerReader(options)
  const hamur = await createContext({ config, rootDir: options.rootDir, dev: true, debug: options.debug })
  let stale = false
  if (kitState(hamur).restartRequested) {
    log("restart requested by a module")
    if (!embedded) process.exit(RESTART_EXIT_CODE)
    log(STALE_MESSAGE)
    stale = true
  }
  if (options.storage === "memory") (await import("../test/memory-storage.ts")).useMemoryStorage(hamur)
  for (const error of [...(hamur.graphql?.errors ?? []), ...(hamur.graphql?.operationErrors ?? [])])
    buildLogger("hamur").error(String(error))
  if (options.debug || hamur.options.devServer.inspect) enableInspect(hamur)
  const { rootDir, srcDir, buildDir, app } = hamur.options
  const devDir = join(buildDir, "dev")
  const layered = sourceDirs(hamur.options)
  const publicFolders = publicDirs(hamur.options)
  const rootDirs = new Set([rootDir, ...hamur.options.layers.map((layer) => layer.rootDir)])
  const ignoreRules = ignoreOf(hamur.options)
  const reloadConfigFiles = new Set(
    layered.flatMap((dirs) =>
      [...TRANSPORT_FILES, ...SEARCH_CODEC_FILES, ...REROUTE_FILES, ...ROUTER_OPTIONS_FILES].map((name) =>
        join(dirs.srcDir, name),
      ),
    ),
  )
  const routeTable = routeTableFile(hamur.options)
  const documentDirs = layered.map((dirs) => join(dirs.srcDir, "documents"))
  const middlewareDirs = layered.map((dirs) => join(dirs.srcDir, "middleware"))
  const structure = new FileSet([
    ...layered.flatMap((dirs) => [
      ...pagesDirs(hamur.options, dirs.srcDir),
      join(dirs.srcDir, "params"),
      resolve(dirs.srcDir, hamur.options.dir.layouts),
      join(dirs.srcDir, "documents"),
      join(dirs.srcDir, "plugins"),
      join(dirs.srcDir, "components"),
      join(dirs.srcDir, "islands"),
      join(dirs.srcDir, "server-islands"),
      join(dirs.serverDir, "index.ts"),
      join(dirs.serverDir, "utils"),
      join(dirs.serverDir, "graphql"),
      join(dirs.serverDir, "assets"),
      join(dirs.serverDir, "tasks"),
      join(dirs.serverDir, "listeners"),
      ...EVENTS_FILES.map((name) => join(dirs.serverDir, name)),
    ]),
    ...publicFolders,
    ...layered.flatMap((dirs) =>
      hamur.adapter.extensions.flatMap((extension) => [
        join(dirs.srcDir, `app${extension}`),
        join(dirs.srcDir, `error${extension}`),
      ]),
    ),
    ...reloadConfigFiles,
    ...layered.flatMap((dirs) => REMOVED_APP_CONFIG_FILES.map((name) => join(dirs.srcDir, name))),
    routeTable,
  ])
  await structure.scan()
  // of app/components a scan finds only .server and .client files, and all of content/
  const componentDirs = layered.map((dirs) => join(dirs.srcDir, "components"))
  const unscanned = (path: string) =>
    componentDirs.some((dir) => isInside(path, dir) && !isInside(path, join(dir, "content"))) &&
    extname(path) !== "" &&
    !/\.(?:server|client)\.[^.]+$/.test(path)
  const moduleEventFiles = new Set(kitState(hamur).appEvents.map(({ file }) => file))
  // Compared with the files once the watcher reports: a save made while the server starts must not be missed.
  const modulePolicyDirs = kitState(hamur).policies.map(({ dir }) => dir)
  const startPaths = [
    ...rootDirs,
    ...publicFolders,
    ...kitState(hamur).watchFiles,
    ...moduleEventFiles,
    ...modulePolicyDirs,
  ]
  const named = namedDirs(kitState(hamur).watchDirs, [
    hamur.options.outputDir,
    hamur.options.buildDir,
    hamur.options.cacheDir,
  ])
  const extras = { named, unread: unreadWarner(rootDir) }
  const ignored = (file: string, directory?: boolean) => ignoreRules.ignored(file, directory)
  const startFiles = await snapshotFiles(startPaths, ignored, extras)
  await publicSources(hamur)
  const devHandlers = await loadDevHandlers(hamur)

  const appPath = fromRealPath(rootDirs)
  const clientLoads = createClientLoads(
    () => virtual.tick(),
    (file) => pageFiles(hamur.routes).has(appPath(file)),
  )
  const expectLoads = (files: string[], eager = false): Promise<void> =>
    hamur.options.devServer.hmr ? clientLoads.expect(files, eager).catch(report) : Promise.resolve()
  const virtual = createDevVirtual(
    hamur,
    devDir,
    (message) => forwardConsole(message),
    (message) => printHydration(message),
    expectLoads,
    async (script) => {
      // A connecting page can ask while the client entry still imports a deleted route.
      // Fetching the shell then makes Bun rebuild and hot-send the entire broken graph.
      await settled()
      const answer = shellUrl && (await fetch(shellUrl, own))
      const current = answer?.ok ? CLIENT_SCRIPT.exec(await answer.text())?.[0] : undefined
      return current === undefined || current === script
    },
  )
  kitState(hamur).devChannel.broadcast = virtual.broadcast
  const assets = createDevAssets(hamur)
  const sourceCss = await createSourceCss(join(devDir, "source-css.css"))
  const buildWarnings: string[] = []
  const guard = serverOnlyGuard(hamur, "client")
  const warn = (message: string) => {
    buildWarnings.push(message)
    buildLogger("hamur").warn(message)
  }
  const clientPlugins = [
    assets.query,
    assets.wasm,
    assets.plugin,
    ...withTransforms(
      hamur,
      "client",
      [
        ...importMapExternals(hamur),
        guard.plugin,
        virtual.plugin,
        markdownPagePlugin(hamur, "client"),
        ...[
          cssModulesPlugin(hamur, "client"),
          ...libraryPlugins(hamur, (adapter) => adapterContext(hamur, "client", true, adapter)),
          ...hamur.options.build.plugins,
          ...kitState(hamur).clientPlugins,
        ].map(sourceCss.wrap),
        peerPlugin(hamur, { target: "browser", define: defines(hamur, "client") }, true),
        importsPlugin(hamur.options.rootDir),
        preprocessorGuard(),
        loaderGuard(hamur),
        queryGuard(hamur),
      ],
      assets.url,
      { guard, warn, readsHot: readsHotStep(hamur) },
    ),
  ]
  ;(globalThis as Record<string, unknown>)[DEV_PLUGINS_KEY] = placedHooks(
    hamur,
    bindPlugins(hamur, [clientLoads.plugin, ...clientPlugins]),
    "client",
  )
  const webWorkers = createDevWorkers(hamur, clientPlugins)
  const serviceWorker = createDevServiceWorker(hamur, clientPlugins)
  const serverFirst = [assets.serverQuery, assets.serverWasm, assets.plugin]
  const pageStyles = createDevPageStyles(
    hamur,
    (_, entrypoints, styles) => ({ ...ssrBuildConfig(hamur, devDir, serverFirst, assets.url, styles), entrypoints }),
    report,
  )
  await pageStyles.refresh()
  await virtual.write()

  const shellFile = join(devDir, "index.html")
  await Bun.write(shellFile, shellHtml())
  const shell = (await import(shellFile)).default

  const logs = createLogBuffer()
  added.push(addBuildLogSink({ write: (record) => logs.add(toWire(record)) }))
  const logEnv = readLogEnv(process.env)
  const logFormat = logEnv.format === undefined ? "pretty" : logEnv.format
  const plain = options.format === "agent"
  const printer =
    options.format === "jsonl"
      ? supervisorSink
      : logFormat === false
        ? undefined
        : createConsoleSink(logFormat, {
            out: !plain && useColor(process.stdout.isTTY, process.env),
            err: !plain && useColor(process.stderr.isTTY, process.env),
          })
  const writeLog = createLogWriter(logs, printer, logFormat === "pretty" && options.format !== "jsonl")
  const printHydration = createHydrationPrinter(writeLog)
  const publicPatches = createPublicPatches(
    () => rebuildServer("runtime config edited"),
    () => ssr.servingPatchVersion(),
  )
  /** The last server build failed on a name a door lacks, so the old worker's stubs must not answer. */
  let doorFailure: Error | undefined
  /** The last server rebuild's error while an older generation still serves (`get_errors`). */
  let rebuildFailure: Error | undefined
  const devErrors = createDevErrors(rootDir, () => rebuildFailure ?? ssr.startupError())
  const devReads = createDevReads()
  const ssr = createSsrWorkers(
    hamur,
    devDir,
    serverFirst,
    writeLog,
    () => buildWarnings,
    assets.url,
    publicPatches.snapshot,
    {
      inspector: options.inspect,
      cpuProf: options.cpuProf,
      onBrkSpawned: () => void tellSupervisor({ brkSpawned: true }),
      onRender: devErrors.ssr,
      onRead: devReads.add,
      units: { quiet: () => clientLoads.quiet(CLIENT_QUIET_MS) },
    },
  )
  kitState(hamur).devServerConfig = {
    async read() {
      const runtimeConfig = await ssr.runtimeConfig()
      return runtimeConfig
        ? { runtimeConfig: { ...runtimeConfig, public: (runtimeConfig.public ?? {}) as Record<string, unknown> } }
        : undefined
    },
    patchPublic: (path, value) => publicPatches.edit(path, value),
    reset: () => publicPatches.reset(),
  }
  kitState(hamur).devServerRoutes = { read: () => ssr.serverRoutes() }
  kitState(hamur).devServerHooks = { read: () => ssr.hooks() }
  kitState(hamur).devAnalyze = {
    run: () => {
      const { rootDir, dotenv, mode, configFile, set, overrides } = options
      return runDevAnalyze({ rootDir, dotenv, mode, configFile, set, overrides })
    },
  }
  const processes = createDevProcesses(kitState(hamur).devProcesses, {
    line: (name, line) => buildLogger(name).info(line),
    info: (message) => buildLogger("hamur").info(message),
    error: (message) => buildLogger("hamur").error(message),
    push(event) {
      const message = devEventMessage("devtools:process", event)
      if ("text" in message) virtual.broadcast(message.text, "devtools")
    },
  })
  kitState(hamur).devProcessRunner = processes
  const killProcesses = () => processes.killNow()
  process.on("exit", killProcesses)
  added.push(() => process.off("exit", killProcesses))
  let builtAt = Date.now()
  const started = performance.now()
  const debuggerLine = options.inspect ? "Debugger: " + inspectorUrl(options.inspect) : undefined
  // Under `--inspect-brk` the first process waits for a debugger before it is ready, so its URL comes before `Local:`.
  if (options.inspect?.brk) log(debuggerLine!)
  // A process held by a debugger ignores the lost IPC channel, so a stop before `Local:` ends the SSR processes itself.
  const earlyStop = () =>
    void ssr
      .close()
      .catch(report)
      .finally(() => process.exit(0))
  if (options.inspect) {
    for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, earlyStop)
    onSignals?.()
  }
  await ssr
    .rebuild()
    .then((ready) => ready && log(`Server built in ${Math.round(performance.now() - started)} ms`), report)

  let seen = 0
  let handled = 0
  const waiting: { upTo: number; done: () => void }[] = []
  /** The file of each counted save not handled yet. */
  const unhandled: { at: number; file: string }[] = []
  /** Waits for the saves seen so far, not for the ones after: a file saved again and again would hold the caller forever. */
  const settled = () => {
    const upTo = seen
    return handled >= upTo ? undefined : new Promise<void>((done) => waiting.push({ upTo, done }))
  }
  const modules = new Set(moduleFiles(hamur.options.modules))
  const watchedFiles = new Set([
    ...devHandlerFiles(hamur),
    ...kitState(hamur).watchFiles,
    ...(options.configFile === undefined ? [] : [resolve(options.rootDir, options.configFile)]),
  ])
  const configDir = options.configFile === undefined ? undefined : resolve(options.rootDir)
  const envFiles = new Set(layered.map(({ srcDir }) => join(srcDir, "env.ts")))
  const toolsDirs = hamur.options.experimental.webmcp ? layered.map((dirs) => join(dirs.srcDir, "tools")) : []
  const inTools = (file: string) => toolsDirs.some((dir) => isInside(file, dir))
  const policyDirs = [...layered.map((dirs) => join(dirs.serverDir, "policies")), ...modulePolicyDirs]
  const inPolicies = (file: string) => policyDirs.some((dir) => isInside(file, dir))
  // A moved or deleted folder is reported by its own path, which may hold a policies folder.
  const touchesPolicies = (file: string) => policyDirs.some((dir) => isInside(file, dir) || isInside(dir, file))
  const feedsServer = (file: string) =>
    ssr.inputs.has(file) ||
    (ssr.startupError() !== undefined && layered.some((dirs) => isInside(file, dirs.serverDir))) ||
    doorRoots(hamur).some(({ door }) => door === file) ||
    (!inTools(file) && layered.some((dirs) => isInside(file, dirs.srcDir)))
  let watcher: Watcher | undefined
  const noticed = new Map<string, number>()

  /**
   * A page that none of the saves not handled yet reaches answers from the generation that serves: each save is a file of
   * the server graph that only other pages load, and no door, config, module or env file. A definition a door names is
   * left to the graph: the page that renders it imports it.
   */
  function spared(path: string): boolean {
    const files = unhandled.map(({ file }) => file)
    if (
      !files.length ||
      files.some(
        (file) =>
          doorRoots(hamur).some(({ door }) => door === file) ||
          watchedFiles.has(file) ||
          named.counts(file) ||
          modules.has(file) ||
          envFiles.has(file),
      )
    )
      return false
    const roots = ssr.lazyRoots(files)
    return roots !== undefined && rendersNone(hamur, path, roots)
  }

  // Module sources such as content collections also change when a file appears or disappears.
  // Keep their snapshot separate from the SSR graph: their dev:change hook publishes the update.
  let sources = new Map<string, string>()
  if (named.dirs.length)
    for (const [file, value] of startFiles) if (value !== "dir" && named.counts(file)) sources.set(file, value)
  const scanInputs = batchScans(async () => {
    const next = named.dirs.length ? snapshotFiles([], ignored, extras, sources) : undefined
    const files = [...ssr.inputs].filter((file) => !file.includes("/node_modules/"))
    const times = await Promise.all(
      files.map((file) =>
        stat(file).then(
          (info) => info.mtimeMs,
          () => undefined,
        ),
      ),
    )
    files.forEach((file, index) => {
      const time = times[index]
      if (time === undefined || time <= builtAt || noticed.get(file) === time) return
      noticed.set(file, time)
      watcher?.notify(file)
    })
    if (next) {
      const current = await next
      for (const file of changedBetween(sources, current)) watcher?.notify(file)
      sources = current
    }
  })

  /** macOS FSEvents reports a save tens of ms late, after Bun's dev bundler (its own watcher) may already have pushed the client update. */
  async function catchUp(page?: string): Promise<void> {
    const held = () => page === undefined || !spared(page)
    if (held()) await settled()
    await scanInputs()
    // A save the watcher had not reported yet is one of the unhandled ones now, and may reach this page.
    if (held()) await settled()
  }

  let shellUrl: URL | undefined
  // Bun's dev bundler watches a client file outside the start cwd by inode, missing atomic saves in a layer outside rootDir.
  // The cwd stays there: Bun names client modules from the cwd of each bundle but the entry from the cwd at start.
  process.chdir(commonDir([...rootDirs]))
  const tls = embedded
    ? undefined
    : devTls(
        usesDevCertificate(hamur.options.devServer.https, options.https) ? true : hamur.options.devServer.https,
        rootDir,
        devCertDir(buildDir),
      )
  let own: BunFetchRequestInit | undefined = tls ? { tls: { rejectUnauthorized: false } } : undefined
  let origin: URL | undefined
  /** The server's URL, known when `hamur dev` listens or, embedded, at the host's first request. */
  const served = (url: URL) => {
    origin = url
    shellUrl = new URL(SHELL_ROUTE, url)
    if (url.protocol === "https:") own = { tls: { rejectUnauthorized: false } }
  }
  const isReload = (ws: { data: DevSocketData | ReloadSocketData }): boolean => "reload" in ws.data
  const hostname = options.host ?? hamur.options.devServer.host
  const envPort = process.env.PORT ? Number(process.env.PORT) : undefined
  const { devServer } = hamur.options
  const port = options.port ?? envPort ?? devServer.port
  const publicOrigin = startOrigin(app.origin, process.env)
  const originHost = publicOrigin === undefined ? undefined : new URL(publicOrigin).hostname.toLowerCase()
  const hosts: HostOptions = {
    allowedHosts:
      devServer.allowedHosts === true || originHost === undefined
        ? devServer.allowedHosts
        : [...devServer.allowedHosts, originHost],
    host: hostname,
  }
  const devServerHosts: HostOptions = { allowedHosts: devServer.allowedHosts, host: hostname }
  const blockedHosts = new Set<string>()
  const errorPages = new Set<ReloadSocket>()
  const isErrorPage = (ws: { data: DevSocketData | ReloadSocketData }): boolean =>
    isReload(ws) && (ws.data as ReloadSocketData).reload === BUILD_ERROR_STAMP
  const devData = createDevDataGuard({
    token: devToken,
    secure: tls !== undefined,
    publicOrigin,
    paths: () => ({
      baseURL: app.baseURL,
      logs: LOGS_ENDPOINT,
      overlay: OVERLAY_ENDPOINT,
      reload: RELOAD_ENDPOINT,
      handlerRoutes: devHandlers.map(({ route }) => route),
    }),
    warn: (line) => buildLogger("hamur").warn(line),
  })
  try {
    setEnvValues(await readEnvValues(hamur))
  } catch {
    // The server process reports an invalid app/env.ts value; a guard here then reads its entry as not set.
  }
  let guardPublic = publicFileGuard(hamur.routeRules, app.baseURL, app.caseSensitive, hamur.options.server.requestIP)
  let ruleHeaders = publicFileHeaders(hamur.routeRules, app.baseURL, app.caseSensitive)
  const unusedWarned = new Set<string>()
  const warnUnusedLayouts = async () => {
    const rules = Object.values(hamur.routeRules).flatMap((value) => (Array.isArray(value) ? value : [value]))
    const named = rules.flatMap((rule) => (typeof rule.appLayout === "string" ? [rule.appLayout] : []))
    for (const line of await unusedLayouts(
      hamur.routes,
      hamur.layouts,
      rootDir,
      named,
      hamur.middleware.map((entry) => entry.path),
    )) {
      if (unusedWarned.has(line)) continue
      unusedWarned.add(line)
      buildLogger("hamur").warn(diagnostic("HAMUR_W1227", line))
    }
  }
  await warnUnusedLayouts()
  let watchOutside: (() => void) | undefined
  /** `files` are the saved ones the page stylesheets may depend on; without them, as when a file was added, every list is read again. */
  const rescan = async (files?: string[]) => {
    await rescanSources(hamur)
    watchOutside?.()
    await pageStyles.refresh(files)
    await warnUnusedLayouts()
    guardPublic = publicFileGuard(hamur.routeRules, app.baseURL, app.caseSensitive, hamur.options.server.requestIP)
    ruleHeaders = publicFileHeaders(hamur.routeRules, app.baseURL, app.caseSensitive)
  }
  const welcomeResponse = (request: Request, answered: Response): Response => {
    const policy = answered.headers.get("content-security-policy")
    const nonce = policy?.match(/'nonce-([A-Za-z0-9+/_=-]+)'/)?.[1] ?? createNonce()
    const headers = new Headers({ "content-type": "text/html; charset=utf-8", "cache-control": "no-store" })
    if (policy?.includes(`'nonce-${nonce}'`)) headers.set("content-security-policy", policy)
    const page = welcomePage({
      nonce,
      pageFile: `${pagesLabel(hamur.options)}/index${hamur.adapter.extensions[0] ?? ""}`,
    })
    return new Response(request.method === "HEAD" ? null : page, { status: 200, headers })
  }
  const websocket: Bun.WebSocketHandler<DevSocketsData> = {
    open: (ws) =>
      isErrorPage(ws)
        ? void errorPages.add(ws as ReloadSocket)
        : isReload(ws)
          ? virtual.open(ws as ReloadSocket)
          : ssr.websocket.open(ws as DevSocket),
    message: (ws, message) =>
      isReload(ws)
        ? isErrorPage(ws)
          ? undefined
          : virtual.message(ws as ReloadSocket, message)
        : ssr.websocket.message(ws as DevSocket, message as string | Uint8Array),
    close: (ws, code, reason) =>
      isErrorPage(ws)
        ? void errorPages.delete(ws as ReloadSocket)
        : isReload(ws)
          ? virtual.close(ws as ReloadSocket)
          : ssr.websocket.close(ws as DevSocket, code, reason),
  }
  let firstRequest = embedded
  let compileServer: Bun.Server<DevSocketsData> | undefined
  const mcpTools = devServer.mcp
    ? devMcpTools({
        hamur,
        logs,
        errors: devErrors,
        reads: devReads,
        compile: async (path, headers) =>
          compileServer && origin ? respond(new Request(new URL(path, origin), { headers }), compileServer) : undefined,
      })
    : undefined
  async function respond(
    incoming: Request,
    server: Bun.Server<DevSocketsData>,
    readable: Request = incoming,
    owned = true,
  ): Promise<Response | null | undefined> {
    compileServer = server
    if (firstRequest) {
      firstRequest = false
      served(server.url)
      void hamur.hooks
        .callHook("dev:ready", { url: server.url.href })
        .catch(report)
        .then(() => processes.start())
    }
    const blocked = blockedHost(incoming, hosts)
    if (blocked !== undefined) {
      if (!owned) return null
      if (!blockedHosts.has(blocked)) buildLogger("hamur").warn(link(HAMUR_W1228, { host: JSON.stringify(blocked) }))
      blockedHosts.add(blocked)
      return blockedHostResponse(blocked)
    }
    const peer = server.requestIP(incoming)?.address
    const refused = devData.check(incoming, peer, server.port!)
    if (refused) return refused
    const request = withoutDevCookie(readable)
    const { pathname, searchParams } = new URL(request.url)
    const taskPath = stripBase(pathname, app.baseURL)
    const isTaskPath = taskPath === TASKS_PATH || taskPath?.startsWith(`${TASKS_PATH}/`) === true
    if (
      (DEV_ENDPOINTS.has(pathname) || isTaskPath) &&
      isCrossSite(request, server.url.origin, devServerHosts, publicOrigin)
    )
      return crossSiteResponse(pathname)
    if (isTaskPath) {
      // A task may outlast Bun's idle timeout.
      server.timeout(incoming, 0)
      await catchUp()
      return ssr.fetch(request, "", undefined, peer)
    }
    if (pathname === RELOAD_ENDPOINT)
      return server.upgrade(incoming, {
        data: {
          hamur: true,
          reload: searchParams.get("stamp"),
          bare: searchParams.get("bare") === "1",
          islands: searchParams.get("islands") === "1",
          devtools: searchParams.get("devtools") === "1",
        },
      })
        ? undefined
        : new Response("WebSocket upgrade failed", { status: 400 })
    if (request.method === "GET" && pathname === LOGS_ENDPOINT) {
      server.timeout(incoming, 0)
      return logsResponse(logs, incoming)
    }
    if (request.method === "POST" && pathname === OVERLAY_ENDPOINT)
      return overlayResponse(
        request,
        server.url,
        own,
        appPath,
        buildWarnings,
        `${publicPath(hamur)}worker/`,
        (info, page) => devErrors.client(info, page),
      )
    if ((request.method === "GET" || request.method === "HEAD") && stripBase(pathname, app.baseURL) === ROUTES_PATH)
      return routesResponse(devRouteTable(hamur), request)
    if ((request.method === "GET" || request.method === "HEAD") && stripBase(pathname, app.baseURL) === INSPECT_PATH)
      return inspectResponse(inspectStoreOf(hamur), request, rootDir)
    if (mcpTools && stripBase(pathname, app.baseURL) === DEV_MCP_PATH) return devMcpResponse(request, mcpTools, report)
    if (stripBase(pathname, app.baseURL) === OPEN_IN_EDITOR_PATH)
      return openInEditorResponse(request, { rootDir, roots: [...rootDirs] })
    // Module handlers also serve the browser's content chunks and search indexes.
    const checksSources =
      named.dirs.length > 0 && taskPath !== undefined && devHandlers.some(({ route }) => matchesRoute(route, taskPath))
    if (checksSources) await catchUp()
    const devAnswer = await serveDevHandler(devHandlers, request, app.baseURL, (own) =>
      isCrossSite(own, server.url.origin, devServerHosts, publicOrigin),
    )
    if (devAnswer) return devAnswer
    const webWorker = await webWorkers.serve(request)
    if (webWorker) return webWorker
    const worker = await serviceWorker.serve(request)
    if (worker) return worker
    const asset = await assets.serve(request)
    if (asset) return ruleHeaders(request, asset)
    const icon = serveIcon(hamur, request)
    if (icon) return icon
    const file = await servePublic(request, {
      read: async (path) => (await publicFile(publicFolders, path)) ?? (await readModuleAsset(hamur, path)),
      baseURL: app.baseURL,
    })
    if (file) return (await guardPublic(request, peer)) ?? ruleHeaders(request, file)
    // Bun's HMR can reload the page before the server rebuild for the same edit is done; answer from the new worker.
    // The wait can outlast Bun's idle timeout, which would close the connection instead of answering.
    server.timeout(incoming, 0)
    const page = request.method === "GET" || request.method === "HEAD" ? stripBase(pathname, app.baseURL) : undefined
    if (!checksSources) await catchUp(page)
    if (!owned && (doorFailure || ssr.startupError())) return null
    if (doorFailure && request.headers.get("accept")?.includes("text/html"))
      return withOverlay(
        new Response("<!doctype html><html><body></body></html>", {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
        }),
        doorFailure,
        undefined,
        [],
        [...buildWarnings],
        openInEditorEndpoint(app.baseURL),
      )
    const shellAnswer = shellUrl ? await fetch(shellUrl, own) : undefined
    // Bun's build-error script throws inside SSR HTML; on its own page it shows the overlay.
    if (
      shellAnswer &&
      !shellAnswer.ok &&
      (request.method === "GET" || request.method === "HEAD") &&
      request.headers.get("accept")?.includes("text/html")
    ) {
      if (!owned) {
        await shellAnswer.body?.cancel()
        return null
      }
      const page = (await shellAnswer.text()).replace(/<\/body>|$/, (end) => ERROR_PAGE_RELOAD + end)
      return new Response(page, {
        status: shellAnswer.status,
        headers: {
          "content-type": shellAnswer.headers.get("content-type") ?? "text/html",
          "cache-control": "no-store",
        },
      })
    }
    const startup = ssr.startupError()
    if (startup && request.headers.get("accept")?.includes("text/html"))
      return withOverlay(
        new Response("<!doctype html><html><body></body></html>", {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
        }),
        startup,
        undefined,
        [],
        [...buildWarnings],
        openInEditorEndpoint(app.baseURL),
      )
    const html: string = shellAnswer ? await shellAnswer.text() : ""
    const answer = await ssr.fetch(
      request,
      OVERLAY_HOOK_SCRIPT + (html.match(CLIENT_TAGS)?.join("") ?? ""),
      (data, headers) => server.upgrade(incoming, { data: { ...data, hamur: true }, headers: new Headers(headers) }),
      peer,
    )
    if (
      answer?.status === 404 &&
      (request.method === "GET" || request.method === "HEAD") &&
      stripBase(pathname, app.baseURL) === "/" &&
      hasNoPages(hamur)
    )
      return welcomeResponse(request, answer)
    if (!owned && answer?.status === 404) {
      await answer.body?.cancel()
      return null
    }
    return answer
  }
  const forwardConsole = createConsoleForwarder({
    mode: devServer.console,
    root: rootDir,
    load: async (url) => (origin ? bundleLoader(origin, own, `${publicPath(hamur)}worker/`)(url) : undefined),
    appPath,
    write: writeLog,
  })
  let server: Bun.Server<DevSocketsData> | undefined
  if (!embedded) {
    const serve = (port: number) =>
      Bun.serve<DevSocketsData>({
        ...(tls ? { tls } : {}),
        port,
        hostname,
        reusePort: false,
        development: {
          allowedHosts: hosts.allowedHosts,
          hmr: devServer.hmr,
          console: false,
          chromeDevToolsAutomaticWorkspaceFolders: devServer.chromeWorkspace,
        },
        routes: { [SHELL_ROUTE]: shell },
        websocket,
        async fetch(incoming, server) {
          try {
            return (await respond(incoming, server)) ?? undefined
          } catch (error) {
            return serveError(error, incoming, buildLogger())
          }
        },
        error: (error) => serveError(error, undefined, buildLogger()),
      })
    try {
      server = serveOnPort(serve, {
        port,
        explicit: options.port !== undefined || envPort !== undefined || wasSet(hamur.options, "devServer.port"),
        hostname,
        log,
      })
    } catch (error) {
      if (!(error instanceof ListenError)) throw error
      buildLogger().error(`error: ${error.message}`)
      await tellSupervisor({ failed: startFailure(error) })
      await ssr.close()
      process.exit(1)
    }
    served(server.url)
  }

  const hmr = hamur.options.devServer.hmr
  const serverOnly = serverOnlyFile(hamur)
  let outsideWatchers: ReturnType<typeof watchFileList> | undefined

  const warming = new AbortController()
  let closing: Promise<void> | undefined
  /** One teardown for a restart, SIGINT, SIGTERM and a lost supervisor: a second call waits for the first. */
  function close(): Promise<void> {
    closing ??= (async () => {
      warming.abort()
      watcher?.close()
      outsideWatchers?.close()
      try {
        await hamur.hooks.callHook("close")
      } catch (error) {
        buildLogger("hamur").error(`close hook failed: ${error instanceof Error ? error.message : String(error)}`)
      } finally {
        try {
          await processes.close()
        } finally {
          // The returned promise stays pending while a handler awaits its own `fetch(shellUrl)`, and nothing else holds the event loop, so awaiting it exits 0.
          void server?.stop(true)
          try {
            await ssr.close()
          } finally {
            release()
          }
        }
      }
    })()
    return closing
  }

  async function closeAndExit(code: number): Promise<void> {
    try {
      await close()
    } catch (error) {
      report(error)
    } finally {
      process.exit(code)
    }
  }

  /** Embedded, the host's process cannot be restarted from here: `fetch` answers 503 until the host restarts. */
  async function restart(): Promise<void> {
    if (!embedded) return closeAndExit(RESTART_EXIT_CODE)
    if (!stale) log(STALE_MESSAGE)
    stale = true
  }

  kitState(hamur).restart = async () => {
    log("restart requested by a module")
    await restart()
  }

  let startupShown = false
  async function showStartupError(): Promise<void> {
    const error = ssr.startupError()
    if (!error) return
    startupShown = true
    const info = await serverOverlayInfo(error)
    virtual.broadcast(JSON.stringify({ type: "overlay", error: { ...info, build: [...buildWarnings] } }))
  }

  /** A policy error is shown over the page while the server keeps the last good policy set. */
  async function showPolicyError(error: unknown): Promise<void> {
    const info = await serverOverlayInfo(error)
    if (error instanceof PolicyError && error.file !== undefined && error.line !== undefined) {
      const source = await Bun.file(error.file)
        .text()
        .catch(() => undefined)
      if (source !== undefined)
        Object.assign(info, {
          file: error.file,
          line: error.line,
          column: error.column,
          frame: codeFrame(source, error.line, error.column),
        })
    }
    virtual.broadcast(JSON.stringify({ type: "overlay", error: { ...info, build: [...buildWarnings] } }))
  }

  let rebuilds = 0
  /** With the saved `files`, the generation builds only what they reach when it can; see `SsrWorkers.rebuild`. */
  async function rebuildServer(reason: string, files?: string[]): Promise<boolean> {
    rebuilds++
    const time = performance.now()
    builtAt = Date.now()
    virtual.status("building")
    try {
      const failed = doorFailure || ssr.startupError()
      if (files && failed) buildLogger("hamur").debug(`${WHOLE_BUILD}: the last server build or start failed`)
      if (!(await ssr.rebuild(failed ? undefined : files))) {
        virtual.status("failed")
        return false
      }
      doorFailure = undefined
      rebuildFailure = undefined
      virtual.status("ok")
      if (startupShown) {
        startupShown = false
        await virtual.reload()
      }
      log(`${reason}: server rebuilt in ${Math.round(performance.now() - time)} ms`)
      return true
    } catch (error) {
      if (error instanceof DoorImportError) doorFailure = error
      rebuildFailure = error instanceof Error ? error : new Error(String(error))
      virtual.status("failed")
      report(error)
      await showStartupError()
      return false
    }
  }

  /**
   * macOS FSEvents can report the writes that created the app before the runner started, seconds late. A file with a stamp counts by
   * its text, since a config may write one with the same text each time it is evaluated.
   */
  const changedSinceStart = async (file: string): Promise<boolean> => {
    const stamp = restartFiles[file]
    if (stamp !== undefined) return (await changedSince({ [file]: stamp })).length > 0
    return stat(file).then(
      (info) => info.mtimeMs > startedAt,
      () => true,
    )
  }

  const dotenv = dotenvFiles(rootDir, options.dotenv, options.mode)

  const taken = createSeen()

  async function rewrite(file: string): Promise<void> {
    if (await rewriteInPlace(file)) await taken.take(file)
  }

  async function handle(saved: string[]): Promise<void> {
    forwardConsole.reset()
    const fresh = await Promise.all(saved.map((file) => taken.isNew(file)))
    const written = saved.filter((_, index) => fresh[index])
    if (!written.length) return
    const before = rebuilds
    const reloadsBefore = virtual.reloadCount()
    const changes = await callChangeHooks(written)
    const whole = changes.some((change) => change.rebuildServer) || templateWritten()
    await decide(written, await listedDependents(changes), whole)
    if (rebuilds === before && whole) await rebuildServer("dev:change")
    if (
      changes.some((change) => change.reload) ||
      (!hmr && virtual.reloadCount() === reloadsBefore && written.some((file) => !serverOnly(file)))
    ) {
      await virtual.reload()
      log("Reloading the browser")
    }
  }

  const known = new Set<string>()

  async function changeType(file: string): Promise<DevChange["type"] | undefined> {
    const info = await stat(file).catch(() => undefined)
    if (info?.isDirectory()) return undefined
    if (!info) {
      known.delete(file)
      return "unlink"
    }
    const added = !known.has(file) && info.birthtimeMs > startedAt
    known.add(file)
    return added ? "add" : "change"
  }

  async function callChangeHooks(files: string[]): Promise<DevChange[]> {
    const changes: DevChange[] = []
    for (const file of files) {
      const type = await changeType(file)
      if (!type) continue
      const shown = relative(rootDir, file).split(sep).join("/")
      const change: DevChange = { type, file, relative: shown, reload: false, rebuildServer: false, dependents: [] }
      changes.push(change)
      try {
        await hamur.hooks.callHook("dev:change", change)
      } catch (error) {
        buildLogger("hamur").error(
          `dev:change hook failed for ${shown}: ${error instanceof Error ? error.message : String(error)}`,
        )
      }
    }
    return changes
  }

  /** The batch's `dependents`, each once in the order listed; a relative entry is logged, a missing file dropped. */
  async function listedDependents(changes: DevChange[]): Promise<string[]> {
    const listed: string[] = []
    for (const change of changes)
      for (const [index, path] of (Array.isArray(change.dependents) ? change.dependents : []).entries()) {
        if (typeof path !== "string" || !isAbsolute(path)) {
          buildLogger("hamur").error(
            `dev:change hook for ${change.relative}: dependents[${index}] must be an absolute path (got ${JSON.stringify(path)})`,
          )
          continue
        }
        if (!listed.includes(path)) listed.push(path)
      }
    const found = await Promise.all(
      listed.map((file) =>
        stat(file).then(
          (info) => info.isFile(),
          () => false,
        ),
      ),
    )
    return listed.filter((_, index) => found[index])
  }

  /** A hook's `updateTemplates` rewrites `.hamur/` files the server build read; they are newer than that build. */
  function templateWritten(): boolean {
    const written = new Set(
      (hamur.templates as { filename: string; write?: boolean }[])
        .filter((template) => template.write)
        .map((template) => join(buildDir, template.filename)),
    )
    return [...ssr.inputs].some(
      (file) => written.has(file) && (statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0) > builtAt,
    )
  }

  /** `whole`: a hook asked for a server rebuild or rewrote a template, which only a whole build reads again. */
  async function decide(written: string[], dependents: string[] = [], whole = false): Promise<void> {
    for (const file of dependents) dropCachedTransforms(hamur, file)
    const pageScriptEdit = pageScriptChanged(hamur, written)
    const importers = [...new Set([...dependents, ...queryDependents(hamur, written)])].filter(
      (file) => !written.includes(file),
    )
    await Promise.all(importers.map((file) => rewrite(file).catch(report)))
    const files = [...written, ...importers]
    const candidates = files.filter(
      (file) =>
        isRestartFile(file, rootDir, rootDirs, configDir) ||
        modules.has(file) ||
        watchedFiles.has(file) ||
        dotenv.has(file) ||
        envFiles.has(file),
    )
    const changed = await Promise.all(candidates.map(changedSinceStart))
    const restartFile = candidates.find((_, index) => changed[index])
    if (restartFile) {
      const shown = watchedFiles.has(restartFile)
        ? shownPath(rootDir, restartFile)
        : slashPath(relative(rootDir, restartFile))
      log(embedded ? `${shown} changed` : `${shown} changed${watchedFiles.has(restartFile) ? ";" : ","} restarting`)
      await restart()
      return
    }

    const redirects = redirectsFile(hamur.options)
    if (redirects !== undefined && files.includes(redirects)) {
      try {
        await loadRedirects(hamur.options)
      } catch (error) {
        report(error)
        return
      }
      await rebuildServer(`${shownPath(rootDir, redirects)} changed`)
      if (files.every((file) => file === redirects)) return
    }

    if (files.some(inTools)) {
      try {
        Object.assign(hamur, await scanTools(hamur, hamur.routes))
      } catch (error) {
        report(error)
        return
      }
      await virtual.refreshTools()
      if (files.every(inTools)) return
    }

    if (files.some((file) => moduleEventFiles.has(file))) {
      try {
        await rescan(files)
      } catch (error) {
        report(error)
        return
      }
      await typegen(hamur)
      const edited = files.filter((file) => moduleEventFiles.has(file)).map((file) => shownPath(rootDir, file))
      await rebuildServer(`${edited.join(", ")} changed`)
      if (files.every((file) => moduleEventFiles.has(file))) return
    }

    if (files.some(touchesPolicies)) {
      const last = hamur.authz
      try {
        hamur.authz = await compileAuthz(hamur.options, kitState(hamur).policies)
        await rescan(files)
      } catch (error) {
        hamur.authz = last
        report(error)
        await showPolicyError(error)
        return
      }
      await typegen(hamur)
      const edited = files.filter(touchesPolicies).map((file) => slashPath(relative(rootDir, file)))
      if (await rebuildServer(`${edited.join(", ")} changed`)) await virtual.reload()
      if (files.every(inPolicies)) return
    }

    const appPages = pagesDirs(hamur.options, srcDir)
    const images = files.filter(
      (file) =>
        (dirname(file) === srcDir && (isIconName(basename(file)) || isMetadataImageName(basename(file)))) ||
        (appPages.some((dir) => isInside(file, dir)) && isMetadataImageName(basename(file))),
    ).length
    // with other files in the batch, the images are part of the full rescan below
    if (images && images === files.length) {
      await virtual.write()
      await rebuildServer("Icon or image files changed")
      await virtual.reload()
      return
    }

    const workerEdit = [webWorkers, serviceWorker].map((workers) => workers.changed(files)).includes(true)
    const globs = await refreshGlobs(hamur, files)
    const structural = (await structure.update(files)).filter((path) => !unscanned(path))
    if (!images && structural.length && structural.every((path) => publicFolders.some((dir) => isInside(path, dir)))) {
      await virtual.write()
    } else if (
      images ||
      structural.length ||
      files.includes(routeTable) ||
      files.some((file) => documentDirs.some((dir) => isInside(file, dir))) ||
      (await metaLiteralsChanged(hamur.routes, files)) ||
      (await shellMetaChanged(hamur, files)) ||
      (await pageReadsChanged(hamur, files)) ||
      (await standaloneHydrateChanged(hamur, files))
    ) {
      if (images) await virtual.write()
      await rescan(structural.length ? undefined : [...files, ...globs])
      await typegen(hamur)
      await rewriteStubs()
      await rebuildServer(
        structural.length
          ? "Files added or removed"
          : files.includes(routeTable)
            ? `${slashPath(relative(rootDir, routeTable))} changed`
            : files.some((file) => documentDirs.some((dir) => isInside(file, dir)))
              ? "Document changed"
              : images
                ? "Icon or image files changed"
                : "Page meta or reads changed",
      )
      await virtual.reload()
      log("Reloading the browser")
      return
    }

    const proseEdit = await virtual.refreshProse(files).catch((error) => {
      report(error)
      return false
    })

    // A page's text gives its route types file `Errors` and, for the pages below it, the layout.
    const pages = pageFiles(hamur.routes)
    if (files.some((file) => pages.has(file))) await writePageTypes(hamur)
    await refreshServerOnlyPages(hamur, files)
    const restyled = await pageStyles.refresh([...files, ...globs])

    let namesChanged = false
    const doorEdit = files.some(isDoorSource)
    if (doorEdit) {
      const reads = resolvedReads(hamur)
      await rescan([])
      await typegen(hamur)
      const names = doorNames()
      namesChanged = names !== knownDoors || resolvedReads(hamur) !== reads
      knownDoors = names
      await rewriteStubs()
    }
    const graphqlFile = (file: string, dir: "serverDir" | "srcDir") =>
      file.endsWith(".graphql") && layered.some((dirs) => isInside(file, join(dirs[dir], "graphql")))
    const graphqlIn = (dir: "serverDir" | "srcDir") => files.some((file) => graphqlFile(file, dir))
    const server = [
      ...files.filter((file) => feedsServer(file) || (!!hamur.graphql && graphqlFile(file, "serverDir"))),
      ...globs.filter((file) => !files.includes(file)),
    ]
    const operations = !!hamur.graphql && graphqlIn("srcDir")
    if (hamur.graphql && (operations || graphqlIn("serverDir"))) {
      await refreshGraphQL(hamur)
      for (const error of [...(hamur.graphql?.errors ?? []), ...(hamur.graphql?.operationErrors ?? [])])
        buildLogger("hamur").error(String(error))
      await typegen(hamur)
    }
    if (!server.length) {
      if (workerEdit || pageScriptEdit || proseEdit) {
        await virtual.reload()
        log("Reloading the browser")
      }
      return
    }
    // What a door or a glob reaches, a GraphQL schema and a worker are read when the whole graph is built.
    const wholeReason = whole
      ? "a dev:change hook asked for it or rewrote a template"
      : doorEdit
        ? "a door changed"
        : operations || graphqlIn("serverDir")
          ? "a GraphQL file changed"
          : workerEdit
            ? "a worker changed"
            : globs.length
              ? "a glob import reaches the file"
              : undefined
    if (wholeReason) buildLogger("hamur").debug(`${WHOLE_BUILD}: ${wholeReason}`)
    const unitEdit = wholeReason === undefined
    if (
      !(await rebuildServer(
        server.map((file) => slashPath(relative(rootDir, file))).join(", "),
        unitEdit ? server : undefined,
      ))
    )
      return
    if (server.some((file) => changesData(file))) await virtual.refreshData()
    const dataEdit = server.some((file) => DATA_FILE.test(file) && !changesData(file))
    if (
      workerEdit ||
      pageScriptEdit ||
      proseEdit ||
      dataEdit ||
      !hamur.options.app.scripts ||
      operations ||
      namesChanged ||
      restyled ||
      // Component HMR does not run route middleware again for the open page.
      server.some(
        (file) =>
          middlewareDirs.some((dir) => isInside(file, dir)) ||
          hamur.middleware.some((entry) => entry.path === file) ||
          middlewareFiles(hamur).includes(file),
      ) ||
      files.some((file) => reloadConfigFiles.has(file) || serverPageFiles(hamur).has(file))
    ) {
      await virtual.reload()
      log("Reloading the browser")
    } else {
      const { folderOf } = fileLibraries(hamur)
      virtual.reloadBare(files.every((file) => (folderOf(file) ?? islandOfFile(hamur, file)) !== undefined))
    }
  }

  let knownDoors = doorNames()
  let knownChains = await chainSignatures(hamur)

  /** Has the client load each definition file again whose stub holds other middleware or another page's `entries` than before. */
  async function rewriteStubs(): Promise<void> {
    const chains = await chainSignatures(hamur).catch(() => knownChains)
    await Promise.all(
      [...chains]
        .filter(([file, signature]) => knownChains.get(file) !== undefined && knownChains.get(file) !== signature)
        .map(([file]) => rewrite(file).catch(report)),
    )
    knownChains = chains
  }

  /** A door or a definition decides routes, names and lists, which the build reads as text. */
  function isDoorSource(file: string): boolean {
    const table = doorTable(hamur)
    return table.roots.some(({ door }) => door === file) || table.files.has(file)
  }

  /** What the `#server` stub of each door exports, and the middleware its stubs carry. */
  function doorNames(): string {
    const table = doorTable(hamur)
    return JSON.stringify([
      [...table.doors].map(([door, entries]) => [door, entries.map(({ name }) => name)]),
      [...table.chains],
    ])
  }

  /** `.server.*` files and `server/` feed page data but not the client bundle, so HMR cannot show their edits. */
  function changesData(file: string): boolean {
    return layered.some((dirs) => isInside(file, dirs.serverDir)) || SERVER_ONLY.test(file)
  }

  async function reloadErrorPages(): Promise<void> {
    if (!errorPages.size || !shellUrl) return
    const answer = await fetch(shellUrl, own)
    await answer.body?.cancel()
    if (answer.ok) for (const socket of errorPages) socket.send(JSON.stringify({ type: "reload" }))
  }

  async function globDirsOutside(): Promise<string[]> {
    const dirs = [...globState(hamur).records.values()]
      .flatMap((record) => globDirs(hamur, record))
      .filter((dir) => ![...rootDirs].some((root) => isInside(dir, root)))
    const exist = await Promise.all(
      dirs.map((dir) =>
        stat(dir).then(
          (info) => info.isDirectory(),
          () => false,
        ),
      ),
    )
    return [...new Set(dirs.filter((_, index) => exist[index]))]
  }

  const poll = devServer.watch.poll
  const wslNotice = wslPollNotice(rootDir, poll)
  if (wslNotice !== undefined) log(wslNotice)

  /** Bun's dev bundler has its own fs.watch, which a poll does not reach: a touch gives it the event, and a refused touch reloads the page. */
  async function passOn(files: string[]): Promise<void> {
    if (poll === false || !watcher) return
    const touched = await Promise.all(
      files
        .filter((file) => !serverOnly(file) && (!named.counts(file) || clientLoads.has(file)))
        .map((file) => watcher!.touch(file)),
    )
    expectLoads(files)
    if (touched.includes(false)) {
      await virtual.reload()
      log("Reloading the browser")
    }
  }

  warnMissing(named, rootDir, (dir) => isWatched(dir, rootDirs))

  let queue = Promise.resolve()
  watcher = watchFiles(
    [...rootDirs, ...(await existingDirs(publicFolders)), ...(await globDirsOutside()), ...modulePolicyDirs],
    (files) => {
      sourceCss
        .changed(files)
        .then((written) => expectLoads(written))
        .catch(report)
      // Until the store fills, each save starts a whole build. Keep the polling delay so bursts of edits can reach the browser first.
      const loads = poll === false ? expectLoads(files, ssr.unitsReady()) : undefined
      // A server rebuild runs its plugins on this thread, where Bun's dev bundler runs its own: an open page's update goes first, for up to CLIENT_FIRST_MS.
      const client = loads && virtual.clientPages() > 0 ? Promise.race([loads, Bun.sleep(CLIENT_FIRST_MS)]) : undefined
      const upTo = seen
      queue = queue
        .then(() => client)
        .then(() => handle(files))
        .catch(report)
        .then(() => passOn(files))
        .catch(report)
        .then(reloadErrorPages)
        .catch(report)
        .finally(() => {
          handled = upTo
          unhandled.splice(0, unhandled.filter(({ at }) => at <= handled).length)
          for (const wait of waiting.filter((wait) => wait.upTo <= handled)) {
            waiting.splice(waiting.indexOf(wait), 1)
            wait.done()
          }
        })
    },
    (file) => {
      guard.changed(file)
      importCaseChanged(hamur, file)
      if (feedsServer(file) || named.counts(file)) unhandled.push({ at: ++seen, file })
    },
    ignored,
    poll === false ? undefined : poll,
    extras,
  )

  const envFile = options.dotenv === undefined ? [] : [resolve(rootDir, options.dotenv)]
  const outside = [...watchedFiles, ...moduleEventFiles, ...envFile].filter((file) => !isWatched(file, rootDirs))
  const outsideChanged = (file: string) => {
    queue = queue.then(() => handle([file])).catch(report)
  }
  outsideWatchers = watchFileList(outsideChanged, poll === false ? undefined : poll)
  // A rescan may follow a page's middleware into another package.
  watchOutside = () => {
    const followed = middlewareFiles(hamur).filter((file) => !isWatched(file, rootDirs))
    outsideWatchers?.update([...outside, ...followed])
  }
  watchOutside()

  // macOS fs.watch returns before FSEvents delivers; a save right after `Local:` must not be missed.
  if (!(await watcher.armed(WATCH_ARM_MS)) && options.debug)
    log(`The file watcher reported no probe within ${WATCH_ARM_MS / 1000} s; a save made now may be missed`)
  const saved = changedBetween(startFiles, await snapshotFiles(startPaths, ignored, extras))
  for (const file of new Set([...saved, ...(await changedSince(restartFiles))])) {
    if (outside.includes(file)) outsideChanged(file)
    else watcher.notify(file)
  }
  const parts: DevParts = { hamur, shell, fetch: respond, websocket, stale: () => stale, close }
  if (embedded || !server) {
    if (kitState(hamur).restartRequested && !stale) await kitState(hamur).restart!()
    return parts
  }
  const url = isWildcardHost(hostname) ? `${server.url.protocol}//localhost:${server.port}/` : server.url.href
  const networks = isWildcardHost(hostname) ? networkUrls(server.url.protocol, server.port!) : []
  const printUrls = (first = false) => {
    log(`Local: ${url}`)
    if (first && reader === "agent" && devServer.mcp !== false)
      log(`Dev MCP: ${new URL(app.baseURL.replace(/\/$/, "") + DEV_MCP_PATH, url).href}`)
    for (const network of networks) log(`Network: ${network}`)
    if (publicOrigin !== undefined) log(`Public: ${publicOrigin}`)
  }
  // Before `Local:`: whoever reads it may stop the server at once, and a signal with no handler ends it without its close.
  const stop = () => void closeAndExit(0)
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.off(signal, earlyStop)
  onSignals?.()
  printUrls(true)
  if (options.qr && networks[0] !== undefined) for (const line of qrLines(networks[0])) log(line)
  if (debuggerLine !== undefined && !options.inspect?.brk) log(debuggerLine)
  void warmup({
    origin: server.url,
    shell: SHELL_ROUTE,
    baseURL: app.baseURL,
    paths: devServer.warmup,
    signal: warming.signal,
    debug: (line) => buildLogger("hamur").debug(line),
    init: own,
  }).catch(report)
  const shortcuts = shortcutsEnabled(process.env, { reader })
  if (shortcuts) log("press h + enter to show help")
  // Written past the logger: a logged line would sit in the ring that /_hamur/logs replays.
  if (!isLoopbackBind(hostname))
    process.stderr.write(
      `[hamur] On another device, open a URL once with ?${DEV_TOKEN_PARAM}=${devToken} to use the devtools\n`,
    )
  void startUpdateCheck(
    devServer.updateCheck,
    {
      fetch: (target, init) => fetch(target, init),
      now: Date.now,
      env: process.env,
      cacheDir: hamur.options.cacheDir,
      current: pkg.version,
      onFailure: options.debug ? (message) => log(`The update check failed: ${message}`) : undefined,
    },
    log,
  )
  if (kitState(hamur).restartRequested) await kitState(hamur).restart!()
  await hamur.hooks.callHook("dev:ready", { url })
  processes.start()

  if (shortcuts) {
    readShortcuts(process.stdin, {
      log,
      restart: () => void closeAndExit(RESTART_EXIT_CODE),
      urls: printUrls,
      open: () => openUrl(openTarget(url, app.baseURL, options.open ?? devServer.open)),
      clear: () => void process.stdout.write(CLEAR_TERMINAL),
      quit: stop,
    })
  }
  await tellSupervisor({ ready: url })
  return parts
}
