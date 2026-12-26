import { afterEach, expect, test } from "bun:test"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext } from "./context.ts"
import { inspectHandler } from "./literal-handler.ts"
import {
  clientStubModule,
  doorFiles,
  serverNaming,
  parseFunctionExports,
  type ServerFunctionExport,
} from "./functions.ts"

const file = (options: string) =>
  `import { defineHandler } from "hamur/server";\nexport const y = defineHandler({ ${options}, handler: () => 1 });`

test("cache needs method GET, batch needs POST and is written as true or false", () => {
  for (const [options, message] of [
    [`cache: { maxAge: 60 }`, `export "y": cache needs method "GET"`],
    [`method: "POST", "cache": { maxAge: 60 }`, `export "y": cache needs method "GET"`],
    [`method: "GET", batch: true`, `export "y": batch needs method "POST"`],
    [`batch: flag`, `export "y": batch must be true or false`],
  ] as const) {
    expect(() => parseFunctionExports(file(options), "server/functions/todo.ts"), options).toThrow(
      `server/functions/todo.ts: HAMUR_E1170 ${message}`,
    )
  }
  expect(parseFunctionExports(file(`method: "GET", cache: { maxAge: 60, varies: ["cookie"] }`), "x")).toEqual([
    { export: "y", method: "GET" },
  ])
  expect(parseFunctionExports(file(`batch: true`), "x")).toEqual([{ export: "y", method: "POST", batch: true }])
  expect(parseFunctionExports(file(`batch: false`), "x")).toEqual([{ export: "y", method: "POST" }])
})

test("prerender needs method GET and is true, false or an object; the stub carries prerender: true", () => {
  for (const [options, message] of [
    [`prerender: true`, `export "y": prerender needs method "GET"`],
    [`method: "POST", prerender: { inputs: () => [] }`, `export "y": prerender needs method "GET"`],
    [`method: "GET", prerender: flag`, `export "y": prerender must be true or an object with inputs`],
  ] as const) {
    expect(() => parseFunctionExports(file(options), "server/functions/todo.ts"), options).toThrow(
      `server/functions/todo.ts: HAMUR_E1170 ${message}`,
    )
  }
  expect(parseFunctionExports(file(`method: "GET", prerender: true`), "x")).toEqual([
    { export: "y", method: "GET", prerender: true },
  ])
  expect(parseFunctionExports(file(`method: "GET", "prerender": { inputs: () => [1, 2] }`), "x")).toEqual([
    { export: "y", method: "GET", prerender: true },
  ])
  expect(parseFunctionExports(file(`method: "GET", prerender: false`), "x")).toEqual([{ export: "y", method: "GET" }])
  const stub = clientStubModule(
    {
      file: "/a/server/w.ts",
      imports: [],
      exports: [{ export: "g", method: "GET", id: "0123456789abcdef", name: "w.g", label: "w.ts#g", prerender: true }],
    },
    "/",
  )
  expect(stub).toContain(`"label":"w.ts#g","prerender":true});`)
})

test("the client stub of a batch function carries batch: true", () => {
  const stub = clientStubModule(
    {
      file: "/a/server/w.ts",
      imports: [],
      exports: [
        {
          export: "getWeather",
          method: "POST",
          id: "0123456789abcdef",
          name: "w.getWeather",
          label: "w.ts#getWeather",
          batch: true,
        },
      ],
    },
    "/",
  )
  expect(stub).toContain(
    `__hamurFunction("0123456789abcdef", {"method":"POST","url":"/_hamur/fn/0123456789abcdef","label":"w.ts#getWeather","batch":true});`,
  )
})

