import { existsSync, writeFileSync } from "node:fs"
import { mkdir, rm } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { authzEntry } from "../build/authz.ts"
import { importsPlugin } from "../build/imports.ts"
import type { HamurContext, Manifest } from "../build/context.ts"
import { foreignIslands } from "../build/islands.ts"
import { storageEntry } from "../build/storage-entry.ts"
import { fromRealPath, realPath, shownFile } from "../build/paths.ts"
import { dropCss } from "../build/server.ts"
import { cssModulesPlugin } from "../build/css-modules.ts"
import { appHeadOption, appRootImport, appRootOption, objectLines, resourceInfo } from "../build/module-parts.ts"
import { entryParents } from "../build/entries.ts"
import { opensByDocument } from "../build/fixed-params.ts"
import { entriesOf } from "../build/page-entries.ts"
import { entryQueryNames } from "../build/page-reads.ts"
import type { DevEntriesRoute } from "./fixed-params.ts"
import {
  graphqlEntry,
  appIdOption,
  mcpImport,
  routeRulesSource,
  runtimeConfigLines,
  serverEntryOptions,
  webManifestOption,
  earlyTapsOption,
} from "../build/modules/server-entry.ts"
import { devAssetUrl, loaderGuard, preprocessorGuard } from "../build/assets.ts"
import { queryGuard } from "../build/query.ts"
import { defines, plugins, runBuild } from "../build/shared.ts"
import { scheduledTaskTable, taskRootId } from "../build/tasks.ts"
import { envEntryImports, envOption } from "../build/env.ts"
import { buildLogger } from "../log/index.ts"
import { wasSet } from "../config/explicit.ts"
import { kitState } from "../kit/context.ts"
import type { HookCount } from "./hook-stats.ts"
import { createSpanRing } from "./spans.ts"
import { createTaskRunHub } from "./task-runs.ts"
import { devEventMessage, devEventNameProblem } from "../shared/dev-channel.ts"
import { passwordEntry } from "../presets/check.ts"
import type { WireLogRecord } from "../log/wire.ts"
import type { ReadRun } from "../runtime/handler/reads.ts"
import { absentBindingsMessage, resolveWrangler, wranglerConfigPath, type DevBindingsOptions } from "./bindings.ts"
import type { PatchSnapshot } from "./public-patches.ts"
import { cpuProfArgs, type CpuProf } from "../cli/cpu-prof.ts"
import { devKeyWarnedFile, inspectorTarget, type DevInspector } from "./runner-protocol.ts"
import {
  COMPILE_HEADER,
  PUBLIC_PATCH_FILE,
  type DevServerRoutes,
  type DevtoolsMessage,
  type RunnerMessage,
  type SocketEvent,
  type WorkerMessage,
  type WorkerRequest,
  type WorkerResponse,
} from "./protocol.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { askToStop } from "./stop.ts"
import { createUnitStore } from "./units.ts"

const ENTRY = "#hamur/dev-server-entry"
const QUIET_CHECK_MS = 100
const LISTEN = join(import.meta.dir, "worker.ts")
const APP_SIDE = join(import.meta.dir, "../server/app-side.ts")
const LOADER = join(import.meta.dir, "ssr-process.ts")
const q = JSON.stringify
const log = () => buildLogger("hamur")
const READY_TIMEOUT_MS = 10_000
/** A generation that crashes this soon after `ready`, before answering anything, is not replaced: it would crash again. */
const CRASH_LOOP_MS = 1_000
/** How long a replaced generation has to finish its requests before it is killed and the next one binds the port. */
const INSPECTOR_HANDOVER_MS = 5_000
/** Longer than the 3 s an SSR process gives its `close` hooks; a process paused at a breakpoint never runs its SIGTERM handler. */
const END_GRACE_MS = 4_000
/** Chunks of a relayed body the runner holds before it stops asking the SSR process for more. */
const BODY_HIGH_WATER_MARK = 4
export const NOT_READY = "The server is not ready after 10 s; a server plugin or a top-level await may never settle"

interface Generation {
  number: number
  outdir: string
  process: Bun.Subprocess
  pending: Map<number, (response: WorkerResponse, body: BodyInit | null) => void>
  /** Bodies that follow their answer, fed by the worker's `{ id, chunk }` messages until its `{ id, end }`; `pulled` settles the pull waiting for one. */
  bodies: Map<number, { controller: ReadableStreamDefaultController<Uint8Array>; pulled?: () => void }>
  /** Relayed WebSockets: they keep a retired generation alive until they close. */
  sockets: Map<number, DevSocket>
  retired: boolean
  /** Resolves `retire` once the generation's schedules stopped. */
  stopped?: () => void
  exited: boolean
  /** `Date.now()` of the `ready` message; 0 before it. */
  readyAt: number
  answered: boolean
  stalled: boolean
  /** Spawned to replace a generation that crashed within 1 s of `ready`. */
  afterQuickCrash: boolean
  /** Runs `tasks.runOnStart`: a hot rebuild retires it but ends it only once they settled. */
  starting: boolean
  /** In-process `enqueue` runs are pending: a hot rebuild retires it but ends it only once they settled. */
  enqueued: boolean
  /** `ssr.hooks()` calls waiting for the worker's `{ hooks }`. */
  hooks: Array<(counts: HookCount[] | undefined) => void>
  /** `ssr.serverRoutes()` calls waiting for the worker's `{ serverRoutes }`. */
  serverRoutes: Array<(routes: DevServerRoutes | undefined) => void>
  /** `ssr.runtimeConfig()` calls waiting for the worker's `{ runtimeConfig }` or `{ runtimeConfigError }`. */
  runtimeConfigs: Array<{ resolve(config: Record<string, unknown> | undefined): void; reject(error: Error): void }>
  /** The devtools edits it started with (`createPublicPatches`). */
  patches: PatchSnapshot
  /** Settles once its process exited and its folder is removed; every path that ends it shares this one teardown. */
  ended?: Promise<void>
}

