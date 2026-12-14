import { createError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2090 } from "../shared/diagnostics/server/HAMUR_E2090.ts"
import { HAMUR_E2365 } from "../shared/diagnostics/server/HAMUR_E2365.ts"
import { HAMUR_E2366 } from "../shared/diagnostics/server/HAMUR_E2366.ts"
import { HAMUR_E2367 } from "../shared/diagnostics/server/HAMUR_E2367.ts"
import { HAMUR_E2368 } from "../shared/diagnostics/server/HAMUR_E2368.ts"
import { HAMUR_E2369 } from "../shared/diagnostics/server/HAMUR_E2369.ts"
import { HAMUR_E2370 } from "../shared/diagnostics/server/HAMUR_E2370.ts"
import { HAMUR_E2371 } from "../shared/diagnostics/server/HAMUR_E2371.ts"
import { HAMUR_E2372 } from "../shared/diagnostics/server/HAMUR_E2372.ts"
import { HAMUR_E2373 } from "../shared/diagnostics/server/HAMUR_E2373.ts"
import { HAMUR_E2374 } from "../shared/diagnostics/server/HAMUR_E2374.ts"
import { HAMUR_E2375 } from "../shared/diagnostics/server/HAMUR_E2375.ts"
import { HAMUR_E2376 } from "../shared/diagnostics/server/HAMUR_E2376.ts"
import { HAMUR_E2377 } from "../shared/diagnostics/server/HAMUR_E2377.ts"
import { HAMUR_E2378 } from "../shared/diagnostics/server/HAMUR_E2378.ts"
import { serverPreset } from "./config.ts"
import { eventInternals, eventStage, reportError, useLogger, type HamurEvent } from "./event.ts"
import { errorJson } from "./handler.ts"
import { inIdentity } from "./identity.ts"
import { sameRequestOrigin } from "./origin.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"
import { getRequestIP } from "./utils.ts"

export type WebSocketData = string | ArrayBuffer | Uint8Array<ArrayBuffer>

export interface WebSocketPeer<Out = WebSocketData> {
  readonly id: string
  /** The upgrade request. */
  readonly request: Request
  readonly params: Record<string, string | string[]>
  /** The upgrade event's context, as middleware left it. */
  readonly context: HamurEvent["context"]
  /** `getRequestIP(event)` at the upgrade, under `server.requestIP`; `undefined` when unknown. */
  readonly remoteAddress: string | undefined
  /** The open peers of the same route in this process, isolate or object, this peer included. */
  readonly peers: ReadonlySet<WebSocketPeer<Out>>
  /** `1` from `open`, `2` once `close()` was called or a close frame arrived, `3` when `close` ran. */
  readonly readyState: 0 | 1 | 2 | 3
  /** The topics this peer is subscribed to; empty once it closed. */
  readonly topics: ReadonlySet<string>
  /** Returns the bytes still buffered for the peer; above `maxBackpressure` the peer is closed with `1008` and reason `"backpressure"`. `0` on cloudflare, which does not tell. */
  send(data: Out): number
  close(code?: number, reason?: string): void
  /** Ends the connection without a close frame, and `close` runs with `1006`; a Worker cannot, so there it closes with `1011` and reason `"terminated"`. */
  terminate(): void
  /** Subscribing twice is one subscription; a closed peer subscribes to nothing. */
  subscribe(topic: string): void
  unsubscribe(topic: string): void
  /** Sends to every subscriber of `topic` but this peer. */
  publish(topic: string, data: Out): void
}

/** What `upgrade` may return to upgrade with. */
export interface UpgradeAnswer {
  /** Sent with the 101. */
  headers?: HeadersInit
  /** One of the client's `Sec-WebSocket-Protocol` values. */
  protocol?: string
  /** Assigned into `event.context`, so into `peer.context`. */
  context?: Record<string, unknown>
}

/** The hooks' return values are ignored; a returned promise is awaited on the socket's hook queue. */
export interface WebSocketHooks<In = string | Uint8Array<ArrayBuffer>, Out = WebSocketData> {
  /** Runs after the origin check and before the platform upgrade; a returned or thrown `Response` or a thrown error refuses it, and `open` never runs. */
  upgrade?(event: HamurEvent): void | UpgradeAnswer | Response | Promise<void | UpgradeAnswer | Response>
  open?(peer: WebSocketPeer<Out>): unknown | Promise<unknown>
  /** Text frames arrive as strings, binary frames as `Uint8Array`; with `schema`, the parsed and validated JSON of a text frame. */
  message?(peer: WebSocketPeer<Out>, message: In): unknown | Promise<unknown>
  close?(peer: WebSocketPeer<Out>, code: number, reason: string): unknown | Promise<unknown>
  /** Called with what `open`, `message` or `close` threw, and with schema's 400 for a frame it refused. */
  error?(peer: WebSocketPeer<Out>, error: unknown): unknown | Promise<unknown>
  /** Runs once each time the buffer of a peer that had bytes buffered after a `send` is empty again; never on cloudflare. */
  drain?(peer: WebSocketPeer<Out>): unknown | Promise<unknown>
}

