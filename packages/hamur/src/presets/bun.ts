import type { CompressOptions, PubsubConfig } from "../config/types.ts"
import { withPreviewHosts } from "../dev/hosts.ts"
import { cronMatches, nextRun, parseCron, type ScheduledTask } from "../server/cron.ts"
import type { RenderedPage, RenderPageOptions } from "../runtime/handler.ts"
import { useLogger, type HamurEvent, type Upgrade } from "../server/event.ts"
import { pubsubUrl, startPubsub, type PubsubConnect } from "../server/pubsub.ts"
import { runScheduled } from "../server/task.ts"
import {
  addPublisher,
  hasJsonSubscriber,
  MAX_BACKPRESSURE,
  socketHandlers,
  type SocketBinding,
  type WebSocketOptions,
} from "../server/websocket.ts"
import { noting, serveError } from "./bun-error.ts"
import { drainOnSignal, isMain, SHUTDOWN_TIMEOUT } from "./drain.ts"
import { compressing } from "./encode.ts"
import {
  claimUnixSocket,
  listenUrl,
  resolveHttps,
  resolveProtocols,
  unixSocketPath,
  type EntryExports,
  type ListenConfig,
  type Protocols,
} from "./listen.ts"
import { staticRoutes, type StaticRoutesOption } from "./static-routes.ts"

export interface AppHandler {
  fetch(
    request: Request,
    platform?: {
      upgrade?: Upgrade
      waitUntil?: (promise: Promise<unknown>) => void
      env?: unknown
      ctx?: HamurEvent["runtime"]["ctx"]
      caches?: HamurEvent["runtime"]["caches"]
      address?: string
      afterSend?: (end: () => void) => void
      disableTimeout?: () => void
      earlyHints?: (link: string[]) => void
      fallthrough?: boolean
    },
  ): Promise<Response>
  close?(): Promise<void>
  /** Writes the log lines still buffered; a serverless function calls it before it returns. */
  flush?(): Promise<void>
}

/** The app handler the bun and node entries' named exports run. */
export interface EntryHandler extends AppHandler {
  renderPage(request: Request, options?: RenderPageOptions): Promise<RenderedPage>
}

/** What a preset entry receives from the server entry. */
export interface EntryOptions extends ListenConfig {
  maxBodySize: number
  /** `server.maxRequestBodySize`, given to `Bun.serve`; Bun answers 413 above it. */
  maxRequestBodySize?: number
  /** `server.compress`: compresses dynamic answers; `false` or unset leaves them alone. */
  compress?: false | CompressOptions
  /** The schedules, started after the server listens and stopped at drain. */
  scheduledTasks?: ScheduledTask[]
  /** `server.pubsub`, started before the server listens and closed at drain. */
  pubsub?: PubsubConfig
  /** The checked `websocket` options of the socket routes, read at start for Bun's per-server settings. */
  sockets?: readonly WebSocketOptions[]
  /** The hashed build assets the entry registers as `Bun.serve` `routes`; set on `bun`, which `bun-compile` leaves to the handler. */
  staticRoutes?: StaticRoutesOption
  /** `server.http2`: also serve HTTP/2 on the port; `HAMUR_HTTP2` wins. Experimental in Bun. */
  http2?: boolean
  /** `server.http3`: also listen for HTTP/3 on the same port number over UDP, which needs TLS; `HAMUR_HTTP3` wins. Experimental in Bun. */
  http3?: boolean
}

/** Bun's per-server socket settings. */
export interface SocketSettings {
  backpressureLimit: number
  perMessageDeflate: boolean
}

/** The largest `maxBackpressure` of the socket routes, and `perMessageDeflate` when one sets `compress`. */
export function bunSocketSettings(routes: readonly WebSocketOptions[]): SocketSettings {
  return {
    backpressureLimit: routes.length
      ? Math.max(...routes.map((route) => route.maxBackpressure ?? MAX_BACKPRESSURE))
      : MAX_BACKPRESSURE,
    perMessageDeflate: routes.some((route) => route.compress === true),
  }
}

/** The `server.pubsub` client is Bun's `RedisClient`; Hamur reconnects it with its own backoff, and a command sent while it is down is not queued. */
export const bunRedis: PubsubConnect = (url, closed) => {
  const client = new Bun.RedisClient(url, { autoReconnect: false, enableOfflineQueue: false })
  client.onclose = (error) => closed(error)
  return client
}

/** The bun preset entry: run as `bun .output/server/index.mjs` it serves on `PORT` and `HOST` and drains on `SIGTERM`/`SIGINT`; an `import` starts nothing. */
export default function serve(handler: AppHandler, options: EntryOptions) {
  return serveBun(handler, options, isMain())
}