interface Starting {
  generation: Generation
  ready: Promise<void>
  /** Started with `--inspect-brk`: it is ready only once a debugger lets it run, so no 10 s timeout applies. */
  waitsForDebugger: boolean
}

/** How the runner starts each SSR process. */
export interface SsrProcessOptions {
  inspector?: DevInspector
  /** Called once the `--inspect-brk` process is spawned; later processes start with `--inspect`. */
  onBrkSpawned?: () => void
  cpuProf?: CpuProf
  /** Called with each answer's URL and its render error, `undefined` for one without (`get_errors`). */
  onRender?: (url: string, error: WorkerResponse["error"], compile?: string) => void
  /** Called with each read that ended in the `compile_route` render `compile`. */
  onRead?: (compile: string, run: ReadRun) => void
  /**
   * Keeps a unit store beside each whole build, from which an edit's generation builds only what the edit reaches;
   * `quiet` resolves when its background build may take the thread.
   */
  units?: { quiet: () => Promise<void> }
}

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } })
const toError = (error: unknown) => (error instanceof Error ? error : new Error(String(error)))

/**
 * The work that writes or removes generation folders: `close()` waits for all of it before it removes their parent.
 * A folder that cannot be removed is a debug line, never a rejection: the folder is being torn down anyway.
 */
export function createGenerationWork(
  remove: (dir: string) => Promise<void> = (dir) => rm(dir, { recursive: true, force: true }),
  debug: (line: string) => void = (line) => log().debug(line),
) {
  const pending = new Set<Promise<unknown>>()
  function track<T>(work: Promise<T>): Promise<T> {
    pending.add(work)
    const done = () => void pending.delete(work)
    work.then(done, done)
    return work
  }
  return {
    track,
    remove: (dir: string): Promise<void> =>
      track(
        remove(dir).catch((error) => {
          debug(`Could not remove ${dir}: ${toError(error).message}`)
        }),
      ),
    async settled(): Promise<void> {
      while (pending.size) await Promise.allSettled([...pending])
    },
  }
}

/** What the runner stores on a WebSocket it upgraded for a worker route. */
export interface DevSocketData {
  generation: Generation
  socket: number
}

export interface DevSocket {
  data: DevSocketData
  send(data: string | ArrayBuffer | Uint8Array): unknown
  close(code?: number, reason?: string): void
}

/** Upgrades the request the runner is answering; false when the platform refused. */
export type DevUpgrade = (data: DevSocketData, headers: [string, string][]) => boolean

export interface SsrWorkers {
  /** Files in the last server bundle's graph. */
  inputs: Set<string>
  unitsReady(): boolean
  /** See `UnitStore.lazyRoots`. */
  lazyRoots(files: string[]): Set<string> | undefined
  /**
   * Builds a new generation and swaps it in; the previous one ends after its in-flight requests. False when the
   * generation was not ready after 10 s (it is swapped in when it gets ready) or a newer one replaced it first. With the
   * saved `files`, the generation runs the unit store with the units they reach built again, when the store can serve them.
   */
  rebuild(files?: string[]): Promise<boolean>
  /** The resolved runtime config, public and private, of the generation that serves; `undefined` when none does or it exited first; rejects after `RUNTIME_CONFIG_TIMEOUT_MS` without an answer. */
  runtimeConfig(): Promise<Record<string, unknown> | undefined>
  /** Each server hook's calls and total time in the generation that serves; `undefined` when none does or it exited first. */
  hooks(): Promise<HookCount[] | undefined>
  /** The server middleware names and handler body schemas of the generation that serves; `undefined` when none does or it exited first. */
  serverRoutes(): Promise<DevServerRoutes | undefined>
  /** The version of the devtools edits the serving generation started with; `undefined` when none serves. */
  servingPatchVersion(): number | undefined
  /** Why no generation serves (a failed build, a plugin that threw, a boot crash); `undefined` while one serves. */
  startupError(): Error | undefined
  /** Resolves once a generation serves, as the runner swaps in one that got ready after 10 s; rejects when that one fails. */
  serving(): Promise<void>
  /** `undefined` after the request was upgraded to a WebSocket through `upgrade`. */
  fetch(request: Request, clientTags: string, upgrade?: DevUpgrade, address?: string): Promise<Response | undefined>
  /** `Bun.serve` socket callbacks that relay a WebSocket to the worker that upgraded it. */
  websocket: {
    open(ws: DevSocket): void
    message(ws: DevSocket, message: string | Uint8Array): void
    close(ws: DevSocket, code: number, reason: string): void
  }
  close(): Promise<void>
}

