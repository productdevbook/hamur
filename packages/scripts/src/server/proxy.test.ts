import { expect, test } from "bun:test"
import type { HamurContext } from "hamur/kit"
import type { HamurEvent } from "hamur/server"
import { addBuildLogSink } from "../../../hamur/src/log/index.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { proxiedEntries, proxyRewrites, proxyVendors, resolvePrivacy, setupProxy } from "../build/proxy.ts"
import { BUILT_IN } from "../build/registry.ts"
import { resolveOptions } from "../options.ts"
import { resolveScript } from "../runtime/script.ts"
import { anonymizeIP, createCollectionProxy, reduceUserAgent, type ProxyVendor } from "./proxy.ts"
import { diagnostic } from "hamur/kit"
import { loadStaticPreset } from "../../../../tests/utils/static-preset.ts"

const CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.6613.84 Safari/537.36"
const ALL = { ip: true, userAgent: true, language: true, screen: true, timezone: true, hardware: true }
const NONE = { ip: false, userAgent: false, language: false, screen: false, timezone: false, hardware: false }
const entries = Object.fromEntries(BUILT_IN.map((entry) => [entry.name, entry]))

const vendors: Record<string, ProxyVendor> = {
  ga: {
    name: "googleAnalytics",
    upstream: "https://www.google-analytics.com",
    privacy: ALL,
    params: { language: ["ul"], screen: ["sr"], timezone: ["tz"], userAgent: ["uafvl"], hardware: ["uaa"] },
  },
  umami: {
    name: "umamiAnalytics",
    upstream: "https://cloud.umami.is",
    privacy: { ...NONE, screen: true, language: true },
    params: { language: ["payload.language"], screen: ["payload.screen"] },
  },
}

interface Sent {
  url: string
  init: RequestInit
}

function upstream(
  answer: (url: string, init: RequestInit) => Response | Promise<Response> = () => new Response(null, { status: 204 }),
) {
  const sent: Sent[] = []
  const fetch = async (url: string, init: RequestInit) => {
    sent.push({ url, init })
    return answer(url, init)
  }
  return { sent, fetch: fetch as unknown as typeof globalThis.fetch }
}

function event(path: string, init: RequestInit = {}, options: { maxBodySize?: number } = {}): HamurEvent {
  return createEvent(new Request(`https://app.example${path}`, init), {
    address: "10.0.0.9",
    requestIP: { xForwardedFor: true },
    ...options,
  })
}

const headersOf = (sent: Sent): Record<string, string> => Object.fromEntries(new Headers(sent.init.headers).entries())

test("x-forwarded-for 203.0.113.77, a cookie and a full user agent reach the upstream as 203.0.113.0, no cookie and Chrome/128", async () => {
  const { sent, fetch } = upstream(
    () =>
      new Response(null, { status: 204, headers: { "set-cookie": "_ga=1", "cache-control": "no-cache, no-store" } }),
  )
  const answer = await createCollectionProxy({ vendors, fetch })(
    event("/_hamur/scripts/p/ga/g/collect?v=2&tid=G-A&ul=en-us&sr=1920x1080&uafvl=Chromium%3B128.0.6613.84&uaa=arm", {
      headers: {
        "x-forwarded-for": "203.0.113.77",
        cookie: "session=secret",
        authorization: "Bearer token",
        "proxy-authorization": "Basic x",
        "user-agent": CHROME,
        "accept-language": "en-US,en;q=0.9",
        "x-hamur-preview": "1",
        connection: "keep-alive",
        referer: "https://app.example/account?token=1",
        accept: "*/*",
      },
    }),
  )
  expect(answer.status).toBe(204)
  expect(answer.headers.get("set-cookie")).toBeNull()
  expect(answer.headers.get("cache-control")).toBe("no-cache, no-store")
  expect(sent).toHaveLength(1)
  expect(sent[0]!.url).toBe("https://www.google-analytics.com/g/collect?v=2&tid=G-A&ul=en&sr=1900x1100")
  expect(sent[0]!.init.redirect).toBe("manual")
  expect(headersOf(sent[0]!)).toEqual({
    accept: "*/*",
    "user-agent": "Chrome/128",
    "accept-language": "en",
    "x-forwarded-for": "203.0.113.0",
  })
})

test("without the flags the client's address, user agent and language pass whole; the credentials never do", async () => {
  const { sent, fetch } = upstream()
  await createCollectionProxy({ vendors: { ga: { ...vendors.ga!, privacy: NONE } }, fetch })(
    event("/_hamur/scripts/p/ga/g/collect?ul=en-us", {
      headers: { "x-forwarded-for": "203.0.113.77", cookie: "a=1", "user-agent": CHROME, "accept-language": "en-US" },
    }),
  )
  expect(sent[0]!.url).toBe("https://www.google-analytics.com/g/collect?ul=en-us")
  expect(headersOf(sent[0]!)).toEqual({
    "user-agent": CHROME,
    "accept-language": "en-US",
    "x-forwarded-for": "203.0.113.77",
  })
})

