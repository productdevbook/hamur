import { weakValues } from "../shared/weak-values.ts"
import { createError, type HamurError } from "./error.ts"
import { logClient } from "./client-log.ts"
import { LIVE_RETRY } from "./live-query.ts"
import { subscribeOnline } from "./online.ts"
import { connectWebSocket, type WebSocketClient } from "./websocket.ts"

let route: string | undefined
let warned = false

/** Called by the client entry with `server.syncedState.path` from `#hamur/client-paths`, which has none while `server.syncedState` is off. */
export function setSyncedRoute(path: string | undefined): void {
  route = path
}

const DEFAULT_ROOM = "default"

export interface SyncedStateOptions {
  /** The room the key lives in; default `"default"`. */
  room?: string
}

/** One JSON value shared by every page that uses the same room and key. */
export interface SyncedState<T> {
  /** The last value: `initial` until the server sends one or `set` is called; always `initial` on the server. */
  get(): T
  /** Changes the local value at once and sends it; while not connected it is sent after the next `open`. */
  set(value: T): void
  /** Calls `callback` with each later value; the first holder joins the key, the last one leaving sends `unsub`. Returns the unsubscribe function. */
  subscribe(callback: (value: T) => void): () => void
  /** Whether the page's one socket is open. */
  readonly connected: boolean
  /** The last `err` the server sent for this key; the next `val` clears it. */
  readonly error: HamurError | undefined
}

interface Entry {
  room: string
  key: string
  value: unknown
  error: HamurError | undefined
  listeners: Set<{ callback: (value: never) => void }>
}

const slotOf = (room: string, key: string) => JSON.stringify([room, key])

const entries = weakValues<Entry>()
const subscribed = new Set<Entry>()
const unsent = new Set<Entry>()
const idle = new Set<Entry>()
const IDLE_LIMIT = 128

function remember(entry: Entry): void {
  if (subscribed.has(entry) || unsent.has(entry)) return
  idle.delete(entry)
  idle.add(entry)
  if (idle.size > IDLE_LIMIT) idle.delete(idle.values().next().value!)
}

let socket: WebSocketClient | undefined
let open = false
let attempts = 0
let timer: ReturnType<typeof setTimeout> | undefined
let listening = false

const wanted = () => unsent.size > 0 || subscribed.size > 0

function transmit(frame: Record<string, unknown>): void {
  socket?.send(JSON.stringify(frame) as never)
}

function notify(entry: Entry): void {
  for (const listener of [...entry.listeners]) listener.callback(entry.value as never)
}

function receive(data: unknown): void {
  if (typeof data !== "string") return
  let frame: Record<string, unknown>
  try {
    frame = JSON.parse(data)
  } catch {
    return
  }
  const entry =
    typeof frame.room === "string" && typeof frame.key === "string"
      ? entries.get(slotOf(frame.room, frame.key))
      : undefined
  if (frame.t === "val" && entry) {
    entry.error = undefined
    if (Object.hasOwn(frame, "value")) {
      entry.value = frame.value
      notify(entry)
    }
  } else if (frame.t === "err") {
    const error = createError({
      status: typeof frame.status === "number" ? frame.status : 500,
      message: typeof frame.message === "string" ? frame.message : "Synced state error",
    })
    if (entry) entry.error = error
    else logClient("warn", `[hamur] synced state: ${error.message}`)
  }
}

function connect(): void {
  clearTimeout(timer)
  timer = undefined
  const ws = connectWebSocket(route as string, { reconnect: false })
  socket = ws
  ws.on("open", () => {
    if (socket !== ws) return
    open = true
    attempts = 0
    for (const entry of subscribed) transmit({ t: "sub", room: entry.room, key: entry.key })
    for (const entry of unsent) {
      transmit({ t: "set", room: entry.room, key: entry.key, value: entry.value })
      unsent.delete(entry)
      remember(entry)
    }
    release()
  })
  ws.on("message", receive)
  ws.on("close", (code, reason) => {
    if (socket !== ws) return
    open = false
    if (code === 1001 && reason === "pagehide") return
    socket = undefined
    if (!wanted()) return
    attempts++
    timer = setTimeout(connect, Math.min(LIVE_RETRY.first * 2 ** (attempts - 1), LIVE_RETRY.max))
  })
}

function ensure(): void {
  if (!listening) {
    listening = true
    subscribeOnline((online) => {
      if (!online || !wanted() || socket) return
      attempts = 0
      connect()
    })
  }
  if (!socket && timer === undefined && wanted()) connect()
}

function release(): void {
  queueMicrotask(() => {
    if (wanted()) return
    clearTimeout(timer)
    timer = undefined
    attempts = 0
    const closing = socket
    socket = undefined
    open = false
    closing?.close()
  })
}

const inert = <T>(initial: T): SyncedState<T> => ({
  get: () => initial,
  set() {},
  subscribe: () => () => {},
  connected: false,
  error: undefined,
})

/**
 * The value of `key` in `room`, shared through the page's one socket to `server.syncedState`. On the server, where there is
 * no WebSocket and while `server.syncedState` is off, `get()` is `initial` and nothing is opened.
 */
export function syncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): SyncedState<T> {
  if (import.meta.server || typeof WebSocket !== "function" || typeof location === "undefined") return inert(initial)
  if (route === undefined) {
    if (!warned) {
      warned = true
      logClient("warn", "[hamur] syncedState needs server.syncedState: get() stays initial and nothing is sent")
    }
    return inert(initial)
  }
  const room = options.room ?? DEFAULT_ROOM
  const slot = slotOf(room, key)
  let entry = entries.get(slot)
  if (!entry) entries.set(slot, (entry = { room, key, value: initial, error: undefined, listeners: new Set() }))
  const own = entry
  remember(own)
  return {
    get() {
      remember(own)
      return own.value as T
    },
    set(value) {
      own.value = value
      notify(own)
      if (open) {
        transmit({ t: "set", room, key, value })
        remember(own)
      } else {
        idle.delete(own)
        unsent.add(own)
        ensure()
      }
    },
    subscribe(callback) {
      const listener = { callback }
      own.listeners.add(listener)
      idle.delete(own)
      subscribed.add(own)
      if (own.listeners.size === 1 && open) transmit({ t: "sub", room, key })
      ensure()
      return () => {
        if (!own.listeners.delete(listener) || own.listeners.size) return
        subscribed.delete(own)
        remember(own)
        if (open) transmit({ t: "unsub", room, key })
        release()
      }
    },
    get connected() {
      return open
    },
    get error() {
      return own.error
    },
  }
}
