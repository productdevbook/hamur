import { afterEach, describe, expect, test } from "bun:test"
import { resolve } from "node:path"
import {
  $fetch,
  createTestApp,
  fetch,
  getServerLogs,
  setActiveApp,
  underBase,
  url,
  useTestContext,
  type Served,
} from "./app.ts"
import { onInterrupt } from "./processes.ts"
import { nonJson, resolveSetup, setup } from "./setup.ts"

afterEach(() => setActiveApp(undefined))

describe("resolveSetup", () => {
  test("fills the defaults under bun test", () => {
    const saved = process.env.VITEST
    delete process.env.VITEST
    try {
      expect(resolveSetup({})).toEqual({
        rootDir: process.cwd(),
        preset: "bun",
        server: "in-process",
        runner: "bun",
        browser: false,
        port: undefined,
        env: { HAMUR_TEST_BUILD: "1" },
        overrides: {},
        mode: undefined,
        dotenv: true,
        storage: "app",
        setupTimeout: 120_000,
      })
    } finally {
      if (saved !== undefined) process.env.VITEST = saved
    }
  })

  test("resolves rootDir, names dev as the server and keeps the app's preset in dev", () => {
    const resolved = resolveSetup({ rootDir: "a/b", dev: true })
    expect(resolved.rootDir).toBe(resolve("a/b"))
    expect(resolved.server).toBe("dev")
    expect(resolved.preset).toBeUndefined()
    expect(resolveSetup({ overrides: { preset: "node" } }).preset).toBe("node")
    expect(resolveSetup({ preset: "static", overrides: { preset: "node" } }).preset).toBe("static")
  })

  test("defaults the server to a bun child under vitest, and refuses one in process there", () => {
    expect(resolveSetup({ runner: "vitest" }).server).toBe("bun")
    expect(() => resolveSetup({ runner: "vitest", server: "in-process" })).toThrow(
      `HAMUR_E1330 hamur/test: server "in-process" needs bun test; use "node" or "bun"`,
    )
  })

  test.each([
    [{ server: "deno" }, `HAMUR_E1337 hamur/test: server must be "in-process", "bun" or "node" (got "deno")`],
    [
      { dev: true, server: "bun" },
      "HAMUR_E1337 hamur/test: dev: true runs hamur dev in a child process; leave server unset",
    ],
    [
      { overrides: { buildDir: "x" } },
      "HAMUR_E1337 hamur/test: setup builds into a temp dir; remove overrides.buildDir",
    ],
    [
      { overrides: { outputDir: "x" } },
      "HAMUR_E1337 hamur/test: setup builds into a temp dir; remove overrides.outputDir",
    ],
    [{ dotenv: 1 }, "HAMUR_E1337 hamur/test: dotenv must be true, false or a file path (got 1)"],
    [
      { dev: true, overrides: { hooks: { "build:done": () => {} } } },
      `HAMUR_E1337 hamur/test: overrides must be JSON for a build in another process; overrides.hooks["build:done"] is a function`,
    ],
  ])("refuses %p", (options, message) => {
    expect(() => resolveSetup(options as never)).toThrow(message)
  })

  test("takes any overrides for a build in this process", () => {
    expect(resolveSetup({ overrides: { hooks: { "build:done": () => {} } } }).server).toBe("in-process")
  })
})

test("nonJson names the first value JSON would drop or change", () => {
  expect(nonJson({ a: [1, "x", null, { b: true }] }, "overrides")).toBeUndefined()
  expect(nonJson({ a: [1, () => {}] }, "overrides")).toBe("overrides.a[1] is a function")
  expect(nonJson({ when: new Date(0) }, "overrides")).toBe("overrides.when is a Date")
  expect(nonJson({ "a-b": { c: Number.NaN } }, "overrides")).toBe(`overrides["a-b"].c is NaN`)
  expect(nonJson({ big: 1n }, "overrides")).toBe("overrides.big is a bigint")
})

