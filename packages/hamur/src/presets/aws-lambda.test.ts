import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { Writable } from "node:stream"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import serve, { fromResponse, toRequest, type LambdaEvent, type LambdaResult } from "./aws-lambda.ts"
import type { AppHandler } from "./bun.ts"
import { getPreset, selectPreset } from "./index.ts"
import restV1 from "./aws-lambda-events/rest-v1.json"
import httpV2 from "./aws-lambda-events/http-v2.json"
import functionUrl from "./aws-lambda-events/function-url.json"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff, 0xfe])

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "/api/echo": `export default async (event) => {
    const request = event.request;
    return Response.json({ method: request.method, url: request.url, cookie: request.headers.get("cookie"), accept: request.headers.get("accept"), body: await request.text() });
  }`,
  "/api/cookies": `export default () => {
    const headers = new Headers({ "content-type": "text/plain" });
    headers.append("set-cookie", "a=1; Path=/");
    headers.append("set-cookie", "b=2; Path=/");
    return new Response("ok", { headers });
  }`,
  "/api/moved": `export default () => new Response(null, { status: 302, headers: { location: "/new", "set-cookie": "a=1; Path=/" } });`,
  "/api/nothing": `export default () => new Response(null, { status: 204, headers: { "x-kind": "nothing" } });`,
  "/api/hollow": `export default () => new Response(new ReadableStream({ start: (controller) => controller.close() }), { headers: { "x-kind": "hollow" } });`,
  "/api/logo.png": `export default () => new Response(new Uint8Array([${[...PNG].join(",")}]), { headers: { "content-type": "image/png" } });`,
  "/api/chunks": `export default () => new Response(new ReadableStream({
    async start(controller) {
      for (const part of ["one ", "two ", "three"]) { controller.enqueue(new TextEncoder().encode(part)); await new Promise((resolve) => setTimeout(resolve, 5)); }
      controller.close();
    },
  }), { status: 201, headers: { "content-type": "text/plain", "x-kind": "stream" } });`,
}

type Handler = (event: LambdaEvent, context?: object) => Promise<LambdaResult>

/** The members of Lambda's response stream that `HttpResponseStream.from` uses. */
interface ResponseStream extends Writable {
  setContentType(type: string): void
  _onBeforeFirstWrite?: (write: (chunk: string | Uint8Array) => void) => void
}

describe("events and results", () => {
  test("a v1 event becomes a Request from the multi-value fields", async () => {
    const { request, version, address } = toRequest(restV1 as LambdaEvent)
    expect(version).toBe("1.0")
    expect(address).toBe("192.0.2.1")
    expect(request.method).toBe("GET")
    expect(request.url).toBe(
      "https://id.execute-api.us-east-1.amazonaws.com/api/echo?parameter1=value1&parameter1=value2&parameter2=value",
    )
    expect(request.headers.get("accept")).toBe("text/html, application/json")
    expect(request.headers.get("cookie")).toBe("a=1; b=2")
  })

  test("a v2 event takes the path, the raw query, the cookies array and a text body", async () => {
    const { request, version, address } = toRequest(httpV2 as LambdaEvent)
    expect(version).toBe("2.0")
    expect(address).toBe("192.0.2.1")
    expect(request.method).toBe("POST")
    expect(request.url).toBe(
      "https://id.execute-api.us-east-1.amazonaws.com/api/echo?parameter1=value1&parameter1=value2&parameter2=value",
    )
    expect(request.headers.get("cookie")).toBe("a=1; b=2")
    expect(await request.text()).toBe("Hello from Lambda")
  })

  test("a Function URL event with isBase64Encoded decodes the body", async () => {
    const { request, version, address } = toRequest(functionUrl as LambdaEvent)
    expect(version).toBe("2.0")
    expect(address).toBe("123.123.123.123")
    expect(request.url).toStartWith("https://abc123.lambda-url.us-west-2.on.aws/api/echo?")
    expect(await request.text()).toBe("Hello from client!")
  })

  test("an unknown event shape is refused", () => {
    expect(() => toRequest({} as LambdaEvent)).toThrow("HAMUR_E2152 Unsupported Lambda event")
  })

  test("streaming without the awslambda global is refused with its code", () => {
    expect(() => serve({} as AppHandler, { awsLambda: { streaming: true } })).toThrow(
      "HAMUR_E2153 awsLambda.streaming needs the awslambda global",
    )
  })

  test("v2 answers cookies, v1 answers multiValueHeaders['set-cookie']", async () => {
    const make = () => {
      const headers = new Headers({ "content-type": "text/plain", "x-a": "1" })
      headers.append("set-cookie", "a=1")
      headers.append("set-cookie", "b=2")
      return new Response("hi", { status: 201, headers })
    }
    expect(await fromResponse(make(), "2.0")).toEqual({
      statusCode: 201,
      headers: { "content-type": "text/plain", "x-a": "1" },
      cookies: ["a=1", "b=2"],
      body: "hi",
      isBase64Encoded: false,
    })
    expect(await fromResponse(make(), "1.0")).toEqual({
      statusCode: 201,
      headers: { "content-type": "text/plain", "x-a": "1" },
      multiValueHeaders: { "set-cookie": ["a=1", "b=2"] },
      body: "hi",
      isBase64Encoded: false,
    })
  })

  test("JSON, XML and JavaScript stay text; anything else and a compressed body is base64", async () => {
    const kind = async (type: string, encoding?: string) =>
      (
        await fromResponse(
          new Response("abc", {
            headers: { "content-type": type, ...(encoding ? { "content-encoding": encoding } : {}) },
          }),
          "2.0",
        )
      ).isBase64Encoded
    expect(await kind("application/json; charset=utf-8")).toBe(false)
    expect(await kind("application/ld+json")).toBe(false)
    expect(await kind("image/svg+xml")).toBe(false)
    expect(await kind("application/javascript")).toBe(false)
    expect(await kind("text/html")).toBe(false)
    expect(await kind("image/png")).toBe(true)
    expect(await kind("text/html", "gzip")).toBe(true)
  })
})

