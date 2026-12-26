import { afterEach, beforeEach, describe, expect, spyOn, test, type Mock } from "bun:test"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { createConsoleSink, createLogger } from "../log/index.ts"
import { createAppHandler, type LazyRoute } from "../runtime/handler.ts"
import { resolveCsp } from "../config/defaults.ts"
import { setServerLogger } from "./event.ts"
import { eventHandler, type EventHandler, type HandlerMeta } from "./handler.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import type { DiagnosticCode } from "../shared/diagnostics/index.ts"
import { createOpenAPI, getOpenAPIDocument } from "./openapi.ts"
import type { OpenAPIConfig } from "../shared/openapi-config.ts"
import type { LazyServerRoute } from "./routes.ts"
import { std } from "./std.ts"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "./standard-schema.ts"
import type { Handler } from "../app/server-function.ts"
import { defineHandler, functionInternals } from "../runtime/function.ts"
import { socket } from "../../../../tests/utils/route.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { setAuthz } from "./authz/define.ts"

type Json = Record<string, unknown>
type Fake = StandardSchemaV1 & StandardJSONSchemaV1 & { calls: { input: number; output: number } }

function fake(options: { input?: Json; output?: Json; noJson?: boolean; throws?: string } = {}): Fake {
  const calls = { input: 0, output: 0 }
  const convert = (direction: "input" | "output") => () => {
    calls[direction]++
    if (options.throws) throw new Error(options.throws)
    return structuredClone(options[direction] ?? options.input ?? {})
  }
  const standard = {
    version: 1 as const,
    vendor: "test",
    validate: (value: unknown) => ({ value }),
    ...(options.noJson ? {} : { jsonSchema: { input: convert("input"), output: convert("output") } }),
  }
  return { "~standard": standard, calls } as Fake
}

const nameOf = (path: string) =>
  path
    .split("/")
    .filter(Boolean)
    .map((segment) => segment.replace(/[:*?]/g, ""))
    .join("-") || "index"

type AnyHandler = Handler<never, unknown>

const plain = (meta?: HandlerMeta): AnyHandler =>
  defineHandler({ route: "/x", raw: true, meta, handler: () => null } as never) as never

function record(
  path: string,
  handler: AnyHandler,
  method: string | undefined,
  name: string,
): Pick<LazyServerRoute, "fn"> & LazyServerRoute {
  const { raw, websocket } = functionInternals(handler as never).options as { raw?: boolean; websocket?: unknown }
  return {
    name,
    path,
    method,
    fn: {
      id: name,
      name,
      file: `${name}.ts`,
      export: "default",
      raw: raw === true,
      ...(websocket ? { websocket: true as const } : {}),
    },
    handler: async () => ({ default: handler }),
  }
}

function route(
  path: string,
  handler: AnyHandler = plain(),
  method: string | undefined = "GET",
  name = nameOf(path),
): LazyServerRoute {
  return record(path, handler, method, name)
}

const anyMethod = (path: string): LazyServerRoute => ({ ...route(path), method: undefined })
const withSchema = (
  { body, query, response, events }: { body?: Fake; query?: Fake; response?: Fake; events?: Fake },
  meta?: HandlerMeta,
): AnyHandler =>
  defineHandler({
    route: "/x",
    input: body ?? query,
    output: response,
    events,
    meta,
    handler: () => null,
  } as never) as never
const withMeta = plain
const build = (routes: LazyServerRoute[], config?: OpenAPIConfig, baseURL?: string) =>
  getOpenAPIDocument({ routes, config, baseURL })
const op = (document: { paths: Record<string, Record<string, unknown>> }, path: string, method = "get") =>
  document.paths[path]![method] as Json

let warn: Mock<typeof console.warn>
beforeEach(() => {
  setServerLogger(createLogger({ sink: createConsoleSink("json") }))
  warn = spyOn(console, "warn").mockImplementation(() => {})
})
afterEach(() => warn.mockRestore())
const warnings = () => warn.mock.calls.map((call) => (JSON.parse(String(call[0])) as { msg: string }).msg)

describe("root and config", () => {
  test("defaults: 3.2.0, default info, no jsonSchemaDialect, no servers", async () => {
    const document = await build([])
    expect(document).toEqual({ openapi: "3.2.0", info: { title: "Hamur app", version: "0.0.0" }, paths: {} })
  })

  test("config info, servers, components, security and tags are merged", async () => {
    const body = fake({
      input: { type: "object", $defs: { Post: { type: "object" } }, properties: { post: { $ref: "#/$defs/Post" } } },
    })
    const document = await build([route("/api/posts", withSchema({ body }), "POST")], {
      path: "/docs.json",
      info: { title: "Shop API", version: "1.4.0", description: "Shop" },
      servers: [{ url: "https://shop.example.com" }],
      components: {
        securitySchemes: { session: { type: "apiKey", in: "cookie", name: "hamur-session" } },
        schemas: { HamurValidationError: { type: "object", description: "mine" } },
      },
      security: [{ session: [] }],
      tags: [{ name: "posts", description: "Posts" }, { name: "admin" }],
      "x-owner": "shop",
    })
    expect(document.info).toEqual({ title: "Shop API", version: "1.4.0", description: "Shop" })
    expect(document.servers).toEqual([{ url: "https://shop.example.com" }])
    expect(document.components!.securitySchemes).toEqual({
      session: { type: "apiKey", in: "cookie", name: "hamur-session" },
    })
    expect(document.components!.schemas).toEqual({
      Post: { type: "object" },
      HamurValidationError: { type: "object", description: "mine" },
    })
    expect(document.security).toEqual([{ session: [] }])
    expect(document.tags).toEqual([{ name: "admin" }, { name: "posts", description: "Posts" }])
    expect(document["x-owner"]).toBe("shop")
    expect(document).not.toHaveProperty("path")
    expect(document.openapi).toBe("3.2.0")
  })

  test.each([
    [{ openapi: "3.1.0" }, "openapi"],
    [{ paths: {} }, "paths"],
    [{ jsonSchemaDialect: "x" }, "jsonSchemaDialect"],
    [{ path: "docs.json" }, "path"],
    [{ path: "/docs.json?x" }, "path"],
    [{ path: "/docs#x" }, "path"],
  ])("refuses %p", (config, key) => {
    expect(() => createOpenAPI(config as OpenAPIConfig)).toThrow(new RegExp(`server\\.openapi\\.${key}`))
  })
})