test("live implies GET, needs an async generator and refuses the keys of another answer; the stub carries live: true", () => {
  const live = (options: string, handler = "async *handler() { yield 1; }") =>
    `import { defineHandler } from "hamur/server";\nexport const y = defineHandler({ live: true, ${options}${options ? ", " : ""}${handler} });`
  const refused = `export "y": live cannot be used with route, raw, websocket, jsonRpc, batch, cache, prerender, output or form: a live handler answers its own stream`
  for (const [source, message] of [
    [
      live("", "handler: () => 1"),
      `export "y": live needs handler to be an async generator function (async function*)`,
    ],
    [
      live("", "async handler() { return 1; }"),
      `export "y": live needs handler to be an async generator function (async function*)`,
    ],
    [live(`method: "POST"`), `export "y": live needs method "GET"`],
    [live(`route: "/ticks"`), refused],
    [live(`cache: { maxAge: 60 }`), refused],
    [live(`prerender: true`), refused],
    [live(`output: schema`), refused],
    [live(`form: { maxFiles: 1 }`), refused],
    [live(`batch: true`), refused],
    [
      `import { defineHandler } from "hamur/server";\nexport const y = defineHandler({ live: maybe, async *handler() { yield 1; } });`,
      `export "y": live must be true or false`,
    ],
  ] as const) {
    expect(() => parseFunctionExports(source, "server/ticks.ts"), source).toThrow(
      `server/ticks.ts: HAMUR_E1170 ${message}`,
    )
  }
  expect(parseFunctionExports(live(""), "x")).toEqual([{ export: "y", method: "GET", live: true }])
  expect(parseFunctionExports(live(`method: "GET"`, "handler: async function* () { yield 1; }"), "x")).toEqual([
    { export: "y", method: "GET", live: true },
  ])
  expect(parseFunctionExports(live("", "handler: ticks"), "x")).toEqual([{ export: "y", method: "GET", live: true }])
  expect(parseFunctionExports(live("").replace("live: true", "live: false"), "x")).toEqual([
    { export: "y", method: "POST" },
  ])
  const stub = clientStubModule(
    {
      file: "/a/server/t.ts",
      imports: [],
      exports: [
        { export: "ticks", method: "GET", id: "0123456789abcdef", name: "ticks", label: "t.ts#ticks", live: true },
      ],
    },
    "/",
  )
  expect(stub).toContain(
    `__hamurLive("0123456789abcdef", {"method":"GET","url":"/_hamur/fn/0123456789abcdef","label":"t.ts#ticks","live":true});`,
  )
})

test("the client stub imports the live stub only for a file with a live export, and writes that export with it", () => {
  const ticks: ServerFunctionExport = {
    export: "ticks",
    method: "GET",
    id: "0123456789abcdef",
    name: "t.ticks",
    label: "t.ts#ticks",
    live: true,
  }
  const now: ServerFunctionExport = {
    export: "now",
    method: "GET",
    id: "fedcba9876543210",
    name: "t.now",
    label: "t.ts#now",
  }
  const mixed = clientStubModule({ file: "/a/server/t.ts", imports: [], exports: [ticks, now] }, "/")
  expect(mixed).toMatch(/import \{ serverLiveStub as __hamurLive \} from "[^"]*app\/server-function-live\.ts";/)
  expect(mixed).toMatch(/import \{ serverFunctionStub as __hamurFunction \} from "[^"]*app\/server-function-call\.ts";/)
  expect(mixed).toContain(`export const ticks = /* @__PURE__ */ __hamurLive("0123456789abcdef"`)
  expect(mixed).toContain(`export const now = /* @__PURE__ */ __hamurFunction("fedcba9876543210"`)

  const livesOnly = clientStubModule({ file: "/a/server/t.ts", imports: [], exports: [ticks] }, "/")
  expect(livesOnly).toContain("__hamurLive")
  expect(livesOnly).not.toContain("__hamurFunction")

  const plain = clientStubModule({ file: "/a/server/t.ts", imports: [], exports: [now] }, "/")
  expect(plain).toContain("__hamurFunction")
  expect(plain).not.toContain("__hamurLive")
  expect(plain).not.toContain("server-function-live")
})

const routed = (head: string, handler: string) =>
  parseFunctionExports(
    `import { defineHandler } from "hamur/server";\n${head}\nexport const signIn = defineHandler({ route: "/auth/apple", method: "*", raw: true, ${handler} });\n`,
    "server/auth.ts",
  )[0]!.handlerImport

