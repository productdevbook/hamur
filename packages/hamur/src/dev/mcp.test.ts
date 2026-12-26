import { expect, test } from "bun:test"
import { mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import type { WireLogRecord } from "../log/wire.ts"
import { createLogBuffer } from "./logs.ts"
import { createDevErrors, devMcpResponse, devMcpTools, redactedConfig, type DevMcpContext } from "./mcp.ts"
import { createDevReads } from "./reads.ts"

const record = (level: WireLogRecord["level"], msg: string, reqId?: string): WireLogRecord => ({
  time: 0,
  level,
  msg,
  bindings: reqId === undefined ? {} : { reqId },
})

function context(rest: Partial<DevMcpContext> = {}): DevMcpContext {
  const hamur = {
    options: { rootDir: "/app", app: { baseURL: "/" }, server: { logRedact: [] } },
    routes: [],
    params: [],
    serverRoutes: [],
    routeRules: {},
    middleware: [],
    layouts: [],
  } as unknown as HamurContext
  return {
    hamur,
    logs: createLogBuffer(),
    errors: createDevErrors("/app", () => undefined),
    reads: createDevReads(),
    compile: async () => undefined,
    ...rest,
  }
}

async function rpc(
  tools: ReturnType<typeof devMcpTools>,
  method: string,
  params: Record<string, unknown> = {},
): Promise<{ status: number; body: any }> {
  const request = new Request("http://localhost/_hamur/dev/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", "mcp-protocol-version": "2025-11-25" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  })
  const response = await devMcpResponse(request, tools, () => {})
  return { status: response.status, body: await response.json() }
}

test("get_logs keeps one request's records at the level and above, newest `limit`, oldest first", async () => {
  const logs = createLogBuffer()
  for (const entry of [
    record("debug", "a", "r1"),
    record("info", "b", "r1"),
    record("warn", "c", "r2"),
    record("error", "d", "r1"),
    record("info", "e", "r1"),
  ])
    logs.add(entry)
  const tools = devMcpTools(context({ logs }))
  const { body } = await rpc(tools, "tools/call", {
    name: "get_logs",
    arguments: { reqId: "r1", level: "info", limit: 2 },
  })
  expect(body.result.structuredContent.records.map((entry: { msg: string }) => entry.msg)).toEqual(["d", "e"])
  expect(body.result.structuredContent.records[0].time).toBe("1970-01-01T00:00:00.000Z")
})

test("bad input is a tool error with one line per issue", async () => {
  const tools = devMcpTools(context())
  const { body } = await rpc(tools, "tools/call", {
    name: "get_logs",
    arguments: { level: "loud", limit: 1001, other: 1 },
  })
  expect(body.result).toMatchObject({
    isError: true,
    content: [
      {
        type: "text",
        text: 'other: unknown argument\nlevel: must be "debug", "info", "warn" or "error" (got "loud")\nlimit: must be an integer from 1 to 1000 (got 1001)',
      },
    ],
  })
  expect(
    (await rpc(tools, "tools/call", { name: "compile_route", arguments: { path: "//evil.example/" } })).body.result
      .content[0].text,
  ).toBe('path must be a path, not a URL (got "//evil.example/")')
  for (const path of ["/\\evil.example/", "/\\\\evil.example/"]) {
    expect(
      (await rpc(tools, "tools/call", { name: "compile_route", arguments: { path } })).body.result.content[0].text,
    ).toBe(`path must be a path, not a URL (got ${JSON.stringify(path)})`)
  }
  expect((await rpc(tools, "tools/call", { name: "get_errors", arguments: [] })).body.result.content[0].text).toBe(
    "arguments must be an object",
  )
})

