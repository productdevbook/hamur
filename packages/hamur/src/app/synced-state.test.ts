import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import { LIVE_RETRY } from "./live-query.ts"

type Listener = (event?: unknown) => void
const KEYS = ["WebSocket", "location", "addEventListener", "removeEventListener"] as const
const saved = new Map<string, PropertyDescriptor | undefined>()
let windowListeners: Map<string, Set<Listener>>
let sockets: FakeSocket[]
let loaded = 0

class FakeSocket {
  binaryType = "blob"
  sent: string[] = []
  closed = false
  onopen: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onclose: ((event: { code: number; reason: string }) => void) | null = null

  constructor(readonly url: string) {
    sockets.push(this)
  }

  send(data: string) {
    this.sent.push(data)
  }

  close(code?: number) {
    if (code !== undefined && code !== 1000 && !(code >= 3000 && code <= 4999))
      throw new DOMException(
        `Failed to execute 'close' on 'WebSocket': The close code must be either 1000, or between 3000 and 4999. ${code} is neither.`,
        "InvalidAccessError",
      )
    this.closed = true
    this.onclose?.({ code: 1005, reason: "" })
  }

  open() {
    this.onopen?.()
  }

  receive(frame: unknown) {
    this.onmessage?.({ data: JSON.stringify(frame) })
  }

  drop() {
    this.onclose?.({ code: 1006, reason: "" })
  }

  frames() {
    return this.sent.map((frame) => JSON.parse(frame) as Record<string, unknown>)
  }
}

const last = () => sockets.at(-1)!
const fire = (type: string, event: object = {}) => {
  for (const fn of [...(windowListeners.get(type) ?? [])]) fn(event)
}

async function fresh() {
  const [synced, socket] = await Promise.all([import(`./synced-state.ts?case=${++loaded}`), import("./websocket.ts")])
  socket.setSocketRoutes("/")
  synced.setSyncedRoute("/_hamur/synced")
  return synced as typeof import("./synced-state.ts")
}

beforeEach(() => {
  jest.useFakeTimers()
  windowListeners = new Map()
  sockets = []
  const fakes: Record<string, unknown> = {
    WebSocket: FakeSocket,
    location: { protocol: "http:", host: "app.test" },
    addEventListener: (type: string, fn: Listener) =>
      void (windowListeners.get(type) ?? windowListeners.set(type, new Set()).get(type)!).add(fn),
    removeEventListener: (type: string, fn: Listener) => void windowListeners.get(type)?.delete(fn),
  }
  for (const key of KEYS) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  }
})

afterEach(() => {
  for (const socket of sockets) socket.drop()
  jest.useRealTimers()
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete (globalThis as Record<string, unknown>)[key]
  }
})

test("every key of a page shares one socket and subscribes when it opens", async () => {
  const { syncedState } = await fresh()
  syncedState("a", 0).subscribe(() => {})
  syncedState("b", "x", { room: "r" }).subscribe(() => {})
  expect(sockets).toHaveLength(1)
  expect(last().url).toBe("ws://app.test/_hamur/synced")
  last().open()
  expect(last().frames()).toEqual([
    { t: "sub", room: "default", key: "a" },
    { t: "sub", room: "r", key: "b" },
  ])
})

test("a val replaces the value and reaches subscribers; connected follows the socket", async () => {
  const { syncedState } = await fresh()
  const state = syncedState("a", 0)
  const heard: number[] = []
  state.subscribe((value) => void heard.push(value))
  expect([state.connected, state.get()]).toEqual([false, 0])
  last().open()
  last().receive({ t: "val", room: "default", key: "a" })
  expect(heard).toEqual([])
  last().receive({ t: "val", room: "default", key: "a", value: 5 })
  expect([state.connected, state.get(), heard]).toEqual([true, 5, [5]])
})

test("after a drop it reconnects after 1 s doubling to 30 s, subscribes every key again, and at once on online", async () => {
  const { syncedState } = await fresh()
  syncedState("a", 0).subscribe(() => {})
  syncedState("b", 0).subscribe(() => {})
  last().open()
  last().drop()
  expect(sockets).toHaveLength(1)
  jest.advanceTimersByTime(LIVE_RETRY.first - 1)
  expect(sockets).toHaveLength(1)
  jest.advanceTimersByTime(1)
  expect(sockets).toHaveLength(2)
  last().drop()
  jest.advanceTimersByTime(LIVE_RETRY.first * 2 - 1)
  expect(sockets).toHaveLength(2)
  jest.advanceTimersByTime(1)
  expect(sockets).toHaveLength(3)
  last().open()
  expect(last().frames()).toEqual([
    { t: "sub", room: "default", key: "a" },
    { t: "sub", room: "default", key: "b" },
  ])
  last().drop()
  jest.advanceTimersByTime(LIVE_RETRY.first)
  expect(sockets).toHaveLength(4)
  for (let i = 0; i < 8; i++) {
    last().drop()
    jest.advanceTimersByTime(LIVE_RETRY.max)
  }
  const before = sockets.length
  last().drop()
  jest.advanceTimersByTime(LIVE_RETRY.max - 1)
  expect(sockets).toHaveLength(before)
  fire("online")
  expect(sockets).toHaveLength(before + 1)
})