describe("paths (item 3)", () => {
  test("params, mixed segments, catch-alls, optional segments and baseURL", async () => {
    const document = await build(
      [
        route("/api/users/:id"),
        route("/api/files/post-:id.json"),
        route("/api/files/**:rest"),
        route("/api/posts/:id?"),
        route("/api/docs/**:rest?"),
        route("/api/a/:b?/:c?"),
      ],
      undefined,
      "/shop/",
    )
    expect(Object.keys(document.paths)).toEqual([
      "/shop/api/users/{id}",
      "/shop/api/files/post-{id}.json",
      "/shop/api/files/{rest}",
      "/shop/api/posts",
      "/shop/api/posts/{id}",
      "/shop/api/docs",
      "/shop/api/docs/{rest}",
      "/shop/api/a",
      "/shop/api/a/{b}",
      "/shop/api/a/{b}/{c}",
    ])
    expect(op(document, "/shop/api/users/{id}").parameters).toEqual([
      { name: "id", in: "path", required: true, schema: { type: "string" } },
    ])
    expect(op(document, "/shop/api/files/post-{id}.json").parameters).toEqual([
      { name: "id", in: "path", required: true, schema: { type: "string" } },
    ])
    expect(op(document, "/shop/api/files/{rest}").parameters).toEqual([
      {
        name: "rest",
        in: "path",
        required: true,
        description: "the rest of the path, `/`-separated",
        schema: { type: "string" },
      },
    ])
    expect(op(document, "/shop/api/posts").parameters).toBeUndefined()
    expect(op(document, "/shop/api/posts/{id}").parameters).toEqual([
      { name: "id", in: "path", required: true, schema: { type: "string" } },
    ])
    expect(op(document, "/shop/api/a/{b}/{c}").operationId).toBe("getApiABC")
  })
})

describe("methods (item 4)", () => {
  test("each method of a path is its field, in the order of the records", async () => {
    const document = await build([
      route("/api/users/:id", undefined, "DELETE", "api-users-id"),
      route("/api/multi", undefined, "GET", "api-multi"),
      route("/api/multi", undefined, "POST", "api-multi"),
      route("/api/search", undefined, "QUERY"),
    ])
    expect(Object.keys(document.paths["/api/users/{id}"]!)).toEqual(["delete"])
    expect(Object.keys(document.paths["/api/multi"]!)).toEqual(["get", "post"])
    expect(Object.keys(document.paths["/api/search"]!)).toEqual(["query"])
    expect(warnings()).toEqual([])
  })

  test("a method-less route is documented as get and warns once per route and process", async () => {
    const routes = [anyMethod("/api/echo")]
    const first = await build(routes)
    const second = await build(routes)
    expect(Object.keys(first.paths["/api/echo"]!)).toEqual(["get"])
    expect(Object.keys(second.paths["/api/echo"]!)).toEqual(["get"])
    expect(warnings()).toEqual([
      "openapi: " + diagnostic("HAMUR_W2031", "/api/echo answers every method; documented as get, give it a method"),
    ])
  })

  test("the warning names the document path of the fullest variant", async () => {
    await build([anyMethod("/api/posts/:id?")], undefined, "/shop/")
    expect(warnings()).toEqual([
      "openapi: " +
        diagnostic("HAMUR_W2031", "/shop/api/posts/{id} answers every method; documented as get, give it a method"),
    ])
  })
})

describe("operationId (item 5)", () => {
  test("camelCase default, Without variants, meta.operationId and duplicates", async () => {
    const document = await build([
      route("/api/users/:id", undefined, "DELETE", "api-users-id"),
      route("/api/posts/:id?", undefined, "GET", "api-posts-id"),
      route("/api/one", withMeta({ operationId: "listThings" })),
      route("/api/two", withMeta({ operationId: "listThings" })),
    ])
    expect(op(document, "/api/users/{id}", "delete").operationId).toBe("deleteApiUsersId")
    expect(op(document, "/api/posts").operationId).toBe("getApiPostsWithoutId")
    expect(op(document, "/api/posts/{id}").operationId).toBe("getApiPostsId")
    expect(op(document, "/api/one").operationId).toBe("listThings")
    expect(op(document, "/api/two").operationId).toBe("listThings_2")
    expect(warnings()).toEqual([
      "openapi: " +
        diagnostic("HAMUR_W2030", 'operationId "listThings" is used more than once; GET /api/two gets "listThings_2"'),
    ])
  })
})

test("a duplicate operationId takes the next suffix that is free", async () => {
  const document = await build([
    route("/api/a", withMeta({ operationId: "list_2" })),
    route("/api/b", withMeta({ operationId: "list" })),
    route("/api/c", withMeta({ operationId: "list" })),
  ])
  expect(["a", "b", "c"].map((name) => op(document, `/api/${name}`).operationId)).toEqual(["list_2", "list", "list_3"])
  expect(warnings()).toEqual([
    "openapi: " + diagnostic("HAMUR_W2030", 'operationId "list" is used more than once; GET /api/c gets "list_3"'),
  ])
})

