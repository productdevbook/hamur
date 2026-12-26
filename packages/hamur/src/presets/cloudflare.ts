import { socketHandlers } from "../server/socket-peers.ts"
import { createError, HamurError } from "../app/error.ts"
import type { CdnPurgeConfig } from "../config/types.ts"
import { hasHook, type Hooks } from "../hooks/index.ts"
import { setCdnPurge, type CdnPurge } from "../server/cache.ts"
import type { ScheduledTask } from "../server/cron.ts"
import { requestStore } from "../server/context.ts"
import { reportError, useLogger, type HamurEvent, type Upgrade } from "../server/event.ts"
import { errorJson } from "../server/handler.ts"
import { setRequestScopedFlights } from "../server/in-flight.ts"
import {
  PRESENCE_ANSWER,
  presenceFull,
  PresenceTopics,
  presenceUnread,
  readPresence,
  setPresenceSource,
  type PresenceMember,
  type PresenceReader,
  type PresenceSource,
} from "../server/presence.ts"
import type { ServerHooks } from "../server/plugin.ts"
import { syncedStore, type SyncedStorage, type SyncedStore } from "../server/synced-state.ts"
import { runScheduled, settleTask } from "../server/task.ts"
import {
  addPublisher,
  checkTopic,
  fellBehind,
  readTopic,
  setTopicSource,
  TopicMap,
  TopicReaders,
  type JsonForm,
  type PlatformSocket,
  type SocketBinding,
  type TopicMessage,
  type TopicSource,
  type WebSocketData,
} from "../server/websocket.ts"
import { parse } from "../shared/serialize.ts"
import type { AppHandler } from "./bun.ts"
import { postPurge, purgeSecret } from "./cdn-purge.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2154 } from "../shared/diagnostics/server/HAMUR_E2154.ts"
import { HAMUR_E2155 } from "../shared/diagnostics/server/HAMUR_E2155.ts"
import { HAMUR_E2156 } from "../shared/diagnostics/server/HAMUR_E2156.ts"
import { HAMUR_E2157 } from "../shared/diagnostics/server/HAMUR_E2157.ts"
import { HAMUR_W2041 } from "../shared/diagnostics/server/HAMUR_W2041.ts"

type PlatformHook = "cloudflare:scheduled" | "cloudflare:queue" | "cloudflare:email" | "cloudflare:tail"
type HookArgument<K extends PlatformHook> = Parameters<ServerHooks[K]>[0]
type ExecutionContext = HookArgument<"cloudflare:scheduled">["context"]

type ObjectPlatform = { env?: unknown; waitUntil?: (promise: Promise<unknown>) => void; synced?: SyncedStore }

export interface WorkersHandler extends AppHandler {
  hooks: Hooks<ServerHooks>
  ready(env?: unknown): Promise<void>
  /** The hooks of a socket route by its path pattern, with an event of the forwarded upgrade. */
  socketRoute?(
    route: string,
    request: Request,
    params: Record<string, string | string[]>,
    context: Record<string, unknown>,
    platform?: ObjectPlatform,
  ): Promise<SocketBinding | undefined>
}

export interface CloudflareEntryOptions {
  scheduledTasks?: ScheduledTask[]
  taskQueue?: { name: string }
  /** `server.cdnPurge.cloudflare`. */
  cdnPurge?: CdnPurgeConfig["cloudflare"]
  /** `cloudflare.websocket`; `"durable"` forwards each upgrade to the `HamurWebSocket` object. */
  websocket?: "durable" | "worker"
  /** `server.maxBodySize`: a larger socket message closes the socket with 1009. */
  maxBodySize?: number
}

/** The socket object's binding, class and migration tag. */
export const SOCKET_BINDING = "HAMUR_WS"
export const SOCKET_CLASS = "HamurWebSocket"
export const SOCKET_MIGRATION = "hamur-ws-v1"
/** The header the worker forwards an upgrade to the socket object with; one a client sent is deleted first. */
export const SOCKET_HEADER = "x-hamur-socket"
const DEFAULT_OBJECT = "hamur"
const MESSAGE_TOO_BIG = 1009
const ROUTE_GONE = 1011
const ATTACHMENT_LIMIT = 2048

/** The parts of a Workers `WebSocket` the preset uses. */
export interface WorkersSocket {
  /** `1` while open; `2` and `3` once a close frame went either way. */
  readonly readyState: number
  accept(): void
  send(data: string | ArrayBuffer | ArrayBufferView): void
  close(code?: number, reason?: string): void
  serializeAttachment(value: unknown): void
  deserializeAttachment(): unknown
  addEventListener(type: "message", listener: (event: { data: string | ArrayBuffer }) => void): void
  addEventListener(type: "close", listener: (event: { code: number; reason: string }) => void): void
  addEventListener(type: "error", listener: (event: { error?: unknown; message?: string }) => void): void
}