/** Who may open the socket from a browser page. */
export interface WebSocketOptions<In = string | Uint8Array<ArrayBuffer>, Out = WebSocketData> {
  /**
   * `"same"` (default): no `Origin` header, the host of the request, or an origin of `server.originCheck.allow`.
   * A list: exactly those origins, and no `Origin` header. A function decides for every request. `"any"`: everyone.
   */
  origin?: "same" | "any" | string[] | ((origin: string | null, event: HamurEvent) => boolean)
  /** Seconds without a frame from the client before the peer is closed with `1001` and reason `"idle timeout"`; default 120, `0` off. Ignored on cloudflare. */
  idleTimeout?: number
  /** Seconds without a frame from the client before the server sends a ping, below `idleTimeout`; default 30, `0` off. Ignored on cloudflare. */
  ping?: number
  /** Bytes buffered for one peer before it is closed with `1008` and reason `"backpressure"`; default 16777216 (16 MiB). Ignored on cloudflare. */
  maxBackpressure?: number
  /** `permessage-deflate` (RFC 7692) when the client offers it; default `false`. Ignored on cloudflare. */
  compress?: boolean
  /**
   * The route speaks JSON both ways. A text frame is parsed and validated with `message` before the `message` hook; a
   * frame that is binary, not JSON or invalid reaches `error` as a 400 and the socket stays open. Every `send` and `publish` goes as
   * JSON text; `send` only types it and is never run.
   */
  schema?: { message?: StandardSchemaV1<unknown, In>; send?: StandardSchemaV1<Out> }
  /** On cloudflare with `cloudflare.websocket: "durable"`, the name of the `HamurWebSocket` object that holds the socket; default `"hamur"`. Peers of one name share one object. */
  durableName?(event: HamurEvent): string | Promise<string>
}

const upgraded = new WeakSet<HamurEvent>()

/** True once the platform took the event's socket, so the event is the one the socket hooks reach; false in the request steps before the upgrade. */
export function isSocketEvent(event: HamurEvent): boolean {
  return upgraded.has(event)
}
const MAX_LOGGED_ORIGINS = 100
const SOCKET_KEYS = [
  "origin",
  "upgrade",
  "open",
  "message",
  "close",
  "error",
  "drain",
  "idleTimeout",
  "ping",
  "maxBackpressure",
  "compress",
  "schema",
  "durableName",
]
const SCHEMA_KEYS = ["message", "send"]
/** The defaults of `idleTimeout` and `ping`, in seconds, and of `maxBackpressure`, in bytes. */
export const IDLE_TIMEOUT = 120
export const PING_INTERVAL = 30
export const MAX_BACKPRESSURE = 16 * 1024 * 1024
/** Messages of one peer waiting on its hook queue; one more closes the peer with `1008`. Above node's 1024, since frames of a chunk read before its pause still arrive. */
export const MAX_QUEUED_MESSAGES = 4096
/** Ms a peer Hamur closed has to finish the close before its connection is terminated. */
export const CLOSE_TIMEOUT = 5_000
const MAX_SECONDS = 86_400
const loggedOrigins = new Set<string>()

/** What the preset stores on a socket it upgraded. */
export interface SocketBinding {
  hooks: WebSocketHooks & WebSocketOptions
  event: HamurEvent
  /** The route's path pattern, which the cloudflare socket object finds the hooks by. */
  route?: string
  /** The peer's id when the preset chose it: the cloudflare socket object keeps it across hibernation. */
  id?: string
  /** `getRequestIP(event)` at the upgrade; the cloudflare socket object gets it from the worker. */
  remoteAddress?: string
  /** The peer's `readyState`; `0` when unset. */
  readyState?: 0 | 1 | 2 | 3
  peer?: WebSocketPeer
  /** The socket's hook queue: the last hook call it has started. */
  queue?: Promise<void>
  /** The topics the peer is subscribed to. */
  topics?: Set<string>
  /** Set when the platform reported the close: the peer left its topics and subscribes to nothing more. */
  closed?: boolean
  /** The peer's idle and ping timer, and the `performance.now()` of the last frame from the client and of the last ping sent. */
  timer?: ReturnType<typeof setTimeout>
  heard?: number
  pinged?: number
  /** A `send` left bytes buffered, so `drain` runs once they are written. */
  backlog?: boolean
  /** The close Hamur sent, which `close` reports when the connection is then terminated, and the timer that terminates it; it runs out even after the platform reported the close, and terminating an ended connection does nothing. */
  sent?: { code: number; reason: string }
  closer?: ReturnType<typeof setTimeout>
  /** Aborted when the peer leaves, made at the first `peerSignal`. */
  lifetime?: AbortController
  /** Messages on the hook queue whose `message` has not finished. */
  queued?: number
}

/** The socket a preset hands to `socketHandlers`: Bun's `ServerWebSocket` has this shape, its topic methods included; a socket without them uses the handlers' `TopicMap`. */
export interface PlatformSocket {
  data: SocketBinding
  /** `compress`: the route's `compress`, which Bun reads per message. */
  send(data: WebSocketData, compress?: boolean): unknown
  /** The bytes queued and not written yet; a socket without it reports `0` and is never closed for backpressure by Hamur. */
  getBufferedAmount?(): number
  /** Sends a ping; a socket with it gets the route's idle and ping timer, one without it (cloudflare, the `hamur dev` relay) none. */
  ping?(): unknown
  close(code?: number, reason?: string): void
  /** Ends the connection without a close frame; a socket without it closes with `1011` and reason `"terminated"`. */
  terminate?(): void
  subscribe?(topic: string): unknown
  unsubscribe?(topic: string): unknown
  publish?(topic: string, data: WebSocketData): unknown
  /** Called with the peer's topics as they will be before a `subscribe` or `unsubscribe` takes effect; a throw refuses it and the topics stay as they were. */
  saveTopics?(topics: ReadonlySet<string>): void
}

const MAX_TOPIC_LENGTH = 256
const SOCKET_PRESETS = ["bun", "node", "cloudflare"]

/** The rule of every topic name. */
export function checkTopic(topic: unknown): asserts topic is string {
  if (typeof topic !== "string" || topic === "" || topic.length > MAX_TOPIC_LENGTH)
    throw new DiagnosticError(HAMUR_E2365, { max: MAX_TOPIC_LENGTH })
}

