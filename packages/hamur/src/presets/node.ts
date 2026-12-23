import cluster from "node:cluster"
import { createServer, type IncomingMessage, type RequestListener, type Server, type ServerResponse } from "node:http"
import { createServer as createSecureServer } from "node:https"
import { Readable, type Duplex } from "node:stream"
import type { TLSSocket } from "node:tls"
import type { CompressOptions } from "../config/types.ts"
import { previewHostSteps } from "../dev/hosts.ts"
import { deferred, requestOf, type DeferredRequest } from "../shared/request-input.ts"
import { inputFetch, type PlatformSteps } from "../runtime/handler/platform-steps.ts"
import { startSchedules, type ScheduledTask } from "../server/cron.ts"
import { useLogger } from "../server/event.ts"
import { heldBody, isReadyBody } from "../server/handler.ts"
import { runScheduled } from "../server/task.ts"
import { isRefusedMethod, notImplemented } from "../shared/refused-method.ts"
import { nodeRefusal } from "../shared/runtimes.ts"
import type { AppHandler, EntryHandler } from "./bun.ts"
import { bounded, drainOnSignal, isMain } from "./drain.ts"
import {
  claimUnixSocket,
  listenUrl,
  resolveHttps,
  unixSocketPath,
  type EntryExports,
  type ListenConfig,
  type TlsMaterial,
} from "./listen.ts"
import { clusterSize, drainOnMessage, isHamurWorker, runPrimary } from "./node-cluster.ts"
import { failStart } from "./node-start.ts"
import { compressionSteps } from "./encode.ts"
import { nodeWebSockets } from "./node-ws.ts"

export const HOST_HEADER = /^(?:[A-Za-z0-9._-]+|\[[0-9A-Fa-f:.]+\])(?::\d{1,5})?$/

function targetOf(req: IncomingMessage, origin?: string): string {
  const host = req.headers.host && HOST_HEADER.test(req.headers.host) ? req.headers.host : "localhost"
  const base = origin ?? `${(req.socket as Partial<TLSSocket>).encrypted ? "https" : "http"}://${host}`
  const target = req.url ?? "/"
  return target.startsWith("/") ? `${base}${target}` : new URL(target, base).href
}

function headersOf(raw: string[]): Headers {
  const headers = new Headers()
  for (let i = 0; i < raw.length; i += 2) headers.append(raw[i]!, raw[i + 1]!)
  return headers
}

/** A Web `Request` for a `node:http` request; `signal` aborts when the client goes away. */
export function toRequest(req: IncomingMessage, signal: AbortSignal, cap?: BodyCap, origin?: string): Request {
  const url = targetOf(req, origin)
  const headers = headersOf(req.rawHeaders)
  const method = req.method ?? "GET"
  const hasBody = method !== "GET" && method !== "HEAD"
  return new Request(url, {
    method,
    headers,
    signal,
    ...(hasBody
      ? {
          body: cap ? cappedBody(req, cap) : (Readable.toWeb(req) as unknown as ReadableStream<Uint8Array>),
          duplex: "half",
        }
      : {}),
  } as RequestInit)
}

const headerName = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/

/** `value` without the spaces and tabs around it, in one pass: an expression for the end is quadratic on a run of spaces inside a value. */
function trimmed(value: string): string {
  let start = 0
  let end = value.length
  while (start < end && (value.charCodeAt(start) === 32 || value.charCodeAt(start) === 9)) start++
  while (end > start && (value.charCodeAt(end - 1) === 32 || value.charCodeAt(end - 1) === 9)) end--
  return start === 0 && end === value.length ? value : value.slice(start, end)
}

class NodeInput implements DeferredRequest {
  readonly [deferred] = true
  readonly body = null
  readonly url: string
  readonly method: string
  readonly #raw: string[]
  #request?: Request
  #controller?: AbortController

  constructor(req: IncomingMessage, method: string) {
    const url = new URL(targetOf(req))
    this.url = url.href
    this.method = method
    const raw = req.rawHeaders.slice()
    this.#raw = raw
    if (url.username || url.password) this.materialize()
    for (let i = 0; i < raw.length; i += 2) {
      if (!headerName.test(raw[i]!) || /[\0\r\n\u0100-\uffff]/.test(raw[i + 1]!)) {
        this.materialize()
        break
      }
    }
  }

