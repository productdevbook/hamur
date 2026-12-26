import { describe, expect, test } from "bun:test"
import { ASSET_EXTENSIONS } from "../build/assets.ts"
import { REFUSED_PATHNAMES } from "./static-paths.fixture.ts"
import {
  acceptedEncodings,
  contentType,
  embeddedFile,
  etagOf,
  matchesETag,
  publicNames,
  resolveStaticPath,
  routeOfFile,
  servePublic,
  staticCandidates,
  staticHeaders,
  type StaticFile,
} from "./static.ts"

test.each([
  ["/robots.txt", "robots.txt"],
  ["/img/logo.png", "img/logo.png"],
  ["/caf%C3%A9.txt", "café.txt"],
  ["/a%20b/c.txt", "a b/c.txt"],
  ["/.well-known/security.txt", ".well-known/security.txt"],
  ["/.well-known/acme-challenge/token", ".well-known/acme-challenge/token"],
  ["/a.b/c", "a.b/c"],
  ["/%252e%252e/x", "%2e%2e/x"],
])("resolveStaticPath(%s) is %s", (pathname, expected) => {
  expect(resolveStaticPath(pathname)).toBe(expected)
})

test.each([
  ["/admin/index.html", "/admin"],
  ["/index.html", "/"],
  ["/admin.html", "/admin"],
  ["/admin/_payload.json", "/admin"],
  ["/_payload.json", "/"],
  ["/docs/dialog/_search/framework~3Dvue/_payload.json", "/docs/dialog"],
  ["/docs/dialog/_search/framework~3Dvue/_payload.json.br", "/docs/dialog"],
  ["/_search/lang~3Den/_payload.json", "/"],
  ["/admin/index.html.br", "/admin"],
  ["/admin.html.gz", "/admin"],
  ["/data.txt.zst", "/data.txt"],
  ["/admin", undefined],
  ["/admin/secret.txt", undefined],
])("routeOfFile(%s) is %s", (pathname, expected) => {
  expect(routeOfFile(pathname)).toBe(expected)
})

test.each(REFUSED_PATHNAMES)("resolveStaticPath(%j) is refused", (pathname) => {
  expect(resolveStaticPath(pathname)).toBeUndefined()
})

test.each([
  ["/.env"],
  ["/%2eenv"],
  ["/%2Eenv"],
  ["/a/.hidden"],
  ["/.git/config"],
  ["/a/.git/config"],
  ["/.well-known/../.env"],
  ["/.well-known"],
  ["/.WELL-KNOWN/security.txt"],
  ["/a/.well-known/security.txt"],
  ["/.DS_Store"],
  ["/.%65nv"],
])("resolveStaticPath(%j) refuses a dotfile outside .well-known/", (pathname) => {
  expect(resolveStaticPath(pathname)).toBeUndefined()
  expect(staticCandidates(pathname)).toEqual([])
})

test("publicNames has each path that reaches a file of the table, and no other", () => {
  expect(publicNames({ "index.html": {} })).toEqual(["/index.html", "/", "/index/", "/index"])
  expect(publicNames({ "a/index.html": {} })).toEqual(["/a/index.html", "/a/", "/a", "/a/index/", "/a/index"])
  expect(publicNames({ "v1.2.html": {} })).toEqual(["/v1.2.html", "/v1.2/"])
  expect(publicNames({ "b c.txt": { encodings: ["br", "gzip"] } })).toEqual(["/b c.txt", "/b c.txt.br", "/b c.txt.gz"])
  for (const file of ["index.html", "a/index.html", "v1.2.html", "x/y.html", "b c.txt"])
    for (const name of publicNames({ [file]: {} }))
      expect([name, staticCandidates(encodeURI(name)).includes(file)]).toEqual([name, true])
})

test("content types", () => {
  expect(contentType("a/b.css")).toBe("text/css; charset=utf-8")
  expect(contentType("a.PNG")).toBe("image/png")
  expect(contentType("noext")).toBe("application/octet-stream")
  expect(contentType("a.unknown")).toBe("application/octet-stream")
})