/** The pages with `entries`, which the SSR process runs when a request needs the sets; none when no page has `dynamicParams = false`. */
function fixedRoutesOption(hamur: HamurContext): string[] {
  const found = [...entryParents(hamur.routes, undefined)]
  if (!found.some(([route]) => route.fixedParams)) return []
  const routes = found.map(([route, above]): DevEntriesRoute => ({
    name: route.name,
    path: route.path,
    file: shownFile(hamur.options.rootDir, route.file),
    readNames: entryQueryNames(hamur, route),
    ...(entriesOf(route)?.list ? { list: entriesOf(route)!.list! } : {}),
    ...(route.matchers ? { matchers: route.matchers } : {}),
    ...(route.fixedParams ? { fixed: true } : {}),
    ...(opensByDocument(hamur, route) ? { guarded: true } : {}),
    ...(above ? { above: above.name } : {}),
  }))
  return [`fixedRoutes: ${q(routes)}`]
}

/**
 * What the handler reads of a build's manifest. No client build tells `hamur dev` which pages hold an island of a library folder, so with
 * one in the app `root` counts every fully hydrated page as such: each may render it, and is sent whole.
 */
function manifestOption(hamur: HamurContext): string[] {
  const { importMap } = hamur.options.app
  const mapped = Object.keys(importMap).length > 0
  const foreign = foreignIslands(hamur).length > 0
  if (!mapped && !foreign) return []
  const manifest: Manifest = {
    entry: "",
    css: [],
    routes: {},
    ...(mapped ? { importMap } : {}),
    ...(foreign ? { foreignIslands: ["root"] } : {}),
  }
  return [`manifest: ${q(manifest)}`]
}

function registerEntry(hamur: HamurContext, devBindings: DevBindingsOptions | undefined): void {
  hamur.vfs.set(ENTRY, () => {
    const adapterEntry = Bun.resolveSync(hamur.adapter.serverEntry, hamur.options.rootDir)
    const entry = serverEntryOptions(hamur)
    const graphql = graphqlEntry(hamur)
    return [
      `import ${q(APP_SIDE)};`,
      ...mcpImport(hamur),
      ...envEntryImports(hamur),
      ...storageEntry(hamur, { outsideWorker: true }),
      ...passwordEntry(hamur.options),
      `import routes, { notFound, notFoundHydrate } from "#hamur/routes";`,
      `import layouts from "#hamur/layouts";`,
      `import documents from "#hamur/documents";`,
      ...appRootImport(hamur),
      `import middleware from "#hamur/middleware";`,
      `import plugins from "#hamur/plugins";`,
      `import { app, ssr, site } from "#hamur/config";`,
      ...runtimeConfigLines(),
      `import errorPage, { meta as errorPageMeta } from "#hamur/error-page";`,
      `import "#hamur/transport";`,
      `import "#hamur/params";`,
      `import "#hamur/route-paths";`,
      `import "#hamur/search-codec";`,
      `import "#hamur/reroute";`,
      `import redirects from "#hamur/redirects";`,
      `import serverRoutes from "#hamur/server-routes";`,
      `import serverFunctions from "#hamur/server-handlers";`,
      `import serverMiddleware from "#hamur/server-middleware";`,
      `import serverRoot from "#hamur/server-root";`,
      `import tasks from "#hamur/tasks";`,
      ...authzEntry(hamur),
      `import * as adapter from ${q(adapterEntry)};`,
      `import { listen } from ${q(LISTEN)};`,
      ...entry.imports,
      ...graphql.imports,
      `listen(${objectLines([
        "routes",
        "layouts",
        "documents",
        ...appRootOption(hamur),
        "notFound",
        "notFoundHydrate",
        "notFoundMode: app.notFoundMode",
        "middleware",
        "plugins",
        "adapter",
        "rootId: app.rootId",
        ...appIdOption(hamur),
        "baseURL: app.baseURL",
        "buildAssetsDir: app.buildAssetsDir",
        "pendingWhenIdle: app.asyncData?.pendingWhenIdle",
        "routeAnnouncer: app.routeAnnouncer",
        "link: app.link",
        "keepalive: app.keepalive",
        "trailingSlash: app.trailingSlash",
        ...(hamur.options.app.origin === undefined ? [] : ["origin: app.origin"]),
        "caseSensitive: app.caseSensitive",
        "linkProtocols: app.linkProtocols",
        "teleport: { id: app.teleportId, tag: app.teleportTag, attrs: app.teleportAttrs }",
        "root: { tag: app.rootTag, attrs: app.rootAttrs }",
        "spaLoader: app.spaLoader",
        "scripts: app.scripts",
        ...webManifestOption(hamur),
        ...appHeadOption(hamur),
        "ssr",
        ...(hamur.adapter.stream === false ? ["stream: false"] : []),
        "htmlLimitedBots: app.htmlLimitedBots && new RegExp(app.htmlLimitedBots.source, app.htmlLimitedBots.flags)",
        "streamTimeout: app.streamTimeout",
        "config: { public: runtimeConfig.public }",
        "runtimeConfig",
        "site",
        "siteEnv: runtimeEnv",
        ...envOption(hamur),
        'runtime: { name: "bun" }',
        "errorPage",
        "errorPageMeta",
        "serverRoutes",
        "serverFunctions",
        "serverMiddleware",
        "serverRoot",
        "tasks",
        `taskEndpoint: ${q({ dev: { root: taskRootId(hamur.options.rootDir), scheduledTasks: scheduledTaskTable(hamur).map(({ cron, tasks }) => ({ cron, tasks })) } })}`,
        ...graphql.option,
        ...entry.options,
        `routeRules: ${routeRulesSource(hamur.routeRules)}`,
        "redirects",
        ...fixedRoutesOption(hamur),
        ...manifestOption(hamur),
        "dev: true",
        `devRoot: ${q(hamur.options.rootDir)}`,
        ...(devBindings ? [`devBindings: ${q(devBindings)}`] : []),
        `adapterName: ${q(hamur.adapter.name)}`,
        ...earlyTapsOption(hamur),
        `resourceInfo: ${q(resourceInfo(hamur.options.rootDir))}`,
        ...(recordSpans(hamur) ? ["devSpans: true"] : []),
        `devSlowWarning: ${q(hamur.options.devServer.slowWarning)}`,
        ...(hamur.options.devServer.logFetches
          ? [
              `devFetchLog: ${q({ fullUrl: hamur.options.devServer.logFetches === true ? false : hamur.options.devServer.logFetches.fullUrl })}`,
            ]
          : []),
      ])}${listenArguments(hamur)});`,
      "",
    ].join("\n")
  })
}