  get headers(): DeferredRequest["headers"] {
    return this.#request?.headers ?? this
  }

  get(name: string): string | null {
    if (this.#request) return this.#request.headers.get(name)
    if (!headerName.test(name)) return this.materialize().headers.get(name)
    const key = name.toLowerCase()
    const raw = this.#raw
    let value: string | null = null
    for (let i = 0; i < raw.length; i += 2) {
      if (raw[i]!.toLowerCase() !== key) continue
      const part = trimmed(raw[i + 1]!)
      value = value === null ? part : value + (key === "cookie" ? "; " : ", ") + part
    }
    // The Request constructor trims the joined value once more, except for individually copied Set-Cookie lines.
    return value?.endsWith(" ") && key !== "set-cookie" ? value.slice(0, -1) : value
  }

  has(name: string): boolean {
    return this.get(name) !== null
  }

  get signal(): AbortSignal {
    return this.#request?.signal ?? (this.#controller ??= new AbortController()).signal
  }

  abort(): void {
    ;(this.#controller ??= new AbortController()).abort()
  }

  current(): Request | undefined {
    return this.#request
  }

  materialize(): Request {
    return (this.#request ??= new Request(this.url, {
      method: this.method,
      headers: headersOf(this.#raw),
      signal: this.signal,
    }))
  }
}

/** Bytes a request body may have; `onExceed` runs once, when the bytes read pass `limit`. */
export interface BodyCap {
  limit: number
  onExceed: () => void
  /** Reads what is left of the body, once a request with one was made. */
  reader?: BodyReader
  /** Set once the rest of the body is dropped: a later read fails instead of missing bytes. */
  dropped?: boolean
}

type BodyReader = ReadableStreamDefaultReader<Uint8Array>

const bodyReader = (req: IncomingMessage): BodyReader =>
  (Readable.toWeb(req) as unknown as ReadableStream<Uint8Array>).getReader()

/** The request body as a Web stream that errors once more than `cap.limit` bytes were read; neither that nor a cancel ends `cap.reader`. */
function cappedBody(req: IncomingMessage, cap: BodyCap): ReadableStream<Uint8Array> {
  const reader = (cap.reader = bodyReader(req))
  let seen = 0
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (cap.dropped) return controller.error(new Error("The request body was dropped after the answer was sent"))
      const { done, value } = await reader.read()
      if (done) return controller.close()
      seen += value.byteLength
      if (seen > cap.limit) {
        cap.onExceed()
        return controller.error(new RangeError("Request body too large"))
      }
      controller.enqueue(value)
    },
  })
}

/** What is read of a body that still arrives after its answer, and how long that may take before the connection is closed: the bounds of `Bun.serve`. */
const LINGER_BYTES = 8 * 1_048_576
const LINGER_MS = 10_000

const closing = new WeakSet<Duplex>()

/** Reads and drops up to `LINGER_BYTES`; whether the body ended within them. */
async function dropBody(reader: BodyReader): Promise<boolean> {
  try {
    for (let left = LINGER_BYTES; left > 0;) {
      const { done, value } = await reader.read()
      if (done) return true
      left -= value.byteLength
    }
    return false
  } catch {
    return true
  }
}

/**
 * Once `res` is sent and the body still arrives, drops the rest: left on the socket it stalls the client's upload and the next request.
 * The connection goes on when the body ends within the bounds, and is closed when it does not.
 */
function lingerAfter(req: IncomingMessage, res: ServerResponse, cap: BodyCap, reader: BodyReader): void {
  // Ahead of node:http's own listener, which closes the connection of a last answer with `destroySoon`.
  res.prependOnceListener("finish", () => {
    const { socket } = res
    if (!socket || req.readableEnded) return
    // A body that has arrived whole stays readable, but may have paused the socket.
    if (req.complete) return void socket.resume()
    cap.dropped = true
    const { destroySoon } = socket
    const timer = setTimeout(() => socket.destroy(), LINGER_MS)
    const clear = () => clearTimeout(timer)
    socket.once("close", clear)
    // Closing over unread bytes resets the connection, and a reset can discard an answer the client has not read yet.
    socket.destroySoon = () => {
      closing.add(socket)
      socket.end()
    }
    queueMicrotask(() => (socket.destroySoon = destroySoon))
    void dropBody(reader).then((ended) => {
      if (!ended) return
      clear()
      socket.off("close", clear)
      if (closing.has(socket)) destroySoon.call(socket)
    })
  })
}