test.each([
  ["a.bmp", "image/bmp"],
  ["a.eot", "application/vnd.ms-fontobject"],
  ["a.ogg", "audio/ogg"],
  ["a.wav", "audio/wav"],
  ["a.flac", "audio/flac"],
  ["a.aac", "audio/aac"],
  ["a.vtt", "text/vtt; charset=utf-8"],
  ["a.mov", "video/quicktime"],
  ["a.m4a", "audio/mp4"],
  ["a.opus", "audio/ogg"],
  ["a.jxl", "image/jxl"],
  ["a.apng", "image/apng"],
  ["a.cur", "image/x-icon"],
  ["a.jfif", "image/jpeg"],
  ["a.pjpeg", "image/jpeg"],
  ["a.pjp", "image/jpeg"],
  ["a.webmanifest", "application/manifest+json; charset=utf-8"],
])("contentType(%s) is %s", (path, type) => {
  expect(contentType(path)).toBe(type)
})

test("every ASSET_EXTENSIONS entry has a content type", () => {
  for (const extension of ASSET_EXTENSIONS)
    expect([extension, contentType(`a.${extension}`)]).not.toEqual([extension, "application/octet-stream"])
})

const file = (text: string, mtimeMs = 1000): StaticFile => ({ size: text.length, mtimeMs, open: () => text })

test("public files revalidate, build assets are immutable", () => {
  expect(staticHeaders("robots.txt", file("x"), "_hamur/").get("cache-control")).toBe("max-age=0, must-revalidate")
  expect(staticHeaders("_hamur/app-1.js", file("x"), "_hamur/").get("cache-control")).toBe(
    "public, max-age=31536000, immutable",
  )
  expect(staticHeaders("_hamurx.js", file("x"), "_hamur/").get("cache-control")).toBe("max-age=0, must-revalidate")
  expect(staticHeaders("a.js", file("x")).get("cache-control")).toBe("max-age=0, must-revalidate")
})

test("the ETag changes with size and mtime", () => {
  expect(etagOf(file("abc", 5000))).toBe(etagOf(file("abc", 5000)))
  expect(etagOf(file("abc", 5000))).not.toBe(etagOf(file("abcd", 5000)))
  expect(etagOf(file("abc", 5000))).not.toBe(etagOf(file("abc", 6000)))
})

test("a listed file's strong ETag does not depend on its mtime", () => {
  const strong = { ...file("abc", 5000), etag: '"3-abcdef0123456789"' }
  expect(etagOf(strong)).toBe('"3-abcdef0123456789"')
  expect(etagOf({ ...strong, mtimeMs: 9000 })).toBe(etagOf(strong))
  expect(staticHeaders("robots.txt", strong).get("etag")).toBe('"3-abcdef0123456789"')
})

test("If-None-Match: lists, weak tags and *", () => {
  const tag = etagOf(file("abc"))
  expect(matchesETag(tag, tag)).toBe(true)
  expect(matchesETag(`"other", ${tag}`, tag)).toBe(true)
  expect(matchesETag(tag.slice(2), tag)).toBe(true)
  expect(matchesETag("*", tag)).toBe(true)
  expect(matchesETag('"other"', tag)).toBe(false)
  expect(matchesETag(null, tag)).toBe(false)
})

function source(files: Record<string, StaticFile>) {
  const reads: string[] = []
  return { reads, read: async (path: string) => (reads.push(path), files[path]) }
}

test("servePublic answers GET with headers and body, HEAD without body", async () => {
  const { read } = source({ "a.txt": file("hello") })
  const get = (await servePublic(new Request("http://x/a.txt"), { read }))!
  expect(get.status).toBe(200)
  expect(get.headers.get("content-type")).toBe("text/plain; charset=utf-8")
  expect(get.headers.get("content-length")).toBe("5")
  expect(get.headers.get("etag")).toBe(etagOf(file("hello")))
  expect(await get.text()).toBe("hello")
  const head = (await servePublic(new Request("http://x/a.txt", { method: "HEAD" }), { read }))!
  expect(head.status).toBe(200)
  expect(head.headers.get("content-length")).toBe("5")
  expect(await head.text()).toBe("")
})