/** The parts of a Durable Object's `ctx` the socket object uses. */
export interface SocketObjectState {
  acceptWebSocket(socket: WorkersSocket): void
  /** The sockets this object accepted that are still attached, across an eviction. */
  getWebSockets(): WorkersSocket[]
  waitUntil(promise: Promise<unknown>): void
  /** Where `server.syncedState` keeps its values, so they survive hibernation. */
  storage?: SyncedStorage
}

/** What the worker sends in `x-hamur-socket`. */
export interface ForwardedSocket {
  route: string
  params: Record<string, string | string[]>
  context: Record<string, unknown>
  protocol: string | null
  /** `getRequestIP(event)` in the worker; absent when unknown. */
  remoteAddress?: string
}

/** What a hibernatable socket carries across an eviction; `url` is the upgrade URL without its query. */
export interface SocketAttachment {
  id: string
  route: string
  params: Record<string, string | string[]>
  url: string
  remoteAddress?: string
  topics: string[]
  context?: Record<string, unknown>
}

interface SocketObjectStub {
  fetch(request: Request): Promise<Response>
  publish(topic: string, data: string | ArrayBuffer | Uint8Array, json?: string): Promise<void>
  subscribe(topic: string): Promise<ReadableStream<Uint8Array>>
  presence(topic: string, member: PresenceMember, key: string): Promise<ReadableStream<Uint8Array>>
  leavePresence(key: string): Promise<void>
  presenceMembers(topic: string): Promise<PresenceMember[]>
}

interface DurableObjectNamespace {
  idFromName(name: string): unknown
  get(id: unknown): SocketObjectStub
}

interface TakenSocket {
  binding: SocketBinding
  headers: Headers
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const show = (value: unknown) => (typeof value === "string" ? JSON.stringify(value) : String(value))

/** The isolate's `env`, from the last entry call or socket object made, for `publish` of `hamur/server` in `"durable"` mode. */
let isolateEnv: unknown

function socketNamespace(env: unknown): DurableObjectNamespace | undefined {
  const namespace = isRecord(env) ? (env[SOCKET_BINDING] as DurableObjectNamespace | undefined) : undefined
  return typeof namespace?.idFromName === "function" ? namespace : undefined
}

/** `publish` on `"durable"` calls the RPC `publish` of the `"hamur"` object; without the binding the app has no socket route, so no subscriber. */
async function publishToObject(topic: string, data: WebSocketData, json: JsonForm): Promise<void> {
  const namespace = socketNamespace(isolateEnv)
  if (namespace)
    await namespace
      .get(namespace.idFromName(DEFAULT_OBJECT))
      .publish(topic, data, typeof data === "string" ? (json() as string) : undefined)
}

const TEXT = 0
const BYTES = 1
const VALUE = 2
const BEHIND = 3
const HEAD = 5
const utf8 = new TextEncoder()

/** One message on the stream of the RPC `subscribe`: its kind, its length as a 32-bit big-endian integer, then its bytes. */
export function encodeTopicMessage(message: TopicMessage | typeof BEHIND): Uint8Array<ArrayBuffer> {
  if (message === BEHIND) return new Uint8Array([BEHIND, 0, 0, 0, 0])
  const { frame, value } = message
  const body =
    typeof frame === "string" ? utf8.encode(frame) : frame instanceof ArrayBuffer ? new Uint8Array(frame) : frame
  const bytes = new Uint8Array(HEAD + body.byteLength)
  bytes[0] = value ? VALUE : typeof frame === "string" ? TEXT : BYTES
  new DataView(bytes.buffer).setUint32(1, body.byteLength)
  bytes.set(body, HEAD)
  return bytes
}

/** Reads the messages of `encodeTopicMessage` from chunks cut anywhere; `BEHIND` stands for the end of a reader that fell behind. */
export function topicMessageReader(): (chunk: Uint8Array) => Array<TopicMessage | typeof BEHIND> {
  const text = new TextDecoder()
  let pending = new Uint8Array(0)
  return (chunk) => {
    const joined = new Uint8Array(pending.byteLength + chunk.byteLength)
    joined.set(pending)
    joined.set(chunk, pending.byteLength)
    const view = new DataView(joined.buffer)
    const messages: Array<TopicMessage | typeof BEHIND> = []
    let at = 0
    while (joined.byteLength - at >= HEAD) {
      const kind = joined[at]!
      const size = view.getUint32(at + 1)
      if (joined.byteLength - at - HEAD < size) break
      const body = joined.slice(at + HEAD, at + HEAD + size)
      at += HEAD + size
      if (kind === BEHIND) messages.push(BEHIND)
      else if (kind === BYTES) messages.push({ frame: body, value: false })
      else messages.push({ frame: text.decode(body), value: kind === VALUE })
    }
    pending = joined.slice(at)
    return messages
  }
}

/**
 * Reads the `encodeTopicMessage` stream that `open` gets from the `"hamur"` object into `take`, which returns the error to end
 * with, if any; `end` runs once the stream ends, with `failed` of the error that broke it. Returns the stop, which cancels the stream.
 * Without the binding there is no object, and nothing arrives.
 */
function readObject(
  open: (object: SocketObjectStub) => Promise<ReadableStream<Uint8Array>>,
  take: (message: TopicMessage | typeof BEHIND) => unknown,
  end: (error?: unknown) => void,
  failed: (error: unknown) => unknown = (error) => error,
): () => void {
  const namespace = socketNamespace(isolateEnv)
  if (!namespace) return () => {}
  let stopped = false
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  const read = topicMessageReader()
  void (async () => {
    try {
      const stream = await open(namespace.get(namespace.idFromName(DEFAULT_OBJECT)))
      if (stopped) return void (await stream.cancel())
      reader = stream.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done || stopped) return end()
        for (const message of read(value)) {
          const error = take(message)
          if (error !== undefined) return end(error)
        }
      }
    } catch (error) {
      if (!stopped) end(failed(error))
    }
  })()
  return () => {
    stopped = true
    reader?.cancel().catch(() => {})
  }
}

