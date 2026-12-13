import { createRouter } from "../router/index.ts"
import type { FindPath } from "../shared/fetch.ts"
import { logClient } from "./client-log.ts"
import { subscribeOnline } from "./online.ts"
import { trackPage } from "./page-cache.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3054 } from "../shared/diagnostics/client/HAMUR_E3054.ts"

/**
 * Filled in by `.hamur/types/websocket.d.ts` (typegen) when the app has a socket route, in the shape of `HamurFetchRoutes`:
 * `static` maps an exact path to its entry, `dynamic` lists the other paths in the router's order, in chunks, each `{ path, entry }`.
 * An entry is `{ message, send }`: what the client sends and what it receives.
 */
export interface HamurWebSocketRoutes {}

type Entry<P extends string> = FindPath<HamurWebSocketRoutes, P, "entry">
/** What a client sends and receives on a route without `schema`. */
export type RawSent = string | BufferSource | Blob
export type RawReceived = string | ArrayBuffer
type SendOf<P extends string> = [Entry<P>] extends [never]
  ? RawSent
  : Entry<P> extends { message: infer M }
    ? M
    : RawSent
type MessageOf<P extends string> = [Entry<P>] extends [never]
  ? RawReceived
  : Entry<P> extends { send: infer S }
    ? S
    : RawReceived
/** Once typegen wrote the table, a literal path no socket route matches is `never`; a `string` and any path before typegen pass. */
type SocketPath<P extends string> = HamurWebSocketRoutes extends { static: unknown }
  ? string extends P
    ? P
    : [Entry<P>] extends [never]
      ? never
      : P
  : P

export interface WebSocketClientOptions {
  /** Sent as `Sec-WebSocket-Protocol`. */
  protocols?: string | string[]
  /** Default `true`: after a close the page did not ask for, connects again after 500 ms doubling to 30 s (±20 %), and at once on `online`. */
  reconnect?: boolean
}

export interface WebSocketClient<P extends string = string> {
  /** `"closed"` too while a reconnect waits. */
  readonly status: "connecting" | "open" | "closed"
  /** While not open, the frame waits for the next `open`; after `close()`, or a close without reconnect, it is dropped. */
  send(data: SendOf<P>): void
  /** Closes for good: no reconnect follows. */
  close(code?: number, reason?: string): void
  on(event: "open", cb: () => void): () => void
  on(event: "message", cb: (data: MessageOf<P>) => void): () => void
  on(event: "close", cb: (code: number, reason: string) => void): () => void
}

const FIRST_DELAY = 500
const MAX_DELAY = 30_000
const JITTER = 0.2

/** The wait before reconnect `attempt` (0 for the first): 500 ms doubling to 30 s, then ±20 %. */
export function reconnectDelay(attempt: number, random: () => number = Math.random): number {
  return Math.round(Math.min(MAX_DELAY, FIRST_DELAY * 2 ** attempt) * (1 - JITTER + 2 * JITTER * random()))
}

let socketBase = "/"
let socketRoutes: ReadonlyArray<[pattern: string, json: boolean]> = []
let jsonRouter: ((path: string) => boolean) | undefined

/** Called by the client entry with `app.baseURL` and the socket routes of `#hamur/client-paths`, each `true` when its route has a `schema`. */
export function setSocketRoutes(baseURL: string, routes: ReadonlyArray<[pattern: string, json: boolean]> = []): void {
  socketBase = baseURL
  socketRoutes = routes
  jsonRouter = undefined
}

function speaksJson(path: string): boolean {
  if (!jsonRouter) {
    const router = createRouter<boolean>({ escapes: false })
    for (const [pattern, json] of new Map(socketRoutes)) router.insert(pattern, json)
    jsonRouter = (at) => router.match(at)?.data === true
  }
  return jsonRouter(path.split(/[?#]/)[0]!)
}

function socketURL(path: string): string {
  return `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}${socketBase.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`
}

type Listeners = {
  open: Set<() => void>
  message: Set<(data: unknown) => void>
  close: Set<(code: number, reason: string) => void>
}

/**
 * A socket to `app.baseURL` + `path` on the page's host, `wss:` on an `https:` page. On a route with `schema` it sends
 * `JSON.stringify(data)` and hands `message` the parsed value; otherwise strings and `ArrayBuffer`s as the browser gives them.
 */
export function connectWebSocket<P extends string>(
  path: P & SocketPath<P>,
  options: WebSocketClientOptions = {},
): WebSocketClient<P> {
  if (import.meta.server || typeof WebSocket !== "function" || typeof location === "undefined")
    throw new DiagnosticError(HAMUR_E3054, { name: "connectWebSocket" })
  const json = speaksJson(path)
  const reconnect = options.reconnect !== false
  const listeners: Listeners = { open: new Set(), message: new Set(), close: new Set() }
  const queue: RawSent[] = []
  let socket: WebSocket | undefined
  let status: WebSocketClient["status"] = "connecting"
  let attempt = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let ended = false
  let hidden = false
  let stopOnline = () => {}
  let untrack = () => {}

  const end = () => {
    ended = true
    clearTimeout(timer)
    timer = undefined
    stopOnline()
    untrack()
    queue.length = 0
  }
  const connect = () => {
    clearTimeout(timer)
    timer = undefined
    status = "connecting"
    const ws = new WebSocket(socketURL(path), options.protocols)
    ws.binaryType = "arraybuffer"
    socket = ws
    ws.onopen = () => {
      attempt = 0
      status = "open"
      for (const frame of queue.splice(0)) ws.send(frame)
      for (const cb of [...listeners.open]) cb()
    }
    ws.onmessage = (event: MessageEvent) => {
      let data: unknown = event.data
      if (json && typeof event.data === "string") {
        try {
          data = JSON.parse(event.data as string)
        } catch {
          logClient("warn", `[hamur] connectWebSocket(${JSON.stringify(path)}) dropped a frame that is not JSON`)
          return
        }
      }
      for (const cb of [...listeners.message]) cb(data)
    }
    ws.onclose = (event: CloseEvent) => {
      ws.onopen = ws.onmessage = ws.onclose = null
      socket = undefined
      status = "closed"
      if (!reconnect && !ended) end()
      for (const cb of [...listeners.close]) cb(event.code, event.reason)
      if (!ended) timer = setTimeout(connect, reconnectDelay(attempt++))
    }
  }

  if (reconnect) {
    stopOnline = subscribeOnline((online) => {
      if (online && !ended && !hidden && !socket) connect()
    })
  }
  untrack = trackPage({
    hide() {
      if (ended || hidden || !socket) return
      hidden = true
      const ws = socket
      ws.onopen = ws.onmessage = ws.onclose = null
      socket = undefined
      status = "closed"
      ws.close(1000, "pagehide")
      for (const cb of [...listeners.close]) cb(1001, "pagehide")
    },
    show() {
      if (ended || !hidden) return
      hidden = false
      if (!socket) connect()
    },
  })
  connect()
  return {
    get status() {
      return status
    },
    send(data: unknown) {
      if (ended) return
      const frame = json ? (JSON.stringify(data) ?? "null") : (data as RawSent)
      if (status === "open" && socket) socket.send(frame)
      else queue.push(frame)
    },
    close(code, reason) {
      if (ended) return
      end()
      if (socket) socket.close(code, reason)
      else status = "closed"
    },
    on(event: keyof Listeners, cb: (...args: never[]) => void) {
      const set = listeners[event] as Set<typeof cb>
      set.add(cb)
      return () => void set.delete(cb)
    },
  } as WebSocketClient<P>
}