describe("tags (item 6)", () => {
  test("from the path, from meta, and the root list sorted and merged", async () => {
    const document = await build(
      [
        route("/api/users/:id"),
        route("/api/:id"),
        route("/health"),
        route("/"),
        route("/api/special", withMeta({ tags: ["zeta", "alpha"] })),
      ],
      { tags: [{ name: "users", description: "People" }] },
    )
    expect(op(document, "/api/users/{id}").tags).toEqual(["users"])
    expect(op(document, "/api/{id}").tags).toEqual(["api"])
    expect(op(document, "/health").tags).toEqual(["health"])
    expect(op(document, "/").tags).toBeUndefined()
    expect(op(document, "/api/special").tags).toEqual(["zeta", "alpha"])
    expect(document.tags).toEqual([
      { name: "alpha" },
      { name: "api" },
      { name: "health" },
      { name: "users", description: "People" },
      { name: "zeta" },
    ])
  })
})

describe("operation fields (item 7)", () => {
  test("summary, description, deprecated, security, externalDocs and x-* are copied", async () => {
    const meta: HandlerMeta = {
      summary: "S",
      description: "D",
      deprecated: true,
      security: [{ session: [] }],
      externalDocs: { url: "https://example.com" },
      "x-rate-limit": 10,
    }
    const operation = op(await build([route("/api/meta", withMeta(meta))]), "/api/meta")
    expect(operation).toMatchObject({ ...meta, operationId: "getApiMeta" })
  })
})

describe("requestBody and responses (items 9, 10)", () => {
  test("requestBody from jsonSchema.input; meta.requestBody replaces it", async () => {
    const body = fake({
      input: { type: "object", properties: { title: { type: "string" } } },
      output: { type: "object", description: "output" },
    })
    const replaced = { content: { "multipart/form-data": { schema: { type: "object" } } } }
    const document = await build([
      route("/api/a", withSchema({ body }), "POST"),
      route("/api/b", withSchema({ body }, { requestBody: replaced }), "POST"),
    ])
    expect(op(document, "/api/a", "post").requestBody).toEqual({
      required: false,
      content: { "application/json": { schema: { type: "object", properties: { title: { type: "string" } } } } },
    })
    expect(op(document, "/api/b", "post").requestBody).toEqual(replaced)
  })

  test("200 from jsonSchema.output, plain 200 without response, 400 only when a part is validated, meta.responses merged", async () => {
    const response = fake({
      input: { type: "object", description: "input" },
      output: { type: "object", description: "output" },
    })
    const query = fake({ input: { type: "object", properties: {} } })
    const document = await build([
      route("/api/out", withSchema({ response })),
      route("/api/plain"),
      route(
        "/api/checked",
        withSchema({ query }, { responses: { "401": { description: "Login" }, "200": { description: "Fine" } } }),
      ),
    ])
    expect(op(document, "/api/out").responses).toEqual({
      "200": {
        description: "OK",
        content: { "application/json": { schema: { type: "object", description: "output" } } },
      },
    })
    expect(op(document, "/api/plain").responses).toEqual({ "200": { description: "OK" } })
    expect(op(document, "/api/checked").responses).toEqual({
      "200": { description: "Fine" },
      "400": {
        description: "Validation failed",
        content: { "application/json": { schema: { $ref: "#/components/schemas/HamurValidationError" } } },
      },
      "401": { description: "Login" },
    })
    expect((document.components!.schemas as Json).HamurValidationError).toMatchObject({
      type: "object",
      required: ["status", "message", "data"],
    })
  })

  test("schema.events is a text/event-stream 200 with itemSchema; its schema is never run", async () => {
    let validated = false
    const events = fake({
      input: { type: "object", description: "input" },
      output: { type: "object", properties: { n: { type: "number" } } },
    })
    ;(events["~standard"] as { validate: unknown }).validate = (value: unknown) => ((validated = true), { value })
    const document = await build([route("/api/feed", withSchema({ events }))])
    expect(op(document, "/api/feed").responses).toEqual({
      "200": {
        description: "OK",
        content: {
          "text/event-stream": {
            itemSchema: {
              type: "object",
              required: ["data"],
              properties: {
                data: {
                  type: "string",
                  contentMediaType: "application/json",
                  contentSchema: { type: "object", properties: { n: { type: "number" } } },
                },
                event: { type: "string" },
                id: { type: "string" },
                retry: { type: "integer", minimum: 0 },
              },
            },
          },
        },
      },
    })
    expect(events.calls).toEqual({ input: 0, output: 1 })
    expect(validated).toBe(false)
    expect(document.components).toBeUndefined()
  })

  test("no HamurValidationError component without a validated part", async () => {
    const document = await build([route("/api/plain-only"), route("/api/resp-only", withSchema({ response: fake() }))])
    expect(document.components).toBeUndefined()
  })
})

describe("schemas without jsonSchema (item 12)", () => {
  test("documented as {}, one warning per route and part across two builds, never throws", async () => {
    const routes = [
      route("/api/nojson/:id", withSchema({ body: fake({ noJson: true }) }), "PATCH"),
      route("/api/throws", withSchema({ body: fake({ throws: "cannot convert" }) }), "POST"),
    ]
    const first = await build(routes)
    await build(routes)
    expect(op(first, "/api/nojson/{id}", "patch").requestBody).toEqual({
      required: true,
      content: { "application/json": { schema: {} } },
    })
    expect(op(first, "/api/nojson/{id}", "patch").parameters).toEqual([
      { name: "id", in: "path", required: true, schema: { type: "string" } },
    ])
    expect(op(first, "/api/throws", "post").requestBody).toEqual({
      required: true,
      content: { "application/json": { schema: {} } },
    })
    expect(warnings()).toEqual([
      "openapi: " +
        diagnostic("HAMUR_W2029", "PATCH /api/nojson/{id} input schema has no ~standard.jsonSchema; documented as {}"),
      "openapi: " +
        diagnostic(
          "HAMUR_W2029",
          "POST /api/throws input schema ~standard.jsonSchema.input threw (cannot convert); documented as {}",
        ),
    ])
  })
})