/** One message for `subscribe`: the frame `publish` sent and whether it is the JSON text of a value that was not a frame. */
export interface TopicMessage {
  frame: WebSocketData
  value: boolean
}

type TopicPush = (message: TopicMessage) => void

/** The `subscribe` readers of each topic in this process or object; an empty topic is deleted. */
export class TopicReaders {
  readonly #readers = new Map<string, Set<TopicPush>>()

  /** The topics that have a reader. */
  get size(): number {
    return this.#readers.size
  }

  add(topic: string, push: TopicPush): void {
    let readers = this.#readers.get(topic)
    if (!readers) this.#readers.set(topic, (readers = new Set()))
    readers.add(push)
  }

  delete(topic: string, push: TopicPush): boolean {
    const readers = this.#readers.get(topic)
    if (!readers?.delete(push)) return false
    if (!readers.size) this.#readers.delete(topic)
    return true
  }

  deliver(topic: string, message: TopicMessage): void {
    for (const push of this.#readers.get(topic) ?? []) push(message)
  }
}

/** The subscribers of each topic in this process, isolate or object, for sockets without platform topics; an empty topic is deleted. `readers` also get each message its `publish` sends. */
export class TopicMap {
  readonly #subscribers = new Map<string, Set<PlatformSocket>>()

  constructor(readonly readers?: TopicReaders) {}

  /** The topics that have a subscriber. */
  get size(): number {
    return this.#subscribers.size
  }

  add(topic: string, socket: PlatformSocket): void {
    let subscribers = this.#subscribers.get(topic)
    if (!subscribers) this.#subscribers.set(topic, (subscribers = new Set()))
    subscribers.add(socket)
  }

  delete(topic: string, socket: PlatformSocket): void {
    const subscribers = this.#subscribers.get(topic)
    if (!subscribers?.delete(socket)) return
    if (!subscribers.size) this.#subscribers.delete(topic)
  }