/** The SSR process records server spans for the devtools Timeline while `devServer.timing` is on, unless the app set `server.tracing: false` itself. */
function recordSpans(hamur: HamurContext): boolean {
  return (
    hamur.options.devServer.timing &&
    (hamur.options.server.tracing !== false || !wasSet(hamur.options, "server.tracing"))
  )
}

/** On the cloudflare preset with `cloudflare.devBindings` on, the app's own `wrangler`; without one, a single log line and dev goes on. */
function devBindingsOptions(hamur: HamurContext): DevBindingsOptions | undefined {
  const { options } = hamur
  if (options.preset !== "cloudflare" || options.cloudflare.devBindings === false) return undefined
  const wrangler = resolveWrangler(options.rootDir)
  if (!wrangler) {
    log().warn(diagnostic("HAMUR_W1229", diagnostic("HAMUR_W1229", {})))
    return undefined
  }
  return { wrangler, configPath: wranglerConfigPath(options.rootDir), environment: options.cloudflare.env }
}

/** `listen`'s schedules (with `devServer.tasks`) and `tasks.runOnStart`; a trailing empty one is left out. */
function listenArguments(hamur: HamurContext): string {
  const schedules = hamur.options.devServer.tasks ? scheduledTaskTable(hamur) : []
  const { runOnStart } = hamur.options.tasks
  if (runOnStart.length) return `, ${q(schedules)}, ${q(runOnStart)}`
  return hamur.options.devServer.tasks ? `, ${q(schedules)}` : ""
}

/** The worker's log lines go to the runner, which prints them; `--debug` lowers the server's level. */
const workerEnv = (hamur: HamurContext): Record<string, string | undefined> => ({
  ...process.env,
  HAMUR_LOG_FORMAT: "false",
  ...(hamur.debug ? { HAMUR_LOG_LEVEL: "debug" } : {}),
})

export const RUNTIME_CONFIG_TIMEOUT_MS = 5_000

/** One generation's dev SSR build of the entry `createSsrWorkers` registers. */
/** The devtools socket message of a `DevtoolsMessage`; none from a retired generation, which a newer one has replaced, nor for a bad event name or data that is not JSON. */
export function devtoolsPush(message: DevtoolsMessage, retired: boolean): string | undefined {
  if (retired) return undefined
  const { event, data } = message.devtools
  if (typeof event !== "string" || devEventNameProblem(event) !== undefined) return undefined
  const encoded = devEventMessage(event, data)
  return "text" in encoded ? encoded.text : undefined
}

/** With `styles` the config of the build that lists the pages' stylesheets, whose style marks those plugins load. */
export function ssrBuildConfig(
  hamur: HamurContext,
  outdir: string,
  first: Bun.BunPlugin[],
  assetUrl: (file: string) => Promise<string>,
  styles?: Bun.BunPlugin[],
): Bun.BuildConfig {
  const config: Bun.BuildConfig = {
    entrypoints: [ENTRY],
    root: hamur.options.rootDir,
    outdir,
    target: "bun",
    format: "esm",
    splitting: true,
    // Flat chunks: Bun 1.4.3 writes a chunk map's `sources` relative to the outdir but resolves them from the chunk's folder.
    naming: { entry: "index.mjs", chunk: "[name]-[hash].mjs", asset: "assets/[name]-[hash].[ext]" },
    sourcemap: "linked",
    define: defines(hamur, "server"),
    plugins: [
      ...first,
      ...(styles ?? [cssModulesPlugin(hamur, "server"), dropCss]),
      ...plugins(hamur, "server", assetUrl, styles !== undefined),
      importsPlugin(hamur.options.rootDir),
      preprocessorGuard(),
      loaderGuard(hamur),
      queryGuard(hamur),
    ],
    external: hamur.options.build.external,
    metafile: true,
    ...(hamur.options.build.conditions.server?.length ? { conditions: hamur.options.build.conditions.server } : {}),
  }
  if (hamur.adapter.jsx) config.jsx = hamur.adapter.jsx
  return config
}

