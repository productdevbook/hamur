import { isHamurError } from "../app/error.ts"
import { hasHook, type Hooks } from "../hooks/index.ts"
import { reportError, useLogger, type HamurEvent } from "./event.ts"
import { keyedLock, once } from "./in-flight.ts"
import type { ServerHooks } from "./plugin.ts"
import { peerEvent, type WebSocketHooks, type WebSocketOptions, type WebSocketPeer } from "./websocket.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

/** The route of `server.syncedState`, under `app.baseURL`, unless `path` names another. */
export const SYNCED_PATH = "/_hamur/synced"
export const MAX_SYNCED_KEYS = 10_000
export const MAX_SYNCED_SUBSCRIPTIONS = 1000
const MAX_VALUE_BYTES = 65_536
const MAX_NAME_LENGTH = 256
const NO_ACCESS_HOOK = "server.syncedState has no syncedState:access hook: every client may read and write every room"

export interface SyncedStateOptions {
  path: string
  maxKeys: number
  maxSubscriptions: number
}

/** The part of a Durable Object's `ctx.storage` the store uses; `memoryStorage()` gives the same in process memory. */
export interface SyncedStorage {
  get(key: string): Promise<unknown>
  put(entries: Record<string, unknown>): Promise<void>
  delete(keys: string[]): Promise<number>
  list(options: { prefix: string }): Promise<Map<string, unknown>>
}

const COUNT = "hamur:synced:count"
const VALUE = "hamur:synced:v:"
/** One key per subscription, `<prefix><peer id>:<slot>`, so a `sub` writes one small entry; peer ids hold no `:`. */
const SUBSCRIPTION = "hamur:synced:s:"
const PEER_ID_LENGTH = 36
/** Cloudflare refuses a storage key above 2048 bytes; the subscription key is the longer of the two. */
const MAX_SLOT_BYTES = 2048 - SUBSCRIPTION.length - PEER_ID_LENGTH - 1

/** Process memory, for bun and node; one instance holds every value. */
export function memoryStorage(): SyncedStorage {
  const entries = new Map<string, unknown>()
  return {
    get: async (key) => entries.get(key),
    put: async (added) => {
      for (const [key, value] of Object.entries(added)) entries.set(key, value)
    },
    delete: async (keys) => keys.filter((key) => entries.delete(key)).length,
    list: async ({ prefix }) => new Map([...entries].filter(([key]) => key.startsWith(prefix))),
  }
}

/** The values by room and key, and each peer's subscriptions by peer id, so a socket object woken after hibernation still knows who reads what. */
export interface SyncedStore {
  /** Runs `work` after every earlier call, so a subscriber's first value and a write's delivery never cross. */
  serial<T>(work: () => Promise<T> | T): Promise<T>
  read(slot: string): Promise<string | undefined>
  /** False when `slot` is new and `maxKeys` slots are stored. */
  write(slot: string, json: string, maxKeys: number): Promise<boolean>
  subscribers(slot: string): ReadonlySet<string>
  /** False when the peer holds `max` other subscriptions. */
  subscribe(id: string, slot: string, max: number): Promise<boolean>
  unsubscribe(id: string, slot: string): Promise<void>
  drop(id: string): Promise<void>
  /** Drops every peer that is not in `open`. */
  prune(open: ReadonlySet<string>): Promise<void>
}