  /** Sends to every subscriber of `topic` but `sender`: `json()` (else `data`'s JSON form) to a peer of a route with `schema`, `data` to the others. */
  publish(
    topic: string,
    data: WebSocketData,
    sender?: PlatformSocket,
    json: JsonForm = once(() => asJson(data)),
    value = false,
  ): void {
    this.readers?.deliver(topic, { frame: data, value })
    for (const socket of this.#subscribers.get(topic) ?? []) {
      if (socket === sender) continue
      try {
        socket.send(hasSchema(socket.data.hooks) ? json() : data)
      } catch {
        // workerd throws on a send to a socket that is closing; that subscriber must not stop the others.
      }
    }
  }
}

/** The value's form for the peers of a route with `schema`, computed on first call: JSON text, or the bytes as they are. */
export type JsonForm = () => WebSocketData
type Publisher = (topic: string, data: WebSocketData, json: JsonForm) => unknown
const publishers = new Set<Publisher>()
/** The `subscribe` readers of this process, which `publish`, `peer.publish` and messages from other instances reach. */
const readers = new TopicReaders()

/** What `server.pubsub` registers: `send` carries a publish to the other instances and never rejects (`value`: `data` is the JSON text of a value that was not a frame); `use` says a topic gained its first subscriber in the process or lost its last. */
export interface TopicRelay {
  send(topic: string, data: WebSocketData, value: boolean): Promise<void>
  use(topic: string, used: boolean): void
}

let relay: TopicRelay | undefined
/** Subscriptions per topic in the process, counted while a relay is set. */
const topicUse = new Map<string, number>()
/** Subscriptions per topic of the peers of routes with `schema`, for a platform publish that sends one frame to all. */
const jsonUse = new Map<string, number>()

/** Whether a peer of a route with `schema` holds `topic` in this process; Bun's `server.publish` then sends the JSON text to every subscriber. */
export function hasJsonSubscriber(topic: string): boolean {
  return jsonUse.has(topic)
}

/** Called by `server.pubsub` at start, and with nothing at its close. */
export function setTopicRelay(next: TopicRelay | undefined): void {
  relay = next
  topicUse.clear()
}

function track(socket: PlatformSocket, topic: string, delta: 1 | -1): void {
  if (hasSchema(socket.data.hooks)) {
    const count = (jsonUse.get(topic) ?? 0) + delta
    if (count > 0) jsonUse.set(topic, count)
    else jsonUse.delete(topic)
  }
  countUse(topic, delta)
}

function countUse(topic: string, delta: 1 | -1): void {
  if (!relay) return
  const count = (topicUse.get(topic) ?? 0) + delta
  if (count > 0) {
    topicUse.set(topic, count)
    if (count === 1 && delta === 1) relay.use(topic, true)
  } else if (topicUse.delete(topic)) relay.use(topic, false)
}

/** Called once per server by a preset that runs sockets: where `publish` of `hamur/server` sends. Returns the remover. */
export function addPublisher(publisher: Publisher): () => void {
  publishers.add(publisher)
  return () => void publishers.delete(publisher)
}

/** The prefix of Hamur's own topics, which `publish` and `peer.publish` from app code refuse. */
const HAMUR_TOPICS = "hamur:"

function checkAppTopic(topic: unknown): asserts topic is string {
  checkTopic(topic)
  if (topic.startsWith(HAMUR_TOPICS)) throw new DiagnosticError(HAMUR_E2366, { prefix: HAMUR_TOPICS })
}

/**
 * Sends `data` to every subscriber of `topic` in the process, from any handler, plugin, task or hook; a value that is not a
 * string, `ArrayBuffer` or `Uint8Array` goes as its JSON text. On cloudflare `"durable"` it reaches the subscribers of the `"hamur"` object.
 */
export function publish(topic: string, data: string | ArrayBuffer | Uint8Array | unknown): Promise<void> {
  checkAppTopic(topic)
  return publishTopic(topic, data)
}

/** The refusal of `publish`, `subscribe` and `presence` on a preset that runs no sockets. */
export function presetRefusal(): Error | undefined {
  const preset = serverPreset()
  if (!publishers.size && preset !== undefined && !SOCKET_PRESETS.includes(preset))
    return new Error(
      `publish needs a preset that runs WebSockets (bun, node, cloudflare); this server runs on "${preset}"`,
    )
  return undefined
}

/** `publish` of a topic the caller checked, Hamur's own included. */
export async function publishTopic(topic: string, data: unknown): Promise<void> {
  const refused = presetRefusal()
  if (refused) throw refused
  const payload = frameOf(data)
  const value = !isFrame(data)
  const [local] = await Promise.allSettled([
    sendLocal(
      topic,
      payload,
      once(() => jsonForm(data)),
      value,
    ),
    relay?.send(topic, payload, value),
  ])
  if (local.status === "rejected") throw local.reason
}

const isFrame = (data: unknown): data is WebSocketData =>
  typeof data === "string" || data instanceof ArrayBuffer || data instanceof Uint8Array
const frameOf = (data: unknown): WebSocketData => (isFrame(data) ? data : jsonText(data))
const jsonText = (data: unknown): string => JSON.stringify(data) ?? "null"
const isBinary = (data: unknown): data is ArrayBuffer | Uint8Array<ArrayBuffer> =>
  data instanceof ArrayBuffer || data instanceof Uint8Array
const jsonForm = (data: unknown): WebSocketData => (isBinary(data) ? data : jsonText(data))

function once(make: JsonForm): JsonForm {
  let form: WebSocketData | undefined
  return () => (form ??= make())
}
const hasSchema = (hooks: WebSocketOptions): boolean => hooks.schema !== undefined

/** A frame that arrived without its value (from another instance, or the socket object's RPC): bytes and JSON text stay as they are, any other string becomes its JSON. */
function asJson(frame: WebSocketData): WebSocketData {
  if (typeof frame !== "string") return frame
  try {
    JSON.parse(frame)
    return frame
  } catch {
    return JSON.stringify(frame)
  }
}

/** Sends to the subscribers of `topic` in this process only, as a message from another instance arrives; rejects with the first publisher's error. */
export function deliverLocal(topic: string, payload: WebSocketData, value = false): Promise<void> {
  return sendLocal(
    topic,
    payload,
    once(() => (value ? payload : asJson(payload))),
    value,
  )
}

async function sendLocal(topic: string, payload: WebSocketData, json: JsonForm, value: boolean): Promise<void> {
  readers.deliver(topic, { frame: payload, value })
  const sent = await Promise.allSettled([...publishers].map(async (send) => send(topic, payload, json)))
  const failed = sent.find((result) => result.status === "rejected")
  if (failed) throw failed.reason
}

/** How many messages a reader may fall behind before its stream ends. */
const MAX_BEHIND = 256
const READ_DONE: IteratorReturnResult<undefined> = { done: true, value: undefined }

/** How `subscribe` reaches a topic: calls `push` with each message and `end` once the source ends, with the error that ended it; returns the detach. */
export type TopicSource = (topic: string, push: TopicPush, end: (error?: unknown) => void) => () => void

const localSource: TopicSource = (topic, push) => {
  readers.add(topic, push)
  countUse(topic, 1)
  return () => {
    if (readers.delete(topic, push)) countUse(topic, -1)
  }
}

let topicSource: TopicSource | undefined

/** Called by a preset whose `subscribe` reads elsewhere than this process: cloudflare, from the `"hamur"` object or with the refusal. */
export function setTopicSource(source: TopicSource | undefined): void {
  topicSource = source
}

/** The error a reader more than `MAX_BEHIND` messages behind ends with. */
export function fellBehind(topic: string): Error {
  return new Error(`subscribe(${JSON.stringify(topic)}) fell ${MAX_BEHIND} messages behind; the stream ends`)
}

/**
 * The messages of `topic` from the call on, through `source`: at most `MAX_BEHIND` wait unread, one more ends the stream with
 * `fellBehind`. It ends when `signal` aborts or `return()` is called, and detaches from the source once, whatever ended it.
 */
export function readTopic(
  topic: string,
  signal: AbortSignal,
  source: TopicSource = localSource,
): AsyncIterableIterator<TopicMessage> {
  const queue: TopicMessage[] = []
  const waiting: Array<{
    resolve: (result: IteratorResult<TopicMessage>) => void
    reject: (error: unknown) => void
  }> = []
  let ended = signal.aborted
  let failed: { error: unknown } | undefined
  let detach: (() => void) | undefined

  const finish = (error?: unknown, failing = false): void => {
    if (ended) return
    ended = true
    signal.removeEventListener("abort", aborted)
    queue.length = 0
    const stop = detach
    detach = undefined
    stop?.()
    const [first, ...rest] = waiting.splice(0)
    if (failing) {
      if (first) first.reject(error)
      else failed = { error }
    } else first?.resolve(READ_DONE)
    for (const waiter of rest) waiter.resolve(READ_DONE)
  }
  const aborted = () => finish()
  const push = (message: TopicMessage): void => {
    if (ended) return
    const waiter = waiting.shift()
    if (waiter) return waiter.resolve({ done: false, value: message })
    if (queue.length >= MAX_BEHIND) return finish(fellBehind(topic), true)
    queue.push(message)
  }

  if (!ended) {
    const stop = source(topic, push, (error) => finish(error, error !== undefined))
    if (ended) stop()
    else {
      detach = stop
      signal.addEventListener("abort", aborted, { once: true })
    }
  }

  return {
    next(): Promise<IteratorResult<TopicMessage>> {
      const message = queue.shift()
      if (message) return Promise.resolve<IteratorResult<TopicMessage>>({ done: false, value: message })
      if (failed) {
        const { error } = failed
        failed = undefined
        return Promise.reject(error)
      }
      if (ended) return Promise.resolve(READ_DONE)
      return new Promise((resolve, reject) => waiting.push({ resolve, reject }))
    },
    return(): Promise<IteratorResult<TopicMessage>> {
      finish()
      return Promise.resolve(READ_DONE)
    },
    [Symbol.asyncIterator]() {
      return this
    },
  }
}

const messageValue = ({ frame, value }: TopicMessage): unknown =>
  value ? JSON.parse(frame as string) : frame instanceof ArrayBuffer ? new Uint8Array(frame) : frame

/**
 * Yields each message `publish` sends to `topic` after the call: a string, a `Uint8Array`, or the value parsed back from the JSON
 * text `publish` wrote for anything else. It reaches what `publish` reaches and ends when `signal` aborts; a reader more than 256 messages
 * behind ends with `subscribe("<topic>") fell 256 messages behind; the stream ends`.
 */
export function subscribe(topic: string, options: { signal: AbortSignal }): AsyncIterable<unknown> {
  checkTopic(topic)
  const refused = presetRefusal()
  if (refused) throw refused
  const messages = readTopic(topic, options.signal, topicSource)
  const values: AsyncIterableIterator<unknown> = {
    async next() {
      const result = await messages.next()
      if (result.done) return result
      try {
        return { done: false, value: messageValue(result.value) }
      } catch (error) {
        await messages.return!()
        throw error
      }
    },
    return: () => messages.return!(),
    [Symbol.asyncIterator]() {
      return values
    },
  }
  return values
}

function isUpgradeRequest(request: Request): boolean {
  return request.headers.get("upgrade")?.toLowerCase() === "websocket"
}

function isOrigin(value: unknown): boolean {
  if (typeof value !== "string") return false
  try {
    return new URL(value).origin === value
  } catch {
    return false
  }
}

const show = (value: unknown) => (typeof value === "string" ? JSON.stringify(value) : String(value))

function checkOrigin(origin: WebSocketOptions["origin"] = "same"): NonNullable<WebSocketOptions["origin"]> {
  if (origin === "same" || origin === "any" || typeof origin === "function") return origin
  if (!Array.isArray(origin)) {
    throw new DiagnosticError(HAMUR_E2367, { value: show(origin) })
  }
  for (const entry of origin) {
    if (!isOrigin(entry)) throw new DiagnosticError(HAMUR_E2368, { value: show(entry) })
  }
  return origin
}

function refuseOrigin(event: HamurEvent, origin: string | null): never {
  const key = origin ?? ""
  if (!loggedOrigins.has(key) && loggedOrigins.size < MAX_LOGGED_ORIGINS) {
    loggedOrigins.add(key)
    useLogger()
      .child({ name: "hamur" })
      .warn(
        `Refused a WebSocket upgrade on ${event.url.pathname} from origin ${show(key.slice(0, 200))}; pass origin in websocket to allow it`,
      )
  }
  throw createError({ status: 403, message: "WebSocket origin not allowed" })
}

function assertOrigin(event: HamurEvent, rule: NonNullable<WebSocketOptions["origin"]>): void {
  const origin = event.request.headers.get("origin")
  if (typeof rule === "function") {
    if (!rule(origin, event)) refuseOrigin(event, origin)
    return
  }
  if (rule === "any" || origin === null) return
  const allowed = Array.isArray(rule)
    ? rule.includes(origin)
    : sameRequestOrigin(event, origin) || (eventInternals(event).originAllow ?? []).includes(origin)
  if (!allowed) refuseOrigin(event, origin)
}

/** The `websocket` key of a handler, with its origin rule. */
export function checkSocket(socket: WebSocketHooks & WebSocketOptions): NonNullable<WebSocketOptions["origin"]> {
  if (typeof socket !== "object" || socket === null) throw new DiagnosticError(HAMUR_E2369, {})
  for (const key of Object.keys(socket)) {
    if (!SOCKET_KEYS.includes(key))
      throw new DiagnosticError(HAMUR_E2370, { subject: "websocket key", key, keys: SOCKET_KEYS.join(", ") })
  }
  checkHooks(socket)
  const idleTimeout = checkSeconds("idleTimeout", socket.idleTimeout, IDLE_TIMEOUT)
  const ping = checkSeconds("ping", socket.ping, PING_INTERVAL)
  if (ping && idleTimeout && ping >= idleTimeout) throw new DiagnosticError(HAMUR_E2371, { ping, idleTimeout })
  const { maxBackpressure } = socket
  if (maxBackpressure !== undefined && !(Number.isSafeInteger(maxBackpressure) && maxBackpressure > 0))
    throw new DiagnosticError(HAMUR_E2372, { value: show(maxBackpressure) })
  if (socket.compress !== undefined && typeof socket.compress !== "boolean")
    throw new DiagnosticError(HAMUR_E2373, { value: show(socket.compress) })
  if (socket.durableName !== undefined && typeof socket.durableName !== "function")
    throw new DiagnosticError(HAMUR_E2374, { value: show(socket.durableName) })
  checkSchema(socket.schema)
  return checkOrigin(socket.origin)
}

function checkSchema(schema: unknown): void {
  if (schema === undefined) return
  if (typeof schema !== "object" || schema === null || Array.isArray(schema))
    throw new DiagnosticError(HAMUR_E2375, { keys: SCHEMA_KEYS.join(", ") })
  for (const [key, value] of Object.entries(schema)) {
    if (!SCHEMA_KEYS.includes(key))
      throw new DiagnosticError(HAMUR_E2370, { subject: "websocket schema key", key, keys: SCHEMA_KEYS.join(", ") })
    if (value !== undefined && typeof (value as StandardSchemaV1 | null)?.["~standard"]?.validate !== "function")
      throw new DiagnosticError(HAMUR_E2090, { what: `websocket schema.${key}` })
  }
}

/** What a peer of the route puts on the wire: with `schema` JSON text, bytes as they are; else the data as it is. */
function encode(hooks: WebSocketOptions, data: unknown): WebSocketData {
  if (hasSchema(hooks)) return jsonForm(data)
  if (isFrame(data)) return data
  throw new DiagnosticError(HAMUR_E2376, {})
}

/** The `message` hook's value: the frame as it came, or with `schema` its JSON, validated by `schema.message`. */
async function decode(hooks: WebSocketOptions, message: string | ArrayBuffer | Uint8Array): Promise<unknown> {
  if (!hasSchema(hooks)) return typeof message === "string" ? message : new Uint8Array(message)
  if (typeof message !== "string")
    throw createError({ status: 400, message: "WebSocket message must be a JSON text frame" })
  let value: unknown
  try {
    value = JSON.parse(message)
  } catch {
    throw createError({ status: 400, message: "WebSocket message is not JSON" })
  }
  const standard = hooks.schema!.message?.["~standard"]
  if (!standard) return value
  const result = await standard.validate(value)
  if (result.issues)
    throw createError({ status: 400, message: "Invalid WebSocket message", data: { issues: result.issues } })
  return result.value
}

function checkSeconds(name: "idleTimeout" | "ping", value: unknown, fallback: number): number {
  if (value === undefined) return fallback
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > MAX_SECONDS)
    throw new DiagnosticError(HAMUR_E2377, { name, max: MAX_SECONDS, value: show(value) })
  return value as number
}