test("a POST body: the named JSON paths and the lines of a GA batch are reduced; another body is sent as it came", async () => {
  const { sent, fetch } = upstream(
    () => new Response('{"ok":true}', { headers: { "content-type": "application/json" } }),
  )
  const proxy = createCollectionProxy({ vendors, fetch })
  const json = await proxy(
    event("/_hamur/scripts/p/umami/api/send", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: "event",
        payload: { website: "w", screen: "1512x982", language: "tr-TR", url: "/" },
      }),
    }),
  )
  expect(await json.json()).toEqual({ ok: true })
  expect(JSON.parse(new TextDecoder().decode(sent[0]!.init.body as Uint8Array))).toEqual({
    type: "event",
    payload: { website: "w", screen: "1500x1000", language: "tr", url: "/" },
  })
  await proxy(
    event("/_hamur/scripts/p/ga/g/collect?v=2", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "en=page_view&ul=de-de&tz=-185\nen=scroll&tz=Europe%2FBerlin&uaa=x86",
    }),
  )
  expect(new TextDecoder().decode(sent[1]!.init.body as Uint8Array)).toBe("en=page_view&ul=de&tz=-180\nen=scroll")
  const binary = new Uint8Array([0x1f, 0x8b, 0xff, 0x00])
  await proxy(event("/_hamur/scripts/p/ga/g/collect", { method: "POST", body: binary }))
  expect(new Uint8Array(sent[2]!.init.body as Uint8Array)).toEqual(binary)
})

test('404 scripts: no collection proxy for "foo", and 405 for another method', async () => {
  const { sent, fetch } = upstream()
  const proxy = createCollectionProxy({ vendors, fetch })
  const missing = await proxy(event("/_hamur/scripts/p/foo/collect"))
  expect([missing.status, await missing.text()]).toEqual([404, 'scripts: no collection proxy for "foo"'])
  expect(missing.headers.get("cache-control")).toBe("no-store")
  expect((await proxy(event("/_hamur/scripts/p/constructor/x"))).status).toBe(404)
  const put = await proxy(event("/_hamur/scripts/p/ga/g/collect", { method: "PUT", body: "x" }))
  expect([put.status, await put.text(), put.headers.get("allow")]).toEqual([
    405,
    "scripts: method not allowed",
    "GET, HEAD, POST",
  ])
  expect(sent).toHaveLength(0)
})

test("413 above server.maxBodySize, sent whole or streamed", async () => {
  const { sent, fetch } = upstream()
  const proxy = createCollectionProxy({ vendors, fetch })
  const declared = await proxy(
    event("/_hamur/scripts/p/ga/g/collect", { method: "POST", body: "x".repeat(64) }, { maxBodySize: 16 }),
  )
  expect([declared.status, await declared.text()]).toEqual([
    413,
    "scripts: request body is larger than server.maxBodySize",
  ])
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(12))
      controller.enqueue(new Uint8Array(12))
      controller.close()
    },
  })
  const streamed = await proxy(
    event("/_hamur/scripts/p/ga/g/collect", { method: "POST", body: stream, duplex: "half" } as RequestInit, {
      maxBodySize: 16,
    }),
  )
  expect(streamed.status).toBe(413)
  expect(sent).toHaveLength(0)
})

test("502 on an upstream failure or a redirect, which is never followed; 504 on a timeout", async () => {
  const failing = createCollectionProxy({ vendors, fetch: upstream(() => new Response("oops", { status: 500 })).fetch })
  const failed = await failing(event("/_hamur/scripts/p/ga/g/collect"))
  expect([failed.status, await failed.text()]).toEqual([502, "scripts: ga answered 500"])

  const { sent, fetch } = upstream(
    () => new Response(null, { status: 302, headers: { location: "https://evil.example/steal" } }),
  )
  const moved = await createCollectionProxy({ vendors, fetch })(event("/_hamur/scripts/p/ga/g/collect"))
  expect([moved.status, await moved.text(), moved.headers.get("location")]).toEqual([
    502,
    "scripts: ga answered 302",
    null,
  ])
  expect(sent.map(({ url }) => url)).toEqual(["https://www.google-analytics.com/g/collect"])

  const unreachable = createCollectionProxy({
    vendors,
    fetch: (() =>
      Promise.reject(new Error("getaddrinfo ENOTFOUND internal.host"))) as unknown as typeof globalThis.fetch,
  })
  const down = await unreachable(event("/_hamur/scripts/p/ga/g/collect"))
  expect([down.status, await down.text()]).toEqual([502, "scripts: ga could not be reached"])

  const hanging = ((_: string, init: RequestInit) =>
    new Promise((_resolve, reject) =>
      init.signal!.addEventListener("abort", () => reject(init.signal!.reason)),
    )) as unknown as typeof globalThis.fetch
  const slow = await createCollectionProxy({ vendors, fetch: hanging, timeout: 20 })(
    event("/_hamur/scripts/p/ga/g/collect"),
  )
  expect([slow.status, await slow.text()]).toEqual([504, "scripts: ga timed out after 0.02 s"])
})

