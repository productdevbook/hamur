import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { deflateSync } from "node:zlib"
import type { ImageEndpointOptions } from "../types.ts"
import { createImageEndpoint, transformImage, type EndpointEnvironment, type ImageTransform } from "./endpoint.ts"

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, Bun.hash.crc32(out.subarray(4, 8 + data.length)))
  return out
}

/** Rows of one grey, each with filter byte 0, deflated. */
function pixels(width: number, height: number, grey: number): Uint8Array {
  const stride = width * 3 + 1
  const rows = new Uint8Array(stride * height).fill(grey)
  for (let y = 0; y < height; y++) rows[y * stride] = 0
  return new Uint8Array(deflateSync(rows))
}

/** An 8-bit RGB PNG; `idat` replaces the pixel data, so a header can claim any size. */
function png(width: number, height: number, idat?: Uint8Array): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header[8] = 8
  header[9] = 2
  const data = idat ?? pixels(width, height, 90)
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", data),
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

const PHOTO = png(400, 200)
const HUGE = png(20000, 20000, new Uint8Array(deflateSync(new Uint8Array(16))))
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"></svg>'
const OTHER = png(400, 200, pixels(400, 200, 30))
const PUBLIC = "93.184.216.34"
const BLACK_HOLE = "2606:4700::6810:1"
const hits = new Map<string, number>()

function upstream(request: Request): Response | Promise<Response> {
  const { pathname } = new URL(request.url)
  const hit = (hits.get(pathname) ?? 0) + 1
  hits.set(pathname, hit)
  const redirect = /^\/r\/(\d+)\/a\.png$/.exec(pathname)
  if (redirect) {
    const left = Number(redirect[1])
    return left === 0
      ? new Response(PHOTO, { headers: { etag: '"a1"' } })
      : new Response(null, { status: 302, headers: { location: `/r/${left - 1}/a.png` } })
  }
  switch (pathname) {
    case "/plain.png":
      return new Response(PHOTO)
    case "/huge.png":
      return new Response(HUGE)
    case "/logo.svg":
      return new Response(SVG, { headers: { "content-type": "image/svg+xml" } })
    case "/to-evil.png":
      return new Response(null, { status: 302, headers: { location: "https://evil.test/a.png" } })
    case "/to-userinfo.png":
      return new Response(null, { status: 302, headers: { location: "https://user:secret@images.example.com/a.png" } })
    case "/shared.png":
      return Bun.sleep(50).then(() => new Response(PHOTO, { headers: { etag: '"s1"' } }))
    case "/changing-strong.png":
      return new Response(hit % 2 ? PHOTO : OTHER, { headers: { etag: '"c1"' } })
    case "/changing-weak.png":
      return new Response(hit % 2 ? PHOTO : OTHER, { headers: { etag: 'W/"c1"' } })
    case "/changing-dated.png":
      return new Response(hit % 2 ? PHOTO : OTHER, { headers: { "last-modified": "Wed, 21 Oct 2026 07:28:00 GMT" } })
    case "/to-inner.png":
      return new Response(null, { status: 301, headers: { location: "https://inner.example.com/a.png" } })
    case "/slow.png":
      return Bun.sleep(1000).then(() => new Response(PHOTO))
    case "/big-length.png":
      return new Response(new Uint8Array(2000))
    case "/big.png":
      return new Response(
        new ReadableStream({
          pull(controller) {
            controller.enqueue(new Uint8Array(500))
          },
        }),
      )
  }
  if (pathname.endsWith("/a.png")) return new Response(PHOTO, { headers: { etag: '"a1"' } })
  return new Response("missing", { status: 404 })
}

