import { afterAll, beforeAll, expect, test } from "bun:test"
import { mountStorage, unmountStorage, useStorage, type StorageDriver } from "hamur/server"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import {
  answerItem,
  answerKeys,
  answerMounts,
  answerUnknown,
  fromHex,
  ITEM_MAX_BYTES,
  KEYS_MAX,
  parseItem,
  toHex,
  unwatchMounts,
  watchMounts,
  type StorageChange,
} from "./storage.ts"

const MOUNT = "c864-tab"
const BASE = "http://localhost:3000/_hamur/devtools/api/storage"
const JSON_TYPE: Record<string, string> = { "content-type": "application/json" }

beforeAll(() => void mountStorage(MOUNT, memoryDriver({})))
afterAll(async () => {
  unwatchMounts()
  await unmountStorage(MOUNT)
})

const item = (key: string, init?: RequestInit) =>
  answerItem(new Request(`${BASE}/item?mount=${MOUNT}&key=${encodeURIComponent(key)}`, init))
const put = (key: string, body: unknown) => item(key, { method: "PUT", headers: JSON_TYPE, body: JSON.stringify(body) })

test("mounts lists each mount with its driver and watches it once; a write through any code reaches the push", async () => {
  const pushed: StorageChange[] = []
  const push = (change: StorageChange) => void pushed.push(change)
  const first = await answerMounts(new Request(`${BASE}/mounts`), push)
  expect(Object.fromEntries(first.headers)).toMatchObject({
    "content-type": "application/json",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  })
  expect(await first.json()).toContainEqual({ mount: MOUNT, driver: "memory" })
  await answerMounts(new Request(`${BASE}/mounts`), push)
  await useStorage(MOUNT).setItem("live", 1)
  await useStorage(MOUNT).removeItem("live")
  expect(pushed).toEqual([
    { mount: MOUNT, key: "live", op: "set" },
    { mount: MOUNT, key: "live", op: "remove" },
  ])
  expect((await answerMounts(new Request(`${BASE}/mounts`, { method: "POST" }))).status).toBe(405)
})

test("an item round-trips as JSON, text and bytes, and a delete answers 204 then 404", async () => {
  expect(await (await put("user:1", { type: "json", value: { name: "Ada", tags: ["a"] } })).json()).toEqual({
    type: "json",
    value: { name: "Ada", tags: ["a"] },
  })
  expect(await useStorage(MOUNT).getItem("user:1")).toEqual({ name: "Ada", tags: ["a"] })
  expect(await (await item("user:1")).json()).toEqual({ type: "json", value: { name: "Ada", tags: ["a"] } })

  await put("note", { type: "text", value: "hello" })
  expect(await useStorage(MOUNT).getItem("note")).toBe("hello")
  expect(await (await item("note")).json()).toEqual({ type: "text", value: "hello" })

  await put("blob", { type: "bytes", value: "00ff10" })
  expect(await useStorage(MOUNT).getItem("blob")).toEqual(new Uint8Array([0, 255, 16]))
  expect(await (await item("blob")).json()).toEqual({ type: "bytes", value: "00ff10" })

  const removed = await item("note", { method: "DELETE" })
  expect(removed.status).toBe(204)
  expect(await useStorage(MOUNT).hasItem("note")).toBe(false)
  const gone = await item("note")
  expect({ status: gone.status, body: await gone.json() }).toEqual({
    status: 404,
    body: { error: `No item "note" in storage "${MOUNT}"` },
  })
  expect((await item("note", { method: "DELETE" })).status).toBe(404)
})

test("bytes setItem did not write show as raw text or hex, and a raw save writes bytes back with setItemRaw", async () => {
  await useStorage(MOUNT).setItemRaw("plain", new TextEncoder().encode("not { json"))
  expect(await (await item("plain")).json()).toEqual({ type: "text", value: "not { json", raw: true })
  await put("plain", { type: "text", value: "edited", raw: true })
  expect(new TextDecoder().decode(await useStorage(MOUNT).getItemRaw("plain"))).toBe("edited")
  await useStorage(MOUNT).setItemRaw("binary", new Uint8Array([0xff, 0xfe, 0x00]))
  expect(await (await item("binary")).json()).toEqual({ type: "bytes", value: "fffe00", raw: true })
})

test("keys lists a prefix sorted, at most 1000 with truncated", async () => {
  const storage = useStorage(MOUNT)
  await storage.setItems(
    Array.from({ length: KEYS_MAX + 5 }, (_, index) => ({
      key: `many:${String(index).padStart(4, "0")}`,
      value: index,
    })),
  )
  const many = (await (await answerKeys(new Request(`${BASE}/keys?mount=${MOUNT}&prefix=many`))).json()) as {
    keys: string[]
    truncated: boolean
  }
  expect(many.keys.length).toBe(KEYS_MAX)
  expect(many.keys[0]).toBe("many:0000")
  expect(many.truncated).toBe(true)
  expect(await (await answerKeys(new Request(`${BASE}/keys?mount=${MOUNT}&prefix=user`))).json()).toEqual({
    keys: ["user:1"],
    truncated: false,
  })
  await storage.clear("many")
})