test("servePublic answers 304 on a matching ETag without opening the file", async () => {
  let opened = false
  const entry: StaticFile = { size: 5, mtimeMs: 1000, open: () => ((opened = true), "hello") }
  const read = async () => entry
  const etag = etagOf(entry)
  const response = (await servePublic(new Request("http://x/a.txt", { headers: { "if-none-match": etag } }), { read }))!
  expect(response.status).toBe(304)
  expect(response.headers.get("etag")).toBe(etag)
  expect(response.headers.get("cache-control")).toBe("max-age=0, must-revalidate")
  expect(await response.text()).toBe("")
  expect(opened).toBe(false)
})

test("servePublic ignores other methods, missing files and unsafe paths without reading", async () => {
  const { read, reads } = source({ "a.txt": file("hello") })
  expect(await servePublic(new Request("http://x/a.txt", { method: "POST" }), { read })).toBeUndefined()
  expect(await servePublic(new Request("http://x/missing.txt"), { read })).toBeUndefined()
  expect(await servePublic(new Request("http://x/a%00.txt"), { read })).toBeUndefined()
  expect(await servePublic(new Request("http://x/%2Fetc%2Fpasswd"), { read })).toBeUndefined()
  expect(reads).toEqual(["missing.txt"])
})

test("servePublic strips baseURL", async () => {
  const { read } = source({ "a.txt": file("hello") })
  expect((await servePublic(new Request("http://x/app/a.txt"), { read, baseURL: "/app/" }))?.status).toBe(200)
  expect(await servePublic(new Request("http://x/a.txt"), { read, baseURL: "/app/" })).toBeUndefined()
})

test.each([
  ["/", ["index.html"]],
  ["/about", ["about", "about/index.html", "about.html"]],
  ["/about/", ["about/index.html", "about.html"]],
  ["/blog/hello", ["blog/hello", "blog/hello/index.html", "blog/hello.html"]],
  ["/robots.txt", ["robots.txt"]],
  ["/a//", []],
  ["/../", []],
  ["/%2e%2e/x", []],
])("staticCandidates(%s) is %j", (pathname, expected) => {
  expect(staticCandidates(pathname)).toEqual(expected)
})

test("servePublic answers <path>.html for the page path", async () => {
  const { read } = source({ "about.html": file("<p>about</p>") })
  expect(await (await servePublic(new Request("http://x/about"), { read }))!.text()).toBe("<p>about</p>")
})

test("servePublic answers a prerendered <path>/index.html for the page path", async () => {
  const { read, reads } = source({ "index.html": file("<p>home</p>"), "about/index.html": file("<p>about</p>") })
  const about = (await servePublic(new Request("http://x/about"), { read }))!
  expect(about.headers.get("content-type")).toBe("text/html; charset=utf-8")
  expect(await about.text()).toBe("<p>about</p>")
  expect(await (await servePublic(new Request("http://x/about/"), { read }))!.text()).toBe("<p>about</p>")
  expect(await (await servePublic(new Request("http://x/app/"), { read, baseURL: "/app/" }))!.text()).toBe(
    "<p>home</p>",
  )
  expect(await servePublic(new Request("http://x/contact"), { read })).toBeUndefined()
  expect(reads.filter((path) => !/\.(br|zst|gz)$/.test(path))).toEqual([
    "about",
    "about/index.html",
    "about/index.html",
    "index.html",
    "contact",
    "contact/index.html",
    "contact.html",
  ])
  expect(about.headers.get("vary")).toBeNull()
})

test.each([
  [null, []],
  ["gzip, deflate, br, zstd", ["br", "zstd", "gzip"]],
  ["gzip, zstd", ["zstd", "gzip"]],
  ["br;q=0, gzip", ["gzip"]],
  ["gzip;q=0.5", ["gzip"]],
  ["zstd;q=0, gzip", ["gzip"]],
  ["GZIP", ["gzip"]],
  ["br, identity", ["br"]],
  ["identity", []],
])("acceptedEncodings(%j) is %j", (header, expected) => {
  expect(acceptedEncodings(header).map(([name]) => name)).toEqual(expected)
})

