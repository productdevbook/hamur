import { afterEach, beforeEach, expect, test } from "bun:test"
import { configureAppKey, createAppKey } from "../server/crypto/app-key.ts"
import { createEvent } from "../server/event.ts"
import { stringify } from "../shared/serialize.ts"
import {
  openServerIslandProps,
  sealServerIslandProps,
  serverIslandInput,
  serverIslandNameOf,
} from "./server-islands.ts"

const silent = { dev: false, warn: () => {} }
beforeEach(() => configureAppKey(createAppKey(), silent))
afterEach(() => configureAppKey(undefined, silent))

const schema = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value: unknown) =>
      typeof (value as { item?: unknown }).item === "string"
        ? { value }
        : { issues: [{ message: "item must be a string", path: [{ key: "item" }] }] },
  },
}
const plain = { default: null }
const get = (query = "", maxBodySize?: number) =>
  createEvent(new Request(`http://localhost/_hamur/islands/Cart${query}`), maxBodySize ? { maxBodySize } : {})
const post = (body: string) =>
  createEvent(new Request("http://localhost/_hamur/islands/Cart", { method: "POST", body }))
const text = stringify({ item: "oolong tea from the sealed cart", at: new Date(5) }, "props")

test("the name is the path below /_hamur/islands/", () => {
  expect(serverIslandNameOf("/_hamur/islands/UserMenu")).toBe("UserMenu")
  expect(serverIslandNameOf("/_hamur/components/Highlight")).toBeUndefined()
  expect(serverIslandNameOf(undefined)).toBeUndefined()
})

test("sealed props open only for their island and their build", async () => {
  const sealed = await sealServerIslandProps("Cart", "build-a", text)
  expect(sealed).not.toContain("oolong tea from the sealed cart")
  expect(await openServerIslandProps("Cart", "build-a", sealed)).toBe(text)
  expect(await openServerIslandProps("User", "build-a", sealed)).toBeUndefined()
  expect(await openServerIslandProps("Cart", "build-b", sealed)).toBeUndefined()
  configureAppKey(createAppKey(), silent)
  expect(await openServerIslandProps("Cart", "build-a", sealed)).toBeUndefined()
})

test("sealed props come from the p query or the JSON body of a POST; no props is {}", async () => {
  const sealed = await sealServerIslandProps("Cart", "b", text)
  expect(await serverIslandInput(get(`?p=${sealed}`), "Cart", plain, "b", false, 1 << 20)).toEqual({
    item: "oolong tea from the sealed cart",
    at: new Date(5),
  })
  expect(await serverIslandInput(post(JSON.stringify({ p: sealed })), "Cart", plain, "b", false, 1 << 20)).toEqual({
    item: "oolong tea from the sealed cart",
    at: new Date(5),
  })
  expect(await serverIslandInput(get(), "Cart", plain, "b", false, 1 << 20)).toEqual({})
  expect(await serverIslandInput(post(""), "Cart", plain, "b", false, 1 << 20)).toEqual({})
})

test("a changed byte, another island's seal, a bad body or both fields answer 400 Invalid server island props", async () => {
  const sealed = await sealServerIslandProps("Cart", "b", text)
  const at = sealed.length - 8
  const changed = `${sealed.slice(0, at)}${sealed[at] === "A" ? "B" : "A"}${sealed.slice(at + 1)}`
  const other = await sealServerIslandProps("User", "b", text)
  const refused = [
    get(`?p=${changed}`),
    get(`?p=${other}`),
    get("?p=x"),
    get(`?p=${sealed}&props=${encodeURIComponent(text)}`),
    post("{"),
    post("[1]"),
    post(JSON.stringify({ p: 5 })),
  ]
  for (const event of refused)
    await expect(
      serverIslandInput(event, "Cart", { default: null, propsSchema: schema }, "b", false, 1 << 20),
    ).rejects.toMatchObject({ status: 400, message: "Invalid server island props" })
})

test("props a browser sends are refused without propsSchema and validated with it", async () => {
  const clear = `?props=${encodeURIComponent(text)}`
  await expect(serverIslandInput(get(clear), "Cart", plain, "b", false, 1 << 20)).rejects.toMatchObject({
    status: 400,
    message: "Server island Cart takes sealed props only; export propsSchema to accept props a browser sends",
  })
  expect(
    await serverIslandInput(get(clear), "Cart", { default: null, propsSchema: schema }, "b", false, 1 << 20),
  ).toEqual({ item: "oolong tea from the sealed cart", at: new Date(5) })
  const wrong = `?props=${encodeURIComponent(stringify({ item: 1 }, "props"))}`
  await expect(
    serverIslandInput(get(wrong), "Cart", { default: null, propsSchema: schema }, "b", true, 1 << 20),
  ).rejects.toMatchObject({
    status: 400,
    message: "Invalid props for server island Cart",
    data: { issues: [{ path: ["item"], message: "item must be a string" }] },
  })
  const masked = await serverIslandInput(
    get(wrong),
    "Cart",
    { default: null, propsSchema: schema },
    "b",
    false,
    1 << 20,
  ).catch((error: { status: number; data?: unknown }) => error)
  expect(masked).toMatchObject({ status: 400 })
  expect((masked as { data?: unknown }).data).toBeUndefined()
})

test("props texts keep the server-only component reader: no back-reference, no other tag", async () => {
  for (const refused of ['{"a":["$R",0]}', '{"a":["$X","x",""]}', `${'{"a":'.repeat(80)}1${"}".repeat(80)}`]) {
    const sealed = await sealServerIslandProps("Cart", "b", refused)
    await expect(serverIslandInput(get(`?p=${sealed}`), "Cart", plain, "b", false, 1 << 20)).rejects.toMatchObject({
      status: 400,
      message: "Invalid server island props",
    })
    await expect(
      serverIslandInput(
        get(`?props=${encodeURIComponent(refused)}`),
        "Cart",
        { default: null, propsSchema: schema },
        "b",
        false,
        1 << 20,
      ),
    ).rejects.toMatchObject({ status: 400, message: "Invalid props for server island Cart" })
  }
})

test("a p or props query over the body limit answers 413", async () => {
  const sealed = await sealServerIslandProps("Cart", "b", stringify({ item: "x".repeat(400) }, "props"))
  await expect(serverIslandInput(get(`?p=${sealed}`, 100), "Cart", plain, "b", false, 100)).rejects.toMatchObject({
    status: 413,
  })
  await expect(
    serverIslandInput(get(`?props=${"x".repeat(200)}`, 100), "Cart", plain, "b", false, 100),
  ).rejects.toMatchObject({ status: 413 })
})