/** `subscribe` on `"durable"` reads the stream of the RPC `subscribe` of the `"hamur"` object; without the binding nothing is published, so nothing arrives. */
const subscribeToObject: TopicSource = (topic, push, end) =>
  readObject(
    (object) => object.subscribe(topic),
    (message) => {
      if (message === BEHIND) return fellBehind(topic)
      push(message)
      return undefined
    },
    end,
  )

/**
 * `presence` on `"durable"` joins the list the `"hamur"` object holds through its RPC `presence`; the object's refusal of a full
 * topic arrives as the 503. The leave is the RPC `leavePresence` on the same stub, so it does not rest on the cancel of the stream
 * reaching the object across RPC, and it runs under the joining request's `waitUntil`: a member mostly leaves because its client went,
 * and workerd cancels the I/O of a request whose client went unless `waitUntil` holds it.
 */
const presenceInObject: PresenceSource = (topic, member, push, end) => {
  const full = presenceFull(topic)
  const key = crypto.randomUUID()
  const event = requestStore()?.event
  let object: SocketObjectStub | undefined
  const stop = readObject(
    (stub) => (object = stub).presence(topic, member, key),
    (message) => {
      if (message !== BEHIND && message.value) push(JSON.parse(message.frame as string))
      return undefined
    },
    end,
    (error) => (error instanceof Error && error.message === full.message ? full : error),
  )
  return () => {
    stop()
    const left = object?.leavePresence(key).catch(() => {})
    try {
      if (left) event?.waitUntil(left)
    } catch {
      // the request's context is over; the leave is already sent
    }
  }
}

/** `presenceMembers` on `"durable"` asks the RPC of the `"hamur"` object, which keeps the only lists; `undefined` without the binding, and `presenceUnread` when the object fails or does not answer in time. */
const readInObject: PresenceReader = async (topic) => {
  const namespace = socketNamespace(isolateEnv)
  if (!namespace) return undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      namespace.get(namespace.idFromName(DEFAULT_OBJECT)).presenceMembers(topic),
      new Promise<never>((_, reject) => (timer = setTimeout(reject, PRESENCE_ANSWER))),
    ])
  } catch {
    throw presenceUnread()
  } finally {
    clearTimeout(timer)
  }
}

function socketPair(): [client: WorkersSocket, server: WorkersSocket] {
  const Pair = (globalThis as unknown as { WebSocketPair?: new () => Record<0 | 1, WorkersSocket> }).WebSocketPair
  if (!Pair) throw new DiagnosticError(HAMUR_E2154, {})
  const pair = new Pair()
  return [pair[0], pair[1]]
}

// Bun's and Node's Response refuse status 101; only workerd takes it, with the client end.
const switching = (client: WorkersSocket, headers?: Headers): Response =>
  new Response(null, { status: 101, headers, webSocket: client } as ResponseInit)

const platformSocket = (socket: WorkersSocket, binding: SocketBinding): PlatformSocket => ({
  data: binding,
  send: (data) => socket.send(data),
  close: (code, reason) => socket.close(code, reason),
})

/** Workerd lets only the request that accepted a socket send on it, so a stateless Worker has no topics. */
const refuseTopics = (): never => {
  throw new DiagnosticError(HAMUR_E2155, {})
}

/** A `"worker"` socket: `subscribe`, `peer.publish` and `publish` throw, and unsubscribing holds nothing to leave. */
const workerSocket = (socket: WorkersSocket, binding: SocketBinding): PlatformSocket => ({
  ...platformSocket(socket, binding),
  subscribe: refuseTopics,
  publish: refuseTopics,
  unsubscribe: () => {},
})

