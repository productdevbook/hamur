import { DiagnosticError } from "../../shared/diagnostics/index.ts"
import { expect, test } from "bun:test"
import { memoryDriver } from "./drivers/memory.ts"
import { createStorage, useStorage, type Storage } from "./index.ts"
import { prefixStorage } from "./prefix.ts"

interface User {
  name: string
}

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

const setup = () => {
  const parent = createStorage(memoryDriver())
  return { parent, view: prefixStorage(parent, "u") }
}

test("keys are relative to the prefix and getKeys strips it", async () => {
  const { parent, view } = setup()
  await view.setItem("1", { name: "ada" })
  await parent.setItem("other:2", 2)
  expect(await parent.getItem("u:1")).toEqual({ name: "ada" })
  expect(await view.getKeys()).toEqual(["1"])
  expect(await view.getItem("1")).toEqual({ name: "ada" })
  expect(await view.hasItem("1")).toBe(true)
  expect(await view.hasItem("2")).toBe(false)
})

test("getKeys with a sub-prefix and maxDepth are relative", async () => {
  const { view } = setup()
  await view.setItem("a:b:c", 1)
  await view.setItem("a:d", 2)
  await view.setItem("e", 3)
  expect((await view.getKeys("a")).sort()).toEqual(["a:b:c", "a:d"])
  expect((await view.getKeys("", { maxDepth: 1 })).sort()).toEqual(["e"])
})

test("the item named like the prefix is outside the view", async () => {
  const { parent, view } = setup()
  await parent.setItem("u", "self")
  await view.setItem("1", 1)
  expect(await view.getKeys()).toEqual(["1"])
})

test("clear clears only below the prefix, and keeps the item named like it", async () => {
  const { parent, view } = setup()
  await parent.setItem("u", "self")
  await parent.setItem("uu:1", "near")
  await parent.setItem("v:1", "other")
  await view.setItem("1", 1)
  await view.setItem("a:2", 2)
  await view.clear("a")
  expect(await view.getKeys()).toEqual(["1"])
  await view.clear()
  expect(await view.getKeys()).toEqual([])
  expect(await parent.getItem("u")).toBe("self")
  expect(await parent.getItem("uu:1")).toBe("near")
  expect(await parent.getItem("v:1")).toBe("other")
})

test("metadata, raw, increment, ttl and removal pass through", async () => {
  const { parent, view } = setup()
  await view.setItem("1", 1)
  await view.setMeta("1", { tag: "x" })
  expect((await view.getMeta("1")).tag).toBe("x")
  expect((await parent.getMeta("u:1")).tag).toBe("x")
  await view.removeMeta("1")
  expect((await view.getMeta("1")).tag).toBeUndefined()
  await view.setItemRaw("raw", new Uint8Array([1, 2]))
  expect(await view.getItemRaw("raw")).toEqual(new Uint8Array([1, 2]))
  expect(await view.increment("n")).toBe(1)
  expect(await view.increment("n", 4)).toBe(5)
  expect(await parent.getItem("u:n")).toBe(5)
  await view.setItem("t", 1, { ttl: 60 })
  expect((await view.getMeta("t")).expires).toBeGreaterThan(Date.now())
  await view.removeItem("1")
  expect(await view.hasItem("1")).toBe(false)
})

test("getItems answers with the keys it was given and setItems writes below the prefix", async () => {
  const { parent, view } = setup()
  await view.setItems([
    { key: "a", value: 1 },
    { key: "b", value: 2 },
  ])
  expect(await parent.getItem("u:b")).toBe(2)
  expect(await view.getItems(["a", "x"])).toEqual([
    { key: "a", value: 1 },
    { key: "x", value: undefined },
  ])
  await view.setItems([{ key: "a", value: undefined }])
  expect(await view.getKeys()).toEqual(["b"])
})

test("a view of a view nests the prefixes", async () => {
  const { parent, view } = setup()
  await prefixStorage(view, "x").setItem("k", 1)
  expect(await parent.getItem("u:x:k")).toBe(1)
})

test("a key cannot leave the view and an empty key is refused", async () => {
  const { view } = setup()
  await expect(view.getItem("../v:1")).rejects.toThrow('HAMUR_E2236 Invalid storage key "../v:1"')
  await expect(view.setItem("", 1)).rejects.toThrow("HAMUR_E2237 A storage key must not be empty")
  await expect(view.getKeys("..")).rejects.toThrow('HAMUR_E2236 Invalid storage key ".."')
  await expect(view.setItem("a$", 1)).rejects.toThrow('HAMUR_E2238 Storage key "a$" ends in "$", which marks metadata')
  await expect(view.clear("a$")).rejects.toThrow('HAMUR_E2239 Storage prefix "a$" ends in "$", which marks metadata')
})

test("a prefix that is empty after normalization or ends in $ is refused", () => {
  const parent = createStorage(memoryDriver())
  expect(() => prefixStorage(parent, "")).toThrow('HAMUR_E2240 prefixStorage prefix "" is empty after normalization')
  expect(() => prefixStorage(parent, "::/")).toThrow(
    'HAMUR_E2240 prefixStorage prefix "::/" is empty after normalization',
  )
  expect(() => prefixStorage(parent, "users$")).toThrow(
    'HAMUR_E2241 prefixStorage prefix "users$" ends in "$", which marks metadata',
  )
  expect(() => prefixStorage(parent, "a:b$")).toThrow(
    'HAMUR_E2241 prefixStorage prefix "a:b$" ends in "$", which marks metadata',
  )
})

test("a prefix with separators is normalized", async () => {
  const parent = createStorage(memoryDriver())
  await prefixStorage(parent, "a/b").setItem("k", 1)
  expect(await parent.getItem("a:b:k")).toBe(1)
})

