import { afterEach, expect, spyOn, test } from "bun:test"
import { createError } from "./error.ts"
import { redirect } from "./redirect.ts"
import { createLiveQuery, sharedLiveQuery, signalledQuery } from "./live-connection.ts"
import { firstValueQuery, isLiveQuery, LIVE_RETRY, type LiveQuery } from "./live-query.ts"

const restores: Array<() => void> = []
afterEach(() => restores.splice(0).forEach((restore) => restore()))

interface Connection {
  signal: AbortSignal
  send(value: number): void
  end(): void
  fail(error: unknown): void
}

/** A source whose connections the test drives: each `open` is one connection, fed by hand. */
function source() {
  const connections: Connection[] = []
  let opened!: () => void
  let next = new Promise<void>((resolve) => (opened = resolve))
  const open = async (signal: AbortSignal): Promise<AsyncIterable<number>> => {
    const items: Array<{ value: number } | { end: true } | { error: unknown }> = []
    let wake = () => {}
    const push = (item: (typeof items)[number]) => (items.push(item), wake())
    connections.push({
      signal,
      send: (value) => push({ value }),
      end: () => push({ end: true }),
      fail: (error) => push({ error }),
    })
    signal.addEventListener("abort", () => wake(), { once: true })
    const announce = opened
    next = new Promise<void>((resolve) => (opened = resolve))
    announce()
    return (async function* () {
      for (;;) {
        while (!items.length && !signal.aborted) await new Promise<void>((resolve) => (wake = resolve))
        signal.throwIfAborted()
        const item = items.shift()!
        if ("end" in item) return
        if ("error" in item) throw item.error
        yield item.value
      }
    })()
  }
  return { open, connections, opened: () => next }
}

/** The waits between attempts, run by hand. */
function waits() {
  const list: Array<{ ms: number; run: () => void }> = []
  let added!: () => void
  let next = new Promise<void>((resolve) => (added = resolve))
  const set = spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void, ms?: number) => {
    list.push({ ms: ms ?? 0, run })
    const announce = added
    next = new Promise<void>((resolve) => (added = resolve))
    announce()
    return 0
  }) as typeof setTimeout)
  const clear = spyOn(globalThis, "clearTimeout").mockImplementation((() => {}) as typeof clearTimeout)
  restores.push(() => (set.mockRestore(), clear.mockRestore()))
  return { list, added: () => next }
}