function tooBig(message: string | ArrayBuffer, limit: number | undefined): boolean {
  if (limit === undefined) return false
  if (typeof message !== "string") return message.byteLength > limit
  return message.length * 3 > limit && new TextEncoder().encode(message).byteLength > limit
}

function closeQuietly(socket: WorkersSocket, code?: number, reason?: string): void {
  try {
    socket.close(code, reason)
  } catch {}
}

/** Answers the client's close frame; workerd refuses a second close and the codes 1005 and 1006, so those end with a bare close. */
function answerClose(socket: WorkersSocket, code: number, reason: string): void {
  try {
    socket.close(code, reason)
  } catch {
    closeQuietly(socket)
  }
}

/** A request without the client's `x-hamur-socket`, so only the worker sets it. */
export function withoutSocketHeader(request: Request): Request {
  if (!request.headers.has(SOCKET_HEADER)) return request
  const headers = new Headers(request.headers)
  headers.delete(SOCKET_HEADER)
  return new Request(request, { headers })
}

/** The `x-hamur-socket` value: JSON with every character above U+007E escaped, since a header value is bytes. */
export function socketHeader(forwarded: ForwardedSocket): string {
  return JSON.stringify(forwarded).replace(
    /[\u007f-\uffff]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )
}

function readForwarded(value: string | null): ForwardedSocket | undefined {
  if (value === null) return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    return undefined
  }
  if (!isRecord(parsed) || typeof parsed.route !== "string" || !isRecord(parsed.params) || !isRecord(parsed.context))
    return undefined
  return {
    route: parsed.route,
    params: parsed.params as ForwardedSocket["params"],
    context: parsed.context as Record<string, unknown>,
    protocol: typeof parsed.protocol === "string" ? parsed.protocol : null,
    ...(typeof parsed.remoteAddress === "string" ? { remoteAddress: parsed.remoteAddress } : {}),
  }
}

function readAttachment(value: unknown): SocketAttachment | undefined {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.route !== "string" ||
    typeof value.url !== "string" ||
    !isRecord(value.params)
  )
    return undefined
  return {
    id: value.id,
    route: value.route,
    url: value.url,
    params: value.params as SocketAttachment["params"],
    ...(typeof value.remoteAddress === "string" ? { remoteAddress: value.remoteAddress } : {}),
    topics: Array.isArray(value.topics)
      ? value.topics.filter((topic): topic is string => typeof topic === "string")
      : [],
    ...(isRecord(value.context) ? { context: value.context as Record<string, unknown> } : {}),
  }
}

/** V8's structured-clone size, close enough: a string is one byte per UTF-16 unit while every character is at most U+00FF, else two. */
function attachmentBytes(value: SocketAttachment): number {
  const text = JSON.stringify(value)
  return /[^\u0000-\u00ff]/.test(text) ? text.length * 2 : text.length
}

// Local workerd does not enforce Cloudflare's 2048 bytes, so the size is checked here before the platform's own throw.
function serialized(ws: WorkersSocket, value: SocketAttachment): boolean {
  if (attachmentBytes(value) > ATTACHMENT_LIMIT) return false
  try {
    ws.serializeAttachment(value)
    return true
  } catch {
    return false
  }
}

/**
 * Writes the whole attachment, else the one without `context` with a warning once per route; false when neither is taken.
 * Production workerd measures the structured-clone bytes, where a string with a character above U+00FF takes two bytes per character.
 */
function writeAttachment(ws: WorkersSocket, whole: SocketAttachment, warned: Set<string>): boolean {
  if (serialized(ws, whole)) return true
  const { context, ...rest } = whole
  if (context === undefined || !serialized(ws, rest)) return false
  if (Object.keys(context).length && !warned.has(whole.route)) {
    warned.add(whole.route)
    useLogger()
      .child({ name: "hamur" })
      .warn(diagnostic(HAMUR_W2041, { route: whole.route }))
  }
  return true
}

/** A socket of the `HamurWebSocket` object: every `subscribe` and `unsubscribe` rewrites its attachment with the new topics first. */
function objectSocket(
  ws: WorkersSocket,
  binding: SocketBinding,
  whole: SocketAttachment,
  warned: Set<string>,
): PlatformSocket {
  return {
    ...platformSocket(ws, binding),
    saveTopics(topics) {
      if (!writeAttachment(ws, { ...whole, topics: [...topics] }, warned)) {
        throw new DiagnosticError(HAMUR_E2156, { route: whole.route })
      }
    },
  }
}

async function refuseSocket(event: HamurEvent, message: string): Promise<Response> {
  await reportError(event, new Error(message), "websocket", { handled: false })
  return errorJson(createError({ status: 500 }))
}

