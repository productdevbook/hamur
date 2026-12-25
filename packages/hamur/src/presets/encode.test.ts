import { currentOf, requestOf, type RequestInput } from "../shared/request-input.ts"
import { expect, spyOn, test } from "bun:test"
import * as zlib from "node:zlib"
import { brotliDecompressSync, gunzipSync, inflateSync, zstdDecompressSync } from "node:zlib"
import { throughPlatform } from "../runtime/handler/platform-steps.ts"
import { acceptedCodings, compressionSteps, negotiate, packedCache, SYNC_COMPRESS_LIMIT } from "./encode.ts"
import { holdBody, markBufferedBody, markReadyBody } from "../server/handler.ts"
import type { CompressCoding } from "../config/types.ts"

const OPTIONS = { threshold: 1024, encodings: ["zstd", "br", "gzip"] as Array<"zstd" | "br" | "gzip" | "deflate"> }
const HTML = `<html><body>${"hello world ".repeat(300)}</body></html>`

function served(make: (request: Request) => Response, options = OPTIONS) {
  const seen: Request[] = []
  const answer = throughPlatform(compressionSteps(options), (input) => {
    const request = requestOf(input)
    seen.push(request)
    return make(request)
  })
  return {
    seen,
    get: async (headers: Record<string, string> = {}, method = "GET") =>
      answer(new Request("http://x/", { method, headers })),
  }
}

const html = (body: BodyInit = HTML, headers: Record<string, string> = {}) =>
  new Response(body, { headers: { "content-type": "text/html; charset=utf-8", ...headers } })
const buffered = (body: string, headers: Record<string, string> = {}) => markBufferedBody(html(body, headers))
const text = async (response: Response, decode: (bytes: Uint8Array) => Uint8Array) =>
  new TextDecoder().decode(decode(new Uint8Array(await response.arrayBuffer())))

test("q-values rank nothing, they only accept or refuse; * covers the codings not listed", () => {
  expect(negotiate("br", ["zstd", "br", "gzip"])).toBe("br")
  expect(negotiate("gzip, br", ["zstd", "br", "gzip"])).toBe("br")
  expect(negotiate("br;q=0, gzip", ["zstd", "br", "gzip"])).toBe("gzip")
  expect(negotiate("*", ["br", "gzip"])).toBe("br")
  expect(negotiate("*;q=0, gzip", ["br", "gzip"])).toBe("gzip")
  expect(negotiate("identity;q=0", ["br", "gzip"])).toBeUndefined()
  expect(negotiate("identity", ["br", "gzip"])).toBeUndefined()
  expect(negotiate("deflate", ["br", "gzip"])).toBeUndefined()
  expect(negotiate("GZIP;Q=0.5", ["br", "gzip"])).toBe("gzip")
  expect(negotiate("gzip;q=abc", ["gzip"])).toBeUndefined()
  expect(negotiate(null, ["gzip"])).toBeUndefined()
  expect(acceptedCodings("br;q=0.5, *;q=0.1").quality("gzip")).toBe(0.1)
})

test("each request is answered in the coding its own Accept-Encoding asks for, past the number of values kept", async () => {
  const app = served(() => html())
  for (let round = 0; round < 2; round++)
    for (let i = 0; i < 100; i++) {
      const header = i % 2 ? `gzip;q=0.${i}, br;q=0` : `br, x-${i}`
      expect((await app.get({ "accept-encoding": header })).headers.get("content-encoding")).toBe(i % 2 ? "gzip" : "br")
    }
  expect((await app.get({ "accept-encoding": `${"x".repeat(300)}, gzip` })).headers.get("content-encoding")).toBe(
    "gzip",
  )
  expect((await app.get()).headers.get("content-encoding")).toBeNull()
})

test("GET with Accept-Encoding: br answers content-encoding br that decodes to the same HTML, with Vary and no content-length", async () => {
  const response = await served(() => html(HTML, { "content-length": String(HTML.length) })).get({
    "accept-encoding": "br",
  })
  expect(response.headers.get("content-encoding")).toBe("br")
  expect(response.headers.get("vary")).toBe("Accept-Encoding")
  expect(response.headers.has("content-length")).toBe(false)
  expect(await text(response, brotliDecompressSync)).toBe(HTML)
})