test("unsub is sent when the last subscriber of a key leaves, and the socket closes with no key left", async () => {
  const { syncedState } = await fresh()
  const one = syncedState("a", 0).subscribe(() => {})
  const two = syncedState("a", 0).subscribe(() => {})
  last().open()
  one()
  expect(last().frames()).toEqual([{ t: "sub", room: "default", key: "a" }])
  two()
  expect(last().frames().at(-1)).toEqual({ t: "unsub", room: "default", key: "a" })
  await Promise.resolve()
  expect(last().closed).toBe(true)
  jest.advanceTimersByTime(LIVE_RETRY.max)
  expect(sockets).toHaveLength(1)
})

test("an err is that key's error and the socket stays open; the next val clears it", async () => {
  const { syncedState } = await fresh()
  const a = syncedState("a", 0)
  const b = syncedState("b", 0)
  a.subscribe(() => {})
  b.subscribe(() => {})
  last().open()
  last().receive({ t: "err", room: "default", key: "a", status: 403, message: "Forbidden" })
  expect([a.error?.status, a.error?.message, b.error, a.connected, last().closed]).toEqual([
    403,
    "Forbidden",
    undefined,
    true,
    false,
  ])
  last().receive({ t: "val", room: "default", key: "a", value: 1 })
  expect(a.error).toBeUndefined()
})

test("a set before the socket opens changes the local value at once and is sent after open", async () => {
  const { syncedState } = await fresh()
  const state = syncedState("a", 0)
  const heard: number[] = []
  state.subscribe((value) => void heard.push(value))
  state.set(7)
  expect([state.get(), heard, last().sent]).toEqual([7, [7], []])
  last().open()
  expect(last().frames()).toEqual([
    { t: "sub", room: "default", key: "a" },
    { t: "set", room: "default", key: "a", value: 7 },
  ])
  state.set(8)
  expect(last().frames().at(-1)).toEqual({ t: "set", room: "default", key: "a", value: 8 })
})

test("a set with no subscriber opens the socket, sends, and closes it again", async () => {
  const { syncedState } = await fresh()
  syncedState("a", 0).set(1)
  last().open()
  expect(last().frames()).toEqual([{ t: "set", room: "default", key: "a", value: 1 }])
  await Promise.resolve()
  expect(last().closed).toBe(true)
})

test("the socket goes to the path #hamur/client-paths gives", async () => {
  const { syncedState, setSyncedRoute } = await fresh()
  setSyncedRoute("/live/sync")
  syncedState("a", 0).subscribe(() => {})
  expect(last().url).toBe("ws://app.test/live/sync")
})

test("with server.syncedState off nothing opens and get() stays initial", async () => {
  const { syncedState, setSyncedRoute } = await fresh()
  setSyncedRoute(undefined)
  const state = syncedState("a", 3)
  state.subscribe(() => {})
  state.set(4)
  expect([sockets, state.get(), state.connected]).toEqual([[], 3, false])
})

test("pagehide closes the socket without a retry; pageshow persisted reopens it and subscribes every key again", async () => {
  const { syncedState } = await fresh()
  const a = syncedState("a", 0)
  a.subscribe(() => {})
  syncedState("b", 0).subscribe(() => {})
  last().open()
  expect(a.connected).toBe(true)
  fire("pagehide")
  expect(last().closed).toBe(true)
  expect(a.connected).toBe(false)
  jest.advanceTimersByTime(LIVE_RETRY.max * 2)
  expect(sockets).toHaveLength(1)
  fire("pageshow", { persisted: true })
  expect(sockets).toHaveLength(2)
  last().open()
  expect(a.connected).toBe(true)
  expect(last().frames()).toEqual([
    { t: "sub", room: "default", key: "a" },
    { t: "sub", room: "default", key: "b" },
  ])
})

test("idle rooms share surviving handles but release abandoned values", async () => {
  jest.useRealTimers()
  const { syncedState } = await fresh()
  const held = syncedState("held", { count: 1 })
  const leave = () => {
    const state = syncedState("gone", { count: 2 })
    state.subscribe(() => {})()
    return new WeakRef(state.get())
  }
  const gone = leave()
  for (let index = 0; index < 128; index++) syncedState(String(index), 0)
  await new Promise<void>((resolve) => setImmediate(resolve))
  Bun.gc(true)
  expect(gone.deref()).toBeUndefined()
  expect(syncedState("held", { count: 0 }).get()).toBe(held.get())
})

test("an open socket keeps a recent write across collection without a retained handle", async () => {
  jest.useRealTimers()
  const { syncedState } = await fresh()
  syncedState("active", 0).subscribe(() => {})
  last().open()
  syncedState("k", 0).set(5)
  await new Promise<void>((resolve) => setImmediate(resolve))
  Bun.gc(true)
  expect(syncedState("k", 0).get()).toBe(5)
})
