import { expect, test } from "bun:test"
import { brotliDecompressSync, gunzipSync, zstdDecompressSync } from "node:zlib"
import { freePort } from "../../../../tests/utils/app.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { defineHandler } from "../runtime/function.ts"
import { createAppHandler } from "../runtime/handler.ts"
import type { PlatformSteps } from "../runtime/handler/platform-steps.ts"
import { cachedHandler } from "../server/cache.ts"
import type { HamurEvent } from "../server/event.ts"
import { memoryDriver } from "../server/storage/drivers/memory.ts"
import { mountStorage } from "../server/storage/index.ts"
import { parse } from "../shared/serialize.ts"
import { bunServe } from "./bun-sockets.ts"
import { compressionSteps } from "./encode.ts"
import { platformSteps as bunSteps } from "./bun.ts"
import { listenNode, nodeListener, platformSteps as nodeSteps } from "./node.ts"

const compress = { threshold: 1024, encodings: ["gzip" as const] }

const BODIES: Record<string, { value: unknown; sent: string; coding: string | null }> = {
  json: { value: { id: "1" }, sent: '{"id":"1"}', coding: null },
  short: { value: "<p>é</p>", sent: "<p>é</p>", coding: null },
  under: { value: "é".repeat(511), sent: "é".repeat(511), coding: null },
  at: { value: "é".repeat(512), sent: "é".repeat(512), coding: "gzip" },
  ascii: { value: "x".repeat(1024), sent: "x".repeat(1024), coding: "gzip" },
}

const app = (platformSteps: PlatformSteps) =>
  createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes(
      Object.entries(BODIES).map(([name, { value }]) => ({
        name,
        path: `/${name}`,
        handler: async () => ({ default: () => value }),
      })),
    ),
    platformSteps,
  })

async function expectLengths(origin: string) {
  for (const [name, { sent, coding }] of Object.entries(BODIES)) {
    const response = await fetch(`${origin}/${name}`, { headers: { "accept-encoding": "gzip" }, decompress: false })
    const bytes = new Uint8Array(await response.arrayBuffer())
    const { headers } = response
    expect([name, headers.get("content-encoding"), headers.get("transfer-encoding")]).toEqual([name, coding, null])
    expect([name, headers.get("content-length")]).toEqual([name, String(bytes.length)])
    expect(new TextDecoder().decode(coding ? gunzipSync(bytes) : bytes)).toBe(sent)
  }
}

test("the bun server sends a whole answer with its content-length, under the threshold and at it", async () => {
  const { answer } = app(bunSteps(compressionSteps(compress)))
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    ...bunServe({ fetch: answer }, { maxPayloadLength: 1024 }),
  })
  try {
    await expectLengths(`http://127.0.0.1:${server.port}`)
  } finally {
    await server.stop(true)
  }
})

test("the node server sends a whole answer with its content-length, under the threshold and at it", async () => {
  const port = freePort()
  const server = listenNode(nodeListener(app(nodeSteps({ compress }))), { PORT: String(port), HOST: "127.0.0.1" })
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    await expectLengths(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

const LONG = "hello world ".repeat(300)
const decoders: Record<string, ((bytes: Uint8Array) => Uint8Array) | undefined> = {
  br: brotliDecompressSync,
  gzip: gunzipSync,
  zstd: zstdDecompressSync,
}
const negotiated = { threshold: 1024, encodings: ["zstd" as const, "br" as const, "gzip" as const] }

/** Cached routes and server functions: short, long and streamed ones. A stream sends `LONG`, then waits for `release`. */
function kept(platformSteps: PlatformSteps) {
  mountStorage("cache:handlers", memoryDriver())
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  const encoder = new TextEncoder()
  const etagged = (event: HamurEvent) => {
    event.response.headers.set("etag", '"v1"')
    return { text: LONG }
  }
  const gated = () =>
    new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(encoder.encode(LONG))
        await released
        controller.enqueue(encoder.encode("end"))
        controller.close()
      },
    })
  const cached: Record<string, ReturnType<typeof cachedHandler>> = {
    short: cachedHandler(() => ({ ok: true }), { maxAge: 60, statusHeader: true }),
    long: cachedHandler(etagged, { maxAge: 60, statusHeader: true }),
    stream: cachedHandler(
      (event: HamurEvent) => {
        event.response.headers.set("content-type", "text/plain")
        return gated()
      },
      { maxAge: 60, statusHeader: true, streamFill: true },
    ),
  }
  const functions = {
    short: defineHandler({ method: "GET", handler: () => ({ ok: true }) }),
    long: defineHandler({ method: "GET", handler: () => ({ text: LONG }) }),
    stream: defineHandler({
      method: "GET",
      handler: async function* () {
        yield LONG
        await released
        yield "end"
      },
    }),
  }
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes(
      Object.entries(cached).map(([name, given]) => ({
        name,
        path: `/${name}`,
        handler: async () => ({ default: given }),
      })),
    ),
    serverFunctions: new Map(
      Object.entries(functions).map(([id, fn]) => [
        id,
        { name: id, label: `f.ts#${id}`, method: "GET" as const, load: async () => fn },
      ]),
    ),
    server: { logLevel: "silent" },
    platformSteps,
  })
  return { handler, release }
}

async function withServer(
  preset: string,
  run: (get: (path: string, init?: RequestInit) => Promise<Response>, release: () => void) => Promise<void>,
) {
  if (preset === "bun") {
    const { handler, release } = kept(bunSteps(compressionSteps(negotiated)))
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      ...bunServe({ fetch: handler.answer }, { maxPayloadLength: 1024 }),
    })
    try {
      await run(
        (path, init) => fetch(`http://127.0.0.1:${server.port}${path}`, { decompress: false, ...init }),
        release,
      )
    } finally {
      release()
      await server.stop(true)
    }
    return
  }
  const port = freePort()
  const { handler, release } = kept(nodeSteps({ compress: negotiated }))
  const server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    await run((path, init) => fetch(`http://127.0.0.1:${port}${path}`, { decompress: false, ...init }), release)
  } finally {
    release()
    await new Promise((resolve) => server.close(resolve))
  }
}