test("gzip and deflate decode to the same body; the first coding of encodings the client accepts wins", async () => {
  const gzip = await served(() => html()).get({ "accept-encoding": "gzip, deflate" })
  expect(gzip.headers.get("content-encoding")).toBe("gzip")
  expect(await text(gzip, gunzipSync)).toBe(HTML)
  const deflate = await served(() => html(), { threshold: 1024, encodings: ["deflate"] }).get({
    "accept-encoding": "gzip, deflate",
  })
  expect(deflate.headers.get("content-encoding")).toBe("deflate")
  expect(await text(deflate, inflateSync)).toBe(HTML)
  const server = await served(() => html()).get({ "accept-encoding": "gzip, br" })
  expect(server.headers.get("content-encoding")).toBe("br")
})

test("Vary joins an existing Vary and is not repeated", async () => {
  const joined = await served(() => html(HTML, { vary: "Cookie" })).get({ "accept-encoding": "gzip" })
  expect(joined.headers.get("vary")).toBe("Cookie, Accept-Encoding")
  const kept = await served(() => html(HTML, { vary: "accept-encoding" })).get({ "accept-encoding": "gzip" })
  expect(kept.headers.get("vary")).toBe("accept-encoding")
})

test("a request without an acceptable coding gets the identity body and no Vary", async () => {
  for (const headers of [
    {} as Record<string, string>,
    { "accept-encoding": "identity" },
    { "accept-encoding": "identity;q=0" },
    { "accept-encoding": "br;q=0, gzip;q=0, zstd;q=0" },
  ]) {
    const response = await served(() => html()).get(headers)
    expect(response.headers.has("content-encoding")).toBe(false)
    expect(response.headers.has("vary")).toBe(false)
    expect(await response.text()).toBe(HTML)
  }
})

test("a body under the threshold is not compressed, by content-length or by reading it", async () => {
  const small = "x".repeat(500)
  const read = await served(() => buffered(small)).get({ "accept-encoding": "br" })
  expect(read.headers.has("content-encoding")).toBe(false)
  expect(read.headers.get("content-length")).toBe("500")
  expect(await read.text()).toBe(small)
  const declared = await served(() => html(small, { "content-length": "500" })).get({ "accept-encoding": "br" })
  expect(declared.headers.has("content-encoding")).toBe(false)
  expect(await declared.text()).toBe(small)
  const custom = await served(() => buffered(small), { threshold: 100, encodings: ["gzip"] }).get({
    "accept-encoding": "gzip",
  })
  expect(custom.headers.get("content-encoding")).toBe("gzip")
})

test("an already encoded answer, no-transform, an event stream and a binary type are left alone and get no Vary", async () => {
  const encoded = await served(() => html(HTML, { "content-encoding": "gzip" })).get({ "accept-encoding": "br" })
  expect(encoded.headers.get("content-encoding")).toBe("gzip")
  expect(encoded.headers.has("vary")).toBe(false)
  const transform = await served(() => html(HTML, { "cache-control": "public, no-transform" })).get({
    "accept-encoding": "br",
  })
  expect(transform.headers.has("content-encoding")).toBe(false)
  const sse = await served(() => new Response(HTML, { headers: { "content-type": "text/event-stream" } })).get({
    "accept-encoding": "br",
  })
  expect(sse.headers.has("content-encoding")).toBe(false)
  expect(sse.headers.has("vary")).toBe(false)
  const png = await served(() => new Response(HTML, { headers: { "content-type": "image/png" } })).get({
    "accept-encoding": "br",
  })
  expect(png.headers.has("content-encoding")).toBe(false)
  expect(await png.text()).toBe(HTML)
})

test("JSON and +json types compress, charset parameters do not matter", async () => {
  for (const type of ["application/json", "application/problem+json; charset=utf-8", "image/svg+xml", "text/css"]) {
    const response = await served(() => new Response(HTML, { headers: { "content-type": type } })).get({
      "accept-encoding": "gzip",
    })
    expect(response.headers.get("content-encoding")).toBe("gzip")
  }
})

test("a Range request, a 206, 204 and 304 are never compressed", async () => {
  const ranged = served(() => html())
  const range = await ranged.get({ "accept-encoding": "br", range: "bytes=0-9" })
  expect(range.headers.has("content-encoding")).toBe(false)
  const partial = await served(
    () =>
      new Response("0123456789", {
        status: 206,
        headers: { "content-type": "text/plain", "content-range": "bytes 0-9/5000" },
      }),
  ).get({ "accept-encoding": "br" })
  expect(partial.status).toBe(206)
  expect(partial.headers.has("content-encoding")).toBe(false)
  expect(partial.headers.has("vary")).toBe(false)
  const empty = await served(() => new Response(null, { status: 204 })).get({ "accept-encoding": "br" })
  expect([empty.status, empty.headers.has("content-encoding")]).toEqual([204, false])
})

