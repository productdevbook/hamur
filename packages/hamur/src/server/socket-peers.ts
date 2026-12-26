import { createError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2376 } from "../shared/diagnostics/texts/server.ts"
import { reportError } from "./event.ts"
import { inIdentity } from "./identity.ts"
import {
  CLOSE_TIMEOUT,
  MAX_BACKPRESSURE,
  IDLE_TIMEOUT,
  PING_INTERVAL,
  MAX_QUEUED_MESSAGES,
  TopicMap,
  checkTopic,
  track,
  peerBindings,
  hasSchema,
  jsonForm,
  isFrame,
  publishFromPeer,
  type PlatformSocket,
  type SocketBinding,
  type WebSocketPeer,
  type WebSocketOptions,
  type WebSocketData,
  type WebSocketHooks,
} from "./websocket.ts"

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
      publishFromPeer(socket, topics, topic, data)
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