/** `"durable"`: the name of the object, the context as JSON, then the upgrade goes to that object, which answers 101 with the client end. */
async function forwardSocket({ binding, headers }: TakenSocket, request: Request, env: unknown): Promise<Response> {
  const { event, hooks } = binding
  const route = binding.route ?? event.url.pathname
  let name = DEFAULT_OBJECT
  if (hooks.durableName) {
    let given: unknown
    try {
      given = await hooks.durableName(event)
    } catch (error) {
      await reportError(event, error, "websocket", { handled: false })
      return errorJson(createError({ status: 500 }))
    }
    if (typeof given !== "string" || given === "")
      return refuseSocket(
        event,
        `websocket durableName of ${route} must return a non-empty string (got ${show(given)})`,
      )
    name = given
  }
  let header: string
  try {
    header = socketHeader({
      route,
      params: event.params,
      context: event.context,
      protocol: headers.get("sec-websocket-protocol"),
      remoteAddress: binding.remoteAddress,
    })
  } catch (error) {
    return refuseSocket(
      event,
      `websocket context of ${route} cannot be sent to the ${SOCKET_CLASS} object: ${(error as Error).message}`,
    )
  }
  const namespace = socketNamespace(env)
  if (!namespace)
    return refuseSocket(event, `websocket ${route} needs the ${SOCKET_BINDING} binding of .output/wrangler.json`)
  const forwarded = new Headers(request.headers)
  forwarded.set(SOCKET_HEADER, header)
  let answer: Response
  try {
    answer = await namespace.get(namespace.idFromName(name)).fetch(new Request(request, { headers: forwarded }))
  } catch (error) {
    await reportError(event, error, "websocket", { handled: false })
    return errorJson(createError({ status: 500 }))
  }
  const { webSocket } = answer as Response & { webSocket?: WorkersSocket | null }
  if (answer.status !== 101 || !webSocket) return answer
  return switching(webSocket, headers)
}

/** `"worker"`: the socket is accepted in this isolate and its events reach the hooks through listeners. */
function acceptInWorker(
  { binding, headers }: TakenSocket,
  events: ReturnType<typeof socketHandlers>,
  maxBodySize: number | undefined,
  waitUntil: ((promise: Promise<unknown>) => void) | undefined,
): Response {
  const [client, server] = socketPair()
  const socket = workerSocket(server, binding)
  server.accept()
  let closed = false
  server.addEventListener("message", ({ data }) => {
    if (tooBig(data, maxBodySize)) return closeQuietly(server, MESSAGE_TOO_BIG, "Message Too Big")
    void events.message(socket, data)
  })
  server.addEventListener("close", ({ code, reason }) => {
    answerClose(server, code, reason)
    if (closed) return
    closed = true
    void events.close(socket, code, reason)
  })
  server.addEventListener(
    "error",
    (event) => void events.error(socket, event.error ?? new Error(event.message ?? "WebSocket error")),
  )
  const opened = events.open(socket)
  waitUntil?.(opened)
  return switching(client, headers)
}

type ObjectBase = new (state: SocketObjectState, env: unknown) => object

/** What Workers and the RPC caller reach on a `HamurWebSocket` instance. */
export interface SocketObject {
  fetch(request: Request): Promise<Response>
  webSocketMessage(ws: WorkersSocket, message: string | ArrayBuffer): Promise<void>
  webSocketClose(ws: WorkersSocket, code: number, reason: string): Promise<void>
  webSocketError(ws: WorkersSocket, error: unknown): Promise<void>
  publish(topic: string, data: string | ArrayBuffer | Uint8Array, json?: string): Promise<void>
  subscribe(topic: string): ReadableStream<Uint8Array>
  presence(topic: string, member: PresenceMember, key?: string): ReadableStream<Uint8Array>
  leavePresence(key: string): void
  presenceMembers(topic: string): Promise<PresenceMember[]>
}

/**
 * The class `HamurWebSocket` the cloudflare entry exports, over `DurableObject` of `cloudflare:workers`. The worker ran the
 * request steps; the object finds the route's hooks by the forwarded pattern, accepts with `ctx.acceptWebSocket` and keeps the peer in
 * the socket's attachment, so a fresh instance after an eviction rebuilds it on the next event without running `open` again.
 */