describe("the test app helpers", () => {
  const inProcess: Served = {
    outputDir: "/tmp/out/.output",
    baseURL: "/",
    handler: async (request) =>
      Response.json({ path: new URL(request.url).pathname, accept: request.headers.get("accept") }),
  }

  test("throw naming themselves without a setup in the file", async () => {
    expect(() => useTestContext()).toThrow(
      "HAMUR_E1327 hamur/test: useTestContext() found no test app; call setup() at the top of this file",
    )
    expect(() => url()).toThrow("HAMUR_E1327 hamur/test: url() found no test app; call setup() at the top of this file")
    expect(() => getServerLogs()).toThrow("HAMUR_E1327 hamur/test: getServerLogs() found no test app")
    expect(() => fetch("/")).toThrow("HAMUR_E1327 hamur/test: fetch() found no test app")
    await expect($fetch("/")).rejects.toThrow("HAMUR_E1327 hamur/test: $fetch() found no test app")
  })

  test("throw naming themselves before the build finished", async () => {
    const app = createTestApp(
      "/app",
      "in-process",
      () => undefined,
      async () => {},
    )
    setActiveApp(app, () => undefined)
    expect(useTestContext()).toBe(app)
    expect(() => app.fetch("/")).toThrow(
      "HAMUR_E1327 hamur/test: fetch ran before setup finished; call it inside a test or a hook",
    )
    expect(() => app.outputDir).toThrow("HAMUR_E1327 hamur/test: outputDir ran before setup finished")
    await expect($fetch("/")).rejects.toThrow(
      "HAMUR_E1327 hamur/test: $fetch ran before setup finished; call it inside a test or a hook",
    )
  })

  test("call the handler in process, with accept: text/html for html", async () => {
    const app = createTestApp(
      "/app",
      "in-process",
      () => inProcess,
      async () => {},
    )
    expect(await (await app.fetch("/x?y=1")).json()).toEqual({ path: "/x", accept: null })
    expect(JSON.parse(await app.html("/page"))).toEqual({ path: "/page", accept: "text/html" })
    expect(await app.json("/j")).toEqual({ path: "/j", accept: null })
    expect(await app.$fetch<{ path: string }>("/api/x")).toMatchObject({ path: "/api/x" })
    expect(app.outputDir).toBe("/tmp/out/.output")
  })

  test("$fetch joins app.baseURL in process", async () => {
    const app = createTestApp(
      "/app",
      "in-process",
      () => ({ ...inProcess, baseURL: "/base/" }),
      async () => {},
    )
    expect(await app.$fetch<{ path: string }>("/api/x")).toMatchObject({ path: "/base/api/x" })
  })

  test("url() needs a port and getServerLogs() a server process", () => {
    const app = createTestApp(
      "/app",
      "in-process",
      () => inProcess,
      async () => {},
    )
    expect(() => app.url()).toThrow(
      `HAMUR_E1329 hamur/test: url() needs a port; call setup({ browser: true }) or use server "bun" or "node"`,
    )
    expect(() => app.getServerLogs()).toThrow(
      `HAMUR_E1329 hamur/test: getServerLogs() reads a server process; with server "in-process" the server logs to this process`,
    )
    const child = createTestApp(
      "/app",
      "bun",
      () => ({ outputDir: "/o", baseURL: "/", origin: "http://127.0.0.1:4321", logs: () => "listening" }),
      async () => {},
    )
    expect(child.url()).toBe("http://127.0.0.1:4321/")
    expect(child.url("/a?b=1")).toBe("http://127.0.0.1:4321/a?b=1")
    expect(child.getServerLogs()).toBe("listening")
  })

  test("a second setup while the file loads throws; a later file's setup replaces an app whose afterAll never ran", async () => {
    const scope = globalThis as unknown as { beforeAll?: unknown; afterAll?: unknown }
    const saved = { beforeAll: scope.beforeAll, afterAll: scope.afterAll }
    const hooks: string[] = []
    scope.beforeAll = () => hooks.push("beforeAll")
    scope.afterAll = () => hooks.push("afterAll")
    try {
      setup({ runner: "vitest", rootDir: "/nowhere" })
      const first = useTestContext()
      expect(() => setup({ runner: "vitest", rootDir: "/nowhere" })).toThrow(
        "HAMUR_E1328 hamur/test: setup was called twice in this file; use buildModuleFixture for a second app",
      )
      expect(hooks).toEqual(["beforeAll", "afterAll"])
      await new Promise((done) => setTimeout(done, 5))
      setup({ runner: "vitest", rootDir: "/elsewhere" })
      expect(useTestContext()).not.toBe(first)
      expect(useTestContext().rootDir).toBe(resolve("/elsewhere"))
      await first.close()
      expect(useTestContext().rootDir).toBe(resolve("/elsewhere"))
      await new Promise((done) => setTimeout(done, 5))
    } finally {
      scope.beforeAll = saved.beforeAll
      scope.afterAll = saved.afterAll
    }
  })
})

