import { afterEach, expect, test } from "bun:test"
import { join, resolve } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { ConfigError } from "../config/errors.ts"
import { defineModule } from "../kit/module.ts"
import { addDevServerHandler, addWatchDir, addWatchFile } from "../kit/dev.ts"
import { kitState, useHamur } from "../kit/context.ts"
import { addBuildLogSink } from "../log/index.ts"
import {
  devHandlerFiles,
  loadDevHandlers,
  matchesRoute,
  serveDevHandler,
  type DevHandlerEntry,
} from "./dev-handlers.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function context(
  files: Record<string, string>,
  config: Record<string, unknown>,
  setup?: () => void,
): Promise<HamurContext> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files })
  apps.push(app)
  const use = setup ? [defineModule({ meta: { name: "mock" }, setup })()] : []
  return createContext({ rootDir: app.root, overrides: { ...config, use } })
}

const get = (path: string, headers: Record<string, string> = {}) =>
  new Request(`http://localhost:3000${path}`, { headers })
const entry = (route: string, handler: DevHandlerEntry["handler"]): DevHandlerEntry => ({
  route,
  handler,
  source: "test",
})

test("a route matches on a segment boundary, with or without the trailing slash", () => {
  for (const route of ["/__mock/", "/__mock"]) {
    expect([
      matchesRoute(route, "/__mock"),
      matchesRoute(route, "/__mock/"),
      matchesRoute(route, "/__mock/a/b"),
      matchesRoute(route, "/__mockery"),
      matchesRoute(route, "/x/__mock"),
    ]).toEqual([true, true, true, false, false])
  }
  expect(matchesRoute("/", "/anything")).toBe(true)
})

test("the first matching handler that returns a Response answers; undefined passes the request on", async () => {
  const seen: string[] = []
  const entries = [
    entry("/__mock/", () => void seen.push("first")),
    entry("/__mock/", () => (seen.push("second"), new Response("two"))),
    entry("/__mock/", () => (seen.push("third"), new Response("three"))),
    entry("/other/", () => new Response("other")),
  ]
  const answer = await serveDevHandler(entries, get("/__mock/a"), "/")
  expect([await answer?.text(), seen]).toEqual(["two", ["first", "second"]])
  expect(await serveDevHandler(entries, get("/nothing"), "/")).toBeUndefined()
  expect(await serveDevHandler([entry("/__mock/", () => undefined)], get("/__mock/a"), "/")).toBeUndefined()
})

test("a route is matched below app.baseURL; a path outside it is not", async () => {
  const entries = [entry("/__mock/", () => new Response("hit"))]
  expect(await (await serveDevHandler(entries, get("/docs/__mock/a"), "/docs/"))?.text()).toBe("hit")
  expect(await serveDevHandler(entries, get("/__mock/a"), "/docs/")).toBeUndefined()
})

test("a handler that throws answers 500 and logs its route and source", async () => {
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  try {
    const entries = [
      entry("/__mock/", () => Promise.reject(new Error("boom"))),
      entry("/__mock/", () => new Response("late")),
    ]
    const answer = await serveDevHandler(entries, get("/__mock/a"), "/")
    expect([answer?.status, await answer?.text()]).toEqual([500, "boom"])
    expect(lines).toEqual(["dev handler /__mock/ (test) threw: boom"])
    const page = await serveDevHandler(entries, get("/__mock/a", { accept: "text/html" }), "/")
    expect(page?.status).toBe(500)
    expect(page?.headers.get("content-type")).toContain("text/html")
  } finally {
    remove()
  }
})

test("a handler that returns something other than a Response or undefined answers 500", async () => {
  const remove = addBuildLogSink({ write: () => {} })
  try {
    const answer = await serveDevHandler([entry("/a/", (() => "text") as never)], get("/a/b"), "/")
    expect(answer?.status).toBe(500)
  } finally {
    remove()
  }
})

test("config handlers load before module handlers, each from its default export", async () => {
  const hamur = await context(
    { "dev/mock.ts": `export default (request) => new Response("config " + new URL(request.url).pathname);\n` },
    { devServer: { handlers: [{ route: "/__mock/", handler: "./dev/mock.ts" }] } },
    () => addDevServerHandler({ route: "/__devtools/", handler: () => new Response("module") }),
  )
  const entries = await loadDevHandlers(hamur)
  expect(entries.map(({ route, source }) => [route, source])).toEqual([
    ["/__mock/", "dev/mock.ts"],
    ["/__devtools/", "module mock"],
  ])
  expect(await (await serveDevHandler(entries, get("/__mock/x"), "/"))?.text()).toBe("config /__mock/x")
  expect(await (await serveDevHandler(entries, get("/__devtools/"), "/"))?.text()).toBe("module")
  expect(devHandlerFiles(hamur)).toEqual([resolve(hamur.options.rootDir, "dev/mock.ts")])
})

test("a handler file without a default function fails with the config path and file", async () => {
  const hamur = await context(
    { "dev/mock.ts": `export const handler = () => undefined;\n` },
    { devServer: { handlers: [{ route: "/__mock/", handler: "./dev/mock.ts" }] } },
  )
  const failure = await loadDevHandlers(hamur).catch((error: unknown) => error)
  expect(failure).toBeInstanceOf(ConfigError)
  expect((failure as Error).message).toBe(
    diagnostic("HAMUR_E1176", "devServer.handlers[0].handler dev/mock.ts has no default export function"),
  )
})