export function socketObject(
  Base: ObjectBase,
  handler: WorkersHandler,
  options: Pick<CloudflareEntryOptions, "maxBodySize"> = {},
): new (state: SocketObjectState, env: unknown) => SocketObject {
  const warned = new Set<string>()
  return class HamurWebSocket extends Base {
    readonly #state: SocketObjectState
    readonly #env: unknown
    readonly #sockets = new Map<WorkersSocket, Promise<PlatformSocket | undefined>>()
    readonly #readers = new TopicReaders()
    readonly #events = socketHandlers(new TopicMap(this.#readers))
    readonly #presence = new PresenceTopics()
    /** The leaves of the joins made through the RPC `presence`, by the key the Worker gave. */
    readonly #leaves = new Map<string, () => void>()
    #restored?: Promise<void>
    #synced?: SyncedStore

    constructor(state: SocketObjectState, env: unknown) {
      super(state, env)
      this.#state = state
      this.#env = env
      isolateEnv = env
    }

    #platform(): ObjectPlatform {
      const { storage } = this.#state
      if (storage) this.#synced ??= syncedStore(storage)
      return { env: this.#env, waitUntil: (promise) => this.#state.waitUntil(promise), synced: this.#synced }
    }

    async fetch(request: Request): Promise<Response> {
      const forwarded = readForwarded(request.headers.get(SOCKET_HEADER))
      if (!forwarded) return errorJson(createError({ status: 400, message: "WebSocket upgrade failed" }))
      await this.#restore()
      const upgrade = withoutSocketHeader(request)
      let binding: SocketBinding | undefined
      try {
        binding = await handler.socketRoute?.(
          forwarded.route,
          upgrade,
          forwarded.params,
          forwarded.context,
          this.#platform(),
        )
      } catch (error) {
        if (error instanceof HamurError && error.status === 503) return errorJson(error)
        await reportError(undefined, error, "websocket", { handled: false })
        return errorJson(createError({ status: 500 }))
      }
      if (!binding) return errorJson(createError({ status: 404 }))
      binding.id = crypto.randomUUID()
      binding.remoteAddress = forwarded.remoteAddress
      const { origin, pathname } = new URL(request.url)
      const whole: SocketAttachment = {
        id: binding.id,
        route: forwarded.route,
        params: forwarded.params,
        url: `${origin}${pathname}`,
        remoteAddress: forwarded.remoteAddress,
        topics: [],
        context: forwarded.context,
      }
      const [client, server] = socketPair()
      this.#state.acceptWebSocket(server)
      if (!writeAttachment(server, whole, warned)) {
        closeQuietly(server, ROUTE_GONE, "WebSocket state not kept")
        return refuseSocket(
          binding.event,
          `WebSocket peer state of ${forwarded.route} is above Cloudflare's 2048-byte socket attachment; the upgrade is refused`,
        )
      }
      const socket = objectSocket(server, binding, whole, warned)
      this.#sockets.set(server, Promise.resolve(socket))
      this.#state.waitUntil(this.#events.open(socket))
      return switching(
        client,
        forwarded.protocol === null ? undefined : new Headers({ "sec-websocket-protocol": forwarded.protocol }),
      )
    }

    /** On the first event of an instance, every open socket of `ctx.getWebSockets()` gets its peer and topics back, once. */
    #restore(): Promise<void> {
      return (this.#restored ??= Promise.all(
        this.#state.getWebSockets().map((ws) => (ws.readyState === 1 ? this.#entry(ws) : undefined)),
      ).then(() => this.#prune()))
    }

    /** Drops the synced state subscriptions of peers whose socket is gone: one that errored, or one a deploy or restart cut. */
    #prune(gone?: WorkersSocket): void {
      const store = this.#synced
      if (!store) return
      const work = store.serial(() => {
        const open = new Set<string>()
        for (const ws of this.#state.getWebSockets()) {
          if (ws === gone || ws.readyState !== 1) continue
          try {
            const kept = readAttachment(ws.deserializeAttachment())
            if (kept) open.add(kept.id)
          } catch {}
        }
        return store.prune(open)
      })
      this.#state.waitUntil(work.catch((error) => reportError(undefined, error, "websocket", { handled: false })))
    }

    #entry(ws: WorkersSocket): Promise<PlatformSocket | undefined> {
      let socket = this.#sockets.get(ws)
      if (!socket) this.#sockets.set(ws, (socket = this.#wake(ws)))
      return socket
    }

    async #socket(ws: WorkersSocket): Promise<PlatformSocket | undefined> {
      await this.#restore()
      return this.#entry(ws)
    }

    async #wake(ws: WorkersSocket): Promise<PlatformSocket | undefined> {
      try {
        const kept = readAttachment(ws.deserializeAttachment())
        if (!kept) return undefined
        const binding = await handler.socketRoute?.(
          kept.route,
          new Request(kept.url),
          kept.params,
          kept.context ?? {},
          this.#platform(),
        )
        if (!binding) return undefined
        binding.id = kept.id
        binding.remoteAddress = kept.remoteAddress
        const socket = objectSocket(ws, binding, kept, warned)
        if (ws.readyState === 1) {
          binding.topics = new Set(kept.topics)
          this.#events.restore(socket)
        }
        return socket
      } catch (error) {
        await reportError(undefined, error, "websocket", { handled: false })
        closeQuietly(ws, ROUTE_GONE, "WebSocket route not found")
        return undefined
      }
    }

    async webSocketMessage(ws: WorkersSocket, message: string | ArrayBuffer): Promise<void> {
      const socket = await this.#socket(ws)
      if (!socket) return closeQuietly(ws, ROUTE_GONE, "WebSocket route not found")
      if (tooBig(message, options.maxBodySize)) return closeQuietly(ws, MESSAGE_TOO_BIG, "Message Too Big")
      return this.#events.message(socket, message)
    }

    async webSocketClose(ws: WorkersSocket, code: number, reason: string): Promise<void> {
      answerClose(ws, code, reason)
      const socket = await this.#socket(ws)
      this.#sockets.delete(ws)
      this.#prune(ws)
      if (socket) return this.#events.close(socket, code, reason)
    }

    async webSocketError(ws: WorkersSocket, error: unknown): Promise<void> {
      const socket = await this.#socket(ws)
      this.#prune(ws)
      if (socket) return this.#events.error(socket, error)
    }

    /** RPC; sends `data` to this object's subscribers of `topic`, those restored after an eviction included. */
    async publish(topic: string, data: string | ArrayBuffer | Uint8Array, json?: string): Promise<void> {
      checkTopic(topic)
      await this.#restore()
      this.#events.topics.publish(
        topic,
        data as WebSocketData,
        undefined,
        typeof json === "string" ? () => json : undefined,
        // `publish` sends a value as its JSON text, which is then its own JSON form; a string's JSON form is quoted.
        typeof data === "string" && json === data,
      )
    }

    /** RPC; the messages this object's `publish` and peers send to `topic` from now on, as `encodeTopicMessage` bytes, until cancelled or 256 behind. */
    subscribe(topic: string): ReadableStream<Uint8Array> {
      checkTopic(topic)
      const stop = new AbortController()
      const messages = readTopic(topic, stop.signal, (name, push) => {
        this.#readers.add(name, push)
        return () => void this.#readers.delete(name, push)
      })
      return new ReadableStream({
        type: "bytes",
        async pull(controller) {
          let message: TopicMessage | typeof BEHIND | undefined
          try {
            const result = await messages.next()
            if (!result.done) message = result.value
          } catch {
            message = BEHIND
          }
          if (stop.signal.aborted) return
          if (message === undefined) return controller.close()
          controller.enqueue(encodeTopicMessage(message))
          if (message === BEHIND) controller.close()
        },
        cancel() {
          stop.abort()
        },
      })
    }

    /**
     * RPC; joins `member` to this object's list of `topic` and streams the list as `encodeTopicMessage` values, at once and on
     * every change. `leavePresence(key)` or cancelling the stream leaves. A full topic throws the refusal.
     */
    presence(topic: string, member: PresenceMember, key?: string): ReadableStream<Uint8Array> {
      checkTopic(topic)
      const stop = new AbortController()
      const lists = readPresence(stop.signal, (push) => this.#presence.join(topic, member, push))
      const leaves = this.#leaves
      if (key !== undefined) {
        leaves.set(key, () => stop.abort())
        stop.signal.addEventListener("abort", () => leaves.delete(key), { once: true })
      }
      return new ReadableStream({
        type: "bytes",
        async pull(controller) {
          const result = await lists.next()
          if (result.done) {
            try {
              controller.close()
            } catch {
              // the stream was cancelled, which is how it ended
            }
            return
          }
          controller.enqueue(encodeTopicMessage({ frame: JSON.stringify(result.value), value: true }))
        },
        cancel() {
          stop.abort()
        },
      })
    }

    /** RPC; the leave of the join the Worker made with `key`. A stub delivers its calls in order, so a key not held is a join that was refused or already left. */
    leavePresence(key: string): void {
      this.#leaves.get(key)?.()
    }

    /** RPC; this object's list of `topic`, for a reader that does not join. */
    presenceMembers(topic: string): Promise<PresenceMember[]> {
      checkTopic(topic)
      return this.#presence.members(topic)
    }
  }
}

