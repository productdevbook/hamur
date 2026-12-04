import { expect, test } from "bun:test"
import { memoryStorage, syncedStore } from "./synced-state.ts"

const A = "00000000-0000-4000-8000-00000000000a"
const B = "00000000-0000-4000-8000-00000000000b"
const slot = (key: string) => JSON.stringify(["r", key])

test("a failed first load is tried again on the next operation", async () => {
  const storage = memoryStorage()
  let fail = true
  const list = storage.list
  storage.list = async (options) => {
    if (fail) throw new Error("storage down")
    return list(options)
  }
  const store = syncedStore(storage)
  await expect(store.serial(() => store.subscribe(A, slot("k"), 10))).rejects.toThrow("storage down")
  fail = false
  expect(await store.serial(() => store.subscribe(A, slot("k"), 10))).toBe(true)
  expect([...store.subscribers(slot("k"))]).toEqual([A])
})

test("each subscription is one storage key, a store over the same storage loads them back, and the cap counts per peer", async () => {
  const storage = memoryStorage()
  const store = syncedStore(storage)
  await store.serial(async () => {
    expect(await store.subscribe(A, slot("a"), 2)).toBe(true)
    expect(await store.subscribe(A, slot("b"), 2)).toBe(true)
    expect(await store.subscribe(A, slot("a"), 2)).toBe(true)
    expect(await store.subscribe(A, slot("c"), 2)).toBe(false)
    expect(await store.subscribe(B, slot("c"), 2)).toBe(true)
  })
  expect([...(await storage.list({ prefix: "hamur:synced:s:" })).keys()].sort()).toEqual([
    `hamur:synced:s:${A}:${slot("a")}`,
    `hamur:synced:s:${A}:${slot("b")}`,
    `hamur:synced:s:${B}:${slot("c")}`,
  ])
  const woken = syncedStore(storage)
  await woken.serial(() => woken.unsubscribe(A, slot("b")))
  expect([
    [...woken.subscribers(slot("a"))],
    [...woken.subscribers(slot("b"))],
    [...woken.subscribers(slot("c"))],
  ]).toEqual([[A], [], [B]])
  expect(await woken.serial(() => woken.subscribe(A, slot("c"), 2))).toBe(true)
})

test("prune drops every peer that is not open, from memory and storage", async () => {
  const storage = memoryStorage()
  const store = syncedStore(storage)
  await store.serial(async () => {
    await store.subscribe(A, slot("k"), 10)
    await store.subscribe(B, slot("k"), 10)
    await store.prune(new Set([B]))
  })
  expect([...store.subscribers(slot("k"))]).toEqual([B])
  expect([...(await storage.list({ prefix: "hamur:synced:s:" })).keys()]).toEqual([`hamur:synced:s:${B}:${slot("k")}`])
})