function listen<T>(query: LiveQuery<T>): { seen: T[]; next(): Promise<T>; stop(): void } {
  const seen: T[] = []
  let heard!: (value: T) => void
  let next = new Promise<T>((resolve) => (heard = resolve))
  const stop = query.subscribe((value) => {
    seen.push(value)
    const announce = heard
    next = new Promise<T>((resolve) => (heard = resolve))
    announce(value)
  })
  return { seen, next: () => next, stop }
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

test("one key gives one query and one connection; each value reaches every subscriber; it closes a microtask after the last unsubscribe", async () => {
  const { open, connections, opened } = source()
  const query = sharedLiveQuery("$fn:a:1", open)
  expect(isLiveQuery(query)).toBe(true)
  expect(sharedLiveQuery("$fn:a:1", open)).toBe(query)
  const waiting = opened()
  const one = listen(query)
  const two = listen(sharedLiveQuery("$fn:a:1", open))
  await waiting
  const heard = one.next()
  connections[0]!.send(1)
  expect(await heard).toBe(1)
  expect([one.seen, two.seen, query.current, query.connected]).toEqual([[1], [1], 1, true])
  one.stop()
  await flush()
  expect(connections[0]!.signal.aborted).toBe(false)
  two.stop()
  expect(connections[0]!.signal.aborted).toBe(false)
  await Promise.resolve()
  expect([connections[0]!.signal.aborted, query.connected, connections.length]).toEqual([true, false, 1])
  expect(sharedLiveQuery("$fn:a:1", open)).toBe(query)
})

test("a closed query that is subscribed again is still the one its key gives, so the key keeps one connection", async () => {
  const { open, connections, opened } = source()
  const kept = sharedLiveQuery("$fn:b:1", open)
  let waiting = opened()
  const first = listen(kept)
  await waiting
  first.stop()
  await flush()
  expect(connections[0]!.signal.aborted).toBe(true)
  waiting = opened()
  const again = listen(kept)
  await waiting
  const other = listen(sharedLiveQuery("$fn:b:1", open))
  await flush()
  expect([connections.length, connections[1]!.signal.aborted]).toEqual([2, false])
  again.stop()
  other.stop()
})

test("an unsubscribe and a subscribe in one task keep the connection", async () => {
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  const waiting = opened()
  const first = listen(query)
  await waiting
  first.stop()
  const second = listen(query)
  await flush()
  expect([connections.length, connections[0]!.signal.aborted]).toEqual([1, false])
  second.stop()
})

test("a then given a signal is dropped when the signal aborts, and the query closes when nothing else holds it", async () => {
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  const caller = new AbortController()
  const waiting = opened()
  const first = signalledQuery(query, caller.signal).then(
    () => "value",
    () => "dropped",
  )
  await waiting
  caller.abort()
  expect(await first).toBe("dropped")
  await flush()
  expect([connections[0]!.signal.aborted, query.connected]).toEqual([true, false])
})

test("a subscriber that throws is reported; the others hear the value and the connection stays", async () => {
  const reported: unknown[] = []
  const saved = Object.getOwnPropertyDescriptor(globalThis, "reportError")
  Object.defineProperty(globalThis, "reportError", {
    value: (error: unknown) => void reported.push(error),
    configurable: true,
    writable: true,
  })
  restores.push(() =>
    saved
      ? Object.defineProperty(globalThis, "reportError", saved)
      : delete (globalThis as Record<string, unknown>).reportError,
  )
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  const waiting = opened()
  const boom = new Error("listener")
  const stop = query.subscribe(() => {
    throw boom
  })
  const other = listen(query)
  await waiting
  const heard = other.next()
  connections[0]!.send(1)
  expect(await heard).toBe(1)
  await flush()
  expect([reported, connections.length, connections[0]!.signal.aborted, query.connected]).toEqual([
    [boom],
    1,
    false,
    true,
  ])
  stop()
  other.stop()
})

test("reconnect() after a 4xx or event: end asks the server again, and a then after it waits for the new value", async () => {
  const time = waits()
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  let waiting = opened()
  const heard = listen(query)
  await waiting
  connections[0]!.fail(createError({ status: 401 }))
  await flush()
  expect([query.error?.status, query.connected]).toEqual([401, false])
  waiting = opened()
  query.reconnect()
  const fresh = query.then((value) => value)
  await waiting
  connections[1]!.send(7)
  expect(await fresh).toBe(7)
  connections[1]!.end()
  await flush()
  expect(query.connected).toBe(false)
  waiting = opened()
  query.reconnect()
  const after = query.then((value) => value)
  await waiting
  connections[2]!.send(8)
  expect([await after, connections.length, time.list.length]).toEqual([8, 3, 0])
  heard.stop()
})

test("then opens the query, resolves with the first value and lets it close; a later then resolves with current at once", async () => {
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  const waiting = opened()
  const first = query.then((value) => value * 10)
  await waiting
  connections[0]!.send(4)
  expect(await first).toBe(40)
  await flush()
  expect(connections[0]!.signal.aborted).toBe(true)
  expect(await query).toBe(4)
  expect(connections).toHaveLength(1)
})

test("an error below 500 before any value rejects then, sets error and stops; once closed, the next then asks again; a redirect stops as well", async () => {
  const time = waits()
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  const waiting = opened()
  const first = query.then(
    () => "value",
    (error: { status: number }) => error.status,
  )
  await waiting
  connections[0]!.fail(createError({ status: 401 }))
  expect(await first).toBe(401)
  await flush()
  expect([query.error?.status, query.connected, connections.length, time.list.length]).toEqual([401, false, 1, 0])
  const reopened = opened()
  const again = query.then((value) => value)
  await reopened
  expect([query.error, connections.length]).toEqual([undefined, 2])
  connections[1]!.send(5)
  expect(await again).toBe(5)
  await flush()

  const target = redirect("/login")
  const other = source()
  const redirected = createLiveQuery(other.open)
  const opening = other.opened()
  const outcome = redirected.then(
    () => "value",
    (error: unknown) => error,
  )
  await opening
  other.connections[0]!.fail(target)
  expect(await outcome).toBe(target)
  await flush()
  expect([other.connections.length, time.list.length, redirected.connected]).toEqual([1, 0, false])
})

test("a 5xx or a dropped connection reconnects after 1 s doubling to 30 s; a value resets the backoff and clears error", async () => {
  const time = waits()
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  let waiting = opened()
  const heard = listen(query)
  const first = query.then(
    () => "value",
    (error: { status: number }) => error.status,
  )
  await waiting
  connections[0]!.fail(createError({ status: 503 }))
  expect(await first).toBe(503)
  await flush()
  const delays = [time.list.at(-1)!.ms]
  for (let attempt = 2; attempt <= 7; attempt++) {
    waiting = opened()
    time.list.at(-1)!.run()
    await waiting
    const added = time.added()
    connections.at(-1)!.fail(attempt % 2 ? createError({ status: 502 }) : new TypeError("Failed to fetch"))
    await added
    delays.push(time.list.at(-1)!.ms)
  }
  expect(delays).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000])
  expect(query.error?.status).toBe(502)
  waiting = opened()
  time.list.at(-1)!.run()
  await waiting
  const value = heard.next()
  connections.at(-1)!.send(9)
  expect(await value).toBe(9)
  expect([query.current, query.error, query.connected]).toEqual([9, undefined, true])
  const added = time.added()
  connections.at(-1)!.fail(new TypeError("Failed to fetch"))
  await added
  expect(time.list.at(-1)!.ms).toBe(LIVE_RETRY.first)
  heard.stop()
  await flush()
})