function checkHooks(hooks: WebSocketHooks): void {
  for (const name of ["upgrade", "open", "message", "close", "error", "drain"] as const) {
    if (hooks[name] !== undefined && typeof hooks[name] !== "function") throw new DiagnosticError(HAMUR_E2378, { name })
  }
}

/** The answer of a socket route: 426 without `Upgrade: websocket`, else the origin check, the `upgrade` hook and the platform's upgrade. */
export async function upgradeSocket(
  event: HamurEvent,
  hooks: WebSocketHooks & WebSocketOptions,
  rule: NonNullable<WebSocketOptions["origin"]>,
): Promise<Response> {
  if (!isUpgradeRequest(event.request)) {
    return new Response("Upgrade Required", { status: 426, headers: { upgrade: "websocket", connection: "Upgrade" } })
  }
  assertOrigin(event, rule)
  const upgrade = eventInternals(event).upgrade
  if (!upgrade)
    throw createError({ status: 501, message: "WebSockets are served by the bun, node and cloudflare presets only" })
  let answer: UpgradeAnswer | Response | undefined
  if (hooks.upgrade) {
    try {
      answer = (await hooks.upgrade(event)) as UpgradeAnswer | Response | undefined
    } catch (error) {
      if (error instanceof Response) return error
      throw error
    }
    if (answer instanceof Response) return answer
  }
  const headers = new Headers(event.response.headers)
  // Only `protocol`, checked against the offer, may name the subprotocol.
  headers.delete("sec-websocket-protocol")
  if (answer) {
    const refused = await takeAnswer(event, answer, headers)
    if (refused) return refused
  }
  const binding: SocketBinding = { hooks, event, route: eventStage(event).route, remoteAddress: getRequestIP(event) }
  if (!upgrade(binding, headers)) throw createError({ status: 400, message: "WebSocket upgrade failed" })
  upgraded.add(event)
  return new Response(null, { status: 204 })
}