/** `serve` with the start decided by the caller: the `bun-compile` entry starts whenever it runs as the executable. */
export function serveBun(handler: AppHandler, options: EntryOptions, main: boolean) {
  const env = globalThis.process?.env ?? {}
  const served = bunServe(withPreviewHosts(options.compress ? compressing(handler, options.compress) : handler, env), {
    maxPayloadLength: options.maxBodySize,
    ...bunSocketSettings(options.sockets ?? []),
  })
  const config = {
    port: Number(env.PORT) || 3000,
    ...(options.maxRequestBodySize !== undefined ? { maxRequestBodySize: options.maxRequestBodySize } : {}),
    ...(env.HOST ? { hostname: env.HOST } : {}),
    ...served,
  }
  if (!main) return config
  let tls: ReturnType<typeof resolveHttps>
  let unix: string | undefined
  let protocols: Protocols
  try {
    tls = resolveHttps(env, options.https)
    unix = unixSocketPath(env, options.unix)
    protocols = resolveProtocols(env, options, { tls, unix })
  } catch (error) {
    failStart(error)
  }
  const pubsub =
    options.pubsub &&
    startPubsub({ url: pubsubUrl(options.pubsub, env), channelPrefix: options.pubsub.channelPrefix, connect: bunRedis })
  const start = () => {
    const { port, hostname, ...rest } = config
    const routes = options.staticRoutes ? staticRoutes(options.staticRoutes, served.fetch, options.compress) : {}
    let server: Bun.Server<SocketBinding>
    try {
      server = bind({
        ...(unix ? { ...rest, unix } : config),
        ...(Object.keys(routes).length ? { routes } : {}),
        ...(tls ? { tls } : {}),
        ...protocolOptions(protocols),
        development: false,
      } as Bun.Serve.Options<SocketBinding>)
    } catch (error) {
      useLogger()
        .child({ name: "hamur" })
        .error(error instanceof PortInUseError ? error.message : error)
      process.exit(1)
    }
    const stopCron = startCron(options.scheduledTasks ?? [])
    drainOnSignal(
      {
        stop: () => (stopCron(), unpublishServer(server), server.stop()),
        closeAll: () => (unpublishServer(server), pubsub?.close(), server.stop(true)),
      },
      handler,
    )
    return server
  }
  if (!unix) return start()
  // Bun serves a default export that has `fetch`; this one has none, because the server starts once the stale socket is cleared.
  claimUnixSocket(unix).then(start, (error) => {
    useLogger().child({ name: "hamur" }).error(error)
    process.exit(1)
  })
  return {}
}

/**
 * The named exports of the bun and `bun-compile` entries. `fetch` is the handler `Bun.serve` runs, given the host's server for
 * the client address, upgrades, `publish` and the SSE timeout; `listen` serves it
 * on `PORT`/`HOST` or the given ones without a signal handler, schedules or pub/sub, since the host owns the process.
 */
export function entryExports(
  handler: EntryHandler,
  options: EntryOptions,
): Omit<EntryExports, "fetch"> & {
  fetch(request: Request, server?: Bun.Server<SocketBinding>): Promise<Response | undefined>
} {
  const env = globalThis.process?.env ?? {}
  const served = bunServe(withPreviewHosts(options.compress ? compressing(handler, options.compress) : handler, env), {
    maxPayloadLength: options.maxBodySize,
    ...bunSocketSettings(options.sockets ?? []),
  })
  return {
    fetch: (request, server) => served.fetch(request, server),
    async listen({ port, host } = {}) {
      const tls = resolveHttps(env, options.https)
      const protocols = resolveProtocols(env, options, { tls, unix: undefined })
      const hostname = host ?? (env.HOST || undefined)
      const routes = options.staticRoutes ? staticRoutes(options.staticRoutes, served.fetch, options.compress) : {}
      const server = bind({
        port: port ?? (Number(env.PORT) || 3000),
        ...(hostname ? { hostname } : {}),
        ...(options.maxRequestBodySize !== undefined ? { maxRequestBodySize: options.maxRequestBodySize } : {}),
        ...served,
        ...(Object.keys(routes).length ? { routes } : {}),
        ...(tls ? { tls } : {}),
        ...protocolOptions(protocols),
        development: false,
      } as Bun.Serve.Options<SocketBinding>)
      return {
        url: listenUrl(tls !== undefined, hostname, server.port!),
        async close() {
          unpublishServer(server)
          const deadline = performance.now() + SHUTDOWN_TIMEOUT
          void server.stop().catch(() => {})
          while (server.pendingRequests > 0 && performance.now() < deadline) await Bun.sleep(10)
          await server.stop(true)
        },
      }
    },
    renderPage: (request, renderOptions) => handler.renderPage(request, renderOptions),
  }
}

class PortInUseError extends Error {}

/** A start failure the user can fix is one logged line, no stack, and exit code 1. */
function failStart(error: unknown): never {
  useLogger()
    .child({ name: "hamur" })
    .error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}

/** `Bun.serve` gets `http2` and `http3` only when on, so Bun's own defaults apply otherwise; `http1` is never passed. */
function protocolOptions({ http2, http3 }: Protocols): { http2?: true; http3?: true } {
  return { ...(http2 ? { http2: true } : {}), ...(http3 ? { http3: true } : {}) }
}

