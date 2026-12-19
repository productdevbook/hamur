import { describe, expect, test } from "bun:test"
import { deflateSync } from "node:zlib"
import type { HamurEvent } from "hamur/server"
import type { ImageBlobStore } from "../types.ts"
import { createImageEndpoint, type EndpointEnvironment } from "./endpoint.ts"

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, Bun.hash.crc32(out.subarray(4, 8 + data.length)))
  return out
}

function png(width: number, height: number): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header[8] = 8
  header[9] = 2
  const stride = width * 3 + 1
  const rows = new Uint8Array(stride * height)
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", new Uint8Array(deflateSync(rows))),
    chunk("IEND", new Uint8Array()),
  ]
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

const AVATAR = png(256, 128)
const URL_OF = "/_hamur/image/w_64/blob/a/1.png.png"

function setup(allow?: ImageBlobStore["allow"], stores?: EndpointEnvironment["stores"]) {
  const reads: string[] = []
  const store: ImageBlobStore = {
    get: async (key) => {
      reads.push(key)
      return key === "a/1.png" ? new Blob([AVATAR]) : undefined
    },
    ...(allow === undefined ? {} : { allow }),
  }
  const cache = new Map<string, Uint8Array>()
  const answer = createImageEndpoint({
    options: { baseURL: "/", widths: [64, 128], domains: [], alias: {} },
    sources: {},
    endpoint: {
      dev: false,
      dirs: [],
      assets: false,
      maxPixels: 50_000_000,
      maxBytes: 26_214_400,
      blobPrefix: "/blob/",
    },
    readSource: async () => undefined,
    readAsset: async () => undefined,
    blob: store,
    ...(stores === undefined ? {} : { stores }),
    cache: () => ({
      getItemRaw: async (key) => cache.get(key),
      setItemRaw: async (key, value) => void cache.set(key, value),
    }),
  })
  const get = (path: string, event?: HamurEvent, init?: RequestInit) =>
    answer(new Request(`http://localhost${path}`, init), undefined, event)
  return { get, reads }
}

const eventOf = (name: string) => ({ name }) as unknown as HamurEvent