test("onInterrupt holds the signal and exit handlers only while a cleanup is registered", () => {
  const counts = () => ["SIGINT", "SIGTERM", "SIGHUP", "exit"].map((name) => process.listenerCount(name))
  const before = counts()
  const ran: string[] = []
  const forgetA = onInterrupt(() => ran.push("a"))
  const forgetB = onInterrupt(() => ran.push("b"))
  expect(counts()).toEqual(before.map((count) => count + 1))
  forgetA()
  expect(counts()).toEqual(before.map((count) => count + 1))
  forgetB()
  expect(counts()).toEqual(before)
  expect(ran).toEqual([])
})

test("underBase joins app.baseURL once and leaves other URLs alone", () => {
  expect(underBase("/sub/", "/api/x")).toBe("/sub/api/x")
  expect(underBase("/sub/", "/")).toBe("/sub/")
  expect(underBase("/sub/", "/sub")).toBe("/sub")
  expect(underBase("/sub/", "/sub/api/x?a=1")).toBe("/sub/api/x?a=1")
  expect(underBase("/sub/", "/subway")).toBe("/sub/subway")
  expect(underBase("/sub/", "/sub?a=1")).toBe("/sub?a=1")
  expect(underBase("/", "/api/x")).toBe("/api/x")
  expect(underBase("/sub/", "http://a.test/x")).toBe("http://a.test/x")
  expect(underBase("/sub/", "//a.test/x")).toBe("//a.test/x")
})

test("a server process's helpers join app.baseURL to its origin", async () => {
  const seen: string[] = []
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request) => (seen.push(new URL(request.url).pathname), Response.json({ ok: true })),
  })
  try {
    const origin = `http://127.0.0.1:${server.port}`
    const app = createTestApp(
      "/app",
      "bun",
      () => ({ outputDir: "/o", baseURL: "/sub/", origin, logs: () => "" }),
      async () => {},
    )
    expect(app.url("/a")).toBe(`${origin}/sub/a`)
    await app.fetch("/a")
    await app.fetch("/sub/b")
    await app.$fetch("/c")
    await app.$fetch("/sub/d")
    await app.$fetch("/e", { baseURL: `${origin}/other/` })
    expect(seen).toEqual(["/sub/a", "/sub/b", "/sub/c", "/sub/d", "/other/e"])
  } finally {
    await server.stop(true)
  }
})

describe("setup under vitest", () => {
  const scope = globalThis as unknown as { beforeAll?: unknown; afterAll?: unknown }
  const saved = { beforeAll: scope.beforeAll, afterAll: scope.afterAll, vitest: process.env.VITEST }

  afterEach(async () => {
    await new Promise((done) => setTimeout(done, 5))
    scope.beforeAll = saved.beforeAll
    scope.afterAll = saved.afterAll
    if (saved.vitest === undefined) delete process.env.VITEST
    else process.env.VITEST = saved.vitest
  })

  test("detects the runner from process.env.VITEST and defaults the server to bun", () => {
    process.env.VITEST = "true"
    expect(resolveSetup({})).toMatchObject({ runner: "vitest", server: "bun" })
    expect(() => resolveSetup({ server: "in-process" })).toThrow(
      `HAMUR_E1330 hamur/test: server "in-process" needs bun test; use "node" or "bun"`,
    )
    expect(resolveSetup({ server: "node" }).server).toBe("node")
    expect(resolveSetup({ runner: "bun" })).toMatchObject({ runner: "bun", server: "in-process" })
  })

  test("takes the hooks from the globals and gives beforeAll the setup timeout", () => {
    process.env.VITEST = "true"
    const calls: [string, number | undefined][] = []
    scope.beforeAll = (_fn: unknown, timeout?: number) => calls.push(["beforeAll", timeout])
    scope.afterAll = (_fn: unknown, timeout?: number) => calls.push(["afterAll", timeout])
    setup({ rootDir: "a", setupTimeout: 1_000 })
    expect(calls).toEqual([
      ["beforeAll", 11_000],
      ["afterAll", 11_000],
    ])
  })

  test("throws when the globals are missing", () => {
    process.env.VITEST = "true"
    scope.beforeAll = undefined
    scope.afterAll = undefined
    expect(() => setup({ rootDir: "a" })).toThrow(
      "HAMUR_E1331 hamur/test: setup under vitest needs globals: true in the vitest config",
    )
  })

  test("registerEndpoint needs bun test", async () => {
    process.env.VITEST = "true"
    const { registerEndpoint } = await import("./endpoints.ts")
    expect(() => registerEndpoint("/api/x", () => ({}))).toThrow(
      "HAMUR_E1330 hamur/test: registerEndpoint needs bun test",
    )
  })
})
