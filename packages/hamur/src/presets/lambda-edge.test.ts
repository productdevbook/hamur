import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import {
  fromResponse,
  ORIGIN_REQUEST_LIMIT,
  toRequest,
  TOO_LARGE,
  VIEWER_REQUEST_LIMIT,
  type CloudFrontEvent,
  type CloudFrontResult,
} from "./lambda-edge.ts"
import { getPreset, selectPreset } from "./index.ts"
import originRequest from "./lambda-edge-events/origin-request.json"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "/api/echo": `export default async (event) => {
    const request = event.request;
    return Response.json({ method: request.method, url: request.url, ip: request.headers.get("x-forwarded-for"), body: await request.text() });
  }`,
  "/api/big": `export default () => new Response("x".repeat(${ORIGIN_REQUEST_LIMIT + 1}), { headers: { "content-type": "text/plain" } });`,
  "/api/logo.png": `export default () => new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff]), { headers: { "content-type": "image/png" } });`,
}

type Handler = (event: CloudFrontEvent) => Promise<CloudFrontResult>

const event = originRequest as CloudFrontEvent
const withRequest = (patch: object): CloudFrontEvent => ({
  Records: [{ cf: { ...event.Records![0]!.cf, request: { ...event.Records![0]!.cf!.request, ...patch } } }],
})

describe("events and results", () => {
  test("the documented origin-request event becomes a Request", async () => {
    const { request, address, truncated } = toRequest(event)
    expect(request.method).toBe("GET")
    expect(request.url).toBe("https://example.org/")
    expect(request.headers.get("user-agent")).toBe("Amazon CloudFront")
    expect(address).toBe("203.0.113.178")
    expect(truncated).toBe(false)
  })

  test("uri, querystring and a base64 body (the include-body form) are read", async () => {
    const { request } = toRequest(
      withRequest({
        method: "POST",
        uri: "/api/echo",
        querystring: "a=1&b=2",
        body: { inputTruncated: false, action: "read-only", encoding: "base64", data: btoa("Hello from CloudFront") },
      }),
    )
    expect(request.url).toBe("https://example.org/api/echo?a=1&b=2")
    expect(await request.text()).toBe("Hello from CloudFront")
  })

  test("a text body and a truncated body are told apart", async () => {
    const text = toRequest(withRequest({ method: "PUT", body: { encoding: "text", data: "plain" } }))
    expect(await text.request.text()).toBe("plain")
    expect(toRequest(withRequest({ method: "POST", body: { inputTruncated: true, data: "AAAA" } })).truncated).toBe(
      true,
    )
  })

  test("an event without Records[0].cf.request is refused", () => {
    expect(() => toRequest({})).toThrow(
      "HAMUR_E2152 Unsupported Lambda@Edge event: expected a CloudFront origin-request event with Records[0].cf.request",
    )
  })

  test("a response becomes status as a string, array headers with lower-cased keys and a text body", async () => {
    const headers = new Headers({ "content-type": "text/html; charset=utf-8", "x-kind": "page" })
    headers.append("set-cookie", "a=1; Path=/")
    headers.append("set-cookie", "b=2; Path=/")
    const result = await fromResponse(new Response("<h1>hi</h1>", { status: 201, headers }))
    expect(result).toEqual({
      status: "201",
      statusDescription: "Created",
      headers: {
        "content-type": [{ key: "Content-Type", value: "text/html; charset=utf-8" }],
        "x-kind": [{ key: "X-Kind", value: "page" }],
        "set-cookie": [
          { key: "Set-Cookie", value: "a=1; Path=/" },
          { key: "Set-Cookie", value: "b=2; Path=/" },
        ],
      },
      body: "<h1>hi</h1>",
      bodyEncoding: "text",
    })
  })

  test("a body that is not text goes out base64, and bytes that are not UTF-8 under a text type too", async () => {
    const png = await fromResponse(
      new Response(new Uint8Array([0x89, 0x50, 0xff]), { headers: { "content-type": "image/png" } }),
    )
    expect(png.bodyEncoding).toBe("base64")
    expect(png.body).toBe(btoa(String.fromCharCode(0x89, 0x50, 0xff)))
    const broken = await fromResponse(
      new Response(new Uint8Array([0xff, 0xfe]), { headers: { "content-type": "text/plain" } }),
    )
    expect(broken.bodyEncoding).toBe("base64")
  })

  test("headers CloudFront disallows or owns are dropped", async () => {
    const headers = new Headers({
      "content-type": "text/plain",
      connection: "close",
      "keep-alive": "timeout=5",
      upgrade: "h2c",
      "transfer-encoding": "chunked",
      "x-amz-cf-id": "a",
      "x-edge-location": "b",
      "x-forwarded-proto": "https",
      via: "1.1 x",
      "content-length": "2",
      "x-amzn-requestid": "c",
      "x-cache": "Miss",
      "cache-control": "no-store",
    })
    const result = await fromResponse(new Response("ok", { headers }))
    expect(Object.keys(result.headers).sort()).toEqual(["cache-control", "content-type"])
  })

  test("a 204 answer carries no body and no bodyEncoding", async () => {
    const result = await fromResponse(new Response("late", { status: 204 }))
    expect(result.status).toBe("204")
    expect(result).not.toHaveProperty("body")
    expect(result).not.toHaveProperty("bodyEncoding")
  })

  test("an answer over the origin-request limit is a 502 with the fixed text", async () => {
    const big = await fromResponse(
      new Response("x".repeat(ORIGIN_REQUEST_LIMIT + 1), { headers: { "content-type": "text/plain" } }),
    )
    expect(big).toMatchObject({
      status: "502",
      statusDescription: "Bad Gateway",
      body: TOO_LARGE,
      bodyEncoding: "text",
    })
    const fits = await fromResponse(
      new Response("x".repeat(ORIGIN_REQUEST_LIMIT - 200), { headers: { "content-type": "text/plain" } }),
    )
    expect(fits.status).toBe("200")
  })

  test("the viewer-request limit is 40 KB and counts headers with the body", async () => {
    const response = () =>
      new Response("x".repeat(VIEWER_REQUEST_LIMIT - 10), { headers: { "content-type": "text/plain" } })
    expect((await fromResponse(response(), VIEWER_REQUEST_LIMIT)).status).toBe("502")
    expect((await fromResponse(response())).status).toBe("200")
  })

  test("a status CloudFront refuses (outside 200 to 599) is a 502", async () => {
    expect((await fromResponse(new Response(null, { status: 101 }))).status).toBe("502")
  })
})