describe("the aws-lambda preset, buffered", () => {
  let app: FakeApp
  let handler: Handler
  const exported = {} as Record<string, unknown>

  beforeAll(async () => {
    app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "aws-lambda" }));`,
    )
    const hamur = await createContext({ rootDir: app.root })
    await build(hamur)
    Object.assign(exported, await import(join(app.root, ".output/server/index.mjs")))
    handler = exported.handler as Handler
  }, 60_000)

  afterAll(() => app.cleanup())

  test("the preset is a node target that serves no files and is never detected", () => {
    const preset = getPreset("aws-lambda")
    expect({ target: preset.serverTarget, serveStatic: preset.serveStatic }).toEqual({
      target: "node",
      serveStatic: false,
    })
    expect(selectPreset({ HAMUR_PRESET: "", AWS_LAMBDA_FUNCTION_NAME: "x" })).toBe("bun")
  })

  test("the entry exports handler and nothing else, and public files stay in .output/public", async () => {
    expect(Object.keys(exported)).toEqual(["handler"])
    expect(await Bun.file(join(app.root, ".output/public/robots.txt")).exists()).toBe(true)
    const result = await handler({
      ...(httpV2 as LambdaEvent),
      rawPath: "/robots.txt",
      rawQueryString: "",
      requestContext: { http: { method: "GET" } },
      body: undefined,
    })
    expect(result.statusCode).toBe(404)
  })

  test("a v1 event gets a v1-shaped answer with the request it carried", async () => {
    const result = await handler(restV1 as LambdaEvent)
    expect(result.statusCode).toBe(200)
    expect(result.isBase64Encoded).toBe(false)
    expect(JSON.parse(result.body)).toMatchObject({
      method: "GET",
      cookie: "a=1; b=2",
      accept: "text/html, application/json",
    })
    expect(result.cookies).toBeUndefined()
  })

  test("a v2 event echoes its body and cookies", async () => {
    const result = await handler(httpV2 as LambdaEvent)
    expect(result.statusCode).toBe(200)
    expect(JSON.parse(result.body)).toMatchObject({ method: "POST", cookie: "a=1; b=2", body: "Hello from Lambda" })
  })

  test("a Function URL event decodes its base64 body", async () => {
    const result = await handler(functionUrl as LambdaEvent)
    expect(JSON.parse(result.body)).toMatchObject({ body: "Hello from client!" })
  })

  test("set-cookie goes to cookies on v2 and to multiValueHeaders on v1", async () => {
    const v2 = await handler({
      ...(httpV2 as LambdaEvent),
      rawPath: "/api/cookies",
      rawQueryString: "",
      requestContext: { http: { method: "GET" } },
      body: undefined,
    })
    expect(v2.cookies).toEqual(["a=1; Path=/", "b=2; Path=/"])
    expect(v2.headers["set-cookie"]).toBeUndefined()
    const v1 = await handler({
      ...(restV1 as LambdaEvent),
      path: "/api/cookies",
      multiValueQueryStringParameters: null,
    })
    expect(v1.multiValueHeaders).toEqual({ "set-cookie": ["a=1; Path=/", "b=2; Path=/"] })
  })

  test("a PNG answer is base64 with isBase64Encoded", async () => {
    for (const event of [
      { ...(restV1 as LambdaEvent), path: "/api/logo.png", multiValueQueryStringParameters: null },
      {
        ...(httpV2 as LambdaEvent),
        rawPath: "/api/logo.png",
        rawQueryString: "",
        requestContext: { http: { method: "GET" } },
        body: undefined,
      },
    ]) {
      const result = await handler(event)
      expect(result.headers["content-type"]).toBe("image/png")
      expect(result.isBase64Encoded).toBe(true)
      expect(new Uint8Array(Buffer.from(result.body, "base64"))).toEqual(PNG)
    }
  })

  test("awsLambda.streaming defaults to false", async () => {
    const hamur = await createContext({ rootDir: app.root })
    expect(hamur.options.awsLambda).toEqual({ streaming: false })
  })
})

describe("the aws-lambda preset, streaming", () => {
  let app: FakeApp
  let handler: (event: LambdaEvent, stream: Writable, context: object) => Promise<void>

  beforeAll(async () => {
    ;(globalThis as Record<string, unknown>).awslambda = {
      streamifyResponse: (fn: unknown) => fn,
      HttpResponseStream: {
        from(stream: ResponseStream, metadata: object) {
          stream.setContentType("application/vnd.awslambda.http-integration-response")
          stream._onBeforeFirstWrite = (write) => {
            write(JSON.stringify(metadata))
            write(new Uint8Array(8))
          }
          return stream
        },
      },
    }
    app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "aws-lambda", awsLambda: { streaming: true } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    handler = (await import(join(app.root, ".output/server/index.mjs"))).handler
  }, 60_000)

  afterAll(async () => {
    delete (globalThis as Record<string, unknown>).awslambda
    await app.cleanup()
  })

  const collect = () => {
    const chunks: Buffer[] = []
    const stream = new Writable({
      write: (chunk, _encoding, done) => (chunks.push(Buffer.from(chunk)), done()),
    }) as ResponseStream
    stream.setContentType = () => {}
    const write = (...args: unknown[]): boolean => Reflect.apply(Writable.prototype.write, stream, args)
    let started = false
    stream.write = (...args: unknown[]) => {
      if (!started) stream._onBeforeFirstWrite?.((chunk) => void write(chunk))
      started = true
      return write(...args)
    }
    const received = () => {
      const bytes = Buffer.concat(chunks)
      const end = bytes.indexOf(new Uint8Array(8))
      expect(end).toBeGreaterThan(0)
      return {
        prelude: JSON.parse(bytes.subarray(0, end).toString()) as Record<string, unknown>,
        body: bytes.subarray(end + 8).toString(),
        chunks: chunks.map(String),
      }
    }
    return { received, stream }
  }

  test("the prelude comes first, then the body chunks in order", async () => {
    const { received, stream } = collect()
    await handler(
      {
        ...(httpV2 as LambdaEvent),
        rawPath: "/api/chunks",
        rawQueryString: "",
        requestContext: { http: { method: "GET" } },
        body: undefined,
      },
      stream,
      {},
    )
    const { prelude, body, chunks } = received()
    expect(prelude).toMatchObject({
      statusCode: 201,
      headers: { "content-type": "text/plain", "x-kind": "stream" },
    })
    expect(body).toBe("one two three")
    expect(chunks).toContain("one ")
    expect(chunks.indexOf("one ")).toBeLessThan(chunks.indexOf("three"))
  })

  test("set-cookie lines go in the prelude's cookies", async () => {
    const { received, stream } = collect()
    await handler(
      {
        ...(httpV2 as LambdaEvent),
        rawPath: "/api/cookies",
        rawQueryString: "",
        requestContext: { http: { method: "GET" } },
        body: undefined,
      },
      stream,
      {},
    )
    const { prelude, body } = received()
    expect(prelude).toMatchObject({
      statusCode: 200,
      headers: { "content-type": "text/plain" },
      cookies: ["a=1; Path=/", "b=2; Path=/"],
    })
    expect(prelude.headers).not.toHaveProperty("set-cookie")
    expect(body).toBe("ok")
  })

  test("a redirect, a 204, a HEAD and an empty stream send the prelude, with no body after it", async () => {
    for (const [method, path, expected] of [
      ["GET", "/api/moved", { statusCode: 302, headers: { location: "/new" }, cookies: ["a=1; Path=/"] }],
      ["GET", "/api/nothing", { statusCode: 204, headers: { "x-kind": "nothing" } }],
      ["HEAD", "/api/cookies", { statusCode: 200, cookies: ["a=1; Path=/", "b=2; Path=/"] }],
      ["GET", "/api/hollow", { statusCode: 200, headers: { "x-kind": "hollow" } }],
    ] as const) {
      const { received, stream } = collect()
      await handler(
        {
          ...(httpV2 as LambdaEvent),
          rawPath: path,
          rawQueryString: "",
          requestContext: { http: { method } },
          body: undefined,
        },
        stream,
        {},
      )
      const { prelude, body } = received()
      expect(prelude).toMatchObject(expected)
      expect([path, body]).toEqual([path, ""])
    }
  })
})