export function syncedStore(storage: SyncedStorage): SyncedStore {
  const readers = new Map<string, Set<string>>()
  const held = new Map<string, Set<string>>()
  let count = 0
  const serialized = keyedLock()

  const load = once(async () => {
    count = Number((await storage.get(COUNT)) ?? 0)
    readers.clear()
    held.clear()
    for (const key of (await storage.list({ prefix: SUBSCRIPTION })).keys()) {
      const rest = key.slice(SUBSCRIPTION.length)
      const at = rest.indexOf(":")
      if (at > 0) link(rest.slice(0, at), rest.slice(at + 1))
    }
  })

  function link(id: string, slot: string): void {
    let ids = readers.get(slot)
    if (!ids) readers.set(slot, (ids = new Set()))
    ids.add(id)
    let slots = held.get(id)
    if (!slots) held.set(id, (slots = new Set()))
    slots.add(slot)
  }

  function unlink(id: string, slot: string): void {
    const ids = readers.get(slot)
    if (ids?.delete(id) && !ids.size) readers.delete(slot)
    const slots = held.get(id)
    if (slots?.delete(slot) && !slots.size) held.delete(id)
  }

  const keyOf = (id: string, slot: string) => `${SUBSCRIPTION}${id}:${slot}`

  async function drop(id: string): Promise<void> {
    const slots = held.get(id)
    if (!slots) return
    const keys = [...slots].map((slot) => keyOf(id, slot))
    for (const slot of [...slots]) unlink(id, slot)
    // Cloudflare deletes at most 128 keys in one call.
    for (let i = 0; i < keys.length; i += 128) await storage.delete(keys.slice(i, i + 128))
  }

  return {
    serial(work) {
      return serialized("", async () => {
        await load()
        return work()
      })
    },
    async read(slot) {
      const value = await storage.get(VALUE + slot)
      return typeof value === "string" ? value : undefined
    },
    async write(slot, json, maxKeys) {
      const fresh = (await storage.get(VALUE + slot)) === undefined
      if (fresh && count >= maxKeys) return false
      await storage.put(fresh ? { [VALUE + slot]: json, [COUNT]: count + 1 } : { [VALUE + slot]: json })
      if (fresh) count++
      return true
    },
    subscribers: (slot) => readers.get(slot) ?? new Set(),
    async subscribe(id, slot, max) {
      const slots = held.get(id)
      if (slots?.has(slot)) return true
      if ((slots?.size ?? 0) >= max) return false
      await storage.put({ [keyOf(id, slot)]: 1 })
      link(id, slot)
      return true
    },
    async unsubscribe(id, slot) {
      if (!held.get(id)?.has(slot)) return
      await storage.delete([keyOf(id, slot)])
      unlink(id, slot)
    },
    drop,
    async prune(open) {
      for (const id of [...held.keys()]) if (!open.has(id)) await drop(id)
    },
  }
}

type Frame =
  | { t: "sub"; room: string; key: string }
  | { t: "unsub"; room: string; key: string }
  | { t: "set"; room: string; key: string; value: unknown }