function payloadTooLarge(req: IncomingMessage, res: ServerResponse, cap: BodyCap): void {
  const reader = cap.reader ?? bodyReader(req)
  // Marks the body as read, or node:http reads all of it once the answer is sent.
  req.read(0)
  lingerAfter(req, res, cap, reader)
  res.statusCode = 413
  res.setHeader("content-type", "text/plain; charset=utf-8")
  res.setHeader("connection", "close")
  res.end("Payload Too Large")
}

function writable(res: ServerResponse): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      res.off("drain", done)
      res.off("close", done)
      resolve()
    }
    res.on("drain", done)
    res.on("close", done)
  })
}

/** Writes a Web `Response` to a `node:http` response, streaming the body with backpressure. */
export async function sendResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status
  if (response.statusText) res.statusMessage = response.statusText
  // A Web `Response` has no trailer fields, and node:http throws on a `Trailer` header unless the body is chunked.
  for (const [name, value] of response.headers)
    if (name !== "set-cookie" && name !== "trailer") res.setHeader(name, value)
  const cookies = response.headers.getSetCookie()
  if (cookies.length) res.setHeader("set-cookie", cookies)
  if (!response.body) return void res.end()
  if (res.req?.method === "HEAD") {
    void response.body.cancel().catch(() => {})
    return void res.end()
  }
  if (res.destroyed) return void response.body.cancel().catch(() => {})
  const held = heldBody(response)
  if (held !== undefined) {
    const bytes = typeof held === "string" ? Buffer.from(held) : held
    const sized = response.headers.has("content-length")
    if (!sized && isReadyBody(response)) res.setHeader("content-length", bytes.byteLength)
    if (sized || isReadyBody(response)) return void res.end(bytes)
    // `end` alone would add a length; an answer without one stays chunked
    if (bytes.byteLength) res.write(bytes)
    return void res.end()
  }
  if (!response.headers.has("content-length") && isReadyBody(response)) {
    const bytes = await response.arrayBuffer().then(
      (body) => new Uint8Array(body),
      () => undefined,
    )
    if (!bytes) return void res.destroy()
    res.setHeader("content-length", bytes.byteLength)
    return void res.end(bytes)
  }
  const reader = response.body.getReader()
  let settled = false
  const cancel = () => {
    if (settled) return
    settled = true
    void reader.cancel().catch(() => {})
  }
  res.on("close", cancel)
  try {
    while (!res.destroyed) {
      const { done, value } = await reader.read()
      if (done) {
        settled = true
        break
      }
      if (!res.write(value)) await writable(res)
    }
    cancel()
    res.end()
  } catch (error) {
    if (!res.destroyed) useLogger().child({ name: "hamur" }).error(error)
    cancel()
    res.destroy()
  } finally {
    res.off("close", cancel)
  }
}

/** Logs why `response` could not be sent, then answers 500, or closes the connection when its headers are out. */
function sendFailed(res: ServerResponse, response: Response, error: unknown): void {
  useLogger().child({ name: "hamur" }).error(error)
  void response.body?.cancel().catch(() => {})
  if (res.headersSent) return void res.destroy()
  for (const name of [...response.headers.keys(), "content-length"]) res.removeHeader(name)
  const text = "Internal Server Error"
  res.statusCode = 500
  res.statusMessage = text
  res.setHeader("content-type", "text/plain; charset=utf-8")
  res.setHeader("content-length", text.length)
  res.end(text)
}