test("servePublic sends a precompressed variant the request accepts, with Vary and its own ETag", async () => {
  const { read, reads } = source({
    "app.js": file("console.log(1)".repeat(10)),
    "app.js.gz": file("GZ"),
    "app.js.zst": file("ZST"),
  })
  const plain = (await servePublic(new Request("http://x/app.js"), { read }))!
  expect(plain.headers.get("content-encoding")).toBeNull()
  expect(await plain.text()).toBe("console.log(1)".repeat(10))
  expect(plain.headers.get("vary")).toBe("Accept-Encoding")
  expect(reads).toEqual(["app.js", "app.js.br", "app.js.zst"])
  const zstd = (await servePublic(new Request("http://x/app.js", { headers: { "accept-encoding": "gzip, zstd" } }), {
    read,
  }))!
  expect(zstd.headers.get("content-encoding")).toBe("zstd")
  expect(zstd.headers.get("content-type")).toBe("text/javascript; charset=utf-8")
  expect(zstd.headers.get("content-length")).toBe("3")
  expect(zstd.headers.get("vary")).toBe("Accept-Encoding")
  expect(await zstd.text()).toBe("ZST")
  const gzip = (await servePublic(new Request("http://x/app.js", { headers: { "accept-encoding": "gzip" } }), {
    read,
  }))!
  expect([gzip.headers.get("content-encoding"), await gzip.text()]).toEqual(["gzip", "GZ"])
  expect(gzip.headers.get("etag")).not.toBe(zstd.headers.get("etag"))
  expect(gzip.headers.get("etag")).not.toBe(plain.headers.get("etag"))
  const notModified = (await servePublic(
    new Request("http://x/app.js", {
      headers: { "accept-encoding": "gzip", "if-none-match": gzip.headers.get("etag")! },
    }),
    { read },
  ))!
  expect(notModified.status).toBe(304)
  expect(notModified.headers.get("vary")).toBe("Accept-Encoding")
  const fallback = (await servePublic(new Request("http://x/app.js", { headers: { "accept-encoding": "zstd" } }), {
    read: async (path) => (path.endsWith(".zst") ? undefined : read(path)),
  }))!
  expect(fallback.headers.get("content-encoding")).toBeNull()
  expect(fallback.headers.get("vary")).toBe("Accept-Encoding")
})

describe("servePublic with the public asset table", () => {
  const body = "console.log(1)".repeat(10)
  const listed = (encodings: string[]): StaticFile => ({
    ...file(body, 1000),
    etag: '"8c-0123456789abcdef"',
    encodings,
  })
  const table = (encodings: string[]) => {
    const reads: string[] = []
    const files: Record<string, StaticFile> = {
      "app.js": listed(encodings),
      "app.js.br": file("BR", 2000),
      "app.js.zst": file("ZST", 3000),
      "app.js.gz": file("GZ", 4000),
    }
    return { reads, read: async (path: string) => (reads.push(path), files[path]) }
  }
  const get = (headers: Record<string, string>, init: RequestInit = {}) =>
    new Request("http://x/app.js", { headers, ...init })

  test("br is preferred over zstd and gzip, and the variant ETag is the strong tag plus the coding", async () => {
    const { read } = table(["br", "zstd", "gzip"])
    const response = (await servePublic(get({ "accept-encoding": "gzip, br, zstd" }), { read }))!
    expect([response.headers.get("content-encoding"), await response.text()]).toEqual(["br", "BR"])
    expect(response.headers.get("etag")).toBe('"8c-0123456789abcdef-br"')
    const gzip = (await servePublic(get({ "accept-encoding": "br;q=0, gzip" }), { read }))!
    expect([gzip.headers.get("content-encoding"), gzip.headers.get("etag")]).toEqual([
      "gzip",
      '"8c-0123456789abcdef-gzip"',
    ])
  })

  test("Vary is on the identity 200, 206, 304 and HEAD answers of a file with a variant, and no variant is read", async () => {
    const { read, reads } = table(["gzip"])
    const tag = '"8c-0123456789abcdef"'
    const answers = [
      await servePublic(get({}), { read }),
      await servePublic(get({ range: "bytes=0-3" }), { read }),
      await servePublic(get({ "if-none-match": tag }), { read }),
      await servePublic(get({}, { method: "HEAD" }), { read }),
    ]
    expect(answers.map((response) => [response!.status, response!.headers.get("vary")])).toEqual([
      [200, "Accept-Encoding"],
      [206, "Accept-Encoding"],
      [304, "Accept-Encoding"],
      [200, "Accept-Encoding"],
    ])
    expect(reads).toEqual(["app.js", "app.js", "app.js", "app.js"])
  })

  test("a listed file without a variant has no Vary and reads no sibling", async () => {
    const { read, reads } = table([])
    const response = (await servePublic(get({ "accept-encoding": "gzip, br, zstd" }), { read }))!
    expect([response.status, response.headers.get("vary"), response.headers.get("content-encoding")]).toEqual([
      200,
      null,
      null,
    ])
    expect(reads).toEqual(["app.js"])
  })

  test("a file the table does not list has no Vary without siblings and Vary with one, also on 206, 304 and HEAD", async () => {
    const none = (await servePublic(get({}), { read: async (path) => (path === "app.js" ? file(body) : undefined) }))!
    expect(none.headers.get("vary")).toBeNull()
    const { read } = source({ "app.js": file(body), "app.js.gz": file("GZ") })
    const tag = (await servePublic(get({}), { read }))!.headers.get("etag")!
    const answers = [
      await servePublic(get({ range: "bytes=0-3" }), { read }),
      await servePublic(get({ "if-none-match": tag }), { read }),
      await servePublic(get({}, { method: "HEAD" }), { read }),
    ]
    expect(answers.map((response) => [response!.status, response!.headers.get("vary")])).toEqual([
      [206, "Accept-Encoding"],
      [304, "Accept-Encoding"],
      [200, "Accept-Encoding"],
    ])
  })
})