describe("JSON Schema clean-up (item 11)", () => {
  test("$schema removed, $defs hoisted with refs rewritten, a clash gets _2, $ref # becomes a component", async () => {
    const first = fake({
      input: {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        type: "object",
        properties: { author: { $ref: "#/$defs/User" } },
        $defs: { User: { type: "object", properties: { name: { type: "string" }, friend: { $ref: "#/$defs/User" } } } },
      },
    })
    const second = fake({
      input: { type: "object", properties: { owner: { $ref: "#/$defs/User" } }, $defs: { User: { type: "string" } } },
    })
    const tree = fake({ input: { type: "object", properties: { children: { type: "array", items: { $ref: "#" } } } } })
    const document = await build([
      route("/api/posts", withSchema({ body: first }), "PATCH", "api-posts-id"),
      route("/api/things", withSchema({ body: second }), "POST"),
      route("/api/tree", withSchema({ body: tree }), "PUT"),
    ])
    const schemas = document.components!.schemas as Json
    expect(schemas.User).toEqual({
      type: "object",
      properties: { name: { type: "string" }, friend: { $ref: "#/components/schemas/User" } },
    })
    expect(schemas.User_2).toEqual({ type: "string" })
    expect((op(document, "/api/posts", "patch").requestBody as Json).content).toEqual({
      "application/json": { schema: { type: "object", properties: { author: { $ref: "#/components/schemas/User" } } } },
    })
    expect(JSON.stringify(op(document, "/api/things", "post").requestBody)).toContain('"#/components/schemas/User_2"')
    expect(JSON.stringify(document)).not.toContain("$schema")
    expect(JSON.stringify(document)).not.toContain("$defs")
    expect(schemas.PutApiTreeInput).toEqual({
      type: "object",
      properties: { children: { type: "array", items: { $ref: "#/components/schemas/PutApiTreeInput" } } },
    })
    expect(op(document, "/api/tree", "put").requestBody).toEqual({
      required: false,
      content: { "application/json": { schema: schemas.PutApiTreeInput } },
    })
  })

  test("a $defs entry whose own refs were renamed never overwrites an existing component", async () => {
    const withY = (y: Json) =>
      fake({
        input: { $ref: "#/$defs/X", $defs: { X: { type: "object", properties: { y: { $ref: "#/$defs/Y" } } }, Y: y } },
      })
    const document = await build([
      route("/a", withSchema({ body: withY({ type: "string" }) }), "POST"),
      route("/b", withSchema({ body: withY({ type: "number" }) }), "POST"),
      route("/c", withSchema({ body: withY({ type: "string" }) }), "POST"),
    ])
    const schemas = document.components!.schemas as Json
    const bodyRef = (path: string) =>
      (((op(document, path, "post").requestBody as Json).content as Json)["application/json"] as Json).schema as Json
    expect(bodyRef("/a")).toEqual({ $ref: "#/components/schemas/X" })
    expect(bodyRef("/b")).toEqual({ $ref: "#/components/schemas/X_2" })
    expect(bodyRef("/c")).toEqual({ $ref: "#/components/schemas/X" })
    expect(schemas.X).toEqual({ type: "object", properties: { y: { $ref: "#/components/schemas/Y" } } })
    expect(schemas.Y).toEqual({ type: "string" })
    expect(schemas.X_2).toEqual({ type: "object", properties: { y: { $ref: "#/components/schemas/Y_2" } } })
    expect(schemas.Y_2).toEqual({ type: "number" })
    expect(
      Object.keys(schemas)
        .filter((name) => /^[XY]/.test(name))
        .sort(),
    ).toEqual(["X", "X_2", "Y", "Y_2"])
  })
})

describe("what is left out (item 2)", () => {
  test("meta.hidden and WebSocket handlers are not listed", async () => {
    const document = await build([
      route("/api/secret", withMeta({ hidden: true })),
      route("/api/socket", socket() as never),
      route("/api/shown"),
    ])
    expect(Object.keys(document.paths)).toEqual(["/api/shown"])
  })
})

const adapter: AdapterServerEntry = { render: async () => ({ body: "<p>page</p>" }) }

function app(options: {
  routes?: LazyServerRoute[]
  baseURL?: string
  openapi?: OpenAPIConfig | false
  middleware?: EventHandler[]
  pages?: LazyRoute[]
  csp?: Parameters<typeof resolveCsp>[0]
}) {
  const { routes = [], baseURL, openapi = {}, middleware = [], pages = [], csp } = options
  return createAppHandler({
    routes: pages,
    ...(csp === undefined ? {} : { server: { csp: resolveCsp(csp) } }),
    adapter,
    rootId: "r",
    baseURL,
    serverRoutes: routes,
    serverMiddleware: middleware.map((handler, index) => ({
      name: `m${index}`,
      handler: async () => ({ default: handler }),
    })),
    openapi: openapi === false ? undefined : createOpenAPI(openapi),
  })
}