class Refusal {
  constructor(
    readonly status: number,
    readonly message: string,
  ) {}
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isName = (value: unknown): value is string =>
  typeof value === "string" && value !== "" && value.length <= MAX_NAME_LENGTH
const slotOf = (room: string, key: string) => JSON.stringify([room, key])

function readFrame(message: string | Uint8Array): Frame | Refusal {
  const invalid = new Refusal(400, "Invalid synced state message")
  if (typeof message !== "string") return invalid
  let frame: unknown
  try {
    frame = JSON.parse(message)
  } catch {
    return invalid
  }
  if (
    !isRecord(frame) ||
    (frame.t !== "sub" && frame.t !== "unsub" && frame.t !== "set") ||
    (frame.t === "set" && !Object.hasOwn(frame, "value"))
  )
    return invalid
  if (
    !isName(frame.room) ||
    !isName(frame.key) ||
    new TextEncoder().encode(slotOf(frame.room, frame.key)).byteLength > MAX_SLOT_BYTES
  )
    return new Refusal(400, `Synced room and key must be non-empty strings of at most ${MAX_NAME_LENGTH} characters`)
  return frame as Frame
}

function byteLength(text: string): number {
  return text.length * 3 <= MAX_VALUE_BYTES ? text.length : new TextEncoder().encode(text).byteLength
}

const valFrame = (room: string, key: string, json: string | undefined) =>
  `{"t":"val","room":${JSON.stringify(room)},"key":${JSON.stringify(key)}${json === undefined ? "" : `,"value":${json}`}}`

function errFrame(message: string | Uint8Array, refusal: Refusal): string {
  let frame: unknown
  try {
    frame = typeof message === "string" ? JSON.parse(message) : undefined
  } catch {}
  const { room, key }: Record<string, unknown> = isRecord(frame) ? frame : {}
  return JSON.stringify({
    t: "err",
    ...(typeof room === "string" ? { room } : {}),
    ...(typeof key === "string" ? { key } : {}),
    status: refusal.status,
    message: refusal.message,
  })
}

function send(peer: WebSocketPeer, frame: string): void {
  try {
    peer.send(frame)
  } catch {
    // workerd throws on a send to a socket that is closing; that peer must not stop the others.
  }
}

let warned = false

/** The hooks of the synced state route over `store`; `hooks` holds `syncedState:access`. */
export function syncedSocket(
  store: SyncedStore,
  options: SyncedStateOptions,
  hooks: Hooks<ServerHooks>,
): WebSocketHooks & WebSocketOptions {
  const open = new Map<string, WebSocketPeer>()

  /** A socket object woken after hibernation rebuilt its peers without `open`, so a subscriber not seen yet is looked up among the route's peers. */
  function peerOf(id: string, from: WebSocketPeer): WebSocketPeer | undefined {
    const known = open.get(id)
    if (known) return known
    for (const peer of from.peers) if (!open.has(peer.id)) open.set(peer.id, peer)
    return open.get(id)
  }

  async function allowed(
    peer: WebSocketPeer,
    room: string,
    key: string,
    mode: "read" | "write",
  ): Promise<Refusal | undefined> {
    try {
      await hooks.callHook("syncedState:access", { event: peerEvent(peer) as HamurEvent, room, key, mode })
      return undefined
    } catch (error) {
      return isHamurError(error) ? new Refusal(error.status, error.message) : new Refusal(403, "Forbidden")
    }
  }

  async function handle(peer: WebSocketPeer, frame: Frame): Promise<Refusal | undefined> {
    const { room, key } = frame
    const slot = slotOf(room, key)
    if (frame.t === "unsub") {
      await store.serial(() => store.unsubscribe(peer.id, slot))
      return undefined
    }
    if (frame.t === "sub") {
      const refused = await allowed(peer, room, key, "read")
      if (refused) {
        await store.serial(() => store.unsubscribe(peer.id, slot))
        return refused
      }
      return store.serial(async () => {
        if (peer.readyState !== 1) return undefined
        if (!(await store.subscribe(peer.id, slot, options.maxSubscriptions)))
          return new Refusal(413, `A synced state socket holds at most ${options.maxSubscriptions} subscriptions`)
        send(peer, valFrame(room, key, await store.read(slot)))
        return undefined
      })
    }
    const json = JSON.stringify(frame.value)
    if (byteLength(json) > MAX_VALUE_BYTES) return new Refusal(413, `Synced value is above ${MAX_VALUE_BYTES} bytes`)
    const refused = await allowed(peer, room, key, "write")
    if (refused) return refused
    return store.serial(async () => {
      if (!(await store.write(slot, json, options.maxKeys))) return new Refusal(413, "Synced state is full")
      const out = valFrame(room, key, json)
      const gone: string[] = []
      for (const id of store.subscribers(slot)) {
        const reader = peerOf(id, peer)
        if (reader) send(reader, out)
        else gone.push(id)
      }
      for (const id of gone) await store.drop(id)
      return undefined
    })
  }

  return {
    open(peer) {
      open.set(peer.id, peer)
      if (warned || hasHook(hooks, "syncedState:access")) return
      warned = true
      useLogger().child({ name: "hamur" }).warn(diagnostic("HAMUR_W2036", NO_ACCESS_HOOK))
    },
    async message(peer, message) {
      const frame = readFrame(message)
      let refused: Refusal | undefined
      try {
        refused = frame instanceof Refusal ? frame : await handle(peer, frame)
      } catch (error) {
        send(peer, errFrame(message, new Refusal(500, "Internal Server Error")))
        await reportError(peerEvent(peer), error, "websocket", { handled: false })
        return
      }
      if (refused) send(peer, errFrame(message, refused))
    },
    close(peer) {
      open.delete(peer.id)
      return store.serial(() => store.drop(peer.id))
    },
  }
}