/** The client's `Sec-WebSocket-Protocol` values. */
function offeredProtocols(request: Request): string[] {
  return (request.headers.get("sec-websocket-protocol") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
}

/** Adds an `UpgradeAnswer` to the 101 and the event; a `protocol` the client did not offer answers 500. `new Headers` refuses a name or value that could split the header block. */
async function takeAnswer(event: HamurEvent, answer: UpgradeAnswer, headers: Headers): Promise<Response | undefined> {
  if (answer.protocol !== undefined) {
    if (!offeredProtocols(event.request).includes(answer.protocol)) {
      await reportError(
        event,
        new Error(`upgrade() chose protocol "${String(answer.protocol)}" the client did not offer`),
        "websocket",
        { handled: false },
      )
      return errorJson(createError({ status: 500 }))
    }
  }
  if (answer.headers !== undefined) {
    for (const [name, value] of new Headers(answer.headers))
      if (name !== "sec-websocket-protocol") headers.append(name, value)
  }
  if (answer.protocol !== undefined) headers.set("sec-websocket-protocol", answer.protocol)
  if (answer.context !== undefined) Object.assign(event.context, answer.context)
  return undefined
}

/** The binding of a socket the cloudflare socket object took over from the worker, its event a socket event. */
export function socketBinding(
  hooks: WebSocketHooks & WebSocketOptions,
  event: HamurEvent,
  route: string,
): SocketBinding {
  upgraded.add(event)
  return { hooks, event, route }
}

const NO_PEERS: ReadonlySet<WebSocketPeer> = new Set()

/** The open peers of each route; a route whose last peer left is deleted. */
class PeerRegistry {
  readonly #routes = new Map<unknown, Set<WebSocketPeer>>()

  of(route: unknown): ReadonlySet<WebSocketPeer> {
    return this.#routes.get(route) ?? NO_PEERS
  }

  add(route: unknown, peer: WebSocketPeer): void {
    let peers = this.#routes.get(route)
    if (!peers) this.#routes.set(route, (peers = new Set()))
    peers.add(peer)
  }

  delete(route: unknown, peer: WebSocketPeer): void {
    const peers = this.#routes.get(route)
    if (!peers?.delete(peer)) return
    if (!peers.size) this.#routes.delete(route)
  }
}

const routeKey = (binding: SocketBinding): unknown => binding.route ?? binding.hooks

function closing(binding: SocketBinding): void {
  if ((binding.readyState ?? 0) < 2) binding.readyState = 2
}

/**
 * Hamur closes the peer: a client that does not read may never take the close frame, and Bun runs without an idle
 * timeout, so the connection is terminated after `CLOSE_TIMEOUT` unless the platform reported the close first.
 */
function shut(socket: PlatformSocket, code?: number, reason?: string): void {
  const binding = socket.data
  closing(binding)
  socket.close(code, reason)
  binding.sent ??= { code: code ?? 1005, reason: code === undefined ? "" : (reason ?? "") }
  // Bun reports the close as soon as the frame is queued, inside `close()`, while the connection lasts until the client reads it.
  if (socket.terminate) binding.closer ??= setTimeout(() => socket.terminate!(), CLOSE_TIMEOUT)
}

function overLimit(socket: PlatformSocket, buffered = socket.getBufferedAmount?.() ?? 0): boolean {
  if (buffered <= (socket.data.hooks.maxBackpressure ?? MAX_BACKPRESSURE)) return false
  if (socket.data.readyState === 1) shut(socket, 1008, "backpressure")
  return true
}

const peerBindings = new WeakMap<WebSocketPeer, SocketBinding>()

/** The upgrade event the peer's hooks run with. */
export function peerEvent(peer: WebSocketPeer): HamurEvent | undefined {
  return peerBindings.get(peer)?.event
}

/** The peer's lifetime, aborted once it closed or its socket failed. */
export function peerSignal(peer: WebSocketPeer): AbortSignal {
  const binding = peerBindings.get(peer)!
  const lifetime = (binding.lifetime ??= new AbortController())
  if (binding.closed) lifetime.abort()
  return lifetime.signal
}

function createPeer(socket: PlatformSocket, topics: TopicMap, registry: PeerRegistry): WebSocketPeer {
  const binding = socket.data
  const { event } = binding
  const subscribed = (binding.topics ??= new Set())
  const peer: WebSocketPeer = {
    id: binding.id ?? crypto.randomUUID(),
    request: event.request,
    params: event.params,
    context: event.context,
    remoteAddress: binding.remoteAddress,
    get peers() {
      return registry.of(routeKey(binding))
    },
    get readyState() {
      return binding.readyState ?? 0
    },
    topics: subscribed,
    send(data) {
      socket.send(encode(binding.hooks, data), binding.hooks.compress === true)
      const buffered = socket.getBufferedAmount?.() ?? 0
      if (!overLimit(socket, buffered) && buffered > 0) binding.backlog = true
      return buffered
    },
    close(code, reason) {
      shut(socket, code, reason)
    },
    terminate() {
      closing(binding)
      binding.sent = undefined
      if (socket.terminate) socket.terminate()
      else socket.close(1011, "terminated")
    },
    subscribe(topic) {
      checkTopic(topic)
      if (binding.closed || subscribed.has(topic)) return
      socket.saveTopics?.(new Set(subscribed).add(topic))
      if (socket.subscribe) socket.subscribe(topic)
      else topics.add(topic, socket)
      subscribed.add(topic)
      track(socket, topic, 1)
    },
    unsubscribe(topic) {
      checkTopic(topic)
      if (!subscribed.has(topic)) return
      if (socket.saveTopics) {
        const next = new Set(subscribed)
        next.delete(topic)
        socket.saveTopics(next)
      }
      subscribed.delete(topic)
      if (socket.unsubscribe) socket.unsubscribe(topic)
      else topics.delete(topic, socket)
      track(socket, topic, -1)
    },
    publish(topic, data) {
      checkAppTopic(topic)
      const payload = frameOf(data)
      const value = !isFrame(data)
      const json = once(() => jsonForm(data))
      if (socket.publish) socket.publish(topic, hasJsonSubscriber(topic) ? json() : payload)
      else topics.publish(topic, payload, socket, json, value)
      readers.deliver(topic, { frame: payload, value })
      void relay?.send(topic, payload, value)
    },
  }
  peerBindings.set(peer, binding)
  return peer
}

/** A closed peer leaves all its topics and its route's peers before `close` runs; the platform unsubscribes a socket with its own topics. */
function leave(socket: PlatformSocket, topics: TopicMap, registry: PeerRegistry): void {
  const binding = socket.data
  binding.closed = true
  binding.lifetime?.abort()
  clearTimeout(binding.timer)
  binding.timer = undefined
  closing(binding)
  if (binding.peer) registry.delete(routeKey(binding), binding.peer)
  for (const topic of binding.topics ?? []) {
    if (!socket.unsubscribe) topics.delete(topic, socket)
    track(socket, topic, -1)
  }
  binding.topics?.clear()
}

/** The route's `idleTimeout` and `ping` in ms, `0` off. */
function timing(hooks: WebSocketOptions): { idle: number; ping: number } {
  return { idle: (hooks.idleTimeout ?? IDLE_TIMEOUT) * 1000, ping: (hooks.ping ?? PING_INTERVAL) * 1000 }
}

/** Starts the peer's one timer; activity only moves `heard`, and the timer re-reads it when it fires. */
function startTimer(socket: PlatformSocket): void {
  const binding = socket.data
  const { idle, ping } = timing(binding.hooks)
  if (!socket.ping || (!idle && !ping)) return
  binding.heard = binding.pinged = performance.now()
  schedule(socket, idle, ping)
}

function schedule(socket: PlatformSocket, idle: number, ping: number): void {
  const binding = socket.data
  const heard = binding.heard!
  const due = Math.min(idle ? heard + idle : Infinity, ping ? Math.max(heard, binding.pinged!) + ping : Infinity)
  binding.timer = setTimeout(() => tick(socket, idle, ping), Math.max(1, Math.ceil(due - performance.now())))
}

function tick(socket: PlatformSocket, idle: number, ping: number): void {
  const binding = socket.data
  binding.timer = undefined
  if (binding.closed || (binding.readyState ?? 0) !== 1) return
  const now = performance.now()
  // A topic delivery past Bun's backpressureLimit only stops reading, so the timer also checks the buffer.
  if (overLimit(socket)) return
  if (idle && now >= binding.heard! + idle) return shut(socket, 1001, "idle timeout")
  if (ping && now >= Math.max(binding.heard!, binding.pinged!) + ping) {
    binding.pinged = now
    socket.ping!()
  }
  schedule(socket, idle, ping)
}

type HookCall = (hooks: WebSocketHooks & WebSocketOptions, peer: WebSocketPeer) => unknown | Promise<unknown>

function enqueue(socket: PlatformSocket, topics: TopicMap, registry: PeerRegistry, call: HookCall): Promise<void> {
  const binding = socket.data
  const next = (binding.queue ?? Promise.resolve()).then(() =>
    inIdentity(undefined, () => run(socket, topics, registry, call)),
  )
  binding.queue = next
  return next
}

async function run(socket: PlatformSocket, topics: TopicMap, registry: PeerRegistry, call: HookCall): Promise<void> {
  const { hooks } = socket.data
  const peer = (socket.data.peer ??= createPeer(socket, topics, registry))
  try {
    await call(hooks, peer)
  } catch (error) {
    const { event } = socket.data
    try {
      if (hooks.error) await hooks.error(peer, error)
      else await reportError(event, error, "websocket", { handled: false })
    } catch (hookError) {
      await reportError(event, hookError, "websocket", { handled: false })
    }
  }
}

/** The socket callbacks a preset registers (Bun.serve's `websocket` option); they dispatch to the route's hooks. `topics` holds the subscribers of the sockets without platform topics. */
export function socketHandlers(topics = new TopicMap()) {
  const registry = new PeerRegistry()
  /** The peer joins its route's peers when the platform opened its socket, before `open` runs on the queue. */
  const join = (socket: PlatformSocket): void => {
    const binding = socket.data
    if (binding.closed) return
    binding.readyState = 1
    registry.add(routeKey(binding), (binding.peer ??= createPeer(socket, topics, registry)))
    startTimer(socket)
  }
  /** Any frame from the client (data, ping, pong or close) resets the idle timer. */
  const alive = (socket: PlatformSocket): void => {
    socket.data.heard = performance.now()
  }
  return {
    topics,
    open: (socket: PlatformSocket) => {
      join(socket)
      return enqueue(socket, topics, registry, (hooks, peer) => hooks.open?.(peer))
    },
    /** A socket the cloudflare object rebuilt after an eviction is open again, with the topics in `socket.data.topics`, without `open` running; once per socket. */
    restore: (socket: PlatformSocket) => {
      const binding = socket.data
      if (binding.peer || binding.closed) return
      join(socket)
      for (const topic of binding.topics ?? []) {
        if (!socket.subscribe) topics.add(topic, socket)
        track(socket, topic, 1)
      }
    },
    message: (socket: PlatformSocket, message: string | ArrayBuffer | Uint8Array): Promise<void> => {
      alive(socket)
      const binding = socket.data
      if ((binding.queued ?? 0) >= MAX_QUEUED_MESSAGES) {
        if (binding.readyState === 1) shut(socket, 1008, "too many queued messages")
        return Promise.resolve()
      }
      binding.queued = (binding.queued ?? 0) + 1
      return enqueue(socket, topics, registry, async (hooks, peer) => {
        try {
          const value = await decode(hooks, message)
          return await hooks.message?.(peer, value as string | Uint8Array<ArrayBuffer>)
        } finally {
          binding.queued!--
        }
      })
    },
    alive,
    /** The platform wrote what it had buffered: `drain` runs once when a `send` had left bytes and none are left. */
    drain: (socket: PlatformSocket): Promise<void> | undefined => {
      const binding = socket.data
      if (!binding.backlog || binding.closed || (socket.getBufferedAmount?.() ?? 0) > 0) return undefined
      binding.backlog = false
      return enqueue(socket, topics, registry, (hooks, peer) => hooks.drain?.(peer))
    },
    close: (socket: PlatformSocket, code: number, reason: string) => {
      leave(socket, topics, registry)
      const { sent } = socket.data
      if (code === 1006 && sent) ({ code, reason } = sent)
      return enqueue(socket, topics, registry, (hooks, peer) => {
        socket.data.readyState = 3
        return hooks.close?.(peer, code, reason)
      })
    },
    /** A platform socket error (Workers' `webSocketError`): the peer leaves its topics, since workerd may send no close after it, and the error reaches `error` on the hook queue, as a hook's throw does. */
    error: (socket: PlatformSocket, error: unknown) => {
      leave(socket, topics, registry)
      return enqueue(socket, topics, registry, () => {
        throw error
      })
    },
  }
}