const accepting = (coding: string, headers: Record<string, string> = {}, method = "GET"): RequestInit => ({
  method,
  headers: { "accept-encoding": coding, ...headers },
})

const pick = ({ headers }: Response, ...names: string[]) => names.map((name) => headers.get(name))

for (const preset of ["bun", "node"]) {
  test(`${preset}: a short cached answer and a short function answer are sent as they are, with their length`, () =>
    withServer(preset, async (get) => {
      for (const status of ["MISS", "HIT"]) {
        const response = await get("/short", accepting("br"))
        expect(
          pick(response, "x-hamur-cache", "content-encoding", "vary", "content-length", "transfer-encoding"),
        ).toEqual([status, null, null, "11", null])
        expect(await response.text()).toBe('{"ok":true}')
      }
      const response = await get("/_hamur/fn/short", accepting("br"))
      const bytes = await response.bytes()
      expect(pick(response, "x-hamur-fn", "content-encoding", "vary", "content-length", "transfer-encoding")).toEqual([
        "value",
        null,
        null,
        String(bytes.length),
        null,
      ])
      expect(parse(new TextDecoder().decode(bytes))).toEqual({ value: { ok: true } })
    }))

  test(`${preset}: one stored entry is answered in the coding each client accepts, with that form's length, Vary and ETag`, () =>
    withServer(preset, async (get) => {
      await (await get("/long", accepting("identity"))).arrayBuffer()
      for (const coding of ["br", "gzip", "zstd", "identity", "br"]) {
        const response = await get("/long", accepting(coding))
        const bytes = await response.bytes()
        const decode = decoders[coding]
        expect(pick(response, "x-hamur-cache", "content-encoding", "vary", "etag", "content-length")).toEqual([
          "HIT",
          decode ? coding : null,
          decode ? "Accept-Encoding" : null,
          decode ? `"v1-${coding}"` : '"v1"',
          String(bytes.length),
        ])
        expect(JSON.parse(new TextDecoder().decode(decode ? decode(bytes) : bytes))).toEqual({ text: LONG })
      }
      const called = await get("/_hamur/fn/long", accepting("gzip"))
      const bytes = await called.bytes()
      expect(pick(called, "content-encoding", "vary", "content-length")).toEqual([
        "gzip",
        "Accept-Encoding",
        String(bytes.length),
      ])
      expect(parse(new TextDecoder().decode(gunzipSync(bytes)))).toEqual({ value: { text: LONG } })
    }))

  test(`${preset}: If-None-Match with a compressed form's tag answers 304 with that tag, and HEAD has no body, coding or strong tag`, () =>
    withServer(preset, async (get) => {
      await (await get("/long", accepting("br"))).arrayBuffer()
      const same = await get("/long", accepting("br", { "if-none-match": '"v1-br"' }))
      expect([same.status, ...pick(same, "etag", "vary", "content-encoding")]).toEqual([
        304,
        '"v1-br"',
        "Accept-Encoding",
        null,
      ])
      expect(await same.text()).toBe("")
      expect((await get("/long", accepting("br", { "if-none-match": '"v2-br"' }))).status).toBe(200)
      const plain = await get("/long", accepting("identity", { "if-none-match": '"v1"' }))
      expect([plain.status, ...pick(plain, "etag")]).toEqual([304, '"v1"'])
      for (const path of ["/long", "/short"]) {
        const head = await get(path, accepting("br", {}, "HEAD"))
        expect([path, head.status, ...pick(head, "content-encoding")]).toEqual([path, 200, null])
        expect(head.headers.get("etag")?.startsWith('"') ?? false).toBe(false)
        expect(await head.text()).toBe("")
      }
    }))

  test(`${preset}: a cached answer still being written and a function's stream reach the client before they end`, () =>
    withServer(preset, async (get, release) => {
      const paths = ["/stream", "/_hamur/fn/stream"]
      const answers = await Promise.all(paths.map((path) => get(path, accepting("gzip"))))
      const readers = answers.map((response) => response.body!.getReader())
      const chunks = await Promise.all(readers.map(async (reader) => [(await reader.read()).value!]))
      expect(chunks.every(([first]) => first!.length > 0)).toBe(true)
      expect(answers.map((response) => pick(response, "content-encoding", "content-length"))).toEqual([
        ["gzip", null],
        [null, null],
      ])
      release()
      for (const [at, reader] of readers.entries())
        for (let read = await reader.read(); !read.done; read = await reader.read()) chunks[at]!.push(read.value)
      const [cached, called] = chunks.map((list) => Buffer.concat(list))
      expect(new TextDecoder().decode(gunzipSync(cached!))).toBe(`${LONG}end`)
      expect(called!.toString()).toMatch(new RegExp(`${LONG}[^]*end`))
      let hit = await get("/stream", accepting("gzip"))
      let bytes = await hit.bytes()
      // The last byte reaches the client before the entry is stored, and a request in between joins the write as a miss.
      while (hit.headers.get("x-hamur-cache") === "MISS") {
        hit = await get("/stream", accepting("gzip"))
        bytes = await hit.bytes()
      }
      expect(pick(hit, "x-hamur-cache", "content-encoding", "content-length")).toEqual([
        "HIT",
        "gzip",
        String(bytes.length),
      ])
      expect(new TextDecoder().decode(gunzipSync(bytes))).toBe(`${LONG}end`)
    }))
}