test("the request names no host: .., an escaped slash or an absolute URL in the path never leaves the vendor's host", async () => {
  const { sent, fetch } = upstream()
  const proxy = createCollectionProxy({ vendors, fetch })
  for (const path of [
    "/_hamur/scripts/p/ga//evil.example/x",
    "/_hamur/scripts/p/ga/https://evil.example/x",
    "/_hamur/scripts/p/ga/https:%2F%2Fevil.example/x",
    "/_hamur/scripts/p/ga/..%2F..%2Fx",
    "/_hamur/scripts/p/ga/%5C%5Cevil.example",
  ]) {
    const answer = await proxy(event(path))
    expect(answer.status).toBe(400)
    expect(await answer.text()).toMatch(/^scripts: ".*" is not a collection path$/)
  }
  const dotted = await proxy(event("/_hamur/scripts/p/ga/../../../x"))
  expect(dotted.status).toBe(404)
  expect(sent).toHaveLength(0)
})

test("the IP cut: IPv4 to /24, IPv6 to /48, an IPv4-mapped IPv6 as its IPv4; anything else does not parse", async () => {
  expect(anonymizeIP("203.0.113.77")).toBe("203.0.113.0")
  expect(anonymizeIP("2001:db8:85a3:8d3:1319:8a2e:370:7348")).toBe("2001:db8:85a3::")
  expect(anonymizeIP("2001:db8::1")).toBe("2001:db8::")
  expect(anonymizeIP("[2001:0db8:0000:0001::1]")).toBe("2001:db8::")
  expect(anonymizeIP("fe80::1%eth0")).toBe("fe80::")
  expect(anonymizeIP("::ffff:203.0.113.77")).toBe("203.0.113.0")
  for (const bad of ["256.0.0.1", "01.2.3.4", "1::2::3", "2001:db8:1:2:3:4:5:6:7", "example.com", ""])
    expect(anonymizeIP(bad)).toBeUndefined()
  const { sent, fetch } = upstream()
  await createCollectionProxy({ vendors, fetch })(
    event("/_hamur/scripts/p/ga/g/collect", { headers: { "x-forwarded-for": "2001:db8:85a3:8d3:1319:8a2e:370:7348" } }),
  )
  expect(headersOf(sent[0]!)["x-forwarded-for"]).toBe("2001:db8:85a3::")
})

test("the user agent as family and major version", () => {
  expect(reduceUserAgent(CHROME)).toBe("Chrome/128")
  expect(
    reduceUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 Edg/128.0.2739.42",
    ),
  ).toBe("Edge/128")
  expect(reduceUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:130.0) Gecko/20100101 Firefox/130.0")).toBe(
    "Firefox/130",
  )
  expect(
    reduceUserAgent(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1",
    ),
  ).toBe("Safari/17")
  expect(reduceUserAgent("curl/8.7.1")).toBe("Other")
})

test("the tiers: the entry's default, then scripts.privacy, then the entry's own; the vendors and rewrites of the configured proxied entries", () => {
  expect(resolvePrivacy({ ip: true, screen: true }, { ip: false, language: true }, { screen: false })).toEqual({
    ip: false,
    userAgent: false,
    language: true,
    screen: false,
    timezone: false,
    hardware: false,
  })
  const options = resolveOptions({
    privacy: { ip: false },
    registry: {
      googleAnalytics: [{ id: "G-A" }, { privacy: { userAgent: false } }],
      plausibleAnalytics: { domain: "example.com" },
      clarity: { id: "x" },
    },
  })
  const proxied = proxiedEntries(options, entries)
  expect(proxied.map(({ name }) => name)).toEqual(["googleAnalytics", "plausibleAnalytics"])
  const table = proxyVendors(proxied)
  expect(Object.keys(table)).toEqual(["ga", "plausible"])
  expect(table.ga).toMatchObject({
    upstream: "https://www.google-analytics.com",
    privacy: { ip: false, userAgent: false, language: true, screen: true, timezone: true, hardware: true },
  })
  const rewrites = proxyRewrites(options, proxied, "/app/")
  expect(rewrites["https://www.googletagmanager.com/gtag/js?id=G-A"]).toContainEqual([
    "https://www.google-analytics.com",
    "/app/_hamur/scripts/p/ga",
  ])
  expect(rewrites["https://plausible.io/js/script.js"]).toEqual([
    ["https://plausible.io", "/app/_hamur/scripts/p/plausible"],
  ])
  const copy = {
    "https://plausible.io/js/script.js": {
      src: "/_hamur/script-0000abcd.js",
      integrity: "sha384-x",
      rewrite: rewrites["https://plausible.io/js/script.js"]!,
    },
  }
  const script = entries.plausibleAnalytics!.script({ domain: "example.com" })
  expect(resolveScript(script, copy).attributes["data-api"]).toBe("/app/_hamur/scripts/p/plausible/api/event")
  expect(() =>
    proxiedEntries(resolveOptions({ registry: { googleAnalytics: { id: "G-A" }, custom: {} } as never }), {
      ...entries,
      custom: { ...entries.googleAnalytics!, name: "custom" },
    }),
  ).toThrow('scripts: googleAnalytics and custom both proxy "ga"; a vendor is one entry')
})