test("handlerImport is the named value import whose one call is the handler", () => {
  const AUTH = `import { oauthApple } from "@hamur/auth/server";`
  expect(routed(AUTH, `handler: oauthApple({ onSuccess })`)).toEqual({ from: "@hamur/auth/server", name: "oauthApple" })
  expect(routed(`import { oauthApple as apple } from "@hamur/auth/server";`, `handler: apple({})`)).toEqual({
    from: "@hamur/auth/server",
    name: "oauthApple",
  })
  expect(routed(`${AUTH}\nimport { wrap } from "./wrap.ts";`, `handler: wrap(oauthApple({}))`)).toEqual({
    from: "./wrap.ts",
    name: "wrap",
  })
  for (const [head, handler] of [
    [AUTH, `async handler() {}`],
    [AUTH, `handler(input) { return oauthApple(input); }`],
    [AUTH, `handler: body`],
    [`import * as auth from "@hamur/auth/server";`, `handler: auth.oauthApple({})`],
    [`import oauthApple from "@hamur/auth/server";`, `handler: oauthApple({})`],
    [`import type { oauthApple } from "@hamur/auth/server";`, `handler: oauthApple({})`],
    [`import { type oauthApple } from "@hamur/auth/server";`, `handler: oauthApple({})`],
    [`function oauthApple(options) { return () => options; }`, `handler: oauthApple({})`],
    [`${AUTH}\nconst wrap = (inner) => inner;`, `handler: wrap(oauthApple({}))`],
    [`import { make } from "./make.ts";`, `handler: make()()`],
    [AUTH, `handler: oauthApple({}).bind(null)`],
  ] as const) {
    expect(routed(head, handler), handler).toBeUndefined()
  }
})

const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

test("a definition reached through a re-export carries the import of its own file, on every record", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "server/index.ts": `export * from "./auth/index.ts";\n`,
    "server/auth/index.ts": `export { apple, plain } from "./apple.ts";\n`,
    "server/auth/apple.ts": `import { defineHandler } from "hamur/server";\nimport { oauthApple } from "@hamur/auth/server";\nexport const apple = defineHandler({ route: "/auth/apple", method: "*", raw: true, handler: oauthApple({}) });\nexport const plain = defineHandler({ route: "/plain", method: "GET", raw: true, handler: () => new Response("plain") });\n`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const byPath = Object.fromEntries(hamur.serverRoutes.map((route) => [route.path, route.fn.handlerImport]))
  expect(byPath).toEqual({ "/auth/apple": { from: "@hamur/auth/server", name: "oauthApple" }, "/plain": undefined })
}, 30_000)

test("the stub of a handler a page names in entries has neither its id nor its options, and the others of the file keep theirs", () => {
  const list: ServerFunctionExport = {
    export: "listParams",
    method: "GET",
    id: "0123456789abcdef",
    name: "posts.listParams",
    label: "posts.ts#listParams",
  }
  const now: ServerFunctionExport = {
    export: "now",
    method: "GET",
    id: "fedcba9876543210",
    name: "posts.now",
    label: "posts.ts#now",
  }
  const entries = new Map([[list.id, { name: "listParams", path: "/posts/:id" }]])
  const alone = clientStubModule({ file: "/a/server/posts.ts", imports: [], exports: [list] }, "/", entries)
  expect(alone).toMatch(/import \{ entriesStub as __hamurEntries \} from "[^"]*app\/entries-stub\.ts";/)
  expect(alone).toContain(`export const listParams = /* @__PURE__ */ __hamurEntries("listParams", "/posts/:id");`)
  expect(alone).not.toContain(list.id)
  expect(alone).not.toContain("__hamurFunction")

  const both = clientStubModule({ file: "/a/server/posts.ts", imports: [], exports: [list, now] }, "/", entries)
  expect(both).not.toContain(list.id)
  expect(both).toContain(`export const now = /* @__PURE__ */ __hamurFunction("fedcba9876543210"`)
})