describe("serving", () => {
  test("off: the path falls through to the 404", async () => {
    const response = await app({ openapi: false }).fetch(new Request("http://localhost/_hamur/openapi.json"))
    expect(response.status).toBe(404)
  })

  test("on: GET answers JSON, HEAD has no body, POST goes to the server routes", async () => {
    const handler = app({
      routes: [
        route(
          "/_hamur/openapi.json",
          defineHandler({ route: "/x", raw: true, handler: () => "route" } as never) as never,
          "POST",
        ),
        route("/api/ping"),
      ],
    })
    const get = await handler.fetch(new Request("http://localhost/_hamur/openapi.json"))
    expect(get.status).toBe(200)
    expect(get.headers.get("content-type")).toBe("application/json; charset=utf-8")
    const document = await get.json()
    expect(document.openapi).toBe("3.2.0")
    expect(Object.keys(document.paths)).toEqual(["/_hamur/openapi.json", "/api/ping"])
    const head = await handler.fetch(new Request("http://localhost/_hamur/openapi.json", { method: "HEAD" }))
    expect(head.status).toBe(200)
    expect(await head.text()).toBe("")
    const post = await handler.fetch(new Request("http://localhost/_hamur/openapi.json", { method: "POST" }))
    expect(await post.text()).toBe("route")
  })

  test("the configured path, under baseURL, with middleware headers merged", async () => {
    const tag = eventHandler((event) => void event.response.headers.set("x-from-middleware", "1"))
    const handler = app({
      baseURL: "/shop/",
      openapi: { path: "/openapi.json" },
      routes: [route("/api/items")],
      middleware: [tag],
    })
    const response = await handler.fetch(new Request("http://localhost/shop/openapi.json"))
    expect(response.status).toBe(200)
    expect(response.headers.get("x-from-middleware")).toBe("1")
    expect(Object.keys((await response.json()).paths)).toEqual(["/shop/api/items"])
    expect((await handler.fetch(new Request("http://localhost/openapi.json"))).status).toBe(404)
  })

  test("a middleware that returns 401 stops it", async () => {
    const guard = eventHandler((event) =>
      event.url.pathname.endsWith("openapi.json") ? new Response("no", { status: 401 }) : undefined,
    )
    const response = await app({ middleware: [guard] }).fetch(new Request("http://localhost/_hamur/openapi.json"))
    expect(response.status).toBe(401)
  })

  test("concurrent first requests import each route module once and convert each schema once; middleware is not documented", async () => {
    let imports = 0
    let middlewareRuns = 0
    const body = fake({ input: { type: "object" } })
    const lazy: LazyServerRoute = {
      ...route("/api/once", undefined, "POST"),
      fn: { id: "once", name: "once", file: "once.ts", export: "default", raw: false },
      handler: async () => {
        imports++
        await new Promise((resolve) => setTimeout(resolve, 5))
        return { default: withSchema({ body }) }
      },
    }
    const counter = eventHandler(() => void middlewareRuns++)
    const handler = app({ routes: [lazy], middleware: [counter] })
    const responses = await Promise.all(
      [1, 2, 3].map(() => handler.fetch(new Request("http://localhost/_hamur/openapi.json"))),
    )
    const documents = await Promise.all(responses.map((response) => response.json()))
    expect(documents[0]).toEqual(documents[2])
    expect(Object.keys(documents[0].paths)).toEqual(["/api/once"])
    expect(imports).toBe(1)
    expect(body.calls).toEqual({ input: 2, output: 0 })
    expect(middlewareRuns).toBe(3)
  })

  test("a route module that fails to import answers 500 and the next request builds the document", async () => {
    let attempts = 0
    const flaky: LazyServerRoute = {
      ...anyMethod("/api/flaky"),
      handler: async () => {
        if (++attempts === 1) throw new Error("import failed")
        return { default: plain() }
      },
    }
    const error = spyOn(console, "error").mockImplementation(() => {})
    try {
      const handler = app({ routes: [flaky] })
      const failed = await handler.fetch(new Request("http://localhost/_hamur/openapi.json"))
      expect(failed.status).toBe(500)
      expect((await failed.json()).status).toBe(500)
      const retried = await handler.fetch(new Request("http://localhost/_hamur/openapi.json"))
      expect(retried.status).toBe(200)
      expect(Object.keys((await retried.json()).paths)).toEqual(["/api/flaky"])
    } finally {
      error.mockRestore()
    }
  })
})