describe("servePublic byte ranges", () => {
  const text = "0123456789"
  const ranged: StaticFile = {
    size: 10,
    mtimeMs: 1000,
    open: (range) => (range ? text.slice(range.start, range.end + 1) : text),
  }
  const get = async (headers: Record<string, string>) =>
    (await servePublic(new Request("http://x/a.txt", { headers }), { read: source({ "a.txt": ranged }).read }))!

  test.each([
    ["bytes=0-3", "0123", "bytes 0-3/10"],
    ["bytes=4-", "456789", "bytes 4-9/10"],
    ["bytes=-3", "789", "bytes 7-9/10"],
    ["bytes=8-999", "89", "bytes 8-9/10"],
    ["bytes=-999", text, "bytes 0-9/10"],
  ])("%s is a 206", async (range, body, contentRange) => {
    const response = await get({ range })
    expect(response.status).toBe(206)
    expect(response.headers.get("content-range")).toBe(contentRange)
    expect(response.headers.get("content-length")).toBe(String(body.length))
    expect(await response.text()).toBe(body)
  })

  test.each(["bytes=10-", "bytes=99-100", "bytes=-0"])("%s is a 416", async (range) => {
    const response = await get({ range })
    expect(response.status).toBe(416)
    expect(response.headers.get("content-range")).toBe("bytes */10")
  })

  test.each(["bytes=0-1,3-4", "bytes=a-b", "bytes=5-2", "items=0-1", "bytes=-"])(
    "%j is the whole file",
    async (range) => {
      const response = await get({ range })
      expect([response.status, await response.text()]).toEqual([200, text])
    },
  )

  test("any If-Range sends the whole file", async () => {
    const response = await get({ range: "bytes=0-3", "if-range": 'W/"a-3e8"' })
    expect(response.status).toBe(200)
    expect(await response.text()).toBe(text)
  })

  test("a whole 200 says Accept-Ranges; HEAD ignores Range, which RFC 9110 §14.2 defines for GET only", async () => {
    expect((await get({})).headers.get("accept-ranges")).toBe("bytes")
    for (const range of ["bytes=0-3", "bytes=10-"]) {
      const head = (await servePublic(new Request("http://x/a.txt", { method: "HEAD", headers: { range } }), {
        read: source({ "a.txt": ranged }).read,
      }))!
      expect(head.headers.has("content-range"), range).toBe(false)
      expect([head.status, head.headers.get("content-length"), await head.text()], range).toEqual([200, "10", ""])
    }
  })

  test("a precompressed variant ignores Range", async () => {
    const { read } = source({ "a.txt": ranged, "a.txt.gz": { size: 4, mtimeMs: 1000, open: () => "gzgz" } })
    const response = (await servePublic(
      new Request("http://x/a.txt", { headers: { range: "bytes=0-1", "accept-encoding": "gzip" } }),
      { read },
    ))!
    expect([response.status, response.headers.get("content-encoding"), await response.text()]).toEqual([
      200,
      "gzip",
      "gzgz",
    ])
  })
})