/** A `node:http` request listener that runs the app handler; a client disconnect aborts `request.signal`. */
export function nodeListener(
  handler: AppHandler,
  options: {
    address?: (req: IncomingMessage) => string | undefined
    maxRequestBodySize?: number
    fallthrough?: (req: IncomingMessage, res: ServerResponse) => void
  } = {},
) {
  const addressOf = options.address ?? ((req: IncomingMessage) => req.socket.remoteAddress)
  const limit = options.maxRequestBodySize
  return async (req: IncomingMessage, res: ServerResponse) => {
    // A request sent behind the last answer gets none, so it must not run.
    if (closing.has(req.socket)) return
    if (isRefusedMethod(req.method ?? "GET")) {
      res.setHeader("connection", "close")
      return sendResponse(res, notImplemented())
    }
    if (limit !== undefined && Number(req.headers["content-length"]) > limit)
      return payloadTooLarge(req, res, { limit, onExceed: () => {} })
    let controller: AbortController | NodeInput | undefined
    res.on("close", () => {
      if (!res.writableFinished) controller?.abort()
    })
    const method = req.method ?? "GET"
    const bodyless = method === "GET" || method === "HEAD"
    let tooLarge = false
    let cap: BodyCap | undefined
    let overflow: Promise<undefined> | undefined
    if (!bodyless && limit !== undefined) {
      const { promise, resolve } = Promise.withResolvers<undefined>()
      overflow = promise
      cap = {
        limit,
        onExceed() {
          tooLarge = true
          resolve(undefined)
        },
      }
    }
    let response: Response | undefined
    try {
      const deferredFetch = bodyless && inputFetch.get(handler.fetch)
      const input = deferredFetch ? new NodeInput(req, method) : undefined
      controller = input ?? new AbortController()
      const request = input ?? toRequest(req, controller.signal, cap)
      const afterSend = (end: () => void) =>
        res.writableFinished || res.destroyed ? end() : void res.once("finish", end).once("close", end)
      const earlyHints = (link: string[]) => {
        // node checks each value against one link; a joined list fails that check
        if (!res.headersSent) res.writeEarlyHints({ link })
      }
      const platform = {
        address: addressOf(req),
        afterSend,
        earlyHints,
        ...(options.fallthrough ? { fallthrough: true } : {}),
      }
      const pending = deferredFetch ? deferredFetch(request, platform) : handler.fetch(requestOf(request), platform)
      response = await (overflow ? Promise.race([pending, overflow]) : pending)
    } catch (error) {
      useLogger().child({ name: "hamur" }).error(error)
      response = new Response("Internal Server Error", {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8" },
      })
    }
    if (!response && !tooLarge && options.fallthrough) return options.fallthrough(req, res)
    if (!response) {
      controller?.abort()
      return payloadTooLarge(req, res, cap!)
    }
    if (cap?.reader && !req.readableEnded) lingerAfter(req, res, cap, cap.reader)
    else if (limit === undefined && response.status === 413 && !req.readableEnded) {
      res.setHeader("connection", "close")
      res.once("finish", () => req.destroy())
    }
    try {
      await sendResponse(res, response)
    } catch (error) {
      sendFailed(res, response, error)
    }
  }
}

/** An `upgrade` listener that runs the app handler with the platform upgrade of `sockets`; any other answer is written raw and ends the connection. */
export function nodeUpgradeListener(
  handler: AppHandler,
  sockets: ReturnType<typeof nodeWebSockets>,
  options: { address?: (req: IncomingMessage) => string | undefined } = {},
) {
  const addressOf = options.address ?? ((req: IncomingMessage) => req.socket.remoteAddress)
  return async (req: IncomingMessage, stream: Duplex, head: Uint8Array) => {
    stream.on("error", () => stream.destroy())
    const controller = new AbortController()
    const abort = () => controller.abort()
    stream.once("close", abort)
    const pending = sockets.accept(req, stream, head)
    let response: Response
    try {
      response = await handler.fetch(toRequest(req, controller.signal), {
        upgrade: pending.upgrade,
        address: addressOf(req),
      })
    } catch (error) {
      useLogger().child({ name: "hamur" }).error(error)
      response = new Response("Internal Server Error", {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8" },
      })
    }
    stream.off("close", abort)
    try {
      await pending.finish(response)
    } catch (error) {
      useLogger().child({ name: "hamur" }).error(error)
      stream.destroy()
    }
  }
}

/** The `node` config key: limits of the server this preset starts; unset values keep Node's defaults. */
export interface NodeServerOptions {
  /** Ms a request may take to arrive whole; 0 = no timeout. Default 300000. */
  requestTimeout?: number
  /** Ms the request headers may take to arrive. Default 66000, or `requestTimeout` when that is smaller and above 0. */
  headersTimeout?: number
  /** Open connections accepted at once. Default unlimited. */
  maxConnections?: number
  /** Workers forked with `node:cluster`; `"auto"` is `os.availableParallelism()`. `HAMUR_CLUSTER_WORKERS` wins. */
  cluster?: number | "auto"
}