test("a bad mount, key or body is refused with its message", async () => {
  const error = async (response: Response | Promise<Response>) => {
    const answered = await response
    return [answered.status, ((await answered.json()) as { error: string }).error]
  }
  expect(await error(answerKeys(new Request(`${BASE}/keys?mount=nope`)))).toEqual([404, 'No storage mount "nope"'])
  expect(await error(answerKeys(new Request(`${BASE}/keys`)))).toEqual([400, "The mount query parameter is missing"])
  expect(await error(answerKeys(new Request(`${BASE}/keys?mount=${MOUNT}&prefix=a:..:b`)))).toEqual([
    400,
    'Invalid storage prefix "a:..:b"',
  ])
  expect(await error(item("../../etc/passwd"))).toEqual([400, 'Invalid storage key "../../etc/passwd"'])
  expect(await error(item("a\u0000b"))).toEqual([400, 'Invalid storage key "a\\u0000b"'])
  expect(await error(item("k".repeat(513)))).toEqual([400, "A storage key is at most 512 characters"])
  expect(await error(answerItem(new Request(`${BASE}/item?mount=${MOUNT}`)))).toEqual([
    400,
    "The key query parameter is missing",
  ])
  expect(await error(put("x", { type: "yaml", value: "" }))).toEqual([400, 'type must be "json", "text" or "bytes"'])
  expect(await error(put("x", { type: "bytes", value: "abc" }))).toEqual([
    400,
    "A bytes item's value must be hex, two digits per byte",
  ])
  expect(await error(item("x", { method: "PUT", body: "{}" }))).toEqual([400, "The body must be JSON"])
  expect(await error(item("x", { method: "PUT", headers: JSON_TYPE, body: "{" }))).toEqual([
    400,
    "The body must be JSON",
  ])
  expect(await error(put("x", { type: "text", value: "a".repeat(ITEM_MAX_BYTES) }))).toEqual([
    413,
    "The body is over 1048576 bytes",
  ])
  const post = await item("x", { method: "POST" })
  expect([post.status, post.headers.get("allow")]).toEqual([405, "GET, PUT, DELETE"])
  expect(await useStorage(MOUNT).hasItem("x")).toBe(false)
})

test("a read-only mount refuses a write with 400", async () => {
  const readOnly: StorageDriver = {
    ...memoryDriver({}),
    setItem: () => Promise.reject(new TypeError("storage is read-only")),
  }
  mountStorage("c864-readonly", readOnly)
  try {
    const answered = await answerItem(
      new Request(`${BASE}/item?mount=c864-readonly&key=a`, {
        method: "PUT",
        headers: JSON_TYPE,
        body: JSON.stringify({ type: "text", value: "x" }),
      }),
    )
    expect([answered.status, await answered.json()]).toEqual([400, { error: "storage is read-only" }])
  } finally {
    await unmountStorage("c864-readonly")
  }
})

test("the door's plugin watches every mount at startup, before a panel asks for the mounts", async () => {
  unwatchMounts()
  mountStorage("c864-startup", memoryDriver({}))
  const pushed: StorageChange[] = []
  try {
    watchMounts((change) => void pushed.push(change))
    await useStorage("c864-startup").setItem("k", "v")
    expect(pushed).toContainEqual({ mount: "c864-startup", key: "k", op: "set" })
  } finally {
    unwatchMounts()
    await unmountStorage("c864-startup")
  }
})

test("a percent-encoded path the router decoded to a storage route is not answered", async () => {
  for (const [answerOf, path] of [
    [answerMounts, "/_hamur/devtool%73/api/storage/mounts"],
    [answerKeys, `/%5Fhamur/devtools/api/storage/keys?mount=${MOUNT}`],
    [answerItem, `/_hamur/devtools/api/storage/ite%6D?mount=${MOUNT}&key=user:1`],
  ] as const) {
    const answered = await answerOf(new Request(`http://localhost:3000${path}`))
    expect({ path, status: answered.status }).toEqual({ path, status: 404 })
  }
})

test("an api name no door answers is 404 with its message", async () => {
  const answered = answerUnknown(new Request("http://localhost:3000/base/_hamur/devtools/api/nope/x"))
  expect([answered.status, await answered.json()]).toEqual([404, { error: 'No devtools data route "nope/x"' }])
})

test("hex reads two digits per byte and parseItem names what is wrong", () => {
  expect(toHex(new Uint8Array([1, 171]))).toBe("01ab")
  expect(fromHex("01 AB")).toEqual(new Uint8Array([1, 171]))
  expect(fromHex("0g")).toBeUndefined()
  expect(parseItem(null)).toBe('The body must be { type: "json" | "text" | "bytes", value }')
  expect(parseItem({ type: "json" })).toBe("A json item needs a value")
  expect(parseItem({ type: "text", value: 1 })).toBe("A text item's value must be a string")
  expect(parseItem({ type: "text", value: "a", raw: false })).toBe("raw must be true when it is given")
})