test("HEAD has the headers of the compressed GET, without a length, and leaves out the ETag it cannot know", async () => {
  const br = { "accept-encoding": "br" }
  const sized = served(() =>
    html(HTML, { "content-length": String(HTML.length), etag: '"abc"', "accept-ranges": "bytes" }),
  )
  const head = await sized.get(br, "HEAD")
  expect(Object.fromEntries(head.headers)).toEqual(Object.fromEntries((await sized.get(br)).headers))
  expect([head.headers.get("etag"), head.headers.get("content-length"), head.body]).toEqual(['"abc-br"', null, null])
  const identity = await sized.get({}, "HEAD")
  expect([identity.headers.get("etag"), identity.headers.get("content-length")]).toEqual(['"abc"', String(HTML.length)])
  const small = await served(() => html("x".repeat(500), { "content-length": "500", etag: '"abc"' })).get(br, "HEAD")
  expect([small.headers.get("etag"), small.headers.get("content-length")]).toEqual(['"abc"', "500"])
  const unsized = (etag: string) => served(() => html(HTML, { etag })).get(br, "HEAD")
  expect((await unsized('"abc"')).headers.has("etag")).toBe(false)
  expect((await unsized('W/"abc"')).headers.get("etag")).toBe('W/"abc"')
  const held = served(() => holdBody(buffered("x", { etag: '"abc"' }), "x"))
  expect((await held.get(br, "HEAD")).headers.has("etag")).toBe(false)
  expect((await held.get(br)).headers.get("etag")).toBe('"abc"')
})

test("a streamed answer stays streamed and arrives compressed chunk by chunk", async () => {
  const chunks = Array.from({ length: 4 }, (_, index) => `<p>${String(index).repeat(600)}</p>`)
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encode = new TextEncoder()
      controller.enqueue(encode.encode(chunks[0]! + chunks[1]!))
      await gate
      controller.enqueue(encode.encode(chunks[2]!))
      controller.enqueue(encode.encode(chunks[3]!))
      controller.close()
    },
  })
  const response = await served(() => html(body)).get({ "accept-encoding": "br" })
  expect(response.headers.get("content-encoding")).toBe("br")
  const reader = response.body!.getReader()
  const first = await reader.read()
  expect(first.done).toBe(false)
  release()
  const parts = [first.value!]
  for (let part = await reader.read(); !part.done; part = await reader.read()) parts.push(part.value)
  expect(parts.length).toBeGreaterThan(1)
  const whole = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) (whole.set(part, at), (at += part.length))
  expect(new TextDecoder().decode(brotliDecompressSync(whole))).toBe(chunks.join(""))
})

test("a streamed answer whose first chunk is under the threshold reaches the client before the stream ends", async () => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(new TextEncoder().encode("<p>shell</p>"))
      await gate
      controller.enqueue(new TextEncoder().encode("<p>rest</p>"))
      controller.close()
    },
  })
  const response = await served(() => html(body)).get({ "accept-encoding": "br" })
  expect(response.headers.get("content-encoding")).toBe("br")
  const reader = response.body!.getReader()
  const first = await reader.read()
  expect(first.done).toBe(false)
  release()
  const parts = [first.value!]
  for (let part = await reader.read(); !part.done; part = await reader.read()) parts.push(part.value)
  const whole = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) (whole.set(part, at), (at += part.length))
  expect(new TextDecoder().decode(brotliDecompressSync(whole))).toBe("<p>shell</p><p>rest</p>")
})

test("a strong ETag gains -<coding> when compressed; a weak one and an uncompressed answer keep theirs", async () => {
  const strong = await served(() => html(HTML, { etag: '"abc"' })).get({ "accept-encoding": "br" })
  expect(strong.headers.get("etag")).toBe('"abc-br"')
  const weak = await served(() => html(HTML, { etag: 'W/"abc"' })).get({ "accept-encoding": "br" })
  expect(weak.headers.get("etag")).toBe('W/"abc"')
  const plain = await served(() => html(HTML, { etag: '"abc"' })).get({})
  expect(plain.headers.get("etag")).toBe('"abc"')
  const small = await served(() => buffered("tiny", { etag: '"abc"' })).get({ "accept-encoding": "br" })
  expect(small.headers.get("etag")).toBe('"abc"')
})