/** What the node preset entry receives from the server entry. */
export interface NodeEntryOptions extends ListenConfig {
  maxBodySize?: number
  /** `server.maxRequestBodySize`: 413 above it, before the handler (`Content-Length`) or while the body is read (chunked). */
  maxRequestBodySize?: number
  node?: NodeServerOptions
  /** `server.compress`: compresses dynamic answers; `false` or unset leaves them alone. */
  compress?: false | CompressOptions
  /** The schedules, started after the server listens and stopped at drain. */
  scheduledTasks?: ScheduledTask[]
}

function isWebSocketUpgrade(req: IncomingMessage): boolean {
  return (
    req.method === "GET" && typeof req.headers.upgrade === "string" && req.headers.upgrade.toLowerCase() === "websocket"
  )
}

/** Where `listenNode` listens: `unix` instead of `PORT` and `HOST`, `tls` over HTTPS. */
export interface Transport {
  tls?: TlsMaterial
  unix?: string
  /** Whether the stale socket file has been dealt with already; a cluster worker's primary did it. */
  claimed?: boolean
}

/** iisnode passes `PORT` as the name of a Windows named pipe. */
const NAMED_PIPE = /^\\\\[.?]\\pipe\\/

/** Answers a `CONNECT`, which `node:http` gives to no request listener and closes unanswered when nothing listens. */
function refuseConnect(_req: IncomingMessage, stream: Duplex): void {
  stream.on("error", () => stream.destroy())
  stream.end("HTTP/1.1 501 Not Implemented\r\nconnection: close\r\ncontent-length: 0\r\n\r\n", () => stream.destroy())
}

/** A `node:http` (`node:https` with `tls`) server that has not listened yet, with keep-alive above common load balancer idle timeouts. */
function createNodeServer(listener: RequestListener, options: NodeServerOptions, tls: TlsMaterial | undefined): Server {
  const { requestTimeout, maxConnections } = options
  const headersTimeout =
    options.headersTimeout ??
    (requestTimeout !== undefined && requestTimeout > 0 && requestTimeout < 66_000 ? requestTimeout : 66_000)
  const limits = {
    ...(requestTimeout !== undefined ? { requestTimeout } : {}),
    headersTimeout,
    shouldUpgradeCallback: (req: IncomingMessage) => server.listenerCount("upgrade") > 0 && isWebSocketUpgrade(req),
  }
  const server: Server = tls
    ? (createSecureServer({ ...limits, ...tls }, listener) as unknown as Server)
    : createServer(limits, listener)
  server.on("connect", refuseConnect)
  server.keepAliveTimeout = 65_000
  if (maxConnections !== undefined) server.maxConnections = maxConnections
  return server
}

/** Prints the refusal of a Node older than the minimum and exits with 1, before anything listens. */
export function refuseOldNode(version: string = process.versions.node): void {
  const refusal = nodeRefusal(version)
  if (!refusal) return
  process.stderr.write(`${refusal.message}\n`)
  process.exit(1)
}

/** Starts a `node:http` (`node:https` with `tls`) server on `PORT || 3000` and `HOST` or on a Unix socket, with keep-alive above common load balancer idle timeouts. */
export function listenNode(
  listener: RequestListener,
  env: Record<string, string | undefined>,
  options: NodeServerOptions = {},
  transport: Transport = {},
): Server {
  const server = createNodeServer(listener, options, transport.tls)
  const { unix } = transport
  if (!unix)
    return env.PORT && NAMED_PIPE.test(env.PORT)
      ? server.listen(env.PORT)
      : server.listen(Number(env.PORT) || 3000, env.HOST || undefined)
  const listen = () => void server.listen(unix)
  const failed = (error: unknown) => {
    useLogger().child({ name: "hamur" }).error(error)
    process.exit(1)
  }
  if (transport.claimed) listen()
  else claimUnixSocket(unix).then(listen, failed)
  return server
}

/** What the server entry gives its app handler to run around every answer. */
export function platformSteps({ compress }: Pick<NodeEntryOptions, "compress">): PlatformSteps {
  const { open, finish } = compress ? compressionSteps(compress, { declareLength: true }) : { open: [], finish: [] }
  return { open: [...previewHostSteps(process.env), ...open], finish }
}