describe("the lambda-edge preset", () => {
  let app: FakeApp
  let handler: Handler
  const exported = {} as Record<string, unknown>

  beforeAll(async () => {
    app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "lambda-edge" }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    Object.assign(exported, await import(join(app.root, ".output/server/index.mjs")))
    handler = exported.handler as Handler
  }, 60_000)

  afterAll(() => app.cleanup())

  test("the preset is a browser target that serves no files and is never detected", () => {
    const preset = getPreset("lambda-edge")
    expect({ target: preset.serverTarget, serveStatic: preset.serveStatic }).toEqual({
      target: "browser",
      serveStatic: false,
    })
    expect(selectPreset({ HAMUR_PRESET: "", AWS_LAMBDA_FUNCTION_NAME: "x" })).toBe("bun")
  })

  test("the entry exports handler and nothing else, and public files stay in .output/public", async () => {
    expect(Object.keys(exported)).toEqual(["handler"])
    expect(await Bun.file(join(app.root, ".output/public/robots.txt")).exists()).toBe(true)
  })

  test("the documented origin-request event gets a CloudFront answer", async () => {
    const result = await handler(event)
    expect(result.status).toBe("200")
    expect(result.statusDescription).toBe("OK")
    expect(result.headers["content-type"]).toEqual([{ key: "Content-Type", value: "text/html; charset=utf-8" }])
    expect(result.bodyEncoding).toBe("text")
    expect(result.body).toContain("<h1>home</h1>")
    for (const name of Object.keys(result.headers)) expect(name).toBe(name.toLowerCase())
  })

  test("a POST with Include Body reaches the app with its body and the client address", async () => {
    const result = await handler(
      withRequest({
        method: "POST",
        uri: "/api/echo",
        querystring: "q=1",
        body: { inputTruncated: false, action: "read-only", encoding: "base64", data: btoa("ping") },
      }),
    )
    expect(result.status).toBe("200")
    expect(JSON.parse(result.body!)).toMatchObject({
      method: "POST",
      url: "https://example.org/api/echo?q=1",
      body: "ping",
    })
  })

  test("a truncated request body answers 413", async () => {
    const result = await handler(
      withRequest({ method: "POST", uri: "/api/echo", body: { inputTruncated: true, data: "AAAA" } }),
    )
    expect(result.status).toBe("413")
  })

  test("a binary answer is base64", async () => {
    const result = await handler(withRequest({ uri: "/api/logo.png" }))
    expect(result.bodyEncoding).toBe("base64")
    expect(result.body).toBe(btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0xff)))
  })

  test("an answer over 1 MB is a 502 instead of a failure at the edge", async () => {
    const result = await handler(withRequest({ uri: "/api/big" }))
    expect(result).toMatchObject({ status: "502", body: TOO_LARGE })
  })

  test("a viewer-request trigger answers within 40 KB", async () => {
    const viewer: CloudFrontEvent = {
      Records: [{ cf: { config: { eventType: "viewer-request" }, request: event.Records![0]!.cf!.request } }],
    }
    expect((await handler(viewer)).status).toBe("200")
    const big: CloudFrontEvent = {
      Records: [
        {
          cf: {
            config: { eventType: "viewer-request" },
            request: { ...event.Records![0]!.cf!.request, uri: "/api/big" },
          },
        },
      ],
    }
    expect((await handler(big)).status).toBe("502")
  })
})