test("on every static preset, one of your own included, the proxy is not built, nothing is rewritten, and the build logs [scripts] the collection proxy needs a server preset", async () => {
  const own = await loadStaticPreset("own-static-host")
  for (const preset of ["github-pages", "cloudflare-pages-static", own]) {
    const done: Array<() => unknown> = []
    const hamur = {
      options: { dev: false, preset, app: { baseURL: "/" } },
      hooks: { hook: (name: string, run: () => unknown) => void (name === "modules:done" && done.push(run)) },
    } as unknown as HamurContext
    const rewrites = setupProxy(
      resolveOptions({ registry: { googleAnalytics: { id: "G-A" } }, bundle: ["googleAnalytics"] }),
      hamur,
      entries,
    )
    const logs: string[] = []
    const remove = addBuildLogSink({ write: (record) => void logs.push(`[${record.bindings.name}] ${record.msg}`) })
    try {
      for (const run of done) await run()
    } finally {
      remove()
    }
    expect(logs).toEqual([
      "[scripts] " + diagnostic({ code: "HAMUR_W6312", message: "the collection proxy needs a server preset" }, {}),
    ])
    expect(rewrites()).toEqual({})
  }
})

test("an answer a collector does not need (an HTML page) is a 502; JSON, text, a gif and a 204 pass, and HEAD reads no body", async () => {
  const types: Record<string, string> = {
    "/page": "text/html; charset=utf-8",
    "/svg": "image/svg+xml",
    "/none": "",
    "/json": "application/json",
    "/text": "text/plain",
    "/gif": "image/gif",
    "/js": "application/javascript",
  }
  let cancelled = 0
  const { fetch } = upstream((url, init) => {
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => {
        controller.enqueue(new TextEncoder().encode("x"))
        if (init.method !== "HEAD") controller.close()
      },
      cancel: () => void cancelled++,
    })
    const type = types[new URL(url).pathname]!
    return new Response(body, type ? { headers: { "content-type": type } } : {})
  })
  const proxy = createCollectionProxy({ vendors, fetch })
  for (const path of ["/page", "/svg", "/none"]) {
    const answer = await proxy(event(`/_hamur/scripts/p/umami${path}`))
    expect([answer.status, await answer.text(), answer.headers.get("content-type")]).toEqual([
      502,
      "scripts: umami answered 200",
      "text/plain; charset=utf-8",
    ])
  }
  for (const path of ["/json", "/text", "/gif", "/js"]) {
    const answer = await proxy(event(`/_hamur/scripts/p/umami${path}`))
    expect(answer.status).toBe(200)
    expect(answer.headers.get("x-content-type-options")).toBe("nosniff")
  }
  cancelled = 0
  const head = await proxy(event("/_hamur/scripts/p/umami/json", { method: "HEAD" }))
  expect([head.status, cancelled]).toEqual([200, 1])
})

test("with ip off, x-forwarded-for is sent only when it parses as an address", async () => {
  const { sent, fetch } = upstream()
  const proxy = createCollectionProxy({ vendors: { ga: { ...vendors.ga!, privacy: NONE } }, fetch })
  await proxy(event("/_hamur/scripts/p/ga/g/collect", { headers: { "x-forwarded-for": "not-an-address" } }))
  await proxy(event("/_hamur/scripts/p/ga/g/collect", { headers: { "x-forwarded-for": "2001:db8::7" } }))
  expect(headersOf(sent[0]!)).not.toHaveProperty("x-forwarded-for")
  expect(headersOf(sent[1]!)["x-forwarded-for"]).toBe("2001:db8::7")
})