test("If-None-Match with the compressed form reaches the handler without the suffix, and the 304 carries the compressed form and Vary", async () => {
  const app = served((request) =>
    request.headers.get("if-none-match")?.split(", ").includes('"abc"')
      ? new Response(null, { status: 304, headers: { etag: '"abc"', "cache-control": "max-age=0" } })
      : html(HTML, { etag: '"abc"' }),
  )
  const response = await app.get({ "accept-encoding": "br", "if-none-match": '"abc-br", "other"' })
  expect(response.status).toBe(304)
  expect(response.headers.get("etag")).toBe('"abc-br"')
  expect(response.headers.get("vary")).toBe("Accept-Encoding")
  expect(app.seen[0]!.headers.get("if-none-match")).toBe('"abc-br", "other", "abc"')
  const identity = await app.get({ "accept-encoding": "br", "if-none-match": '"abc"' })
  expect([identity.status, identity.headers.get("etag")]).toEqual([304, '"abc"'])
  const mismatch = await app.get({ "accept-encoding": "gzip", "if-none-match": '"abc-br"' })
  expect(mismatch.status).toBe(200)
})

test("a short held answer to a GET leaves the request's headers alone until something reads them", async () => {
  for (const [sent, seen] of [
    [undefined, null],
    ['"abc-br"', '"abc-br", "abc"'],
  ] as const) {
    const request = new Request("http://x/", {
      headers: { "accept-encoding": "br", ...(sent ? { "if-none-match": sent } : {}) },
    })
    const { headers } = request
    let reads = 0
    Object.defineProperty(request, "headers", { get: () => (reads++, headers) })
    let input: RequestInput | undefined
    await throughPlatform(compressionSteps(OPTIONS), (asked) => {
      input = asked
      return holdBody(html("short"), "short")
    })(request)
    expect(reads).toBe(0)
    expect(currentOf(input!)).toBe(request)
    expect(input!.headers.get("if-none-match")).toBe(seen)
    expect(requestOf(input!) === request).toBe(sent === undefined)
    expect(requestOf(input!)).toBe(requestOf(input!))
    expect(currentOf(input!)).toBe(requestOf(input!))
  }
})

test("an answer whose headers are immutable and a set-cookie list survive", async () => {
  const response = await served(() => {
    const answer = html()
    answer.headers.append("set-cookie", "a=1")
    answer.headers.append("set-cookie", "b=2")
    return answer
  }).get({ "accept-encoding": "gzip" })
  expect(response.headers.getSetCookie()).toEqual(["a=1", "b=2"])
  expect(response.headers.get("content-encoding")).toBe("gzip")
})

const decoders: Record<CompressCoding, (bytes: Uint8Array) => Uint8Array> = {
  zstd: zstdDecompressSync,
  br: brotliDecompressSync,
  gzip: gunzipSync,
  deflate: inflateSync,
}
const ready = (body: string, headers: Record<string, string> = {}) => markReadyBody(html(body, headers))

test("a whole body is compressed in one call at each coding, decodes to the same bytes and carries its compressed length", async () => {
  for (const [coding, decode] of Object.entries(decoders)) {
    for (const make of [ready, buffered]) {
      const response = await served(() => make(HTML), { threshold: 1024, encodings: [coding as CompressCoding] }).get({
        "accept-encoding": coding,
      })
      expect([coding, response.headers.get("content-encoding")]).toEqual([coding, coding])
      expect(response.headers.get("vary")).toBe("Accept-Encoding")
      const bytes = new Uint8Array(await response.arrayBuffer())
      expect([coding, response.headers.get("content-length")]).toEqual([coding, String(bytes.length)])
      expect(new TextDecoder().decode(decode(bytes))).toBe(HTML)
    }
  }
})

test("a whole body under the threshold is sent identity with its length", async () => {
  const small = "<p>small</p>"
  const response = await served(() => ready(small)).get({ "accept-encoding": "br" })
  expect(response.headers.has("content-encoding")).toBe(false)
  expect(response.headers.get("content-length")).toBe(String(small.length))
  expect(await response.text()).toBe(small)
})

test("a held body under the threshold is the same object, sent without a look at its body or headers", async () => {
  const under = [HTML.slice(0, 100), "x".repeat(1023), "é".repeat(511), new Uint8Array(1023)]
  for (const body of under) {
    const response = holdBody(buffered(""), body)
    for (const name of ["body", "headers"])
      Object.defineProperty(response, name, { get: () => expect.unreachable(`read ${name}`) })
    expect(await served(() => response).get({ "accept-encoding": "br" })).toBe(response)
  }
  for (const body of ["x".repeat(1024), "é".repeat(512), "€".repeat(342)]) {
    const response = await served(() => holdBody(buffered(body), body)).get({ "accept-encoding": "br" })
    expect(response.headers.get("content-encoding")).toBe("br")
    expect(await text(response, brotliDecompressSync)).toBe(body)
  }
})