test("the online event and reconnect() end a wait at once; reconnect() resets the backoff", async () => {
  const time = waits()
  const listeners = new Map<string, Set<() => void>>()
  const saved = {
    add: Object.getOwnPropertyDescriptor(globalThis, "addEventListener"),
    remove: Object.getOwnPropertyDescriptor(globalThis, "removeEventListener"),
  }
  Object.defineProperty(globalThis, "addEventListener", {
    value: (type: string, fn: () => void) =>
      void (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(fn),
    configurable: true,
    writable: true,
  })
  Object.defineProperty(globalThis, "removeEventListener", {
    value: (type: string, fn: () => void) => void listeners.get(type)?.delete(fn),
    configurable: true,
    writable: true,
  })
  restores.push(() => {
    for (const [key, descriptor] of [
      ["addEventListener", saved.add],
      ["removeEventListener", saved.remove],
    ] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete (globalThis as Record<string, unknown>)[key]
    }
  })
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  let waiting = opened()
  const heard = listen(query)
  await waiting
  let added = time.added()
  connections[0]!.fail(new TypeError("Failed to fetch"))
  await added
  waiting = opened()
  for (const fn of [...(listeners.get("online") ?? [])]) fn()
  await waiting
  expect(connections).toHaveLength(2)
  added = time.added()
  connections[1]!.fail(createError({ status: 500 }))
  await added
  expect(time.list.at(-1)!.ms).toBe(2000)
  waiting = opened()
  query.reconnect()
  await waiting
  added = time.added()
  connections[2]!.fail(createError({ status: 500 }))
  await added
  expect(time.list.at(-1)!.ms).toBe(1000)
  waiting = opened()
  query.reconnect()
  await waiting
  expect(connections.map(({ signal }) => signal.aborted)).toEqual([false, false, false, false])
  waiting = opened()
  query.reconnect()
  await waiting
  expect(connections[3]!.signal.aborted).toBe(true)
  expect(connections).toHaveLength(5)
  heard.stop()
})

test("event: end keeps current, sets connected to false and does not reconnect while held", async () => {
  const time = waits()
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  const waiting = opened()
  const heard = listen(query)
  await waiting
  const value = heard.next()
  connections[0]!.send(3)
  await value
  connections[0]!.end()
  await flush()
  expect([query.current, query.connected, connections.length, time.list.length]).toEqual([3, false, 1, 0])
  const again = listen(query)
  await flush()
  expect(connections).toHaveLength(1)
  heard.stop()
  again.stop()
})

test("a query called in process runs its first value once, at the first then or subscribe", async () => {
  let runs = 0
  const query = firstValueQuery(async () => ++runs)
  expect(runs).toBe(0)
  const heard: number[] = []
  query.subscribe((value) => heard.push(value))
  expect(await query).toBe(1)
  expect(await query).toBe(1)
  expect([runs, heard, query.current, query.connected]).toEqual([1, [1], 1, false])
  const failing = firstValueQuery(async () => {
    throw createError({ status: 404 })
  })
  expect(
    await failing.then(
      () => 0,
      (error: { status: number }) => error.status,
    ),
  ).toBe(404)
  expect(failing.error?.status).toBe(404)
})

test("pagehide aborts the connection with no retry; pageshow persisted opens it again for the holders", async () => {
  const time = waits()
  const listeners = new Map<string, Set<(event: object) => void>>()
  const saved = {
    add: Object.getOwnPropertyDescriptor(globalThis, "addEventListener"),
    remove: Object.getOwnPropertyDescriptor(globalThis, "removeEventListener"),
  }
  Object.defineProperty(globalThis, "addEventListener", {
    value: (type: string, fn: (event: object) => void) =>
      void (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(fn),
    configurable: true,
    writable: true,
  })
  Object.defineProperty(globalThis, "removeEventListener", {
    value: (type: string, fn: (event: object) => void) => void listeners.get(type)?.delete(fn),
    configurable: true,
    writable: true,
  })
  restores.push(() => {
    for (const [key, descriptor] of [
      ["addEventListener", saved.add],
      ["removeEventListener", saved.remove],
    ] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete (globalThis as Record<string, unknown>)[key]
    }
  })
  const fire = (type: string, event: object = {}) => {
    for (const fn of [...(listeners.get(type) ?? [])]) fn(event)
  }
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  let waiting = opened()
  const heard = listen(query)
  await waiting
  connections[0]!.send(1)
  await heard.next()
  fire("pagehide")
  expect([connections[0]!.signal.aborted, query.connected, time.list]).toEqual([true, false, []])
  fire("pageshow", { persisted: false })
  expect(connections).toHaveLength(1)
  waiting = opened()
  fire("pageshow", { persisted: true })
  await waiting
  expect(connections).toHaveLength(2)
  connections[1]!.send(2)
  await heard.next()
  expect(heard.seen).toEqual([1, 2])
  heard.stop()
  await Promise.resolve()
  expect([listeners.get("pagehide")?.size, listeners.get("pageshow")?.size]).toEqual([0, 0])
})