test("an embedded file opens on its first body and the next request gets its own headers and range", async () => {
  const opened: string[] = []
  const entry = (path: string, text: string, encodings: string[] = []) =>
    embeddedFile(path, { size: text.length, mtimeMs: 1, etag: '"' + path + '"', encodings }, () => {
      opened.push(path)
      return new Blob([text])
    })
  const { read } = source({
    "docs/index.html": entry("docs/index.html", "abcdef", ["gzip"]),
    "docs/index.html.gz": entry("docs/index.html.gz", "xyz"),
    "note.txt": entry("note.txt", "note"),
  })
  const ask = async (path: string, headers: HeadersInit = {}, method = "GET", guarded = false) =>
    (await servePublic(new Request("http://x/site/" + path, { headers, method }), {
      baseURL: "/site/",
      read,
      guarded,
    }))!
  const gzip = { "accept-encoding": "gzip" }
  const tag = '"docs/index.html"'
  const compressed = '"docs/index.html-gzip"'
  for (const headers of [{}, gzip] as Record<string, string>[]) {
    const head = await ask("docs", headers, "HEAD")
    expect([head.status, head.headers.get("vary"), await head.text()]).toEqual([200, "Accept-Encoding", ""])
    const cached = await ask("docs/", { ...headers, "if-none-match": head.headers.get("etag")! })
    expect([cached.status, cached.headers.get("vary"), cached.headers.get("etag")]).toEqual([
      304,
      "Accept-Encoding",
      headers === gzip ? compressed : tag,
    ])
    for (const name of ["content-length", "content-type", "content-encoding", "accept-ranges"])
      expect(cached.headers.has(name)).toBe(false)
  }
  const short = await ask("docs", { range: "bytes=8-" })
  expect([
    short.status,
    short.headers.get("content-range"),
    short.headers.get("vary"),
    short.headers.get("content-length"),
  ]).toEqual([416, "bytes */6", "Accept-Encoding", null])
  expect(opened).toEqual([])
  const part = await ask("docs/index.html", { range: "bytes=1-3" })
  expect([part.status, part.headers.get("content-range"), await part.text()]).toEqual([206, "bytes 1-3/6", "bcd"])
  const zipped = await ask("docs", { ...gzip, range: "bytes=8-", "if-none-match": tag })
  expect([
    zipped.status,
    zipped.headers.get("content-encoding"),
    zipped.headers.get("etag"),
    await zipped.text(),
  ]).toEqual([200, "gzip", compressed, "xyz"])
  const direct = await ask("docs/index.html.gz")
  expect([direct.headers.get("content-encoding"), direct.headers.get("content-type"), await direct.text()]).toEqual([
    null,
    "application/octet-stream",
    "xyz",
  ])
  const other = await ask("note.txt", { "if-none-match": tag })
  expect([
    other.headers.get("content-type"),
    other.headers.get("etag"),
    other.headers.get("vary"),
    await other.text(),
  ]).toEqual(["text/plain; charset=utf-8", '"note.txt"', null, "note"])
  const full = await ask("%64ocs", { "if-match": '"other"', range: "bytes=1-2", "if-range": tag })
  expect([
    full.status,
    full.headers.get("content-length"),
    full.headers.get("content-range"),
    await full.text(),
  ]).toEqual([200, "6", null, "abcdef"])
  full.headers.set("x-client", "one")
  full.headers.delete("etag")
  const guarded = await ask("docs", {}, "GET", true)
  expect(guarded.headers.get("cache-control")).toBe("private, max-age=0, must-revalidate")
  const next = await ask("docs")
  expect([
    next.headers.get("cache-control"),
    next.headers.get("content-type"),
    next.headers.get("etag"),
    next.headers.get("x-client"),
  ]).toEqual(["max-age=0, must-revalidate", "text/html; charset=utf-8", tag, null])
  expect(opened).toEqual(["docs/index.html", "docs/index.html.gz", "note.txt"])
})