test("compile_route answers status, redirect, head and the errors recorded while it rendered", async () => {
  const errors = createDevErrors("/app", () => undefined)
  const seen: Array<{ path: string; headers: Record<string, string> }> = []
  const compile: DevMcpContext["compile"] = async (path, headers) => {
    seen.push({ path, headers })
    const boom = { message: "Error: boom", file: "/app/app/pages/x.ts", line: 3, column: 7, frame: "> 3 | x" }
    errors.ssr("http://localhost" + path, boom, headers["x-hamur-compile"])
    errors.ssr("http://localhost" + path, { message: "of another render" }, "another")
    errors.ssr("http://localhost" + path, undefined)
    return path === "/moved"
      ? new Response(null, { status: 302, headers: { location: "/there" } })
      : new Response("<!doctype html><html><head><title>X</title></head><body></body></html>", {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        })
  }
  errors.client({ message: "earlier" })
  const tools = devMcpTools(context({ errors, compile }))
  const result = (await rpc(tools, "tools/call", { name: "compile_route", arguments: { path: "/x" } })).body.result
    .structuredContent
  expect(seen[0]).toEqual({
    path: "/x",
    headers: { accept: "text/html", "x-hamur-warm": "1", "x-hamur-compile": expect.any(String) },
  })
  expect(result).toMatchObject({ path: "/x", status: 500, head: "<head><title>X</title></head>" })
  expect(result.errors).toEqual([
    expect.objectContaining({
      kind: "ssr",
      message: "Error: boom",
      file: "app/pages/x.ts",
      line: 3,
      column: 7,
      url: "/x",
    }),
  ])
  const moved = (await rpc(tools, "tools/call", { name: "compile_route", arguments: { path: "/moved" } })).body.result
    .structuredContent
  expect(moved).toMatchObject({ status: 302, location: "/there" })
  expect(moved.head).toBeUndefined()
})

test("get_errors keeps the last error of each path, clears a path that renders, keeps 20 client reports and parses a build message's place", async () => {
  let build: Error | undefined = new Error(
    'The server build failed:\napp/pages/about.ts:2:19: Unexpected ;\n  2 |   return "<main>" +;\n    |                   ^',
  )
  const errors = createDevErrors("/app", () => build)
  errors.ssr("http://localhost/a?x=1", { message: "one" })
  errors.ssr("http://localhost/a", { message: "two" })
  errors.ssr("http://localhost/b", { message: "three" })
  errors.ssr("http://localhost/b", undefined)
  for (let index = 0; index < 22; index++) errors.client({ message: `client ${index}` }, "/c")
  const list = await errors.list()
  expect(list.filter((entry) => entry.kind === "ssr").map((entry) => entry.message)).toEqual(["two"])
  expect(list.filter((entry) => entry.kind === "client")).toHaveLength(20)
  expect(list.find((entry) => entry.kind === "build")).toMatchObject({
    file: "app/pages/about.ts",
    line: 2,
    column: 19,
    frame: '  2 |   return "<main>" +;\n    |                   ^',
  })
  build = undefined
  expect((await errors.list()).some((entry) => entry.kind === "build")).toBe(false)
})

test("a file under the root's real path is relative to the root, and a coded message's see URL stays out of the frame", async () => {
  const real = await realpath(await mkdtemp(join(tmpdir(), "hamur-dev-errors-")))
  const linked = `${real}-link`
  await symlink(real, linked)
  try {
    const errors = createDevErrors(
      linked,
      () =>
        new Error(
          `HAMUR_E1178 The server build failed:\n${real}/app/pages/about.ts:2:20: Unexpected ;\n  2 |   return "<main>" +;\n    |                    ^; see https://server.hamur.dev/errors/HAMUR_E1178`,
        ),
    )
    errors.ssr("http://localhost/boom", { message: "Error: boom", file: join(real, "server/pages/boom.ts"), line: 7 })
    const list = await errors.list()
    expect(list.find((entry) => entry.kind === "build")).toMatchObject({
      file: "app/pages/about.ts",
      line: 2,
      column: 20,
      frame: '  2 |   return "<main>" +;\n    |                    ^',
    })
    expect(list.find((entry) => entry.kind === "ssr")).toMatchObject({ file: "server/pages/boom.ts", line: 7 })
  } finally {
    await rm(linked, { force: true })
    await rm(real, { recursive: true, force: true })
  }
})

