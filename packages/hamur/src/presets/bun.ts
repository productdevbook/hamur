import { requestOf } from "../shared/request-input.ts"
import { previewHostSteps } from "../dev/hosts.ts"
import type { RenderedPage, RenderPageOptions } from "../runtime/handler.ts"
import type { AnswerStep, MaybePromise } from "../runtime/handler/compose.ts"
import type { PlatformContext, PlatformSteps } from "../runtime/handler/platform-steps.ts"
import type { Platform } from "../runtime/handler/response.ts"
import { setShortCacheDigest } from "../server/cache.ts"
import { useLogger } from "../server/event.ts"
import { builtFrom } from "../server/handler.ts"
import { addPublisher, hasJsonSubscriber, type SocketBinding } from "../server/websocket.ts"
import { serveError } from "./bun-error.ts"
import { drainOnSignal, isMain, SHUTDOWN_TIMEOUT } from "./drain.ts"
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
import type { staticRoutes } from "./static-routes.ts"
import { socketListener, type BunSockets } from "./socket-listener.ts"

export interface AppHandler {
  fetch(request: Request, platform?: Platform): Promise<Response>
  close?(): Promise<void>
  /** Writes the log lines still buffered; a serverless function calls it before it returns. */
  flush?(): Promise<void>
}

/** The app handler with the `fetch` that gives an answer which is ready as it is, with no promise around it. */
export interface AnsweringHandler extends AppHandler {
  answer(request: Request, platform?: Platform): MaybePromise<Response>
}

/** The app handler the bun and node entries' named exports run. */
export interface EntryHandler extends AnsweringHandler {
  renderPage(request: Request, options?: RenderPageOptions): Promise<RenderedPage>
}

/** What a preset entry receives from the server entry. */
export interface EntryOptions extends ListenConfig {
  maxBodySize: number
  /** `server.maxRequestBodySize`, given to `Bun.serve`; Bun answers 413 above it. */
  maxRequestBodySize?: number
  startCron?: () => () => void
  startRelay?: () => { close(): void }
  sockets?: (maxPayloadLength: number) => BunSockets
  routes?: (fallback: Parameters<typeof staticRoutes>[1]) => ReturnType<typeof staticRoutes>
  /** `server.http2`: also serve HTTP/2 on the port; `HAMUR_HTTP2` wins. Experimental in Bun. */
  http2?: boolean
  /** `server.http3`: also listen for HTTP/3 on the same port number over UDP, which needs TLS; `HAMUR_HTTP3` wins. Experimental in Bun. */
  http3?: boolean
}

/** An event stream may be quiet for longer than Bun's idle timeout, which closes the connection. */
export const eventStreamTimeout: AnswerStep<PlatformContext> = {
  name: "event stream timeout",
  segment: "finish",
  run({ native, platform }, response) {
    // An answer built from memory is sent whole, so it is never quiet.
    if (builtFrom(response) === undefined && response.headers.get("content-type")?.startsWith("text/event-stream"))
      platform.disableTimeout?.(requestOf(native))
    return response
  },
}

/** What the server entry gives its app handler to run around every answer. */
export function platformSteps({ open = [], finish = [] }: PlatformSteps = {}): PlatformSteps {
  if (typeof Bun !== "undefined" && Bun.CryptoHasher?.hash)
    setShortCacheDigest((bytes) => Bun.CryptoHasher.hash("sha256", bytes, "hex"))
  return {
    open: [...previewHostSteps(globalThis.process?.env ?? {}), ...open],
    finish: [eventStreamTimeout, ...finish],
  }
}

/** The bun preset entry: run as `bun .output/server/index.mjs` it serves on `PORT` and `HOST` and drains on `SIGTERM`/`SIGINT`; an `import` starts nothing. */
export default function serve(handler: AnsweringHandler, options: EntryOptions) {
  return serveBun(handler, options, isMain())
}