describe("a handler route is a projection of input and output", () => {
  const idInput = {
    type: "object",
    properties: { id: { type: "integer" }, include: { type: "string" } },
    required: ["id"],
  }
  const post = {
    type: "object",
    properties: { id: { type: "number" }, title: { type: "string" } },
    required: ["id", "title"],
  }

  function handlerRoute(
    path: string,
    method: string | undefined,
    options: Record<string, unknown>,
    raw = false,
    name = "getPost",
  ): LazyServerRoute {
    const fn = defineHandler({ route: path, handler: () => null, ...options } as never)
    return {
      name: nameOf(path),
      path,
      method,
      file: "server/posts.ts",
      fn: { id: "id", name, file: "server/posts.ts", export: name, raw },
      handler: async () => ({ default: fn }),
    }
  }

  test("GET: path parameter, query parameters, the 200 at output and the 400", async () => {
    const document = await build([
      handlerRoute("/v1/posts/:id", "GET", {
        method: "GET",
        input: fake({ input: idInput }),
        output: fake({ output: post }),
        meta: { summary: "Read a post", tags: ["posts"] },
      }),
    ])
    expect(op(document, "/v1/posts/{id}")).toEqual({
      tags: ["posts"],
      summary: "Read a post",
      operationId: "getV1PostsId",
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "integer" } },
        { name: "include", in: "query", required: false, schema: { type: "string" } },
      ],
      responses: {
        "200": { description: "OK", content: { "application/json": { schema: post } } },
        "400": {
          description: "Validation failed",
          content: { "application/json": { schema: { $ref: "#/components/schemas/HamurValidationError" } } },
        },
      },
    })
    expect(document.components?.schemas).toHaveProperty("HamurValidationError")
  })

  test("PATCH: the path parameter leaves the body, which keeps the other properties", async () => {
    const input = {
      type: "object",
      properties: { id: { type: "integer" }, title: { type: "string", minLength: 1 } },
      required: ["id", "title"],
    }
    const document = await build([
      handlerRoute(
        "/v1/posts/:id",
        "PATCH",
        { input: fake({ input }), meta: { summary: "Rename a post" } },
        false,
        "renamePost",
      ),
    ])
    expect(op(document, "/v1/posts/{id}", "patch")).toEqual({
      tags: ["v1"],
      summary: "Rename a post",
      operationId: "patchV1PostsId",
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { type: "object", properties: { title: { type: "string", minLength: 1 } }, required: ["title"] },
          },
        },
      },
      responses: {
        "200": { description: "OK" },
        "400": {
          description: "Validation failed",
          content: { "application/json": { schema: { $ref: "#/components/schemas/HamurValidationError" } } },
        },
      },
    })
  })

  test("DELETE reads query, status names the success response, no input adds no 400", async () => {
    const document = await build([
      handlerRoute("/v1/posts/:id", "DELETE", { input: fake({ input: idInput }), status: 202 }),
      handlerRoute("/v1/posts", "POST", { status: 201, output: fake({ output: post }) }),
    ])
    const deleted = op(document, "/v1/posts/{id}", "delete")
    expect((deleted.parameters as Json[]).map((parameter) => parameter.in)).toEqual(["path", "query"])
    expect(deleted.requestBody).toBeUndefined()
    expect(Object.keys(deleted.responses as Json)).toEqual(["202", "400"])
    const created = op(document, "/v1/posts", "post")
    expect(Object.keys(created.responses as Json)).toEqual(["201"])
    expect(created.responses).toEqual({
      "201": { description: "Created", content: { "application/json": { schema: post } } },
    })
  })

  test("QUERY takes its input in requestBody; events is the stream's item under the route's status, also on raw", async () => {
    const tick = { type: "object", properties: { n: { type: "integer" } }, required: ["n"] }
    const events = fake({ output: tick })
    const document = await build([
      handlerRoute("/v1/search", "QUERY", { method: "QUERY", input: fake({ input: idInput }) }),
      handlerRoute("/v1/ticks", "GET", { method: "GET", events, status: 202 }),
      handlerRoute("/v1/raw", "GET", { method: "GET", events }, true),
    ])
    const search = op(document, "/v1/search", "query")
    expect(search.parameters).toBeUndefined()
    expect(search.requestBody).toEqual({ required: true, content: { "application/json": { schema: idInput } } })
    const item = (op(document, "/v1/ticks").responses as Json)["202"] as {
      description: string
      content: Record<string, { itemSchema: { properties: { data: Json } } }>
    }
    expect(item.description).toBe("Accepted")
    expect(item.content["text/event-stream"]!.itemSchema.properties.data).toEqual({
      type: "string",
      contentMediaType: "application/json",
      contentSchema: tick,
    })
    expect(Object.keys((op(document, "/v1/raw").responses as { "200": { content: Json } })["200"].content)).toEqual([
      "text/event-stream",
    ])
  })

  test("the bodyless methods document as a route file does, with their input in parameters", async () => {
    const input = fake({ input: { type: "object", properties: { q: { type: "string" } } } })
    const document = await build(["HEAD", "OPTIONS"].map((method) => handlerRoute("/v1/m", method, { method, input })))
    expect(Object.keys(document.paths["/v1/m"]!)).toEqual(["head", "options"])
    for (const method of ["head", "options"]) {
      const operation = op(document, "/v1/m", method)
      expect((operation.parameters as Json[]).map((parameter) => parameter.in)).toEqual(["query"])
      expect(operation.requestBody).toBeUndefined()
    }
  })

  test("a body-only input is the whole body; no property left leaves no requestBody", async () => {
    const document = await build([
      handlerRoute("/v1/bulk", "POST", { input: fake({ input: { type: "array", items: { type: "number" } } }) }),
      handlerRoute("/v1/posts/:id", "PUT", {
        input: fake({ input: { type: "object", properties: { id: { type: "integer" } } } }),
      }),
    ])
    expect(op(document, "/v1/bulk", "post").requestBody).toEqual({
      required: true,
      content: { "application/json": { schema: { type: "array", items: { type: "number" } } } },
    })
    expect(op(document, "/v1/posts/{id}", "put").requestBody).toBeUndefined()
  })

  test("raw lists path and query and what meta adds, with no requestBody", async () => {
    const document = await build([
      handlerRoute(
        "/hooks/:name",
        "POST",
        {
          input: fake({ input: { type: "object", properties: { name: { type: "string" }, sig: { type: "string" } } } }),
          meta: { requestBody: { content: { "text/plain": {} } }, summary: "Hook" },
        },
        true,
      ),
    ])
    const operation = op(document, "/hooks/{name}", "post")
    expect((operation.parameters as Json[]).map((parameter) => [parameter.name, parameter.in])).toEqual([
      ["name", "path"],
      ["sig", "query"],
    ])
    expect(operation.requestBody).toEqual({ content: { "text/plain": {} } })
    expect(operation.summary).toBe("Hook")
  })

  test('method "*" is documented as get with the method-less warning', async () => {
    const document = await build([handlerRoute("/hooks/:name", undefined, {}, true)])
    expect(Object.keys(document.paths["/hooks/{name}"]!)).toEqual(["get"])
    expect(warnings()).toContain(
      "openapi: " +
        diagnostic("HAMUR_W2031", "/hooks/{name} answers every method; documented as get, give it a method"),
    )
  })

  test("meta.hidden hides a handler route", async () => {
    const document = await build([handlerRoute("/v1/secret", "GET", { method: "GET", meta: { hidden: true } })])
    expect(document.paths).toEqual({})
  })

  test("an input that lacks a route parameter rejects the document", async () => {
    const input = fake({ input: { type: "object", properties: { include: { type: "string" } } } })
    await expect(build([handlerRoute("/v1/posts/:id", "GET", { method: "GET", input })])).rejects.toThrow(
      diagnostic("HAMUR_E2446", 'getPost: route "/v1/posts/:id" has parameter "id", which input does not declare'),
    )
  })

  test("an input without properties is not checked", async () => {
    const document = await build([
      handlerRoute("/v1/posts/:id", "GET", { method: "GET", input: fake({ input: { anyOf: [{ type: "object" }] } }) }),
    ])
    expect(Object.keys(document.paths)).toEqual(["/v1/posts/{id}"])
  })
})