export function createSsrWorkers(
  hamur: HamurContext,
  devDir: string,
  first: Bun.BunPlugin[] = [],
  onLog: (record: WireLogRecord) => void = () => {},
  buildWarnings: () => readonly string[] = () => [],
  assetUrl: (file: string) => Promise<string> = async (file) => devAssetUrl(hamur, file),
  publicPatches: () => PatchSnapshot = () => ({ version: 0, entries: [] }),
  processOptions: SsrProcessOptions = {},
): SsrWorkers {
  registerEntry(hamur, devBindingsOptions(hamur))
  kitState(hamur).devSpans ??= createSpanRing()
  const taskRuns = createTaskRunHub<Generation>({
    send: (generation, id) => generation.process.send({ cancelTaskRun: id } satisfies RunnerMessage),
    alive: (generation) => !generation.exited,
    push(runs) {
      const message = devEventMessage("devtools:task", { runs })
      if ("text" in message) kitState(hamur).devChannel.broadcast?.(message.text, "devtools")
    },
  })
  kitState(hamur).devTaskRuns = taskRuns
  // Bun writes map `sources` relative to the outdir as given and resolves them from the chunk's real path; the two must agree.
  const serverDir = join(realPath(devDir), "server")
  let count = 0
  let nextId = 0
  let current: Generation | undefined
  let failure: Error | undefined
  /** The newest generation spawned and not ready yet. */
  let waiting: Generation | undefined
  /** Settles when the newest `rebuild` serves, fails or reports its generation as not ready. */
  let inflight: Promise<void> | undefined
  /** The first generation that serves runs `tasks.runOnStart`; a hot rebuild does not. */
  let started = false
  let absentLogged = false
  const servingWaiters: Array<{ resolve: () => void; reject: (error: Error) => void }> = []
  const inputs = new Set<string>()
  const appPath = fromRealPath([hamur.options.rootDir, ...hamur.options.layers.map((layer) => layer.rootDir)])
  /** Server builds running: the unit store's background build waits for none. */
  let building = 0
  const unitsOption = processOptions.units
  const units = unitsOption
    ? createUnitStore(
        hamur,
        join(serverDir, "units"),
        ENTRY,
        () => ssrBuildConfig(hamur, serverDir, first, assetUrl),
        appPath,
        async () => {
          for (;;) {
            await unitsOption.quiet()
            if (!building) return
            await Bun.sleep(QUIET_CHECK_MS)
          }
        },
      )
    : undefined
  const live = new Set<Generation>()
  /** Settles when the last process started under the inspector is spawned: two processes cannot hold its port. */
  let handover: Promise<void> = Promise.resolve()
  /** The newest generation that asked for the inspector turn; an older one that gets the turn after it is dropped. */
  let latestTurn = 0
  let brkSpawned = false
  let closed = false
  const work = createGenerationWork()
  const { inspector } = processOptions
  const profile = cpuProfArgs(processOptions.cpuProf)

  const idle = (generation: Generation) =>
    generation.pending.size === 0 &&
    generation.bodies.size === 0 &&
    generation.sockets.size === 0 &&
    !generation.starting &&
    !generation.enqueued

  function end(generation: Generation): Promise<void> {
    generation.retired = true
    return dispose(generation)
  }

  /** Kills the process of `generation`, waits for it to exit, then removes its folder; a second call shares the first. */
  function dispose(generation: Generation): Promise<void> {
    return (generation.ended ??= work.track(
      (async () => {
        for (const socket of generation.sockets.values()) socket.close(1012, "Server restarting")
        generation.sockets.clear()
        live.delete(generation)
        askToStop(generation.process)
        const exited = await Promise.race([
          generation.process.exited.then(() => true),
          Bun.sleep(END_GRACE_MS).then(() => false),
        ])
        if (!exited) {
          generation.process.kill("SIGKILL")
          await generation.process.exited
        }
        await work.remove(generation.outdir)
      })(),
    ))
  }

  /** Stops serving from `generation`, lets it finish its requests for at most 5 s, then ends it. */
  async function release(generation: Generation): Promise<void> {
    if (current === generation) current = undefined
    if (generation.readyAt && !generation.exited) {
      const deadline = Bun.sleep(INSPECTOR_HANDOVER_MS).then(() => false)
      await Promise.race([retire(generation), deadline])
      if (idle(generation)) void end(generation)
      if (!(await Promise.race([generation.process.exited.then(() => true), deadline])))
        generation.process.kill("SIGKILL")
    }
    await end(generation)
  }

  /** Waits for the previous holder of the inspector port; the returned function lets the next one in. */
  function inspectorTurn(): Promise<() => void> {
    let next!: () => void
    const previous = handover
    handover = new Promise<void>((done) => (next = done))
    return previous.then(() => next)
  }

  /** `undefined` when the generation is dropped before its process starts: `close()` ran, or a newer one took or wants the inspector port. */
  async function spawn(afterQuickCrash = false, files?: string[]): Promise<Starting | undefined> {
    const number = ++count
    const outdir = join(serverDir, String(number))
    const entryFile = join(outdir, "index.mjs")
    /** Where the process's source maps are: a unit generation's are in its copy of the store. */
    let mapDir = outdir
    let whole = false
    building++
    try {
      const store = files && (await units?.patch(files, outdir))
      if (store) {
        await mkdir(outdir, { recursive: true })
        await Bun.write(entryFile, `import ${q(store)}\n`)
        mapDir = dirname(store)
      } else {
        whole = true
        const output = await runBuild(ssrBuildConfig(hamur, outdir, first, assetUrl), "server", hamur)
        const graph = output.metafile?.inputs ?? {}
        inputs.clear()
        for (const file of Object.keys(graph)) inputs.add(appPath(resolve(file)))
        units?.adopt(graph)
      }
    } catch (error) {
      if (whole) units?.drop()
      await work.remove(outdir)
      try {
        await hamur.hooks.callHook("build:error", error)
      } catch (hookError) {
        buildLogger("hamur").error(
          `build:error hook failed: ${hookError instanceof Error ? hookError.message : String(hookError)}`,
        )
      }
      throw error
    } finally {
      building--
    }

    const patches = publicPatches()
    if (patches.entries.length) await Bun.write(join(outdir, PUBLIC_PATCH_FILE), JSON.stringify(patches.entries))

    let onMessage!: (data: WorkerMessage) => void
    let onExit!: (code: number | null) => void
    if (inspector) latestTurn = Math.max(latestTurn, number)
    const unlock = inspector ? await inspectorTurn() : undefined
    const dropped = () => closed || latestTurn > number
    const brk = inspector?.brk === true && !brkSpawned
    const inspect = inspector ? [(brk ? "--inspect-brk=" : "--inspect=") + inspectorTarget(inspector)] : []
    let child: Bun.Subprocess | undefined
    try {
      if (inspector && !dropped()) for (const previous of [...live]) await release(previous)
      // A process, not a Worker: the cwd is per process and the runner's stays where Bun's dev bundler needs it, while server code sees rootDir.
      if (!dropped())
        child = Bun.spawn(
          [
            process.execPath,
            ...profile,
            ...inspect,
            `--config=${join(devDir, "bunfig.toml")}`,
            LOADER,
            entryFile,
            mapDir,
          ],
          {
            cwd: hamur.options.rootDir,
            env: workerEnv(hamur),
            stdio: ["ignore", "inherit", "inherit"],
            ipc: (message: WorkerMessage) => onMessage(message),
            // Bun can call this inside Bun.spawn when the process dies at once, before `generation` exists.
            onExit: (_proc, code) =>
              queueMicrotask(() => {
                generation.exited = true
                for (const waiter of generation.runtimeConfigs.splice(0)) waiter.resolve(undefined)
                for (const done of generation.serverRoutes.splice(0)) done(undefined)
                for (const done of generation.hooks.splice(0)) done(undefined)
                generation.stopped?.()
                taskRuns.ended(generation)
                onExit(code)
              }),
          },
        )
    } catch (error) {
      unlock?.()
      await work.remove(outdir)
      throw error
    }
    if (!child) {
      unlock?.()
      await work.remove(outdir)
      return undefined
    }
    if (brk) {
      brkSpawned = true
      processOptions.onBrkSpawned?.()
    }
    const generation: Generation = {
      number,
      outdir,
      process: child,
      pending: new Map(),
      bodies: new Map(),
      sockets: new Map(),
      retired: false,
      exited: false,
      readyAt: 0,
      answered: false,
      stalled: false,
      afterQuickCrash,
      starting: false,
      enqueued: false,
      runtimeConfigs: [],
      serverRoutes: [],
      hooks: [],
      patches,
    }
    live.add(generation)
    unlock?.()
    const started = new Promise<void>((ready, fail) => {
      onExit = (code) => fail(new Error(`The server process exited with code ${code} before it was ready`))
      onMessage = (data) => {
        if ("chunk" in data) {
          const body = generation.bodies.get(data.id)
          if (!body) return
          body.controller.enqueue(data.chunk)
          body.pulled?.()
          return
        }
        if ("end" in data) {
          const body = generation.bodies.get(data.id)
          if (!body) return
          generation.bodies.delete(data.id)
          if (data.failed === undefined) body.controller.close()
          else body.controller.error(new Error(data.failed))
          body.pulled?.()
          if (generation.retired && idle(generation)) void end(generation)
          return
        }
        if ("log" in data) {
          // each SSR process warns at its first seal; this `hamur dev` prints it once
          if (data.log.msg === diagnostic("HAMUR_W2008", diagnostic("HAMUR_W2008", {}))) {
            if (existsSync(devKeyWarnedFile(devDir))) return
            writeFileSync(devKeyWarnedFile(devDir), "")
          }
          return onLog(data.log)
        }
        if ("devtools" in data) {
          const text = devtoolsPush(data, generation.retired)
          if (text !== undefined) kitState(hamur).devChannel.broadcast?.(text, "devtools")
          return
        }
        if ("absentBindings" in data) {
          if (!absentLogged) log().warn(diagnostic("HAMUR_W1230", absentBindingsMessage(data.absentBindings)))
          absentLogged = true
          return
        }
        if ("serverRoutes" in data) {
          for (const done of generation.serverRoutes.splice(0)) done(data.serverRoutes)
          return
        }
        if ("taskRuns" in data) return taskRuns.accept(generation, data.taskRuns)
        if ("taskRunCancelled" in data)
          return taskRuns.answer(data.taskRunCancelled.id, data.taskRunCancelled.cancelled)
        if ("spans" in data) return kitState(hamur).devSpans?.add(data.spans)
        if ("read" in data) return processOptions.onRead?.(data.compile, data.read)
        if ("hooks" in data) {
          for (const done of generation.hooks.splice(0)) done(data.hooks)
          return
        }
        if ("runtimeConfig" in data) {
          for (const waiter of generation.runtimeConfigs.splice(0)) waiter.resolve(data.runtimeConfig)
          return
        }
        if ("runtimeConfigError" in data) {
          for (const waiter of generation.runtimeConfigs.splice(0))
            waiter.reject(new Error(`The server process could not send its runtime config: ${data.runtimeConfigError}`))
          return
        }
        if ("ready" in data) return ready()
        if ("retired" in data) return generation.stopped?.()
        if ("enqueued" in data) {
          generation.enqueued = data.enqueued
          if (generation.retired && idle(generation)) void end(generation)
          return
        }
        if ("startDone" in data) {
          generation.starting = false
          if (generation.retired && idle(generation)) void end(generation)
          return
        }
        if ("failed" in data) return fail(Object.assign(new Error(data.failed.message), { stack: data.failed.stack }))
        if ("command" in data) {
          const socket = generation.sockets.get(data.socket)
          if (data.command === "send") socket?.send(data.data)
          else socket?.close(data.code, data.reason)
          return
        }
        const resolveResponse = generation.pending.get(data.id)
        if (!resolveResponse) return
        generation.answered = true
        generation.pending.delete(data.id)
        resolveResponse(data, data.body === undefined ? followingBody(generation, data.id) : data.body)
        if (generation.retired && idle(generation)) void end(generation)
      }
    })
    const ready = started.then(
      () => {
        generation.readyAt = Date.now()
        onExit = (code) => crashed(generation, code)
      },
      async (error) => {
        await dispose(generation)
        throw error
      },
    )
    return { generation, ready, waitsForDebugger: brk }
  }

  function crashed(generation: Generation, code: number | null): void {
    const message = `The server process exited with code ${code}`
    for (const [id, done] of generation.pending)
      done({ id, status: 500, headers: [["content-type", "text/plain; charset=utf-8"]] }, message)
    generation.pending.clear()
    for (const body of generation.bodies.values()) {
      body.controller.error(new Error(message))
      body.pulled?.()
    }
    generation.bodies.clear()
    const { retired } = generation
    void end(generation)
    if (retired) return
    if (generation !== current) return void log().error(message)
    current = undefined
    const quick = Date.now() - generation.readyAt < CRASH_LOOP_MS
    // A request answered just before the crash may have caused it, unless the generation before also crashed this fast: a page polling during a boot crash answers one every time.
    if (quick && (!generation.answered || generation.afterQuickCrash)) {
      failure = new Error(`${message}; save a file to restart it`)
      log().error(failure.message)
      return
    }
    log().error(`${message}; restarting it`)
    rebuild(quick).catch((error) => buildLogger().error(toError(error).message))
  }

  /** The body of answer `id`, read from the worker one chunk per pull; a client that goes away cancels it in the worker. */
  function followingBody(generation: Generation, id: number): ReadableStream<Uint8Array> {
    return new ReadableStream<Uint8Array>(
      {
        start(controller) {
          generation.bodies.set(id, { controller })
        },
        pull() {
          const body = generation.bodies.get(id)
          if (!body || generation.exited) return
          return new Promise<void>((pulled) => {
            body.pulled = () => {
              body.pulled = undefined
              pulled()
            }
            generation.process.send({ pullResponse: id } satisfies RunnerMessage)
          })
        },
        cancel: () => leaveBody(generation, id),
      },
      { highWaterMark: BODY_HIGH_WATER_MARK },
    )
  }

  /** Drops the body of answer `id` for a client that went away and cancels it in the worker. */
  function leaveBody(generation: Generation, id: number): void {
    const body = generation.bodies.get(id)
    if (!body) return
    generation.bodies.delete(id)
    body.pulled?.()
    if (!generation.exited) generation.process.send({ cancelResponse: id } satisfies RunnerMessage)
    if (generation.retired && idle(generation)) void end(generation)
  }

  /** Marks `generation` retired and resolves once its schedules stopped (its `{ retired: true }`) or it exited. */
  function retire(generation: Generation): Promise<void> {
    generation.retired = true
    if (generation.exited) return Promise.resolve()
    const stopped = new Promise<void>((resolve) => (generation.stopped = resolve))
    generation.process.send({ retire: true } satisfies RunnerMessage)
    return stopped
  }

  /**
   * Serves `next` unless a newer generation already does; generations older than it that are still starting are dropped. One that
   * started with an edit rolled back since is built again without it: a save during the edit may have asked for it.
   */
  async function swap(next: Generation): Promise<boolean> {
    if (next.retired || (current && current.number > next.number)) {
      await end(next)
      return false
    }
    if (next.patches.rolledBack) {
      await end(next)
      return rebuild()
    }
    const previous = current
    current = next
    failure = undefined
    for (const waiter of servingWaiters.splice(0)) waiter.resolve()
    if (waiting && waiting.number <= next.number) waiting = undefined
    for (const generation of live) if (!generation.readyAt && generation.number < next.number) void end(generation)
    const stopped = previous ? retire(previous) : Promise.resolve()
    void stopped.then(() => {
      if (current !== next || next.exited) return
      next.process.send({ serve: true, ...(started ? {} : { start: true as const }) } satisfies RunnerMessage)
      if (!started) next.starting = true
      started = true
    })
    if (previous && idle(previous)) await end(previous)
    return true
  }

  async function settle({ generation, ready, waitsForDebugger }: Starting): Promise<boolean> {
    waiting = generation
    let timer: ReturnType<typeof setTimeout> | undefined
    const stall = new Promise<"stalled">((done) => {
      if (!waitsForDebugger) timer = setTimeout(done, READY_TIMEOUT_MS, "stalled")
    })
    let outcome: "ready" | "stalled"
    try {
      outcome = await Promise.race([ready.then(() => "ready" as const), stall])
    } catch (error) {
      if (generation.retired) return false
      if (waiting === generation) waiting = undefined
      failure = toError(error)
      throw failure
    } finally {
      clearTimeout(timer)
    }
    if (outcome === "ready") return swap(generation)
    generation.stalled = true
    log().error(NOT_READY)
    ready.then(
      () => swap(generation).catch((error) => buildLogger().error(toError(error).message)),
      (error) => {
        if (generation.retired) return
        if (waiting === generation) waiting = undefined
        failure = toError(error)
        log().error(failure.message)
        for (const waiter of servingWaiters.splice(0)) waiter.reject(failure)
      },
    )
    return false
  }

  async function rebuild(afterQuickCrash = false, files?: string[]): Promise<boolean> {
    const attempt = work.track(spawn(afterQuickCrash, files)).then(
      (starting) => (starting ? settle(starting) : false),
      (error) => {
        failure = toError(error)
        throw failure
      },
    )
    inflight = attempt.then(
      () => {},
      () => {},
    )
    return attempt
  }

  function post(generation: Generation, event: SocketEvent): void {
    if (!generation.exited) generation.process.send(event)
  }

  return {
    inputs,
    unitsReady: () => units?.ready() ?? false,
    lazyRoots: (files) => units?.lazyRoots(files),
    rebuild: (files) => rebuild(false, files),
    hooks() {
      const generation = current
      if (!generation || generation.exited) return Promise.resolve(undefined)
      return new Promise((done) => {
        generation.hooks.push(done)
        generation.process.send({ hooks: true } satisfies RunnerMessage)
      })
    },
    serverRoutes() {
      const generation = current
      if (!generation || generation.exited) return Promise.resolve(undefined)
      return new Promise((done) => {
        generation.serverRoutes.push(done)
        generation.process.send({ serverRoutes: true } satisfies RunnerMessage)
      })
    },
    runtimeConfig() {
      const generation = current
      if (!generation || generation.exited) return Promise.resolve(undefined)
      return new Promise((resolve, reject) => {
        const waiter = {
          resolve(config: Record<string, unknown> | undefined) {
            clearTimeout(timer)
            resolve(config)
          },
          reject(error: Error) {
            clearTimeout(timer)
            reject(error)
          },
        }
        const timer = setTimeout(() => {
          const index = generation.runtimeConfigs.indexOf(waiter)
          if (index !== -1) generation.runtimeConfigs.splice(index, 1)
          reject(
            new Error(
              `The server process did not send its runtime config within ${RUNTIME_CONFIG_TIMEOUT_MS / 1000} s`,
            ),
          )
        }, RUNTIME_CONFIG_TIMEOUT_MS)
        generation.runtimeConfigs.push(waiter)
        generation.process.send({ runtimeConfig: true } satisfies RunnerMessage)
      })
    },
    servingPatchVersion: () => current?.patches.version,
    startupError: () => (current ? undefined : failure),
    serving: () =>
      current ? Promise.resolve() : new Promise<void>((resolve, reject) => servingWaiters.push({ resolve, reject })),
    async fetch(request, clientTags, upgrade, address) {
      const body = request.body ? await request.arrayBuffer() : null
      if (!current) await inflight
      const generation = current
      if (!generation) {
        if (waiting?.stalled) return text(NOT_READY, 503)
        return text(failure ? failure.message : "The server build is not ready", 500)
      }
      const id = ++nextId
      if (generation.exited) return text("The server process exited", 500)
      const message: WorkerRequest = {
        id,
        url: request.url,
        method: request.method,
        headers: [...request.headers],
        body,
        clientTags,
        build: [...buildWarnings()],
        ...(address === undefined ? {} : { address }),
      }
      const answered = await new Promise<[WorkerResponse, BodyInit | null] | undefined>((done) => {
        const leave = () => {
          if (!generation.pending.delete(id)) return
          if (!generation.exited) generation.process.send({ cancelResponse: id } satisfies RunnerMessage)
          if (generation.retired && idle(generation)) void end(generation)
          done(undefined)
        }
        generation.pending.set(id, (...args) => {
          request.signal.removeEventListener("abort", leave)
          done(args)
        })
        generation.process.send(message)
        if (request.signal.aborted) leave()
        else request.signal.addEventListener("abort", leave, { once: true })
      })
      // nobody is left to read it
      if (!answered) return text("The client went away", 499)
      const [response, answer] = answered
      if (response.upgrade) {
        const { socket, headers } = response.upgrade
        if (upgrade?.({ generation, socket }, headers)) return undefined
        post(generation, { socket, event: "close", code: 1006, reason: "" })
        return new Response("WebSocket upgrade failed", { status: 400 })
      }
      if (answer instanceof ReadableStream) {
        const leave = () => leaveBody(generation, id)
        if (request.signal.aborted) leave()
        else request.signal.addEventListener("abort", leave, { once: true })
      }
      processOptions.onRender?.(request.url, response.error, request.headers.get(COMPILE_HEADER) ?? undefined)
      return new Response(request.method === "HEAD" ? null : answer, {
        status: response.status,
        headers: response.headers,
      })
    },
    websocket: {
      open(ws) {
        ws.data.generation.sockets.set(ws.data.socket, ws)
        post(ws.data.generation, { socket: ws.data.socket, event: "open" })
      },
      message(ws, message) {
        const data = typeof message === "string" ? message : new Uint8Array(message)
        post(ws.data.generation, { socket: ws.data.socket, event: "message", data })
      },
      close(ws, code, reason) {
        const { generation, socket } = ws.data
        if (!generation.sockets.delete(socket)) return
        post(generation, { socket, event: "close", code, reason })
        if (generation.retired && idle(generation)) void end(generation)
      },
    },
    async close() {
      closed = true
      if (units) void work.track(units.close())
      for (const generation of [...live]) void end(generation)
      await work.settled()
      current = undefined
      await rm(serverDir, { recursive: true, force: true })
    },
  }
}