test("addDevServerHandler checks the route and the handler at the call", async () => {
  const failures: string[] = []
  await context({}, {}, () => {
    for (const call of [
      () => addDevServerHandler({ route: "mock", handler: () => undefined }),
      () => addDevServerHandler({ route: "/a", handler: "x" as never }),
    ]) {
      try {
        call()
      } catch (error) {
        failures.push((error as { text: string }).text)
      }
    }
  })
  expect(failures).toEqual([
    `hamur/kit: addDevServerHandler route "mock" must start with "/"`,
    `hamur/kit: addDevServerHandler handler for route "/a" must be a function`,
  ])
})

test("addWatchFile keeps an absolute path, and resolves a relative one from rootDir", async () => {
  const hamur = await context({}, {}, () => {
    addWatchFile("data/mock.json")
    addWatchFile("/abs/file.json")
  })
  expect(kitState(hamur).watchFiles).toEqual([join(hamur.options.rootDir, "data/mock.json"), "/abs/file.json"])
})

test("addWatchDir resolves from rootDir and keeps a directory once, in setup and in modules:done", async () => {
  const hamur = await context({}, {}, () => {
    addWatchDir("../docs")
    addWatchDir("../docs/")
    useHamur().hooks.hook("modules:done", () => addWatchDir("notes"))
  })
  const { rootDir } = hamur.options
  expect(kitState(hamur).watchDirs).toEqual([{ dir: resolve(rootDir, "../docs") }, { dir: join(rootDir, "notes") }])
})

test("addWatchDir keeps the globs of each call, and equal ones once", async () => {
  const hamur = await context({}, {}, () => {
    for (const files of [["*.md"], ["*.md"], ["*.yml"], []]) addWatchDir("../docs", { files })
  })
  const dir = resolve(hamur.options.rootDir, "../docs")
  expect(kitState(hamur).watchDirs).toEqual([{ dir, files: ["*.md"] }, { dir, files: ["*.yml"] }, { dir }])
})

test("addWatchDir refuses what is no path or no list of globs, and a call after the app was read", async () => {
  const failures: string[] = []
  const tried = (call: () => void) => {
    try {
      call()
    } catch (error) {
      failures.push((error as { text: string }).text)
    }
  }
  const hamur = await context({}, {}, () => {
    tried(() => addWatchDir(undefined as never))
    tried(() => addWatchDir(""))
    tried(() => addWatchDir("../docs", { files: "*.md" as never }))
    tried(() => addWatchDir("../docs", { files: [""] }))
    useHamur().hooks.hook("ready", () => tried(() => addWatchDir("../docs")))
  })
  expect(failures).toEqual([
    "hamur/kit: addWatchDir dir must be a non-empty string (got undefined)",
    'hamur/kit: addWatchDir dir must be a non-empty string (got "")',
    'hamur/kit: addWatchDir "../docs" files must be an array of non-empty strings',
    'hamur/kit: addWatchDir "../docs" files must be an array of non-empty strings',
    'hamur/kit: addWatchDir() was called in the "ready" hook, after server routes were read; call it in setup or in modules:done',
  ])
  expect(kitState(hamur).watchDirs).toEqual([])
})

test("a request that changes state is refused when cross-site, before any handler runs; a safe one is not checked", async () => {
  let ran = 0
  const entries = [entry("/__mock/", () => (ran++, new Response("ok")))]
  const cross = () => true
  const refused = await serveDevHandler(
    entries,
    new Request("http://localhost:3000/__mock/a", { method: "POST", body: "x" }),
    "/",
    cross,
  )
  expect([refused?.status, ran]).toEqual([403, 0])
  for (const method of ["GET", "HEAD", "OPTIONS"])
    expect(
      (await serveDevHandler(entries, new Request("http://localhost:3000/__mock/a", { method }), "/", cross))?.status,
    ).toBe(200)
  expect(
    await serveDevHandler(
      entries,
      new Request("http://localhost:3000/other", { method: "POST", body: "x" }),
      "/",
      cross,
    ),
  ).toBeUndefined()
  expect(
    (
      await serveDevHandler(
        entries,
        new Request("http://localhost:3000/__mock/a", { method: "POST", body: "x" }),
        "/",
        () => false,
      )
    )?.status,
  ).toBe(200)
})

test("a handler that reads the body and falls through leaves the body readable for the next handler and the app", async () => {
  const request = new Request("http://localhost:3000/__mock/a", { method: "POST", body: "payload" })
  const seen: string[] = []
  const entries = [
    entry("/__mock/", async (given) => void seen.push(await given.text())),
    entry("/__mock/", async (given) => new Response(await given.text())),
  ]
  expect(await (await serveDevHandler(entries, request, "/"))?.text()).toBe("payload")
  const fallthrough = new Request("http://localhost:3000/__mock/a", { method: "POST", body: "again" })
  expect(await serveDevHandler([entries[0]!], fallthrough, "/")).toBeUndefined()
  expect([seen, await fallthrough.text()]).toEqual([["payload", "again"], "again"])
})