interface Schema {
  [k: `user:${string}`]: User
  count: number
}

interface Wider {
  [k: `user:${string}`]: User
  [k: `${string}:meta`]: number
}

test("getItem and setItem are typed by key; a literal key outside the schema is refused and a string key is unknown", () => {
  const typed = async (s: Storage<Schema>, free: string) => {
    s.setItem("user:1", { name: "ada" })
    s.setItem("count", 1)
    // @ts-expect-error a number is not a User
    s.setItem("user:1", 5)
    // @ts-expect-error count is a number
    s.setItem("count", "1")
    // @ts-expect-error no pattern matches usr:1
    s.setItem("usr:1", { name: "ada" })
    // @ts-expect-error no pattern matches other
    await s.getItem("other")
    const user = await s.getItem("user:1")
    const count = await s.getItem("count")
    const dynamic = await s.getItem(free)
    s.setItem(free, 5)
    const explicit = await s.getItem<Date>("other")
    const slashed = await s.getItem("user/1")
    const checks: [
      Equal<typeof user, User | undefined>,
      Equal<typeof count, number | undefined>,
      Equal<typeof dynamic, unknown>,
      Equal<typeof explicit, Date | undefined>,
      Equal<typeof slashed, User | undefined>,
    ] = [true, true, true, true, true]
    return checks
  }
  expect(typeof typed).toBe("function")
})

test("a union key is as precise as its members allow", () => {
  const typed = async (s: Storage<Wider & { count: number }>, one: "user:1" | "count", bad: "user:1" | "other") => {
    const value = await s.getItem(one)
    const check: Equal<typeof value, User | number | undefined> = true
    // @ts-expect-error other matches no pattern
    await s.getItem(bad)
    // @ts-expect-error other matches no pattern
    await s.getItems(["user:1", "other"])
    return check
  }
  expect(typeof typed).toBe("function")
})

test("getItems is typed by key and setItems is checked item by item", () => {
  const typed = async (s: Storage<Schema>) => {
    const found = await s.getItems(["user:1", "user:2"])
    const value: Equal<(typeof found)[number]["value"], User | undefined> = true
    s.setItems([
      { key: "user:1", value: { name: "ada" } },
      { key: "count", value: 5 },
      { key: "user:2", value: undefined },
    ])
    // @ts-expect-error a number is not a User
    s.setItems([{ key: "user:1", value: 5 }])
    s.setItems([
      { key: "user:1", value: { name: "ada" } },
      // @ts-expect-error count is a number, whatever the other items hold
      { key: "count", value: { name: "ada" } },
    ])
    s.setItems([
      // @ts-expect-error user:1 is a User, whatever the other items hold
      { key: "user:1", value: 5 },
      { key: "count", value: 5 },
    ])
    // @ts-expect-error no pattern matches other
    s.setItems([{ key: "other", value: 5 }])
    const legacy = await s.getItems<number>(["a"])
    const legacyValue: Equal<(typeof legacy)[number]["value"], number | undefined> = true
    return [value, legacyValue]
  }
  expect(typeof typed).toBe("function")
})

test("without a schema every value is unknown and getItem<T> still works", () => {
  const typed = async (s: Storage) => {
    const plain = await s.getItem("a")
    const named = await s.getItem<number>("a")
    const checks: [Equal<typeof plain, unknown>, Equal<typeof named, number | undefined>] = [true, true]
    s.setItem("a", 5)
    return checks
  }
  const generic = <T>(s: Storage, key: string) => s.getItem<T>(key)
  expect(typeof typed).toBe("function")
  expect(typeof generic).toBe("function")
})

test("a typed storage can be passed where Storage is expected", () => {
  const takes = (_: Storage) => {}
  const typed = (s: Storage<Schema>, v: Storage<Schema, "u:">) => {
    takes(s)
    takes(v)
    takes(useStorage<Schema>("x"))
  }
  expect(typeof typed).toBe("function")
})

test("prefixStorage keeps the schema below a literal prefix, however it is written", () => {
  const typed = async (s: Storage<Schema>) => {
    const users = prefixStorage(s, "user")
    users.setItem("1", { name: "ada" })
    // @ts-expect-error a number is not a User
    users.setItem("1", 5)
    const user = await users.getItem("1")
    const colon = await prefixStorage(s, "user:").getItem("1")
    const slash = await prefixStorage(s, "user/").getItem("1")
    const nested = await prefixStorage(prefixStorage(s, "user"), "x").getItem("1")
    // @ts-expect-error no pattern matches elsewhere:1
    prefixStorage(s, "elsewhere").setItem("1", 5)
    const own = prefixStorage<{ [k: `n:${string}`]: number }>(s, "counts")
    // @ts-expect-error a string is not a number
    own.setItem("n:1", "x")
    const checks: [
      Equal<typeof user, User | undefined>,
      Equal<typeof colon, User | undefined>,
      Equal<typeof slash, User | undefined>,
      Equal<typeof nested, User | undefined>,
    ] = [true, true, true, true]
    return checks
  }
  expect(typeof typed).toBe("function")
})

test("a general pattern survives below the prefix", () => {
  const typed = async (s: Storage<Wider>) => {
    const meta = await prefixStorage(s, "user").getItem("x:meta")
    const check: Equal<typeof meta, User | number | undefined> = true
    return check
  }
  expect(typeof typed).toBe("function")
})

test("a prefix that is a plain string keeps the schema off", () => {
  const typed = async (s: Storage<Schema>, base: string) => {
    const view = prefixStorage(s, base)
    view.setItem("x", 5)
    const value = await view.getItem("x")
    const check: Equal<typeof value, unknown> = true
    return check
  }
  expect(typeof typed).toBe("function")
})