test("a comment beside an option, and quotes around its name, change nothing", () => {
  const plain = parseFunctionExports(
    file(`method: "GET", route: "/a", status: 202, middleware: [signedIn], prerender: true`),
    "x",
  )
  expect(plain).toEqual([
    { export: "y", method: "GET", route: "/a", status: 202, middleware: "[signedIn]", prerender: true },
  ])
  for (const options of [
    `// read\nmethod: "GET", // the address\nroute: "/a", /* taken */ status: 202, // checked\nmiddleware: [signedIn], // built\nprerender: true`,
    `method: "GET" /* read */, route: "/a" // the address\n, status: /* taken */ 202, middleware: [signedIn] // checked\n, prerender: true /* built */`,
    `"method": "GET", 'route': "/a", "status": 202, "middleware": [signedIn], 'prerender': true`,
  ])
    expect(parseFunctionExports(file(options), "x"), options).toEqual(plain)
})

test("a refusal does not depend on a comment", () => {
  for (const [options, message] of [
    [`method: "POST", // kept\ncache: { maxAge: 60 }`, `cache needs method "GET"`],
    [
      `method: "GET", route: "/a", /* all */ raw: true, // kept\ncache: { maxAge: 60 }`,
      "raw cannot be used with cache",
    ],
    [
      `method: "GET", authorize: { action: "read" /* it */ }, // kept\ncache: { maxAge: 60 }`,
      "authorize cannot be used with cache or prerender",
    ],
  ] as const)
    expect(() => parseFunctionExports(file(options), "x"), options).toThrow(message)
})

test("a comma in type arguments is not the end of an option", () => {
  for (const handler of [
    "async (): Promise<Record<string, number>> => ({})",
    "async (): Promise<Map<string, [number]>> => new Map<string, [number]>()",
    'async (): Promise<Pick<Post, "id">> => post as Pick<Post, "id">',
  ])
    expect(
      parseFunctionExports(
        `export const y = defineHandler({ method: "GET", handler: ${handler}, route: "/a" });`,
        "x.ts",
      ),
      handler,
    ).toEqual([{ export: "y", method: "GET", route: "/a" }])
  expect(
    parseFunctionExports(
      `export const y = defineHandler({ route: "/a", handler<T>(input: T) { return input; } });`,
      "x.ts",
    ),
  ).toEqual([{ export: "y", method: "POST", route: "/a" }])
})

test("an option whose name the build cannot read is refused", () => {
  for (const options of [`["route"]: "/a"`, `"r\\u006fute": "/a"`, `get route() { return "/a"; }`])
    expect(() => parseFunctionExports(file(options), "x"), options).toThrow(
      'export "y": the build reads the names of its options, so each is a plain name',
    )
})

test("only the server receives the literal marker and a transform can revoke it", async () => {
  const definition = `import { defineHandler } from "hamur/server"
export const hello = defineHandler({method:"GET", route:"/hello", handler: () => ({ hello: "world" })})`
  const app = await createApp({
    "app/pages/index.ts": 'export default () => "home"',
    "server/index.ts": 'export { hello } from "./hello.ts"',
    "server/hello.ts": definition,
  })
  apps.push(app)
  const context = await createContext({ rootDir: app.root })
  const file = doorFiles(context).find((file) => file.exports.some((entry) => entry.export === "hello"))!
  expect(context.serverRoutes.find((route) => route.path === "/hello")?.fn.literal).toBe(true)
  expect(clientStubModule(file, "/")).not.toContain('"literal":true')
  expect(serverNaming(file, "/", new Map(), inspectHandler(definition))).toContain('"literal":true')
  const binding = definition.replace('({ hello: "world" })', "rows")
  const named = serverNaming(file, "/", new Map(), inspectHandler(binding))
  expect(named).toContain('"noArgs":true')
  expect(named).not.toContain('"literal":true')
  const dynamic = definition.replace('"world"', "name()")
  expect(serverNaming(file, "/", new Map(), inspectHandler(dynamic))).not.toContain('"literal":true')
}, 30_000)
