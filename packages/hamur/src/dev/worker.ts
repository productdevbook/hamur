import { socketHandlers } from "../server/socket-peers.ts"
import "../server/app-side.ts"
import { AsyncLocalStorage } from "node:async_hooks"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { createHooks } from "../hooks/index.ts"
import { createHookStats } from "./hook-stats.ts"
import { postingExporter } from "./spans.ts"
import type { AppHooks } from "../app/hooks.ts"
import type { RootLogger } from "../log/index.ts"
import { logLine, toWire, type WireLogRecord } from "../log/wire.ts"
import { openInEditorEndpoint, REQUEST_ID_META } from "../runtime/overlay.ts"
import { createAppHandler, type AppHandlerOptions } from "../runtime/handler.ts"
import { createPageProbe } from "../app/client-paths.ts"
import { createLinkCheck } from "../app/link-check.ts"
import { setLinkCheck } from "../app/link.ts"
import { requestStore } from "../server/context.ts"
import { rerouteInput } from "../shared/reroute.ts"
import { bunRedis } from "../presets/bun-pubsub.ts"
import { startCron } from "../presets/bun-cron.ts"
import type { ScheduledTask } from "../server/cron.ts"
import { useLogger } from "../server/event.ts"
import { getRequestId } from "../server/telemetry/request-id.ts"
import { pubsubUrl, startPubsub } from "../server/pubsub.ts"
import { cancelTaskRun, runOnStart, watchEnqueued, watchTaskRuns } from "../server/task.ts"
import { escapeHtml } from "../shared/escape.ts"
import { markEntries, markPrerender } from "../shared/prerender.ts"
import { parse } from "../shared/serialize.ts"
import { slashPath } from "../shared/slash-path.ts"
import { WARMUP_HEADER } from "../shared/warmup.ts"
import type { ServerHooks } from "../server/plugin.ts"
import { addPublisher, type PlatformSocket, type SocketBinding } from "../server/websocket.ts"
import { setRuntimeEnv } from "../server/runtime-env.ts"
import { absentBindings, declaredBindings, startDevBindings, type DevBindingsOptions } from "./bindings.ts"
import { devServerRoutes } from "./server-routes.ts"
import { createDevFixedParams, type DevEntriesRoute } from "./fixed-params.ts"
import { jsonOf } from "./json-of.ts"
import { createTaskRunPoster } from "./task-runs.ts"
import { LOG_BUFFER } from "./logs.ts"
import {
  OVERLAY_HEADER,
  OVERLAY_HOOK_SOURCE,
  mappedStack,
  overlayWorthy,
  serverOverlayInfo,
  withOverlay,
} from "./overlay.ts"
import {
  applyPublicPatches,
  COMPILE_HEADER,
  PUBLIC_PATCH_FILE,
  type RunnerMessage,
  type SocketCommand,
  type WorkerMessage,
  type WorkerRequest,
  type WorkerResponse,
} from "./protocol.ts"

const post = (message: WorkerMessage) => process.send!(message)
/** `ssr-process.ts` gets the generation's entry as its first argument and the folder of the source maps as its second. */
const generationDir = process.argv[2] ? dirname(process.argv[2]) : undefined
const chunkDir = process.argv[3] ?? generationDir

const OVERLAY_LOG_LINES = 50