test("get_config redacts logger keys at any depth, every private runtimeConfig value, storage mount options but driver, and devServer.https", () => {
  const options = {
    rootDir: "/app",
    server: { logRedact: ["ssn"] },
    runtimeConfig: {
      dbUrl: "private",
      nested: { plain: "private too" },
      public: { site: "shown", apiKey: "hidden" },
      app: { baseURL: "/" },
    },
    deep: { a: { b: { c: { d: { e: { f: { g: { h: { i: { password: "deep" } } } } } } } } } },
    person: { ssn: "123" },
    storage: {
      cache: { driver: "redis.ts", options: { url: "redis://user:secret@host" }, presets: ["bun"] },
      plain: "memory",
    },
    devStorage: { db: { driver: "fs.ts", options: { base: "./.data" }, presets: ["bun"] } },
    devServer: { port: 3000, https: { key: "./key.pem", cert: "./cert.pem", passphrase: "secret" } },
    hook: () => {},
    pattern: /x/,
  } as unknown as HamurContext["options"]
  const config = redactedConfig(options) as any
  expect(config.runtimeConfig).toEqual({
    dbUrl: "[redacted]",
    nested: "[redacted]",
    public: { site: "shown", apiKey: "[redacted]" },
    app: { baseURL: "/" },
  })
  expect(config.deep.a.b.c.d.e.f.g.h.i.password).toBe("[redacted]")
  expect(config.person.ssn).toBe("[redacted]")
  expect(config.storage).toEqual({
    cache: { driver: "redis.ts", options: { url: "[redacted]" }, presets: ["bun"] },
    plain: "memory",
  })
  expect(config.devStorage).toEqual({ db: { driver: "fs.ts", options: { base: "[redacted]" }, presets: ["bun"] } })
  expect(config.devServer).toEqual({
    port: 3000,
    https: { key: "[redacted]", cert: "[redacted]", passphrase: "[redacted]" },
  })
  expect(config.hook).toBeUndefined()
  expect(config.pattern).toBe("/x/")
})

test("get_page of a path no page matches is a tool error", async () => {
  const tools = devMcpTools(context())
  expect(
    (await rpc(tools, "tools/call", { name: "get_page", arguments: { path: "/nope" } })).body.result,
  ).toMatchObject({ isError: true, content: [{ text: 'No page matches "/nope"' }] })
})

test("the dev endpoint answers 405 with Allow: POST and 415 without a JSON body type", async () => {
  const tools = devMcpTools(context())
  const get = await devMcpResponse(new Request("http://localhost/_hamur/dev/mcp"), tools, () => {})
  expect(get.status).toBe(405)
  expect(get.headers.get("allow")).toBe("POST")
  const text = await devMcpResponse(
    new Request("http://localhost/_hamur/dev/mcp", { method: "POST", body: "x" }),
    tools,
    () => {},
  )
  expect(text.status).toBe(415)
})

test("compile_route answers the last run of each read of its own render, with what the render ran it with", async () => {
  const reads = createDevReads()
  const compile: DevMcpContext["compile"] = async (_path, headers) => {
    const own = headers["x-hamur-compile"]!
    reads.add("another", { level: "x", name: "post", input: { id: "1" }, cache: "miss", ms: 3 })
    reads.add(own, { level: "x", name: "post", input: { id: "2" }, cache: "hit", ms: 1.26 })
    reads.add("another", { level: "x", name: "post", input: { id: "3" }, cache: "miss", ms: 9 })
    return new Response("<!doctype html><head></head>", { headers: { "content-type": "text/html" } })
  }
  const tools = devMcpTools(context({ reads, compile }))
  const { body } = await rpc(tools, "tools/call", { name: "compile_route", arguments: { path: "/x" } })
  expect(body.result.structuredContent.reads).toEqual([
    { level: "x", name: "post", input: { id: "2" }, cache: "hit", ms: 1.3 },
  ])
})
