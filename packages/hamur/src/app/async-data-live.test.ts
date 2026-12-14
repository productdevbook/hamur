import { expect, test } from "bun:test"
import { createAsyncData } from "./async-data.ts"
import { createError } from "./error.ts"
import { createLiveQuery } from "./live-connection.ts"
import { firstValueQuery } from "./live-query.ts"
import { parse, stringify } from "../shared/serialize.ts"

const KEY = "$fn:0123456789abcdef:00000000000000ff"

/** One live connection at a time, fed by hand. */
function source() {
  const connections: Array<{ signal: AbortSignal; send(value: number): void }> = []
  let opened!: () => void
  let next = new Promise<void>((resolve) => (opened = resolve))
  const open = async (signal: AbortSignal): Promise<AsyncIterable<number>> => {
    const items: number[] = []
    let wake = () => {}
    connections.push({ signal, send: (value) => (items.push(value), wake()) })
    signal.addEventListener("abort", () => wake(), { once: true })
    const announce = opened
    next = new Promise<void>((resolve) => (opened = resolve))
    announce()
    return (async function* () {
      for (;;) {
        while (!items.length && !signal.aborted) await new Promise<void>((resolve) => (wake = resolve))
        signal.throwIfAborted()
        yield items.shift()!
      }
    })()
  }
  return { open, connections, opened: () => next }
}

function changes(store: ReturnType<typeof createAsyncData>, key: string) {
  let heard!: () => void
  let next = new Promise<void>((resolve) => (heard = resolve))
  const stop = store.subscribe(key, () => {
    const announce = heard
    next = new Promise<void>((resolve) => (heard = resolve))
    announce()
  })
  return { next: () => next, stop }
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

test("the store stores a live handler's first value, then each later value, with one subscription that ends with the entry", async () => {
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  const store = createAsyncData()
  let calls = 0
  const waiting = opened()
  const handler = () => (calls++, query)
  expect(store.fetch(KEY, handler).status).toBe("pending")
  store.fetch(KEY, handler)
  await waiting
  connections[0]!.send(1)
  await store.get(KEY)!.promise
  expect(store.get(KEY)).toMatchObject({ status: "success", data: 1 })
  const seen = changes(store, KEY)
  const changed = seen.next()
  connections[0]!.send(2)
  await changed
  expect(store.get(KEY)).toMatchObject({ status: "success", data: 2, error: undefined })
  expect([calls, connections.length]).toEqual([1, 1])
  seen.stop()
  await flush()
  expect([store.has(KEY), connections[0]!.signal.aborted]).toEqual([false, true])
})

test("transform and pick apply to every value of a live handler", async () => {
  const { open, connections, opened } = source()
  const store = createAsyncData()
  const waiting = opened()
  store.fetch<{ n: number; raw: number }, number>(KEY, () => createLiveQuery(open) as never, {
    transform: (value: number) => ({ n: value * 2, raw: value }),
    pick: ["n"],
  })
  await waiting
  connections[0]!.send(1)
  await store.get(KEY)!.promise
  const seen = changes(store, KEY)
  const changed = seen.next()
  connections[0]!.send(4)
  await changed
  expect(store.get(KEY)?.data).toEqual({ n: 8 })
  seen.stop()
})

test("on the server the first value goes into the payload marked live; the client restores it, keeps it through hydration and follows the next values", async () => {
  const server = createAsyncData({ ssr: true })
  server.fetch(KEY, () => firstValueQuery(async () => 1))
  await server.settled()
  const saved = server.dump()
  expect(saved).toEqual({ [KEY]: { data: 1, live: true } })

  const client = createAsyncData({ initial: parse(stringify(saved)) as typeof saved })
  const { open, connections, opened } = source()
  const query = createLiveQuery(open)
  let calls = 0
  const waiting = opened()
  const entry = client.fetch(KEY, () => (calls++, query), { cached: 1 })
  expect(entry).toMatchObject({ status: "success", data: 1 })
  await waiting
  expect([calls, client.get(KEY)?.status]).toEqual([1, "success"])
  client.fetch(KEY, () => (calls++, query), { cached: 1 })
  expect(calls).toBe(1)
  const seen = changes(client, KEY)
  connections[0]!.send(5)
  await flush()
  expect(client.get(KEY)).toMatchObject({ status: "success", data: 1 })
  const changed = seen.next()
  client.endHydration()
  await changed
  expect(client.get(KEY)).toMatchObject({ status: "success", data: 5 })
  seen.stop()
  await flush()
  expect(connections[0]!.signal.aborted).toBe(true)
})

test("with an async transform a later live value is not overwritten by an earlier one that transforms slower", async () => {
  const { open, connections, opened } = source()
  const store = createAsyncData()
  const slow = new Map<number, Promise<void>>()
  let release!: () => void
  slow.set(2, new Promise<void>((resolve) => (release = resolve)))
  const waiting = opened()
  store.fetch<number, number>(KEY, () => createLiveQuery(open) as never, {
    transform: async (value: number) => (await slow.get(value), value * 10),
  })
  await waiting
  connections[0]!.send(1)
  await store.get(KEY)!.promise
  const seen = changes(store, KEY)
  const changed = seen.next()
  connections[0]!.send(2)
  connections[0]!.send(3)
  await changed
  expect(store.get(KEY)?.data).toBe(30)
  release()
  await flush()
  expect(store.get(KEY)?.data).toBe(30)
  seen.stop()
})

test("refresh() of a live entry that got a 4xx asks the server again", async () => {
  const { open, connections, opened } = source()
  const query = createLiveQuery(async (signal) => {
    const values = await open(signal)
    return (async function* () {
      for await (const value of values) {
        if (value < 0) throw createError({ status: 401 })
        yield value
      }
    })()
  })
  const store = createAsyncData()
  const handler = () => query
  let waiting = opened()
  const seen = changes(store, KEY)
  store.fetch(KEY, handler)
  await waiting
  connections[0]!.send(-1)
  await store.get(KEY)!.promise
  expect(store.get(KEY)).toMatchObject({ status: "error" })
  waiting = opened()
  const refreshed = store.refresh(KEY)
  await waiting
  connections[1]!.send(6)
  await refreshed
  expect(store.get(KEY)).toMatchObject({ status: "success", data: 6, error: undefined })
  seen.stop()
})