/** `serve` with the start decided by the caller: the `bun-compile` entry starts whenever it runs as the executable. */
export function serveBun(handler: AnsweringHandler, options: EntryOptions, main: boolean) {
  const env = globalThis.process?.env ?? {}
  const served = servedBy(handler, options)
  const config = {
    port: Number(env.PORT) || 3000,
    ...(options.maxRequestBodySize !== undefined ? { maxRequestBodySize: options.maxRequestBodySize } : {}),
    ...(env.HOST ? { hostname: env.HOST } : {}),
    ...served,
  }
  if (!main)
    return {
      ...config,
      fetch: async (request: Request, server?: Bun.Server<SocketBinding>) => served.fetch(request, server),
    }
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
  const pubsub = options.startRelay?.()
  const start = () => {
    const { port, hostname, ...rest } = config
    const routes = options.routes?.(served.fetch) ?? {}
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
    const stopCron = options.startCron?.()
    drainOnSignal(
      {
        stop: () => (stopCron?.(), unpublishServer(server), server.stop()),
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
  const served = servedBy(handler, options)
  return {
    fetch: async (request, server) => served.fetch(request, server),
    async listen({ port, host } = {}) {
      const tls = resolveHttps(env, options.https)
      const protocols = resolveProtocols(env, options, { tls, unix: undefined })
      const hostname = host ?? (env.HOST || undefined)
      const routes = options.routes?.(served.fetch) ?? {}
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
    if (options.port === undefined || (error as { code?: unknown } | undefined)?.code !== "EADDRINUSE") throw error
    throw new PortInUseError(
      options.http3 && String((error as Error).message).includes("UDP port")
        ? `UDP port ${options.port} is in use, and HTTP/3 needs it; free it, pick another with PORT, or turn HTTP/3 off`
        : `Port ${options.port} is in use; pick another with PORT`,
    )
  }
}

type ServerPlatform = Pick<Platform, "disableTimeout" | "upgrade">

const servers = new WeakMap<Bun.Server<SocketBinding>, { platform: ServerPlatform; unpublish: () => void }>()
const collected = new FinalizationRegistry<() => void>((unpublish) => unpublish())

/** An embedded host can stop without calling the preset's close hook. Its publisher must not keep it alive. */
function registerPublisher(ref: WeakRef<Bun.Server<SocketBinding>>): () => void {
  return addPublisher((topic, data, json) => ref.deref()?.publish(topic, hasJsonSubscriber(topic) ? json() : data))
}

/** What every request of `server` shares, made at its first one, from which on `publish` of `hamur/server` reaches it. */
function platformOf(server: Bun.Server<SocketBinding>, sockets: BunSockets): ServerPlatform {
  const known = servers.get(server)
  if (known) return known.platform
  const platform: ServerPlatform = {
    upgrade: sockets.upgrade(server),
    disableTimeout: (request) => server.timeout(request, 0),
  }
  const unpublish = registerPublisher(new WeakRef(server))
  collected.register(server, unpublish, server)
  servers.set(server, { platform, unpublish })
  return platform
}

/** Stops `publish` of `hamur/server` reaching a server that stops. */
export function unpublishServer(server: Bun.Server<SocketBinding>): void {
  collected.unregister(server)
  servers.get(server)?.unpublish()
  servers.delete(server)
}

const servedBy = (handler: AnsweringHandler, options: EntryOptions) =>
  serveRequests(
    { fetch: handler.answer },
    options.sockets?.(options.maxBodySize) ?? socketListener({ maxPayloadLength: options.maxBodySize }),
  )

export function serveRequests(handler: { fetch: AnsweringHandler["answer"] }, sockets: BunSockets) {
  const sent = (request: Request, response: Response) => (sockets.upgraded.has(request) ? undefined : response)
  const fetch = (request: Request, server?: Bun.Server<SocketBinding>): MaybePromise<Response | undefined> => {
    if (!server) return handler.fetch(request)
    try {
      // Read before anything is awaited: Bun has no address for a client that left, and no headers once the answer is sent when nothing read them before.
      const address = server.requestIP(request)?.address
      void request.headers
      const { upgrade, disableTimeout } = platformOf(server, sockets)
      const answer = handler.fetch(request, { upgrade, disableTimeout, address })
      return answer instanceof Promise
        ? answer.then(
            (response) => sent(request, response),
            (error: unknown) => serveError(error, request),
          )
        : sent(request, answer)
    } catch (error) {
      return serveError(error, request)
    }
  }
  return {
    fetch,
    websocket: sockets.websocket,
    error: (error: unknown) => serveError(error),
  }
}