describe("the API reference page", () => {
  const SCALAR = "https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.78.1/dist/browser/standalone.js"
  const home: LazyRoute = { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }
  const html = (path: string, method = "GET") =>
    new Request(`http://localhost${path}`, { method, headers: { accept: "text/html" } })

  test("off by default: the path falls through to the 404", async () => {
    expect((await app({}).fetch(html("/_hamur/api-docs"))).status).toBe(404)
  })

  test("scalar: an HTML page with the pinned script, its integrity and the document path below the base", async () => {
    const handler = app({ baseURL: "/shop/", openapi: { ui: "scalar", info: { title: 'A <b>&"Shop"', version: "1" } } })
    const response = await handler.fetch(html("/shop/_hamur/api-docs"))
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
    expect(response.headers.get("cache-control")).toBe("no-store")
    const text = await response.text()
    expect(text).toContain(
      `<script src="${SCALAR}" integrity="sha384-HVpqul+lojb2wwVK554SYr5rD2XqgJZqkYKGl4MyZarBSg+rHR9F0x1LVgzgj7JZ" crossorigin="anonymous"`,
    )
    expect(text).toContain('data-url="/shop/_hamur/openapi.json"')
    expect(text).toContain("<title>A &lt;b&gt;&amp;&quot;Shop&quot;</title>")
    expect(text).not.toContain("<b>")
  })

  test("swagger with a path: the stylesheet and the bundle carry integrity, HEAD has no body", async () => {
    const handler = app({ openapi: { ui: { provider: "swagger", path: "/docs" } } })
    const text = await (await handler.fetch(html("/docs"))).text()
    expect(text).toContain(
      'href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.35.0/swagger-ui.css" integrity="sha384-WlYgdmXYOOBWL5apwjDEZwN+U3HmXSSu5R6V5aGxEcf7z+KuRNwBhoxKVN1i3D5I"',
    )
    expect(text).toContain(
      'src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.35.0/swagger-ui-bundle.js" integrity="sha384-gjRm0bEPMeTmMh5jT2cHccIwCUZSTd8YC+j0d0sXw0MdGEfScduGpSyF3ZSSLkX9"',
    )
    expect(text).toContain('data-url="/_hamur/openapi.json"')
    const head = await handler.fetch(html("/docs", "HEAD"))
    expect(head.status).toBe(200)
    expect(await head.text()).toBe("")
    expect((await handler.fetch(html("/_hamur/api-docs"))).status).toBe(404)
  })

  test("the page alone answers a policy that allows jsDelivr with its nonce; a page keeps the app's", async () => {
    const handler = app({ openapi: { ui: "scalar" }, pages: [home], csp: { mode: "nonce" } })
    const response = await handler.fetch(html("/_hamur/api-docs"))
    const policy = response.headers.get("content-security-policy")!
    const nonce = policy.match(/'nonce-([^']+)'/)![1]!
    expect(policy).toBe(
      `default-src 'none'; script-src 'nonce-${nonce}' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; font-src https://cdn.jsdelivr.net data:; img-src 'self' data: https:; connect-src 'self'; base-uri 'none'; frame-ancestors 'self'`,
    )
    expect(await response.text()).toContain(`nonce="${nonce}"`)
    const other = (await handler.fetch(html("/"))).headers.get("content-security-policy")!
    expect(other).not.toContain("jsdelivr")
    expect(other).toContain("script-src 'self'")
    const json = await handler.fetch(html("/_hamur/openapi.json"))
    expect(json.headers.get("content-security-policy")).toBeNull()
  })

  test("each request has its own nonce", async () => {
    const handler = app({ openapi: { ui: "swagger" } })
    const nonces = await Promise.all(
      [1, 2].map(
        async () =>
          (await handler.fetch(html("/_hamur/api-docs"))).headers
            .get("content-security-policy")!
            .match(/'nonce-([^']+)'/)![1],
      ),
    )
    expect(nonces[0]).not.toBe(nonces[1])
  })

  test.each([
    [{ ui: "redoc" }, 'server.openapi.ui must be false, "scalar", "swagger" or { provider, path } (got "redoc")'],
    [{ ui: true }, 'server.openapi.ui must be false, "scalar", "swagger" or { provider, path } (got true)'],
    [
      { ui: { provider: "redoc" } },
      'server.openapi.ui must be false, "scalar", "swagger" or { provider, path } (got {"provider":"redoc"})',
    ],
    [
      { ui: { provider: "scalar", path: "docs" } },
      'server.openapi.ui.path must start with "/", hold no "?" or "#"; got "docs"',
    ],
    [
      { ui: { provider: "scalar", path: "/docs?x" } },
      'server.openapi.ui.path must start with "/", hold no "?" or "#"; got "/docs?x"',
    ],
    [
      { ui: { provider: "scalar", path: "/_hamur/openapi.json" } },
      "server.openapi.ui.path must differ from server.openapi.path",
    ],
    [
      { path: "/api.json", ui: { provider: "scalar", path: "/api.json" } },
      "server.openapi.ui.path must differ from server.openapi.path",
    ],
    [{ prerender: "yes" }, 'server.openapi.prerender must be a boolean (got "yes")'],
  ])("refuses %p", (config, message) => {
    expect(() => createOpenAPI(config as unknown as OpenAPIConfig)).toThrow(message)
  })

  test.each([
    [{ path: "docs" }, "HAMUR_E2359", 'server.openapi.path must start with "/", hold no "?" or "#"; got "docs"'],
    [
      { ui: "redoc" },
      "HAMUR_E2360",
      'server.openapi.ui must be false, "scalar", "swagger" or { provider, path } (got "redoc")',
    ],
    [
      { path: "/api.json", ui: { provider: "scalar", path: "/api.json" } },
      "HAMUR_E2361",
      "server.openapi.ui.path must differ from server.openapi.path",
    ],
    [5, "HAMUR_E2362", "server.openapi must be true, false or an object"],
    [{ paths: {} }, "HAMUR_E2363", "server.openapi.paths cannot be set; Hamur writes it"],
    [{ prerender: "yes" }, "HAMUR_E2364", 'server.openapi.prerender must be a boolean (got "yes")'],
  ])("refuses %p with its code", (config, code, message) => {
    expect(() => createOpenAPI(config as unknown as OpenAPIConfig)).toThrow(
      new DiagnosticError(code as DiagnosticCode, message),
    )
  })

  test("ui and prerender never reach the document", async () => {
    const document = await getOpenAPIDocument({ routes: [], config: { ui: "scalar", prerender: true } })
    expect(document).not.toHaveProperty("ui")
    expect(document).not.toHaveProperty("prerender")
  })
})