describe("ImageBlobStore.allow", () => {
  test("false answers the 404 of a missing blob and the store is never read", async () => {
    const { get, reads } = setup(() => false)
    const refused = await get(URL_OF, eventOf("x"))
    const missing = await setup()["get"]("/_hamur/image/w_64/blob/a/9.png.png")
    expect([refused.status, await refused.text()]).toEqual([404, 'image: blob "a/1.png" not found'])
    expect([missing.status, await missing.text()]).toEqual([404, 'image: blob "a/9.png" not found'])
    expect(reads).toEqual([])
  })

  test("an async allow is awaited", async () => {
    const { get, reads } = setup(async () => false)
    expect((await get(URL_OF, eventOf("x"))).status).toBe(404)
    expect(reads).toEqual([])
  })

  test("allow is called with the key and the request's event, before get, on every request", async () => {
    const calls: [string, HamurEvent][] = []
    const { get, reads } = setup((key, event) => {
      calls.push([key, event])
      return true
    })
    const event = eventOf("one")
    const first = await get(URL_OF, event)
    expect(first.status).toBe(200)
    expect(calls).toEqual([["a/1.png", event]])
    expect(reads).toEqual(["a/1.png"])
    const other = eventOf("two")
    const repeat = await get(URL_OF, other, { headers: { "if-none-match": first.headers.get("etag")! } })
    expect(repeat.status).toBe(304)
    expect(calls.map(([, called]) => called)).toEqual([event, other])
  })

  test("a key allowed once is refused when allow turns false, though its tag is remembered and its image cached", async () => {
    let open = true
    const { get } = setup(() => open)
    const first = await get(URL_OF, eventOf("x"))
    expect(first.status).toBe(200)
    open = false
    const closed = await get(URL_OF, eventOf("x"), { headers: { "if-none-match": first.headers.get("etag")! } })
    expect([closed.status, await closed.text()]).toEqual([404, 'image: blob "a/1.png" not found'])
  })

  test("an allowed answer is private, so no shared cache serves it without the check", async () => {
    const { get } = setup(() => true)
    const first = await get(URL_OF, eventOf("x"))
    const repeat = await get(URL_OF, eventOf("x"), { headers: { "if-none-match": first.headers.get("etag")! } })
    const open = await setup().get(URL_OF)
    expect([first.headers.get("cache-control"), repeat.headers.get("cache-control")]).toEqual([
      "private, max-age=3600",
      "private, max-age=3600",
    ])
    expect(open.headers.get("cache-control")).toBe("public, max-age=3600")
  })

  test("a pathname allow answers is what get reads and what the image is kept under; the 404 names the key asked for", async () => {
    let pathname: string | false = "a/1.png"
    const { get, reads } = setup(() => pathname)
    const at = (key: string) => `/_hamur/image/w_64/blob/${key}.png`
    const first = await get(at("one.1.png"), eventOf("x"))
    expect(first.status).toBe(200)
    expect((await get(at("one.2.png"), eventOf("x"))).headers.get("etag")).toBe(first.headers.get("etag"))
    expect(reads).toEqual(["a/1.png"])
    pathname = "a/gone.png"
    const gone = await get(at("one.1.png"), eventOf("x"))
    expect([gone.status, await gone.text()]).toEqual([404, 'image: blob "one.1.png" not found'])
    expect(reads).toEqual(["a/1.png", "a/gone.png"])
    pathname = false
    const refused = await get(at("one.1.png"), eventOf("x"))
    expect([refused.status, await refused.text()]).toEqual([404, 'image: blob "one.1.png" not found'])
  })

  test("an image whose pathname allow answers is asked for again each time, so an account gets no copy of another's", async () => {
    const { get } = setup((_key, event) => `${(event as unknown as { name: string }).name}/1.png`)
    const url = "/_hamur/image/w_64/blob/me.png.png"
    const first = await get(url, eventOf("a"))
    const again = { headers: { "if-none-match": first.headers.get("etag")! } }
    const repeat = await get(url, eventOf("a"), again)
    expect([first.status, first.headers.get("cache-control")]).toEqual([200, "private, no-cache"])
    expect([repeat.status, repeat.headers.get("cache-control")]).toEqual([304, "private, no-cache"])
    const other = await get(url, eventOf("b"), again)
    expect([other.status, await other.text()]).toEqual([404, 'image: blob "me.png" not found'])
  })

  test("an image allow calls public has the cache header of an image without allow, and allow is still asked on every request", async () => {
    let open = true
    const { get, reads } = setup(async () => open && { pathname: "a/1.png", public: true })
    const url = "/_hamur/image/w_64/blob/one.1.png.png"
    const first = await get(url, eventOf("x"))
    const repeat = await get(url, eventOf("y"), { headers: { "if-none-match": first.headers.get("etag")! } })
    expect([first.status, first.headers.get("cache-control")]).toEqual([200, "public, max-age=3600"])
    expect([repeat.status, repeat.headers.get("cache-control")]).toEqual([304, "public, max-age=3600"])
    expect(reads).toEqual(["a/1.png"])
    open = false
    const refused = await get(url, eventOf("x"))
    expect([refused.status, await refused.text()]).toEqual([404, 'image: blob "one.1.png" not found'])
  })

  test("a module's store answers below its own prefix, and never with what the app's store remembers of the same pathname", async () => {
    const own: string[] = []
    const added: ImageBlobStore = {
      get: async (key) => {
        own.push(key)
        return undefined
      },
    }
    const { get, reads } = setup(undefined, [{ prefix: "/files/", store: () => added }])
    expect((await get(URL_OF)).status).toBe(200)
    const other = await get("/_hamur/image/w_64/files/a/1.png.png")
    expect([other.status, await other.text()]).toEqual([404, 'image: blob "a/1.png" not found'])
    expect([reads, own]).toEqual([["a/1.png"], ["a/1.png"]])
  })

  test("a store without allow answers as it did", async () => {
    const { get, reads } = setup()
    const withEvent = await get(URL_OF, eventOf("x"))
    const without = await get(URL_OF)
    expect([withEvent.status, without.status]).toEqual([200, 200])
    expect(reads).toEqual(["a/1.png"])
  })

  test("a request that carries no event is refused by a store with allow", async () => {
    const { get, reads } = setup(() => true)
    expect((await get(URL_OF)).status).toBe(404)
    expect(reads).toEqual([])
  })
})
