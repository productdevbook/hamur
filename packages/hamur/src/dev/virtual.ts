import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import type { BunPlugin } from "bun"
import { mkdirSync, realpathSync } from "node:fs"
import { dirname, join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import {
  appHeadOption,
  appRootImport,
  globalCssImports,
  appRootOption,
  objectLines,
  reportsImport,
  webmcpImport,
} from "../build/module-parts.ts"
import {
  devGlobalImports,
  featureImports,
  featureOption,
  holdsClicks,
  offlineRetryOption,
  reportsOption,
  routerImports,
  routerOptionLines,
  webmcpOption,
} from "../build/modules/client-entry.ts"
import { WEBMCP_APP, webmcpPageRecords, webmcpRecords } from "../build/modules/webmcp.ts"
import { isProseFile, proseImportsContent } from "../build/markdown-pages.ts"
import { unknownVirtualModule, unlistedGenerator, virtualFileName } from "../build/vfs.ts"
import { realPathOf } from "../build/paths.ts"
import { documentStyleImports, serverIslandStyleImports } from "../build/server-only-pages.ts"
import { replaceFile } from "../server/storage/replace-file.ts"
import { REGISTER_SW, registrationMode } from "../build/service-worker.ts"
import {
  buildsIslandPages,
  buildsIslands,
  devIslandModulesFile,
  foreignIslands,
  islandAppLibraries,
  islandConfigLines,
  ownIslandLibrary,
  serverIslandsImport,
  serverIslandsOption,
  holdsDocuments,
  islandDocumentsImport,
  startDocumentsImport,
  startDocumentsOption,
  usedIslandLibraries,
} from "../build/islands.ts"
import { kitState } from "../kit/context.ts"
import { modulePackages } from "../kit/module.ts"
import { devModes } from "./modes.ts"
import { buildLogger } from "../log/index.ts"
import { DEV_TICK_FILE, devTickKey } from "../runtime/hot-updates.ts"
import { openInEditorEndpoint } from "../runtime/overlay.ts"
import { CONSOLE_MAX_BYTES } from "../shared/dev-console.ts"
import { HYDRATION_MAX_BYTES } from "../shared/hydration.ts"
import {
  DEV_EVENT_MAX_BYTES,
  devEventMessage,
  devEventNameProblem,
  type DevChannelTarget,
} from "../shared/dev-channel.ts"
import { appGlobal, chunkPrefix, payloadId, scopedApp } from "../shared/app-id.ts"

const RUNTIME_CLIENT = join(import.meta.dir, "../runtime/client.ts")
const RUNTIME_OVERLAY = join(import.meta.dir, "../runtime/overlay.ts")
const RUNTIME_CLIENT_BUNDLE = join(import.meta.dir, "../runtime/client-bundle.ts")
const RUNTIME_DEV_CONSOLE = join(import.meta.dir, "../runtime/dev-console.ts")
const RUNTIME_CLIENT_APP = join(import.meta.dir, "../app/client-app.ts")
const RUNTIME_CHUNK = join(import.meta.dir, "../app/chunk.ts")
const ADAPTER_DEV = join(import.meta.dir, "../adapter/dev.ts")
const RUNTIME_ISLANDS = join(import.meta.dir, "../runtime/islands.ts")
const ISLAND_HOT = join(import.meta.dir, "../runtime/island-hot.ts")
const SERIALIZE = join(import.meta.dir, "../shared/serialize.ts")
const q = JSON.stringify

/** What the runner stores on a WebSocket it upgraded for the reload channel: the reload number the page was built with. */
export interface ReloadSocketData {
  reload: string | null
  /** The page has no payload script, so it is script-free and reloads on any server rebuild. */
  bare: boolean
  /** An island page: it reloads on a server rebuild too, but takes an edit of its island files as a hot update. */
  islands?: boolean
  /** Opened with `?devtools=1`: it gets only messages sent to `"devtools"`, never a reload. */
  devtools?: boolean
}

export interface ReloadSocket {
  data: ReloadSocketData
  send(data: string): unknown
}

export interface DevVirtual {
  dir: string
  plugin: BunPlugin
  /** Writes every client virtual module whose source changed; returns the ids written. */
  write(): Promise<string[]>
  /** Rewrites a module that changes nothing in the page, and returns its path. */
  tick(): Promise<string>
  /** Makes every open page reload. */
  reload(): Promise<void>
  /** The reload channel: each page gets the latest reload number when it connects and after every `reload`, and reloads when it differs from its own. */
  open(socket: ReloadSocket): void
  close(socket: ReloadSocket): void
  /** How many `reload` calls ran; a caller compares it before and after to know whether one happened. */
  reloadCount(): number
  /** How many open pages run the client bundle, and so take Bun's hot updates. */
  clientPages(): number
  /** Makes every open script-free page reload, and every island page unless `islandsOnly`: the edit changed files of islands alone, which their hot update shows. */
  reloadBare(islandsOnly?: boolean): void
  /** Tells every open page whether the server is rebuilding or failed to, for the badge. */
  status(state: "ok" | "building" | "failed"): void
  /** Sends a `{ type: "custom" }` message text to every page that loaded the client entry, or with `"devtools"` to every devtools socket. */
  broadcast(text: string, to?: DevChannelTarget): void
  /** Handles a message a page sent on the reload socket: a `custom` one goes to the handlers of `useDevChannel().on`, a `console` one of at most `CONSOLE_MAX_BYTES` to `onConsole`, a `bundle` one is answered `stale` when the page runs an older client bundle, a `hydration` one of at most `HYDRATION_MAX_BYTES` to `onHydration` unless `devServer.hydrationMismatch` is `false`. */
  message(socket: ReloadSocket, raw: string | Uint8Array): void
  /** Makes the browser re-run the current route's loaders and update the page without a reload. */
  refreshData(): Promise<void>
  /** Rewrites `#hamur/webmcp` so the page registers the current tool list again, with no reload. */
  refreshTools(): Promise<void>
  /** Rewrites the client entry when an edited `Prose<Tag>` file among `files` gained or lost its import of the library's content entry; returns whether it did. */
  refreshProse(files: string[]): Promise<boolean>
}

const REFRESH_FILE = "__data-refresh.ts"
const MODES_FILE = "__modes.ts"
const CLIENT_ENTRY = "#hamur/client-entry"
const CLIENT_PATHS = "#hamur/client-paths"
const WEBMCP = "#hamur/webmcp"
const reloadMessage = (stamp?: string): string =>
  JSON.stringify(stamp === undefined ? { type: "reload" } : { type: "reload", stamp })
export const RELOAD_ENDPOINT = "/_hamur/reload"
// Pages reload once the files renamed with the client entry have reached Bun's dev bundler; sooner, the page's request rebundles the shell while the old page is alive and Bun warns about the update to index.html.
const RELOAD_DELAY = 200

/** The text `client.send(name, value)` sends to the page; a name or data the dev channel does not take throws. */
export function devClientMessage(name: string, value: unknown): string {
  const problem = devEventNameProblem(name)
  if (problem)
    throw new DiagnosticError("HAMUR_E1316", diagnostic("HAMUR_E1316", { name: JSON.stringify(name), problem }))
  const answer = devEventMessage(name, value)
  if ("problem" in answer)
    throw new DiagnosticError(
      "HAMUR_E1316",
      diagnostic("HAMUR_E1316", {
        name: JSON.stringify(name),
        problem: `data is not JSON (${answer.problem})`,
      }),
    )
  return answer.text
}

/**
 * Bun's dev bundler never re-runs `onLoad` for a namespace module, so in dev `#hamur/<id>` resolves to a real
 * file under `.hamur/dev/virtual/`; rewriting it hot-updates its importers (As built).
 */
export function createDevVirtual(
  hamur: HamurContext,
  devDir: string,
  onConsole?: (message: unknown) => void,
  onHydration?: (message: unknown) => void,
  onWrite?: (files: string[]) => void,
  isCurrent?: (script: string) => Promise<boolean>,
): DevVirtual {
  const dir = join(devDir, "virtual")
  const staging = join(devDir, "staging")
  const { appId } = hamur.options
  const NAVIGATOR_KEY = appGlobal("DevNavigator", appId)
  const RELOADING_KEY = appGlobal("DevReloading", appId)
  const CHANNEL_KEY = appGlobal("DevChannel", appId)
  const PAYLOAD_ID = payloadId(appId)
  const written = new Map<string, string>()
  let reloads = 0
  let refreshes = 0
  let ticks = 0
  let toolRefreshes = 0
  const sockets = new Set<ReloadSocket>()
  const devtoolsSockets = new Set<ReloadSocket>()

  // Keep the data and tool revisions in emitted code. skipUnchangedModules cannot see a changed comment.
  function refreshModule(): string {
    return [
      `if (import.meta.hot) {`,
      `  import.meta.hot.accept();`,
      `  if (import.meta.hot.data.refresh !== undefined) globalThis[${q(NAVIGATOR_KEY)}]?.refresh().catch((error) => console.error(error));`,
      `  import.meta.hot.data.refresh = ${refreshes};`,
      `}`,
      "",
    ].join("\n")
  }

  /** Accepts itself and copies the new lists into the object the navigator holds, so a `public/` file added or removed reaches it without the entry running again. */
  function clientPathsModule(source: string): string {
    return [
      `const next = ${source.replace(/^export default /, "").replace(/;\s*$/, "")};`,
      `let paths = next;`,
      `if (import.meta.hot) {`,
      `  import.meta.hot.accept();`,
      `  paths = import.meta.hot.data.paths ??= next;`,
      `  if (paths !== next) Object.assign(paths, next);`,
      `}`,
      `export default paths;`,
      "",
    ].join("\n")
  }

  /** Accepts itself; when evaluated again it unregisters the old tools and registers the new list at once. */
  function webmcpModule(): string {
    const pages = hamur.pageTools.length > 0
    return [
      `import { installTools${pages ? ", registerPageTools" : ""} } from ${q(WEBMCP_APP)};`,
      `const tools = [`,
      ...webmcpRecords(hamur),
      `];`,
      ...(pages ? [`const pages = {`, ...webmcpPageRecords(hamur), `};`] : []),
      `const data = import.meta.hot ? import.meta.hot.data : {};`,
      `if (import.meta.hot) import.meta.hot.accept();`,
      `const install = (app, mounted) => {`,
      `  const off = installTools(app, tools, { mounted });`,
      ...(pages
        ? [
            `  const offPages = registerPageTools(app, tools.map((tool) => tool.name), pages, { route: data.route });`,
            `  return () => { off(); offPages(); };`,
          ]
        : [`  return off;`]),
      `};`,
      `if (data.app) {`,
      `  data.dispose();`,
      `  data.dispose = install(data.app, data.mounted);`,
      `}`,
      `export default (app) => {`,
      `  data.app = app;`,
      `  app.hooks.hookOnce("app:mounted", () => { data.mounted = true; });`,
      ...(pages ? [`  app.hooks.hook("page:finish", (route) => { data.route = route; });`] : []),
      `  data.dispose = install(app, false);`,
      `};`,
      `data.refresh = ${toolRefreshes};`,
      "",
    ].join("\n")
  }

  function indicatorImports(): string[] {
    return indicator()
      ? [`import { installIndicator } from ${q(ADAPTER_DEV)};`, `import modes from "./${MODES_FILE}";`]
      : []
  }

  function consoleImports(): string[] {
    const { console: forward, ssrLogs } = hamur.options.devServer
    const names = [...(forward === false ? [] : ["installConsole"]), ...(ssrLogs ? ["printSsrLogs"] : [])]
    return names.length ? [`import { ${names.join(", ")} } from ${q(RUNTIME_DEV_CONSOLE)};`] : []
  }

  function indicator(): boolean {
    return hamur.options.devServer.indicator !== false
  }

  function indicatorLines(): string[] {
    const { indicator: option } = hamur.options.devServer
    if (option === false) return []
    return [
      `  const indicator = installIndicator({ position: ${q(option.position)}, modes, baseURL: ${q(hamur.options.app.baseURL)}, route: bare });`,
    ]
  }

  function socketLines(withApp: boolean): string[] {
    return [
      `  const channel = globalThis[${q(CHANNEL_KEY)}] ??= { listeners: new Map(), send() {} };`,
      `  const reload = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + ${q(`${RELOAD_ENDPOINT}?stamp=${reloads}`)} + (bare ? "&bare=1" : "")${withApp ? ` + (islandPage ? "&islands=1" : "")` : ""});`,
      `  channel.send = (text) => { if (reload.readyState === 1) reload.send(text); };`,
      ...(hamur.options.devServer.console === false
        ? []
        : [
            `  const forwarded = installConsole(${q(hamur.options.devServer.console)}, (text) => { if (reload.readyState !== 1) return false; reload.send(text); return true; });`,
            `  reload.addEventListener("open", forwarded.flush);`,
          ]),
      ...(withApp && hamur.options.devServer.hydrationMismatch !== false
        ? [
            `  const hydration = installHydrationReport(${q(hamur.options.devServer.hydrationMismatch)}, ${q(openInEditorEndpoint(hamur.options.app.baseURL))}, (text) => { if (reload.readyState !== 1) return false; reload.send(text); return true; });`,
            `  reload.addEventListener("open", hydration.flush);`,
          ]
        : []),
      `  checkClientBundle(reload);`,
      `  reload.onmessage = (event) => {`,
      `    let message;`,
      `    try { message = JSON.parse(event.data); } catch { return; }`,
      `    if (message?.type === "reload") { if ((message.stamp === undefined || message.stamp !== ${q(String(reloads))}) && !globalThis[${q(RELOADING_KEY)}]) location.reload(); }`,
      ...(indicator()
        ? [
            `    else if (message?.type === "status" && (message.state === "ok" || message.state === "building" || message.state === "failed")) indicator.status(message.state);`,
          ]
        : []),
      `    else if (message?.type === "overlay") showOverlay(message.error);`,
      `    else if (message?.type === "custom") for (const handler of [...(channel.listeners.get(message.event) ?? [])]) { try { handler(message.data); } catch (error) { reportError(error); } }`,
      `  };`,
    ]
  }

  /**
   * The old page runs until the server answers the reload, and one save can reach it as two hot updates:
   * the second starts no second reload, unless a `beforeunload` prompt may have kept the page.
   */
  function startedLines(): string[] {
    return [
      `if (state.started) {`,
      `  globalThis[${q(RELOADING_KEY)}] = true;`,
      `  if (!state.reloading) {`,
      `    state.reloading = true;`,
      `    addEventListener("beforeunload", (event) => { state.reloading = !event.defaultPrevented && !event.returnValue; }, { once: true });`,
      `    location.reload();`,
      `  }`,
    ]
  }

  function reloadOnly(): string {
    return [
      ...globalCssImports(hamur),
      `import { installOverlay, showOverlay } from ${q(RUNTIME_OVERLAY)};`,
      `import { checkClientBundle } from ${q(RUNTIME_CLIENT_BUNDLE)};`,
      ...consoleImports(),
      ...indicatorImports(),
      `import "./${REFRESH_FILE}";`,
      `import "./${DEV_TICK_FILE}";`,
      `const state = import.meta.hot ? import.meta.hot.data : {};`,
      ...startedLines(),
      `} else {`,
      `  state.started = true;`,
      `  setChunkErrors(app.chunkErrors);`,
      `  installOverlay(${q(openInEditorEndpoint(hamur.options.app.baseURL))});`,
      `  const bare = !document.getElementById(${q(PAYLOAD_ID)});`,
      ...indicatorLines(),
      ...socketLines(false),
      ...(hamur.options.devServer.ssrLogs ? [`  void printSsrLogs();`] : []),
      `}`,
      "",
    ].join("\n")
  }

  function islandImports(): string[] {
    if (!buildsIslands(hamur)) return []
    return [
      `import { trackedLoad } from ${q(ISLAND_HOT)};`,
      `import islandModules from ${q(devIslandModulesFile(hamur))};`,
      ...(buildsIslandPages(hamur)
        ? [
            `import { startIslands } from ${q(RUNTIME_ISLANDS)};`,
            `import { parse as parsePayload } from ${q(SERIALIZE)};`,
            ...islandDocumentsImport(hamur),
            ...islandConfigLines(hamur).imports,
          ]
        : []),
    ]
  }

  function islandPageLines(): string[] {
    return buildsIslandPages(hamur)
      ? [`  const islandPage = payloadText !== undefined && parsePayload(payloadText || "{}")?.islands === true;`]
      : [`  const islandPage = false;`]
  }

  /**
   * Loads an island chunk as its module of `devIslandModulesFile`, through `trackedLoad`, so an island module's hot update mounts its
   * islands again; a fully hydrated page loads the islands runtime and its islands through `__<appId>_import`, as in a build.
   */
  function islandLoaderLines(): string[] {
    if (!buildsIslands(hamur)) return []
    const prefix = chunkPrefix(appId)
    return [
      `  const loadIsland = (specifier) => {`,
      `    const key = specifier.startsWith(${q(prefix)}) ? specifier.slice(${prefix.length}) : specifier;`,
      `    if (!Object.hasOwn(islandModules, key)) return Promise.reject(new Error(\`[hamur] \${specifier} is not an island chunk of this app\`));`,
      `    return trackedLoad(key, islandModules[key]);`,
      `  };`,
      ...(foreignIslands(hamur).length ? [`  globalThis[${q(appGlobal("_import", appId))}] = loadIsland;`] : []),
    ]
  }

  /** An island page starts the islands runtime instead of the app. */
  function startIslandLines(): string[] {
    if (!buildsIslandPages(hamur)) return []
    const libraries = [...ownIslandLibrary(hamur), ...usedIslandLibraries(hamur)].map(({ name }) => name)
    const options = [
      `libraries: ${q(libraries)}`,
      `appLibraries: ${q(islandAppLibraries(hamur))}`,
      "baseURL: app.baseURL",
      "buildAssetsDir: app.buildAssetsDir",
      "trailingSlash: app.trailingSlash",
      ...serverIslandsOption(hamur),
      "viewTransition: app.viewTransition",
      "plugins",
    ]
    return [
      `  if (islandPage) {`,
      ...islandConfigLines(hamur).calls.map((line) => `    ${line}`),
      `    startIslands({ ${options.join(", ")} }, ${holdsDocuments(hamur) ? "islandDocuments(loadIsland)" : "loadIsland"});`,
      `  }`,
    ]
  }

  async function clientEntry(): Promise<string> {
    if (!hamur.options.app.scripts) return reloadOnly()
    const adapterEntry = Bun.resolveSync(hamur.adapter.clientEntry, hamur.options.rootDir)
    const holds = await holdsClicks(adapterEntry)
    return [
      // Bun's dev loader gives an importer no exports of a module that still runs, so a `Prose<Tag>` file that extends a default of the content entry must not be reached from that entry first.
      ...((await proseImportsContent(hamur)) ? [`import "#hamur/markdown-prose";`] : []),
      `import routes, { notFound } from "#hamur/routes";`,
      `import layouts, { loaders as layoutLoaders, searchKeys as layoutSearchKeys, sharedLoaders as layoutSharedLoaders } from "#hamur/layouts";`,
      ...appRootImport(hamur),
      ...devGlobalImports(hamur),
      `import "#hamur/transport";`,
      `import "#hamur/params";`,
      `import "#hamur/search-codec";`,
      `import "#hamur/reroute";`,
      `import "#hamur/route-paths";`,
      `import paths from "#hamur/client-paths";`,
      ...reportsImport(hamur),
      ...webmcpImport(hamur),
      ...serverIslandsImport(hamur),
      ...serverIslandStyleImports(hamur),
      ...documentStyleImports(hamur),
      ...startDocumentsImport(hamur),
      ...islandImports(),
      ...(registrationMode(hamur) === false ? [] : [`import ${q(REGISTER_SW)};`]),
      ...featureImports(hamur),
      ...routerImports(hamur),
      `import { app } from "#hamur/config";`,
      `import * as adapter from ${q(adapterEntry)};`,
      `import { ${holds ? "holdClicks, start" : "start"} } from ${q(RUNTIME_CLIENT)};`,
      `import { installOverlay, showOverlay } from ${q(RUNTIME_OVERLAY)};`,
      `import { checkClientBundle } from ${q(RUNTIME_CLIENT_BUNDLE)};`,
      ...consoleImports(),
      `import { getClientApp } from ${q(RUNTIME_CLIENT_APP)};`,
      `import { setChunkErrors } from ${q(RUNTIME_CHUNK)};`,
      `import { ${hamur.options.devServer.hydrationMismatch === false ? "" : "installHydrationReport, "}${indicator() ? "installIndicator, " : ""}installDevtoolsHook, installDevWarnings, installTiming } from ${q(ADAPTER_DEV)};`,
      ...(indicator() ? [`import modes from "./${MODES_FILE}";`] : []),
      `import "./${REFRESH_FILE}";`,
      `import "./${DEV_TICK_FILE}";`,
      `const state = import.meta.hot ? import.meta.hot.data : {};`,
      ...startedLines(),
      `} else {`,
      `  state.started = true;`,
      `  setChunkErrors(app.chunkErrors);`,
      `  installOverlay(${q(openInEditorEndpoint(hamur.options.app.baseURL))});`,
      `  const payloadText = document.getElementById(${q(PAYLOAD_ID)})?.textContent;`,
      ...islandPageLines(),
      `  const bare = payloadText === undefined || islandPage;`,
      ...islandLoaderLines(),
      ...indicatorLines(),
      ...socketLines(true),
      ...(holds
        ? [
            `  const clicks = !bare ? holdClicks(app.baseURL, ${q(hamur.options.app.history === "hash")}${scopedApp(appId) ? ", app.rootId" : ""}) : undefined;`,
          ]
        : []),
      ...(hamur.options.devServer.timing ? [`  installTiming();`] : []),
      `  const devtoolsAdapter = installDevWarnings(installDevtoolsHook(adapter), ${q(hamur.options.devServer.slowWarning)});`,
      `  if (!bare) start(${objectLines(
        [
          "routes",
          "layouts",
          "layoutLoaders",
          "layoutSearchKeys",
          "layoutSharedLoaders",
          "data: app.data",
          ...appRootOption(hamur),
          "notFound",
          "notFoundMode: app.notFoundMode",
          "middleware",
          "plugins",
          "errorPage",
          "errorPageMeta",
          "adapter: devtoolsAdapter",
          "rootId: app.rootId",
          "baseURL: app.baseURL",
          "buildAssetsDir: app.buildAssetsDir",
          "pendingWhenIdle: app.asyncData?.pendingWhenIdle",
          "routeAnnouncer: app.routeAnnouncer",
          "link: app.link",
          "trailingSlash: app.trailingSlash",
          ...routerOptionLines(hamur),
          "linkProtocols: app.linkProtocols",
          "cookieStore: app.cookieStore",
          "pageTransition: app.pageTransition",
          "layoutTransition: app.layoutTransition",
          "viewTransition: app.viewTransition",
          "keepalive: app.keepalive",
          "navigation: app.navigation",
          "restoreState: app.restoreState",
          "paths",
          ...(holds ? ["clicks"] : []),
          ...reportsOption(hamur),
          ...webmcpOption(hamur),
          ...serverIslandsOption(hamur),
          ...startDocumentsOption(hamur),
          ...offlineRetryOption(hamur),
          ...featureOption(hamur),
          `devPrefetch: ${hamur.options.devServer.prefetch === true}`,
          ...appHeadOption(hamur),
          `onNavigator: (navigator) => void (globalThis[${q(NAVIGATOR_KEY)}] = navigator)`,
        ],
        "  ",
      )})${hamur.options.devServer.ssrLogs ? `.then(() => printSsrLogs(getClientApp()?.hooks))` : ""}.catch((error) => reportError(error));`,
      ...startIslandLines(),
      `}`,
      "",
    ].join("\n")
  }

  async function source(id: string): Promise<string> {
    if (id === CLIENT_ENTRY) return clientEntry()
    if (id === WEBMCP && webmcpImport(hamur).length) return webmcpModule()
    const path = realPathOf(join(dir, virtualFileName(id, hamur.vfs.loader(id))))
    return id === CLIENT_PATHS
      ? clientPathsModule(await hamur.vfs.source(id, "client", path))
      : hamur.vfs.source(id, "client", path)
  }

  // Bun.write writes, then truncates; Bun's dev watcher may bundle on the first event and hold the rest until another file changes (As built).
  async function writeFiles(files: Map<string, string>): Promise<void> {
    for (const [name, contents] of files) await Bun.write(join(staging, name), contents)
    for (const name of files.keys()) mkdirSync(dirname(join(dir, name)), { recursive: true })
    for (const [name, contents] of files) await replaceFile(join(staging, name), join(dir, name), contents)
    if (!files.has(DEV_TICK_FILE)) onWrite?.([...files.keys()].map((name) => join(dir, name)))
  }

  async function writeRefresh(): Promise<void> {
    const contents = refreshModule()
    if (written.get(REFRESH_FILE) === contents) return
    await writeFiles(new Map([[REFRESH_FILE, contents]]))
    written.set(REFRESH_FILE, contents)
  }

  /** The route name to mode text table of the badge; accepts itself and refills the object the page holds. */
  function modesModule(): string {
    return [
      `const next = ${JSON.stringify(devModes(hamur))};`,
      `let modes = next;`,
      `if (import.meta.hot) {`,
      `  import.meta.hot.accept();`,
      `  modes = import.meta.hot.data.modes ??= next;`,
      `  if (modes !== next) { for (const key of Object.keys(modes)) delete modes[key]; Object.assign(modes, next); }`,
      `}`,
      `export default modes;`,
      "",
    ].join("\n")
  }

  async function writeModes(): Promise<void> {
    const contents = modesModule()
    if (written.get(MODES_FILE) === contents) return
    await writeFiles(new Map([[MODES_FILE, contents]]))
    written.set(MODES_FILE, contents)
  }

  let ticking: Promise<void> | undefined
  async function tick(): Promise<string> {
    ticking ??= writeFiles(
      new Map([
        [
          DEV_TICK_FILE,
          `globalThis[${q(devTickKey(appId))}] = true;\nif (import.meta.hot) import.meta.hot.accept();\n// tick ${ticks++}\n`,
        ],
      ]),
    ).finally(() => (ticking = undefined))
    await ticking
    return join(dir, DEV_TICK_FILE)
  }

  async function write(): Promise<string[]> {
    await writeRefresh()
    await writeModes()
    if (ticks === 0) await tick()
    const changed = new Map<string, string>()
    for (const id of [CLIENT_ENTRY, ...hamur.vfs.ids().filter((id) => id !== CLIENT_ENTRY)]) {
      const contents = await source(id)
      if (written.get(id) !== contents) changed.set(id, contents)
    }
    await writeFiles(
      new Map([...changed].map(([id, contents]) => [virtualFileName(id, hamur.vfs.loader(id)), contents])),
    )
    for (const [id, contents] of changed) written.set(id, contents)
    return [...changed.keys()]
  }

  return {
    dir,
    write,
    tick,
    async reload() {
      reloads++
      await write()
      await Bun.sleep(RELOAD_DELAY)
      for (const socket of sockets) socket.send(reloadMessage(String(reloads)))
    },
    async refreshProse(files) {
      return files.some(isProseFile) && (await write()).includes(CLIENT_ENTRY)
    },
    reloadCount: () => reloads,
    clientPages: () => [...sockets].filter((socket) => !socket.data.bare || socket.data.islands).length,
    status(state) {
      const message = JSON.stringify({ type: "status", state })
      for (const socket of sockets) socket.send(message)
    },
    reloadBare(islandsOnly = false) {
      for (const socket of sockets)
        if (socket.data.bare && !(islandsOnly && socket.data.islands)) socket.send(reloadMessage())
    },
    broadcast(text, to = "pages") {
      if (to === "devtools") for (const socket of devtoolsSockets) socket.send(text)
      else for (const socket of sockets) if (!socket.data.bare) socket.send(text)
    },
    message(socket, raw) {
      if (socket.data.devtools) return
      const text = typeof raw === "string" ? raw : new TextDecoder().decode(raw)
      let message: { type?: unknown; event?: unknown; data?: unknown; script?: unknown }
      try {
        message = JSON.parse(text)
      } catch {
        return
      }
      if (message?.type === "console")
        return void (Buffer.byteLength(text) <= CONSOLE_MAX_BYTES && onConsole?.(message))
      if (message?.type === "hydration")
        return void (
          hamur.options.devServer.hydrationMismatch !== false &&
          Buffer.byteLength(text) <= HYDRATION_MAX_BYTES &&
          onHydration?.(message)
        )
      if (message?.type === "bundle") {
        if (typeof message.script === "string")
          isCurrent?.(message.script)
            .then((current) => {
              if (!current) socket.send(JSON.stringify({ type: "stale" }))
            })
            .catch(() => {})
        return
      }
      if (message?.type !== "custom" || typeof message.event !== "string" || devEventNameProblem(message.event)) return
      const event = message.event
      const data = message.data
      if (Buffer.byteLength(text) > DEV_EVENT_MAX_BYTES) {
        buildLogger("hamur").warn(`a dev event over 1 MiB from a page was dropped (${event})`)
        return
      }
      const client = {
        send: (name: string, value: unknown) => socket.send(devClientMessage(name, value)),
      }
      for (const handler of [...(kitState(hamur).devChannel.handlers.get(event) ?? [])]) {
        void Promise.resolve()
          .then(() => handler(data, client))
          .catch((error) =>
            buildLogger("hamur").error(
              `dev event handler for ${event} failed: ${error instanceof Error ? error.message : String(error)}`,
            ),
          )
      }
    },
    open(socket) {
      if (socket.data.devtools) return void devtoolsSockets.add(socket)
      sockets.add(socket)
      socket.send(reloadMessage(String(reloads)))
      // Bun 1.4.4's dev watcher can hold a change that lands while it bundles another until the next file event: a page built before the latest reload asks for one.
      if (socket.data.reload !== String(reloads)) void tick().catch(() => {})
    },
    close(socket) {
      devtoolsSockets.delete(socket)
      sockets.delete(socket)
    },
    async refreshData() {
      refreshes++
      await writeRefresh()
    },
    async refreshTools() {
      toolRefreshes++
      await write()
    },
    plugin: {
      name: "hamur-dev-virtual",
      setup(build) {
        build.onResolve({ filter: /^#hamur\// }, ({ path: asked, importer }) => {
          const path = hamur.vfs.answer(asked, importer)
          if (!hamur.vfs.has(path))
            throw unknownVirtualModule(
              path,
              hamur.vfs.ids(),
              unlistedGenerator(path, hamur.options.rootDir, modulePackages(hamur.options.modules)),
            )
          const resolved = join(dir, virtualFileName(path, hamur.vfs.loader(path)))
          // Bun keys a module by the path it resolves to and hot-updates it by the real path: under a symlinked tmp dir (macOS /var) an update then reaches no module.
          return { path: realpathSync(resolved) }
        })
      },
    },
  }
}