/** The request and upgrade listeners of the app on `node:http`. */
function appListeners(handler: AppHandler, options: NodeEntryOptions) {
  const sockets = nodeWebSockets({ maxPayload: options.maxBodySize ?? 1_048_576 })
  return {
    listener: nodeListener(handler, { maxRequestBodySize: options.maxRequestBodySize }),
    sockets,
    upgrade: nodeUpgradeListener(handler, sockets),
  }
}

/** `stop` stops accepting and resolves once every connection is closed; a keep-alive connection is closed once its answer is sent. */
function stoppable(server: Server, sockets: ReturnType<typeof nodeWebSockets>, before: () => void = () => {}) {
  let draining = false
  // `close()` closes only the connections idle at the time; a keep-alive request answered later would hold it open.
  server.on("request", (_req: IncomingMessage, res: ServerResponse) =>
    res.on("finish", () => draining && setImmediate(() => server.closeIdleConnections())),
  )
  return () =>
    new Promise<void>((resolve) => ((draining = true), before(), sockets.closeAll(), server.close(() => resolve())))
}

/**
 * The node preset entry: `node .output/server/index.mjs` listens on `PORT` and `HOST` and drains on `SIGTERM`/`SIGINT`; with a cluster size
 * it is the primary that forks the workers, and each worker listens. An `import` only gets `fetch`.
 */
export default function serve(handler: AppHandler, options: NodeEntryOptions = {}) {
  if (isMain()) refuseOldNode()
  const size =
    isMain() && cluster.isPrimary ? clusterSize(process.env.HAMUR_CLUSTER_WORKERS, options.node?.cluster) : undefined
  const tls = isMain() ? resolveHttps(process.env, options.https) : undefined
  const unix = isMain() ? unixSocketPath(process.env, options.unix) : undefined
  if (size) {
    const fork = () => runPrimary(size, handler, options.scheduledTasks)
    if (!unix) fork()
    else
      claimUnixSocket(unix).then(fork, (error) => {
        useLogger().child({ name: "hamur" }).error(error)
        process.exit(1)
      })
  } else if (isMain()) {
    const { listener, sockets, upgrade } = appListeners(handler, options)
    const server = listenNode(listener, process.env, options.node, { tls, unix, claimed: isHamurWorker() })
    server.on("upgrade", upgrade)
    const schedules = isHamurWorker() ? [] : (options.scheduledTasks ?? [])
    let scheduler: { stop(): void } | undefined
    if (schedules.length)
      server.once(
        "listening",
        () =>
          (scheduler = startSchedules(schedules, (schedule, time) =>
            runScheduled(schedule.cron, schedule.tasks, time),
          )),
      )
    const stop = stoppable(server, sockets, () => scheduler?.stop())
    drainOnMessage(
      drainOnSignal({ stop, closeAll: () => (server.closeAllConnections(), sockets.destroyAll()) }, handler),
    )
  }
  process.off("uncaughtException", failStart)
  return { fetch: (request: Request) => handler.fetch(request) }
}

/**
 * The named exports of the node entry. `fetch` is the handler the server runs; `listen` starts one `node:http` server in
 * this process (no cluster, no schedules) and installs no signal handler, since the host owns the process.
 */
export function entryExports(handler: EntryHandler, options: NodeEntryOptions = {}): EntryExports {
  return {
    fetch: (request) => handler.fetch(request),
    async listen({ port, host } = {}) {
      refuseOldNode()
      const tls = resolveHttps(process.env, options.https)
      const hostname = host ?? (process.env.HOST || undefined)
      const { listener, sockets, upgrade } = appListeners(handler, options)
      const server = createNodeServer(listener, options.node ?? {}, tls)
      server.on("upgrade", upgrade)
      const stop = stoppable(server, sockets)
      await new Promise<void>((resolve, reject) => {
        server.once("error", (error) => (sockets.destroyAll(), reject(error)))
        server.listen(
          { port: port ?? (Number(process.env.PORT) || 3000), ...(hostname ? { host: hostname } : {}) },
          () => (server.off("error", reject), resolve()),
        )
      })
      const address = server.address()
      return {
        url: listenUrl(tls !== undefined, hostname, typeof address === "object" && address ? address.port : 0),
        async close() {
          const stopped = stop()
          server.closeIdleConnections()
          await bounded(stopped)
          server.closeAllConnections()
          sockets.destroyAll()
          await stopped
        },
      }
    },
    renderPage: (request, renderOptions) => handler.renderPage(request, renderOptions),
  }
}