test("declareLength gives a held body under the threshold its content-length on the same object, and leaves no-transform alone", async () => {
  const answer = async (headers?: Record<string, string>) => {
    const response = holdBody(buffered("é", headers), "é")
    const steps = compressionSteps(OPTIONS, { declareLength: true })
    const sent = await throughPlatform(
      steps,
      () => response,
    )(new Request("http://x/", { headers: { "accept-encoding": "br" } }))
    expect(sent).toBe(response)
    return sent.headers.get("content-length")
  }
  expect(await answer()).toBe("2")
  expect(await answer({ "cache-control": "no-transform" })).toBeNull()
})

test("a whole body above SYNC_COMPRESS_LIMIT goes through the stream encoder and decodes the same", async () => {
  const large = `<p>${"abcdefghij".repeat(Math.ceil(SYNC_COMPRESS_LIMIT / 10))}</p>`
  const response = await served(() => ready(large)).get({ "accept-encoding": "gzip" })
  expect(response.headers.get("content-encoding")).toBe("gzip")
  expect(response.headers.has("content-length")).toBe(false)
  expect(await text(response, gunzipSync)).toBe(large)
})

test("a strong ETag of a whole body gains -<coding>; a Response without either mark takes the stream encoder", async () => {
  const strong = await served(() => ready(HTML, { etag: '"abc"' })).get({ "accept-encoding": "br" })
  expect(strong.headers.get("etag")).toBe('"abc-br"')
  expect(strong.headers.has("content-length")).toBe(true)
  const unmarked = await served(() => html(HTML)).get({ "accept-encoding": "br" })
  expect(unmarked.headers.get("content-encoding")).toBe("br")
  expect(unmarked.headers.has("content-length")).toBe(false)
  expect(await text(unmarked, brotliDecompressSync)).toBe(HTML)
})

test("an equal whole body is compressed once; a body that differs by one byte and another coding are compressed again", async () => {
  const gzip = spyOn(zlib, "gzipSync")
  const brotli = spyOn(zlib, "brotliCompressSync")
  try {
    const page = `<p>${"cached body ".repeat(200)}</p>`
    const get = (body: string, coding: string) => served(() => ready(body)).get({ "accept-encoding": coding })
    const first = await get(page, "gzip")
    const second = await get(page, "gzip")
    expect(gzip).toHaveBeenCalledTimes(1)
    expect(new Uint8Array(await second.arrayBuffer())).toEqual(new Uint8Array(await first.arrayBuffer()))
    expect(await text(await get(page, "gzip"), gunzipSync)).toBe(page)
    expect(gzip).toHaveBeenCalledTimes(1)
    await get(page.replace("cached", "cachod"), "gzip")
    expect(gzip).toHaveBeenCalledTimes(2)
    await get(page, "br")
    await get(page, "br")
    expect(brotli).toHaveBeenCalledTimes(1)
    expect(gzip).toHaveBeenCalledTimes(2)
  } finally {
    gzip.mockRestore()
    brotli.mockRestore()
  }
})

test("packedCache hands back the bytes compressSync gives, keeps one entry per coding and body, and drops the least recently used past either bound", () => {
  let calls = 0
  const compress = (bytes: Uint8Array, coding: CompressCoding) => (calls++, new Uint8Array([coding.length, ...bytes]))
  const body = (n: number) => new Uint8Array([n, n, n])
  const cache = packedCache({ entries: 2, bytes: 100 }, compress)
  cache.get(body(1), "gzip")
  cache.get(body(1), "gzip")
  expect(calls).toBe(1)
  cache.get(body(1), "br")
  expect(calls).toBe(2)
  expect(cache.size).toBe(2)
  cache.get(body(1), "gzip")
  cache.get(body(2), "gzip")
  expect(cache.size).toBe(2)
  expect(calls).toBe(3)
  cache.get(body(1), "gzip")
  expect(calls).toBe(3)
  cache.get(body(1), "br")
  expect(calls).toBe(4)

  const small = packedCache({ entries: 100, bytes: 10 }, compress)
  small.get(body(1), "gzip")
  small.get(body(2), "gzip")
  small.get(body(3), "gzip")
  expect(small.bytes).toBeLessThanOrEqual(10)
  expect(small.size).toBe(2)
  const before = calls
  small.get(body(1), "gzip")
  expect(calls).toBe(before + 1)
})

test("packedCache never stores a body above SYNC_COMPRESS_LIMIT", () => {
  let calls = 0
  const cache = packedCache({ entries: 4, bytes: 1 << 30 }, (bytes) => (calls++, bytes))
  const large = new Uint8Array(SYNC_COMPRESS_LIMIT + 1)
  cache.get(large, "gzip")
  cache.get(large, "gzip")
  expect(calls).toBe(2)
  expect(cache.size).toBe(0)
})