/** `Bun.serve` on a port of its own: Bun sets `SO_REUSEPORT` in production, which lets a second server take a port that is in use. */
function bind(options: Bun.Serve.Options<SocketBinding>): Bun.Server<SocketBinding> {
  try {
    return Bun.serve({ ...options, reusePort: false } as Bun.Serve.Options<SocketBinding>)
  } catch (error) {
    if (options.port === undefined) throw error
    // Bun's UDP bind error has no `code`, so the message is all there is to match.
    if (options.http3 && String((error as Error | undefined)?.message).startsWith("Failed to listen on UDP port"))
      throw new PortInUseError(
        `UDP port ${options.port} is in use, and HTTP/3 needs it; free it, pick another with PORT, or turn HTTP/3 off`,
      )
    if ((error as { code?: unknown } | undefined)?.code !== "EADDRINUSE") throw error
    throw new PortInUseError(`Port ${options.port} is in use; pick another with PORT`)
  }
}

const servers = new Map<Bun.Server<SocketBinding>, () => void>()

/** Stops `publish` of `hamur/server` reaching a server that stops. */
export function unpublishServer(server: Bun.Server<SocketBinding>): void {
  servers.get(server)?.()
  servers.delete(server)
}

/** `fetch`, `websocket` and `error` for `Bun.serve` (or a default export Bun serves): upgrades go through the platform server, and a throw that escapes the handler is logged and answered with Hamur's 500. */
export function bunServe(handler: AppHandler, options: { maxPayloadLength: number } & Partial<SocketSettings>) {
  const sockets = socketHandlers()
  // Bun's idle timeout is per server and rounds 1 – 7 s up to 8, so each peer runs Hamur's timer instead.
  const websocket: Bun.WebSocketHandler<SocketBinding> = {
    open: (ws) => sockets.open(ws),
    message: (ws, message) => sockets.message(ws, message),
    close: (ws, code, reason) => sockets.close(ws, code, reason),
    drain: (ws) => sockets.drain(ws),
    ping: (ws) => sockets.alive(ws),
    pong: (ws) => sockets.alive(ws),
    maxPayloadLength: options.maxPayloadLength,
    idleTimeout: 0,
    sendPings: false,
    backpressureLimit: options.backpressureLimit ?? MAX_BACKPRESSURE,
    closeOnBackpressureLimit: true,
    perMessageDeflate: options.perMessageDeflate ?? false,
  }
  async function serve(request: Request, server?: Bun.Server<SocketBinding>): Promise<Response | undefined> {
    if (server && !servers.has(server))
      servers.set(
        server,
        addPublisher((topic, data, json) => server.publish(topic, hasJsonSubscriber(topic) ? json() : data)),
      )
    let upgraded = false
    const upgrade: Upgrade | undefined = server
      ? (data, headers) => (upgraded = server.upgrade(request, { data: data as SocketBinding, headers }))
      : undefined
    const response = await handler.fetch(request, {
      upgrade,
      address: server?.requestIP(request)?.address,
      ...(server ? { disableTimeout: () => server.timeout(request, 0) } : {}),
    })
    if (upgraded) return undefined
    if (server && response.headers.get("content-type")?.startsWith("text/event-stream")) server.timeout(request, 0)
    return response
  }
  return {
    fetch: (request: Request, server?: Bun.Server<SocketBinding>) => noting(request, () => serve(request, server)),
    websocket,
    error: serveError(),
  }
}

/** What `startCron` schedules with; tests pass fakes. */
export interface CronRuntime {
  cron: (schedule: string, handler: () => unknown, options: { tz: string }) => { stop(): unknown; unref(): unknown }
  now: () => number
  run: typeof runScheduled
}

const MINUTE = 60_000

/**
 * One `Bun.cron` per schedule in UTC. Bun's callback gets no planned time: `ctx.scheduledTime` is the minute it fires
 * in when that minute is one of the expression's, else (a fire delayed past its minute) the time computed after the last run.
 */
export function startCron(
  schedules: readonly ScheduledTask[],
  runtime: CronRuntime = { cron: Bun.cron, now: () => Date.now(), run: runScheduled },
): () => void {
  const jobs = schedules.map((schedule) => {
    const cron = parseCron(schedule.schedule)
    let planned = nextRun(cron, runtime.now())
    const fire = () => {
      const minute = Math.floor(runtime.now() / MINUTE) * MINUTE
      // A rejected callback is an `unhandledRejection` that ends the process; `runScheduled` never rejects.
      return runtime.run(schedule.cron, schedule.tasks, cronMatches(cron, minute) ? minute : planned).then(() => {
        planned = nextRun(cron, runtime.now())
      })
    }
    const job = runtime.cron(schedule.schedule, fire, { tz: "UTC" })
    job.unref()
    return job
  })
  return () => {
    for (const job of jobs) job.stop()
  }
}