const LINK = /<link\b[^>]*>/gi
const ATTRIBUTE = /([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

/** The `href` of each `<link rel="stylesheet">` in the dev client tags, once each, in order. */
export function stylesheetHrefs(tags: string): string[] {
  const found = new Set<string>()
  for (const link of tags.match(LINK) ?? []) {
    const attributes: Record<string, string> = {}
    for (const [, name, double, single] of link.matchAll(ATTRIBUTE))
      attributes[name!.toLowerCase()] = (double ?? single)!
    if (attributes.rel?.toLowerCase().split(/\s+/).includes("stylesheet") && attributes.href)
      found.add(attributes.href.replaceAll("&quot;", '"').replaceAll("&amp;", "&"))
  }
  return [...found]
}

const requestIdMeta = (id: string) => `<meta name="${REQUEST_ID_META}" content="${escapeHtml(id)}">`

/** The built-in error page runs no `render:html`, and the overlay over it reads the tag. */
async function withRequestIdMeta(response: Response, id: string): Promise<Response> {
  const html = await response.text()
  const end = html.includes(`<meta name="${REQUEST_ID_META}"`) ? -1 : html.indexOf("</head>")
  const meta = requestIdMeta(id)
  const headers = new Headers(response.headers)
  headers.delete("content-length")
  return new Response(end === -1 ? html : `${html.slice(0, end)}${meta}${html.slice(end)}`, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

/** A generation's schedules start once its plugins are ready and the runner says it serves (after the one before stopped its own), and stop at retire. */
export function devSchedules(
  schedules: readonly ScheduledTask[],
  start: (schedules: readonly ScheduledTask[]) => () => void = startCron,
) {
  let ready = false
  let serving = false
  let retired = false
  let stop: (() => void) | undefined
  const begin = () => {
    if (ready && serving && !retired && !stop && schedules.length) stop = start(schedules)
  }
  return {
    ready() {
      ready = true
      begin()
    },
    serve() {
      serving = true
      begin()
    },
    retire() {
      retired = true
      stop?.()
      stop = undefined
    },
  }
}

/** Runs the app handler inside the dev SSR process; the dev client tags of each request go into `<head>`. `schedules` (with `devServer.tasks`) run once it is ready, until a newer generation serves; `startTasks` (`tasks.runOnStart`) run when the runner says this is its first generation. */
export function listen(
  {
    devBindings,
    devSpans,
    devFetchLog,
    fixedRoutes = [],
    ...options
  }: Omit<AppHandlerOptions, "hooks" | "files" | "devLinkCheck" | "devReads" | "fixedParams"> & {
    devRoot?: string
    devBindings?: DevBindingsOptions
    devSpans?: boolean
    fixedRoutes?: readonly DevEntriesRoute[]
  },
  schedules: readonly ScheduledTask[] = [],
  startTasks: readonly string[] = [],
): void {
  const hookStats = createHookStats()
  const hooks = createHooks<ServerHooks & AppHooks>({ wrap: hookStats.wrap })
  const clientTags = new AsyncLocalStorage<{ tags: string; url: string; compile?: string; error?: unknown }>()
  hooks.hook("render:html", (parts) => {
    const tags = clientTags.getStore()?.tags
    if (tags) parts.head.push(tags)
    const event = requestStore()?.event
    if (event) parts.head.push(requestIdMeta(getRequestId(event)))
  })
  hooks.hook("error", (error) => {
    const store = clientTags.getStore()
    if (store) store.error = error
  })
  const root = options.devRoot && slashPath(options.devRoot).replace(/\/+$/, "")
  const devLinkCheck: AppHandlerOptions["devLinkCheck"] = (table, paths, baseURL, warn) => {
    const pageFile = (): string | undefined => {
      const event = requestStore()?.event
      if (!event) return undefined
      try {
        const file = table.match(event.url.pathname)?.chain.at(-1)?.file
        const shown = file && slashPath(file)
        return shown && root && shown.startsWith(`${root}/`) ? shown.slice(root.length + 1) : shown
      } catch {
        return undefined
      }
    }
    setLinkCheck(
      createLinkCheck({
        baseURL,
        paths,
        matchPage: createPageProbe(table, paths, baseURL),
        rendered: pageFile,
        report: warn,
        reroute: (href) => rerouteInput(new URL(href, requestStore()?.event.url.origin ?? "http://localhost"), baseURL),
      }).check,
    )
  }
  const patchFile = generationDir && join(generationDir, PUBLIC_PATCH_FILE)
  if (patchFile && existsSync(patchFile))
    applyPublicPatches(
      [options.runtimeConfig?.public as Record<string, unknown> | undefined, options.config?.public],
      JSON.parse(readFileSync(patchFile, "utf8")),
    )
  const own = devSpans && !options.server?.tracing
  const tracing = devSpans
    ? {
        ...(own ? { server: { ...options.server, tracing: { propagate: false, otlp: false } as const } } : {}),
        lifetime: "request" as const,
        spanExporters: [postingExporter((spans) => post({ spans }))],
      }
    : {}
  const fixed = createDevFixedParams(
    fixedRoutes,
    options.baseURL ?? "/",
    options.buildAssetsDir ?? "/_hamur/",
    async (ask) => {
      // the warmup mark keeps this request out of the log and the metrics
      const request = new Request("http://localhost/", {
        headers: { accept: "application/json", [WARMUP_HEADER]: "1" },
      })
      return parse(await (await handler.fetch(markEntries(markPrerender(request), ask))).text())
    },
  )
  const fixedAnswer = async (name: string): Promise<Response> => {
    const headers = { "cache-control": "no-store" }
    try {
      return Response.json(await fixed.source(name), { headers })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      useLogger().child({ name: "hamur" }).error(message)
      return new Response("The param sets of the page could not be read; the log has the error.", {
        status: 500,
        headers,
      })
    }
  }
  const handler: ReturnType<typeof createAppHandler> = createAppHandler({
    ...options,
    ...tracing,
    ...(fixedRoutes.length ? { fixedParams: (route: { name: string }) => fixed.source(route.name) } : {}),
    hooks,
    devLinkCheck,
    ...(devFetchLog ? { devFetchLog } : {}),
    devReads(run) {
      const compile = clientTags.getStore()?.compile
      if (compile !== undefined) post({ compile, read: "input" in run ? { ...run, input: jsonOf(run.input) } : run })
    },
    devScripts: [OVERLAY_HOOK_SOURCE],
    asyncContext: () => new AsyncLocalStorage(),
    errorStack: (error) => mappedStack(error, chunkDir, process.cwd()),
    globalCss: () => stylesheetHrefs(clientTags.getStore()?.tags ?? ""),
  })
  const recent: WireLogRecord[] = []
  let logQueue = Promise.resolve()
  // `setServerLogger` holds the handler's root logger. The default sink prints nothing here (the runner sets HAMUR_LOG_FORMAT=false); the runner prints and keeps every record.
  ;(useLogger() as RootLogger).addSink({
    write(record) {
      const wire = toWire(record)
      recent.push(wire)
      if (recent.length > LOG_BUFFER) recent.splice(0, recent.length - LOG_BUFFER)
      const { err } = record
      logQueue = logQueue
        .then(
          async () =>
            void post({
              log: err instanceof Error ? toWire(record, (await serverOverlayInfo(err, chunkDir)).stack) : wire,
            }),
        )
        .catch(() => {})
    },
  })
  const idHeader = (options.server?.requestIdHeader ?? "x-request-id").toLowerCase()
  const events = socketHandlers()
  addPublisher((topic, data, json, value) => events.topics.publish(topic, data, undefined, json, value))
  const pubsub = options.server?.pubsub
  if (pubsub)
    startPubsub({ url: pubsubUrl(pubsub, process.env), channelPrefix: pubsub.channelPrefix, connect: bunRedis })
  const bindings = devBindings
    ? startDevBindings(devBindings)
        .then((proxy) => {
          const absent = absentBindings(declaredBindings(devBindings.configPath, devBindings.environment), proxy.env)
          if (absent.length) post({ absentBindings: absent })
          setRuntimeEnv(() => proxy.env as Record<string, unknown>)
          return proxy
        })
        .catch((error) => {
          useLogger()
            .child({ name: "hamur" })
            .error(error instanceof Error ? error.message : String(error))
          return undefined
        })
    : undefined
  const taskRuns = createTaskRunPoster((runs) => post({ taskRuns: runs }))
  watchTaskRuns(taskRuns.add)
  // The runner ends a generation with SIGTERM: the `close` hook and the bindings proxy dispose run once; a hung one does not hold the exit.
  process.once("SIGTERM", () => {
    const stopped = Promise.allSettled([handler.close(), bindings?.then((proxy) => proxy?.dispose())]).finally(
      taskRuns.flush,
    )
    void Promise.race([stopped, Bun.sleep(3000)]).finally(() => process.exit(0))
  })
  const sockets = new Map<number, PlatformSocket>()
  /** The body of each answer still being relayed, by request id: `pull` reads it once, `cancel` drops it. */
  const bodies = new Map<number, { pull(): Promise<void>; cancel(): void }>()
  /** The requests whose answer is still being made, by id. */
  const waiting = new Map<number, AbortController>()
  const command = (message: SocketCommand) => post(message)

  function relayed(socket: number, data: SocketBinding): PlatformSocket {
    return {
      data,
      send: (payload) => command({ socket, command: "send", data: payload }),
      close: (code, reason) => command({ socket, command: "close", code, reason }),
    }
  }

  async function request(data: WorkerRequest): Promise<void> {
    const gone = new AbortController()
    waiting.set(data.id, gone)
    const proxy = await bindings
    const request = new Request(data.url, {
      method: data.method,
      headers: data.headers,
      body: data.body,
      signal: gone.signal,
    })
    const compile = request.headers.get(COMPILE_HEADER) ?? undefined
    const store: { tags: string; url: string; compile?: string; error?: unknown } = {
      tags: data.clientTags,
      url: data.url,
      compile,
    }
    let upgrade: WorkerResponse["upgrade"]
    const platform = {
      address: data.address,
      ...(proxy ? { env: proxy.env, ctx: proxy.ctx, caches: proxy.caches } : {}),
      upgrade: (binding: unknown, headers: Headers) => {
        sockets.set(data.id, relayed(data.id, binding as SocketBinding))
        upgrade = { socket: data.id, headers: [...headers] }
        return true
      },
    }
    const listed = data.method === "GET" ? fixed.asked(data.url) : undefined
    let response =
      listed === undefined
        ? await clientTags.run(store, () => handler.fetch(request, platform))
        : await fixedAnswer(listed)
    const id = response.headers.get(idHeader)
    let error: WorkerResponse["error"]
    if (store.error !== undefined) {
      const lines = id
        ? recent
            .filter((record) => record.bindings.reqId === id)
            .slice(-OVERLAY_LOG_LINES)
            .map(logLine)
        : []
      response = await withOverlay(
        response,
        store.error,
        chunkDir,
        lines,
        data.build,
        openInEditorEndpoint(options.baseURL ?? "/"),
      )
      if (overlayWorthy(store.error)) {
        const { message, file, line, column, frame } = await serverOverlayInfo(store.error, chunkDir)
        error = { message, ...(file !== undefined ? { file, line, column } : {}), ...(frame ? { frame } : {}) }
      }
    }
    if (id && response.headers.has(OVERLAY_HEADER)) response = await withRequestIdMeta(response, id)
    const message: WorkerResponse = {
      id: data.id,
      status: response.status,
      headers: [...response.headers],
      ...(upgrade ? { upgrade } : {}),
      ...(error ? { error } : {}),
    }
    const body = upgrade || data.method === "HEAD" ? null : response.body
    waiting.delete(data.id)
    if (gone.signal.aborted) {
      sockets.delete(data.id)
      void response.body?.cancel().catch(() => {})
      return
    }
    if (!body) {
      void response.body?.cancel().catch(() => {})
      post({ ...message, body: null })
      return
    }
    const reader = body.getReader()
    bodies.set(data.id, {
      async pull() {
        try {
          const { done, value } = await reader.read()
          if (!done) return void post({ id: data.id, chunk: value })
          bodies.delete(data.id)
          post({ id: data.id, end: true })
        } catch (thrown) {
          bodies.delete(data.id)
          post({ id: data.id, end: true, failed: thrown instanceof Error ? thrown.message : String(thrown) })
        }
      },
      cancel() {
        bodies.delete(data.id)
        gone.abort()
        void reader.cancel().catch(() => {})
      },
    })
    post(message)
  }

  watchEnqueued((enqueued) => post({ enqueued }))
  const scheduler = devSchedules(schedules)
  process.on("message", async (data: RunnerMessage) => {
    if ("stop" in data) return
    if ("pullResponse" in data) return bodies.get(data.pullResponse)?.pull()
    if ("cancelResponse" in data) {
      waiting.get(data.cancelResponse)?.abort()
      return bodies.get(data.cancelResponse)?.cancel()
    }
    if ("cancelTaskRun" in data) {
      const cancelled = cancelTaskRun(data.cancelTaskRun)
      taskRuns.flush()
      return post({ taskRunCancelled: { id: data.cancelTaskRun, cancelled } })
    }
    if ("hooks" in data) return post({ hooks: hookStats.snapshot() })
    if ("serverRoutes" in data)
      return post({
        serverRoutes: await devServerRoutes(
          options.serverRoutes ?? [],
          options.serverMiddleware ?? [],
          options.baseURL ?? "/",
        ),
      })
    if ("runtimeConfig" in data) {
      try {
        return post({
          runtimeConfig: JSON.parse(JSON.stringify(options.runtimeConfig ?? { public: options.config?.public ?? {} })),
        })
      } catch (error) {
        return post({ runtimeConfigError: error instanceof Error ? error.message : String(error) })
      }
    }
    if ("serve" in data) {
      if (data.start) void runOnStart(startTasks).then(() => post({ startDone: true }))
      return scheduler.serve()
    }
    if ("retire" in data) {
      scheduler.retire()
      return post({ retired: true })
    }
    if (!("event" in data)) return request(data)
    const socket = sockets.get(data.socket)
    if (!socket) return
    if (data.event === "open") return events.open(socket)
    if (data.event === "message") return events.message(socket, data.data)
    sockets.delete(data.socket)
    return events.close(socket, data.code, data.reason)
  })
  // A plugin that rejects is reported by every request, as before; one that never settles is reported by the runner.
  void Promise.all([handler.ready(), bindings])
    .then(
      () => scheduler.ready(),
      () => {},
    )
    .then(() => post({ ready: true }))
}