/** Cloudflare takes at most 30 tags in one purge call. */
const PURGE_TAGS = 30

/** The zone's purge by tag, 30 tags per call; both modes remove the tagged answers. */
export function cloudflarePurge({ zoneId, token }: NonNullable<CdnPurgeConfig["cloudflare"]>): CdnPurge {
  const url = `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/purge_cache`
  return async (tags, _mode, fail) =>
    postPurge(
      "Cloudflare",
      url,
      purgeSecret(token, "server.cdnPurge.cloudflare.token"),
      tags,
      PURGE_TAGS,
      (batch) => ({ tags: batch }),
      fail,
    )
}

const hamurLog = () => useLogger().child({ name: "hamur" })

function taskMessage(body: unknown): { task: string; payload: unknown } | undefined {
  if (typeof body !== "object" || body === null) return undefined
  const { task, payload } = body as Record<string, unknown>
  if (typeof task !== "string" || typeof payload !== "string") return undefined
  try {
    return { task, payload: parse(payload) }
  } catch {
    return undefined
  }
}

/** The cloudflare preset entry: a Workers module; `env` becomes `event.runtime.env`, `ctx.waitUntil` the event's. `scheduled`, `queue`, `email` and `tail` run after the plugins and call the `cloudflare:*` hooks. */
export default function serve(handler: WorkersHandler, options: CloudflareEntryOptions = {}) {
  setCdnPurge(options.cdnPurge && cloudflarePurge(options.cdnPurge))
  setRequestScopedFlights(true)
  function emit<K extends PlatformHook>(
    name: K,
    argument: HookArgument<K>,
    ctx: ExecutionContext,
    failBatch = false,
  ): void {
    const called = (handler.hooks.callHook as (name: K, argument: HookArgument<K>) => Promise<void>)(name, argument)
    ctx.waitUntil(
      (failBatch ? called : called.catch((error) => hamurLog().error(error))).finally(() => handler.flush?.()),
    )
  }

  const websocket = options.websocket ?? "durable"
  const workerSockets = socketHandlers()
  addPublisher(websocket === "worker" ? refuseTopics : publishToObject)
  setTopicSource(websocket === "worker" ? refuseTopics : subscribeToObject)
  if (websocket === "worker") setPresenceSource(refuseTopics, async () => undefined)
  else setPresenceSource(presenceInObject, readInObject)

  return {
    async fetch(request: Request, env?: unknown, ctx?: ExecutionContext): Promise<Response> {
      isolateEnv = env
      const clean = withoutSocketHeader(request)
      const waitUntil = ctx ? (promise: Promise<unknown>) => ctx.waitUntil(promise) : undefined
      const state: { taken?: TakenSocket } = {}
      const upgrade: Upgrade = (data, headers) => ((state.taken = { binding: data as SocketBinding, headers }), true)
      const response = await handler.fetch(clean, {
        env,
        ctx,
        caches: (globalThis as { caches?: HamurEvent["runtime"]["caches"] }).caches,
        waitUntil,
        address: request.headers.get("cf-connecting-ip") ?? undefined,
        upgrade,
      })
      const { taken } = state
      if (!taken) return response
      void response.body?.cancel().catch(() => {})
      return websocket === "worker"
        ? acceptInWorker(taken, workerSockets, options.maxBodySize, waitUntil)
        : forwardSocket(taken, clean, env)
    },

    async scheduled(
      controller: HookArgument<"cloudflare:scheduled">["controller"],
      env: unknown,
      ctx: ExecutionContext,
    ): Promise<void> {
      isolateEnv = env
      await handler.ready(env)
      const waitUntil = (promise: Promise<unknown>) => ctx.waitUntil(promise)
      for (const entry of options.scheduledTasks ?? []) {
        if (entry.schedule === controller.cron)
          await runScheduled(entry.cron, entry.tasks, controller.scheduledTime, waitUntil)
      }
      emit("cloudflare:scheduled", { controller, env, context: ctx }, ctx)
    },

    async queue(batch: HookArgument<"cloudflare:queue">["batch"], env: unknown, ctx: ExecutionContext): Promise<void> {
      isolateEnv = env
      await handler.ready(env)
      if (batch.queue !== options.taskQueue?.name) {
        if (!hasHook(handler.hooks, "cloudflare:queue"))
          throw new DiagnosticError(HAMUR_E2157, { queue: JSON.stringify(batch.queue) })
        emit("cloudflare:queue", { batch, env, context: ctx }, ctx, true)
        return
      }
      const waitUntil = (promise: Promise<unknown>) => ctx.waitUntil(promise)
      await Promise.all(
        batch.messages.map(async (message) => {
          const run = taskMessage(message.body)
          if (!run) {
            hamurLog().error(
              `queue ${JSON.stringify(batch.queue)} message ${message.id} is not a task message { task, payload }`,
            )
            message.retry()
            return
          }
          if (await settleTask(run.task, run.payload, { trigger: "queue", waitUntil })) message.ack()
          else message.retry()
        }),
      )
      emit("cloudflare:queue", { batch, env, context: ctx }, ctx, true)
    },

    async email(
      message: HookArgument<"cloudflare:email">["message"],
      env: unknown,
      ctx: ExecutionContext,
    ): Promise<void> {
      isolateEnv = env
      await handler.ready(env)
      if (!hasHook(handler.hooks, "cloudflare:email")) {
        message.setReject("No email handler")
        return
      }
      try {
        await handler.hooks.callHook("cloudflare:email", { message, env, context: ctx })
      } finally {
        ctx.waitUntil(Promise.resolve(handler.flush?.()))
      }
    },

    async tail(events: HookArgument<"cloudflare:tail">["events"], env: unknown, ctx: ExecutionContext): Promise<void> {
      isolateEnv = env
      await handler.ready(env)
      emit("cloudflare:tail", { events, env, context: ctx }, ctx)
    },
  }
}
