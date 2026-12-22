import { afterAll, describe, expect, test } from "bun:test"
import { isHamurError } from "../app/error.ts"
import { createEvent } from "./event.ts"
import { eventHandler, runHandler } from "./handler.ts"
import { serveStatic, type ServeStaticOptions } from "./serve-static.ts"
import { entriesSource, mountAssets } from "./storage/drivers/assets.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage, unmountStorage, useStorage, type Storage } from "./storage/index.ts"

const encode = (text: string) => new TextEncoder().encode(text)

function over(storage: Storage, extra: Partial<ServeStaticOptions> = {}): ServeStaticOptions {
  return {
    getMeta: async (id) => ((await storage.hasItem(id)) ? await storage.getMeta(id) : undefined),
    getContents: async (id) => (await storage.getItemRaw(id))!,
    ...extra,
  }
}

function ask(path: string, options: ServeStaticOptions, headers: Record<string, string> = {}, method = "GET") {
  const segments = path.split("/").filter(Boolean).map(decodeURIComponent)
  const event = createEvent(new Request(`http://localhost/files${path}`, { method, headers }), {
    params: segments.length ? { path: segments } : {},
  })
  return serveStatic(event, options)
}

afterAll(() => unmountStorage("serve-static-memory"))

describe("over a useStorage memory mount", () => {
  mountStorage("serve-static-memory", memoryDriver())
  const storage = useStorage("serve-static-memory")
  const options = over(storage)

  test("answers 200 with ETag and Content-Length, HEAD without a body, a miss as undefined", async () => {
    await storage.setItemRaw("docs/a.txt", encode("hello world"))
    const response = (await ask("/docs/a.txt", options))!
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8")
    expect(response.headers.get("content-length")).toBe("11")
    expect(response.headers.get("etag")).toBeTruthy()
    expect(await response.text()).toBe("hello world")
    const head = (await ask("/docs/a.txt", options, {}, "HEAD"))!
    expect(head.status).toBe(200)
    expect(head.headers.get("content-length")).toBe("11")
    expect(await head.text()).toBe("")
    expect(await ask("/docs/none.txt", options)).toBeUndefined()
  })

  test("answers 304 on If-None-Match and on If-Modified-Since, and 206 or 416 for a Range", async () => {
    await storage.setItemRaw("b.txt", encode("0123456789"))
    const first = (await ask("/b.txt", options))!
    const etag = first.headers.get("etag")!
    expect((await ask("/b.txt", options, { "if-none-match": etag }))!.status).toBe(304)
    const partial = (await ask("/b.txt", options, { range: "bytes=2-4" }))!
    expect(partial.status).toBe(206)
    expect(partial.headers.get("content-range")).toBe("bytes 2-4/10")
    expect(await partial.text()).toBe("234")
    expect((await ask("/b.txt", options, { range: "bytes=50-" }))!.status).toBe(416)
    const modified = first.headers.get("last-modified")
    if (modified) expect((await ask("/b.txt", options, { "if-modified-since": modified }))!.status).toBe(304)
  })

  test("the cache-control the handler set on event.response is the answer's, else the default", async () => {
    await storage.setItemRaw("c.txt", encode("kept"))
    const answer = (cacheControl?: string) =>
      runHandler(
        eventHandler((event) => {
          if (cacheControl) event.response.headers.set("cache-control", cacheControl)
          return serveStatic(event, options)
        }),
        createEvent(new Request("http://localhost/files/c.txt"), { params: { path: ["c.txt"] } }),
      )
    expect((await answer("public, max-age=60")).headers.get("cache-control")).toBe("public, max-age=60")
    expect((await answer()).headers.get("cache-control")).toBe("max-age=0, must-revalidate")
  })

  test("a directory id answers its index name", async () => {
    await storage.setItemRaw("site/index.html", encode("<p>home</p>"))
    const response = (await ask("/site", options))!
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
    expect(await response.text()).toBe("<p>home</p>")
  })

  test("an index name is appended to the id as it is", async () => {
    await storage.setItemRaw("about.html", encode("<p>about</p>"))
    const response = (await ask("/about", over(storage, { indexNames: ["/index.html", ".html"] })))!
    expect(await response.text()).toBe("<p>about</p>")
  })

  test("fallthrough false makes a miss, a refused path and another method an error", async () => {
    const strict = over(storage, { fallthrough: false })
    const miss = await ask("/missing.txt", strict).catch((error) => error)
    expect(isHamurError(miss) && miss.status).toBe(404)
    const unsafe = await ask("/%2e%2e/etc", strict).catch((error) => error)
    expect(isHamurError(unsafe) && unsafe.status).toBe(404)
    const posted = await ask("/b.txt", strict, {}, "POST").catch((error) => error)
    expect(isHamurError(posted) && posted.status).toBe(405)
    expect(await ask("/b.txt", options, {}, "POST")).toBeUndefined()
  })
})

describe("over server assets", () => {
  const storage = mountAssets(
    "assets:serve-static",
    entriesSource({ "pub:note.txt": async () => encode("asset text"), "pub:data.json": async () => encode('{"a":1}') }),
  )
  const options = over(storage)

  test("answers a file with its type, ETag and a Range", async () => {
    const response = (await ask("/pub/data.json", options))!
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(await response.text()).toBe('{"a":1}')
    const etag = response.headers.get("etag")!
    expect((await ask("/pub/data.json", options, { "if-none-match": etag }))!.status).toBe(304)
    const partial = (await ask("/pub/note.txt", options, { range: "bytes=-4" }))!
    expect(partial.status).toBe(206)
    expect(await partial.text()).toBe("text")
  })

  test("without etag and mtime the ETag is the contents' hash, so a same-size change is never a 304", async () => {
    let contents = "aaaa"
    const bare: ServeStaticOptions = { getMeta: () => ({ size: 4 }), getContents: () => contents }
    const first = (await ask("/x", bare))!
    const etag = first.headers.get("etag")!
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/)
    expect(first.headers.get("last-modified")).toBeNull()
    expect((await ask("/x", bare, { "if-none-match": etag }))!.status).toBe(304)
    contents = "bbbb"
    const stale = (await ask("/x", bare, { "if-none-match": etag, "if-modified-since": new Date().toUTCString() }))!
    expect(stale.status).toBe(200)
    expect(await stale.text()).toBe("bbbb")
  })

  test("meta overrides the type, sets Last-Modified and sends stored-compressed contents whole", async () => {
    const when = Date.UTC(2026, 0, 2, 3, 4, 5)
    const custom: ServeStaticOptions = {
      getMeta: () => ({ size: 3, mtime: when, etag: '"v1"', type: "application/x-demo", encoding: "gzip" }),
      getContents: () => new Uint8Array([1, 2, 3]),
    }
    const response = (await ask("/x", custom, { range: "bytes=0-0" }))!
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/x-demo")
    expect(response.headers.get("content-encoding")).toBe("gzip")
    expect(response.headers.get("last-modified")).toBe("Fri, 02 Jan 2026 03:04:05 GMT")
    expect(response.headers.get("etag")).toBe('"v1"')
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect((await ask("/x", custom, { "if-modified-since": "Fri, 02 Jan 2026 03:04:05 GMT" }))!.status).toBe(304)
  })
})