describe("remote sources", () => {
  let server: ReturnType<typeof Bun.serve>
  const calls: Array<{ url: string; host?: string; serverName?: string }> = []
  const lookups: string[] = []
  let transforms = 0

  beforeAll(() => {
    server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: upstream })
  })
  afterAll(async () => {
    await server.stop(true)
  })

  const lookup: EndpointEnvironment["lookup"] = async (hostname) => {
    lookups.push(hostname)
    if (hostname === "inner.example.com") return [PUBLIC, "10.0.0.7"]
    if (hostname === "v6.example.com") return ["::ffff:127.0.0.1"]
    if (hostname === "nowhere.example.com") throw new Error("ENOTFOUND")
    if (hostname === "two.example.com") return [BLACK_HOLE, PUBLIC]
    return [PUBLIC]
  }
  const viaUpstream: EndpointEnvironment["fetch"] = (url, init) => {
    calls.push({ url, host: (init.headers as Record<string, string>).host, serverName: init.tls?.serverName })
    const target = new URL(url)
    if (target.hostname === `[${BLACK_HOLE}]`) {
      return new Promise((_, reject) =>
        init.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true }),
      )
    }
    return fetch(`http://127.0.0.1:${server.port}${target.pathname}${target.search}`, init)
  }
  const counted: ImageTransform = (...args) => {
    transforms++
    return transformImage(...args)
  }

  const endpointOf = (
    domains: string[],
    endpoint: Partial<ImageEndpointOptions> = {},
    extra: Partial<EndpointEnvironment> = {},
  ) => {
    const store = new Map<string, Uint8Array>()
    const answer = createImageEndpoint({
      options: { baseURL: "/", widths: [320, 640], domains, alias: { "/cms": "https://cms.example.com/uploads" } },
      sources: {},
      endpoint: { dev: false, dirs: [], assets: false, maxPixels: 50_000_000, maxBytes: 26_214_400, ...endpoint },
      readSource: async () => undefined,
      readAsset: async () => undefined,
      cache: () => ({
        getItemRaw: async (key) => store.get(key),
        setItemRaw: async (key, value) => void store.set(key, value),
      }),
      transform: counted,
      lookup,
      fetch: viaUpstream,
      ...extra,
    })
    return (path: string, init?: RequestInit) => answer(new Request(`http://localhost${path}`, init))
  }
  const remote = (url: string, modifiers = "_") => {
    const { protocol, host, pathname, search } = new URL(url)
    return `/_hamur/image/${modifiers}/_${protocol.slice(0, -1)}/${host}${pathname}.webp${search}`
  }
  const answer = async (response: Response) => [
    response.status,
    response.status === 200 ? response.headers.get("content-type") : await response.text(),
  ]

  test("image.domains host and URL patterns and alias targets decide which remote URL is fetched", async () => {
    const get = endpointOf([
      "images.example.com",
      "*.one.example.com",
      "**.any.example.com",
      "http://cdn.example.com:8080/img/**",
      "https://exact.example.com/only/a.png",
    ])
    const rows: Array<[string, boolean]> = [
      ["https://images.example.com/a.png", true],
      ["http://images.example.com/a.png", false],
      ["https://images.example.com:8443/a.png", false],
      ["https://sub.images.example.com/a.png", false],
      ["https://x.one.example.com/a.png", true],
      ["https://y.x.one.example.com/a.png", false],
      ["https://one.example.com/a.png", false],
      ["https://c.any.example.com/a.png", true],
      ["https://a.b.any.example.com/a.png", true],
      ["https://any.example.com/a.png", false],
      ["http://cdn.example.com:8080/img/a.png", true],
      ["http://cdn.example.com:8080/img/deep/a.png", true],
      ["http://cdn.example.com/img/a.png", false],
      ["https://cdn.example.com:8080/img/a.png", false],
      ["http://cdn.example.com:8080/imgx/a.png", false],
      ["http://cdn.example.com:8080/img/%2e%2e/secret/a.png", false],
      ["https://exact.example.com/only/a.png", true],
      ["https://exact.example.com/only/b/a.png", false],
      ["https://cms.example.com/uploads/a.png", true],
      ["https://cms.example.com/uploads/deep/a.png", true],
      ["https://cms.example.com/uploadsX/a.png", false],
      ["https://evil.test/a.png", false],
    ]
    for (const [url, allowed] of rows) {
      const response = await get(remote(url))
      const host = new URL(url).hostname
      expect([url, ...(await answer(response))]).toEqual([
        url,
        ...(allowed ? [200, "image/webp"] : [403, `image: remote host ${host} is not in image.domains`]),
      ])
    }
  })

  test("the fetch goes to the checked address with the host in Host and SNI, and carries the endpoint URL's query", async () => {
    const get = endpointOf(["images.example.com", "http://cdn.example.com:8080/img/**"])
    calls.length = 0
    expect(await answer(await get(remote("https://images.example.com/a.png?x=1")))).toEqual([200, "image/webp"])
    expect(await answer(await get(remote("http://cdn.example.com:8080/img/a.png")))).toEqual([200, "image/webp"])
    expect(calls).toEqual([
      { url: `https://${PUBLIC}/a.png?x=1`, host: "images.example.com", serverName: "images.example.com" },
      { url: `http://${PUBLIC}:8080/img/a.png`, host: "cdn.example.com:8080" },
    ])
  })

  test("a private, loopback or link-local address answers 403 before any connection", async () => {
    calls.length = 0
    lookups.length = 0
    const metadata = endpointOf(["http://169.254.169.254/**", "inner.example.com", "v6.example.com"])
    expect(await answer(await metadata(remote("http://169.254.169.254/x.png")))).toEqual([
      403,
      "image: remote host resolves to a private address",
    ])
    expect(lookups).toEqual([])
    expect(await answer(await endpointOf([])(remote("http://169.254.169.254/x.png")))).toEqual([
      403,
      "image: remote host 169.254.169.254 is not in image.domains",
    ])
    expect(await answer(await metadata(remote("https://inner.example.com/a.png")))).toEqual([
      403,
      "image: remote host resolves to a private address",
    ])
    expect(await answer(await metadata(remote("https://v6.example.com/a.png")))).toEqual([
      403,
      "image: remote host resolves to a private address",
    ])
    expect(calls).toEqual([])
    expect(
      await answer(await endpointOf(["nowhere.example.com"])(remote("https://nowhere.example.com/a.png"))),
    ).toEqual([502, "image: remote host nowhere.example.com could not be resolved"])
  })

  test("redirects: at most 3, each target checked against image.domains and its addresses", async () => {
    const get = endpointOf(["images.example.com", "inner.example.com"])
    expect(await answer(await get(remote("https://images.example.com/r/3/a.png")))).toEqual([200, "image/webp"])
    expect(await answer(await get(remote("https://images.example.com/r/4/a.png")))).toEqual([
      502,
      "image: remote source redirected more than 3 times",
    ])
    expect(await answer(await get(remote("https://images.example.com/to-evil.png")))).toEqual([
      403,
      "image: remote redirect to evil.test is not allowed",
    ])
    expect(await answer(await get(remote("https://images.example.com/to-userinfo.png")))).toEqual([
      403,
      "image: remote redirect to images.example.com is not allowed",
    ])
    lookups.length = 0
    expect(await answer(await get(remote("https://images.example.com/to-inner.png")))).toEqual([
      403,
      "image: remote host resolves to a private address",
    ])
    expect(lookups).toEqual(["images.example.com", "inner.example.com"])
  })

  test("image.maxBytes stops the read with 413, by content-length or while streaming", async () => {
    const get = endpointOf(["images.example.com"], { maxBytes: 1000 })
    expect(await answer(await get(remote("https://images.example.com/big-length.png")))).toEqual([
      413,
      "image: remote source is larger than image.maxBytes",
    ])
    expect(await answer(await get(remote("https://images.example.com/big.png")))).toEqual([
      413,
      "image: remote source is larger than image.maxBytes",
    ])
  })

  test("a slow upstream answers 504, a non-2xx one 502, an SVG 400", async () => {
    const slow = endpointOf(["images.example.com"], {}, { remoteTimeout: 100 })
    expect(await answer(await slow(remote("https://images.example.com/slow.png")))).toEqual([
      504,
      "image: remote source timed out after 0.1 s",
    ])
    const get = endpointOf(["images.example.com"])
    expect(await answer(await get(remote("https://images.example.com/missing.png")))).toEqual([
      502,
      "image: remote source answered 404",
    ])
    expect(await answer(await get(remote("https://images.example.com/logo.svg")))).toEqual([
      400,
      "image: source is SVG, which this endpoint does not transform; link it directly",
    ])
  })

  test("a 20000×20000 PNG header answers 413 without decoding", async () => {
    transforms = 0
    const get = endpointOf(["images.example.com"])
    expect(await answer(await get(remote("https://images.example.com/huge.png", "w_320")))).toEqual([
      413,
      "image: source exceeds image.maxPixels",
    ])
    expect(transforms).toBe(0)
  })

  test("remote results are cached by URL and the upstream ETag, or the hash of the bytes without one; a repeat within the hour asks no upstream", async () => {
    const get = endpointOf(["images.example.com"])
    transforms = 0
    hits.clear()
    const first = await get(remote("https://images.example.com/a.png", "w_320"))
    const second = await get(remote("https://images.example.com/a.png", "w_320"))
    expect([first.status, second.status, first.headers.get("cache-control")]).toEqual([
      200,
      200,
      "public, max-age=3600",
    ])
    expect(second.headers.get("etag")).toBe(first.headers.get("etag"))
    expect(
      (
        await get(remote("https://images.example.com/a.png", "w_320"), {
          headers: { "if-none-match": first.headers.get("etag")! },
        })
      ).status,
    ).toBe(304)
    expect(hits.get("/a.png")).toBe(1)
    expect(await answer(await get(remote("https://images.example.com/a.png", "w_640")))).toEqual([200, "image/webp"])
    expect(hits.get("/a.png")).toBe(2)
    await get(remote("https://images.example.com/plain.png", "w_320"))
    await get(remote("https://images.example.com/plain.png", "w_320"))
    expect([transforms, hits.get("/plain.png")]).toEqual([3, 1])
    expect(await answer(await get(remote("https://images.example.com/a.png", "w_400")))).toEqual([200, "image/webp"])
    expect(await answer(await get(remote("https://images.example.com/a.png", "w_123")))).toEqual([
      400,
      "image: width 123 is not an allowed size (image.widths, or the source's own width)",
    ])
  })

  test("concurrent requests for one remote URL share one upstream fetch", async () => {
    hits.clear()
    const get = endpointOf(["images.example.com"])
    const answers = await Promise.all([
      get(remote("https://images.example.com/shared.png", "w_320")),
      get(remote("https://images.example.com/shared.png", "w_640")),
    ])
    expect(answers.map((response) => response.status)).toEqual([200, 200])
    expect(hits.get("/shared.png")).toBe(1)
  })

  test("only a strong ETag names the source; a weak one or a last-modified falls back to the hash of the bytes", async () => {
    hits.clear()
    const get = endpointOf(["images.example.com"], { dev: true })
    const etags = async (path: string) => {
      const a = await get(remote(`https://images.example.com${path}`, "w_320"))
      const b = await get(remote(`https://images.example.com${path}`, "w_320"))
      return a.headers.get("etag") === b.headers.get("etag")
    }
    expect([
      await etags("/changing-strong.png"),
      await etags("/changing-weak.png"),
      await etags("/changing-dated.png"),
    ]).toEqual([true, false, false])
  })

  test("an address that does not answer gets its own connect timeout and the next address is tried", async () => {
    calls.length = 0
    const get = endpointOf(["two.example.com"], {}, { remoteConnectTimeout: 50 })
    expect(await answer(await get(remote("https://two.example.com/a.png")))).toEqual([200, "image/webp"])
    expect(calls.map((call) => call.url)).toEqual([`https://[${BLACK_HOLE}]/a.png`, `https://${PUBLIC}/a.png`])
  })
})