describe("authorize on a routed handler", () => {
  const withAuthz = (authorize: Json): AnyHandler =>
    defineHandler({ route: "/x", authorize, handler: () => null } as never) as never
  const key = (action: string, resource: string) => `${action}|User|${resource}`

  beforeEach(() => {
    setAuthz({
      engine: () => import("./authz/check.ts"),
      entities: async () => ({ default: { principal: () => null, sources: {} } }),
      policies: async () => ({
        default: {
          policies: [],
          index: {
            [key("update", "Document")]: [],
            [key("update", "Folder")]: [],
            [key("read", "Document")]: [],
          },
          contexts: {},
          entityTypes: new Map(),
          actions: {},
        },
      }),
    })
  })
  afterEach(() => setAuthz(undefined))

  const authorize = (action: string, denyStatus?: 403 | 404) => ({
    action,
    resource: () => ({ type: "Document", id: "1" }),
    ...(denyStatus ? { denyStatus } : {}),
  })
  const errorRef = { content: { "application/json": { schema: { $ref: "#/components/schemas/HamurError" } } } }

  test("401, 403 and 404 by default, the resource types of the action, one HamurError component", async () => {
    const document = await build([
      route("/docs/:id", withAuthz(authorize("update")), "PUT", "update"),
      route("/docs", withAuthz(authorize("read", 403)), "GET", "list"),
    ])
    const put = op(document, "/docs/{id}", "put")
    expect(put["x-hamur-authorize"]).toEqual({ action: "update", resource: ["Document", "Folder"] })
    expect(put.responses).toEqual({
      "200": { description: "OK" },
      "401": { description: "Unauthorized", ...errorRef },
      "403": { description: "Forbidden", ...errorRef },
      "404": { description: "Not Found", ...errorRef },
    })
    expect(op(document, "/docs")["x-hamur-authorize"]).toEqual({ action: "read", resource: ["Document"] })
    expect(document.components?.schemas?.HamurError).toEqual({
      type: "object",
      required: ["status", "message"],
      properties: { status: { type: "integer" }, message: { type: "string" } },
    })
  })

  test("denyStatus 404 leaves 403 out; meta.responses wins by key", async () => {
    const handler = defineHandler({
      route: "/x",
      authorize: authorize("update", 404),
      meta: { responses: { "401": { description: "Sign in" } } },
      handler: () => null,
    } as never) as never
    const put = op(await build([route("/docs/:id", handler, "PUT", "update")]), "/docs/{id}", "put")
    expect(put.responses).toEqual({
      "200": { description: "OK" },
      "401": { description: "Sign in" },
      "404": { description: "Not Found", ...errorRef },
    })
  })

  test("a handler without authorize is unchanged and adds no HamurError", async () => {
    const document = await build([route("/plain")])
    expect(op(document, "/plain")["x-hamur-authorize"]).toBeUndefined()
    expect(document.components).toBeUndefined()
  })
})

test("every $ref of a std schema around recursive members resolves in the document", async () => {
  const node = fake({
    input: {
      $ref: "#/$defs/node",
      $defs: { node: { type: "object", properties: { next: { $ref: "#/$defs/node" } } } },
    },
  })
  const self = fake({ input: { type: "array", items: { $ref: "#" } } })
  const body = std.object({ first: node, rest: std.array(std.object({ second: self })) }) as unknown as Fake
  const document = await build([route("/api/tree", withSchema({ body }), "POST")])
  const refs = [...JSON.stringify(document).matchAll(/"\$ref":"#\/([^"]*)"/g)].map((match) => match[1]!)
  expect(refs.length).toBeGreaterThan(2)
  for (const ref of refs)
    expect([ref, typeof ref.split("/").reduce<any>((at, part) => at?.[part], document)]).toEqual([ref, "object"])
})
