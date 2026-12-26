import { defineMiddleware } from "../app/server-function.ts"
import { socketHandlers } from "../server/socket-peers.ts"
import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { Handler } from "../app/server-function.ts"
import { parsePolicies } from "../authz/parse.ts"
import { parseSchema } from "../authz/schema.ts"
import { resolveSchema } from "../authz/validate.ts"
import { createLogger, type LogRecord } from "../log/index.ts"
import { authorize, can, canEach, explain, redact } from "../server/authz/authorize.ts"
import { defineEntities, setAuthz } from "../server/authz/define.ts"
import type { RequestStore } from "../server/context.ts"
import { createEvent, setServerLogger, type HamurEvent } from "../server/event.ts"
import { createPlanStore, execute } from "../server/graphql/execute.ts"
import { parse } from "../server/graphql/parser.ts"
import { buildSchema } from "../server/graphql/schema.ts"
import { installMcp } from "../server/mcp/endpoint.ts"
import { eventHandler } from "../server/handler.ts"
import type { LazyServerRoute } from "../server/routes.ts"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "../server/standard-schema.ts"
import { memoryDriver } from "../server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../server/storage/index.ts"
import { type PlatformSocket } from "../server/websocket.ts"
import { stringify } from "../shared/serialize.ts"
import { defineHandler, runServerFunction } from "./function.ts"
import { createAppHandler, type AppHandlerOptions } from "./handler.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const { schema } = resolveSchema([
  parseSchema(
    `entity User;
entity Folder;
entity Document { owner: User, locked: Bool };
action view, update appliesTo { principal: [User], resource: [Document] };
action share appliesTo { principal: [User], resource: [Document], context: { internal: Bool } };`,
    "schema.cedarschema",
  ),
])
const POLICIES = parsePolicies(
  `@id("doc-owner")
permit (principal, action, resource is Document) when { resource.owner == principal };
@id("doc-locked")
forbid (principal, action == Action::"update", resource is Document) when { resource.locked };
@id("doc-internal")
forbid (principal, action == Action::"share", resource) when { !context.internal };`,
  "server/policies/docs.cedar",
)
const ALL = [0, 1, 2]
const IDS = ["doc-owner", "doc-locked", "doc-internal"]

const documents: Record<string, { owner: string; locked: boolean }> = {}
let batches: string[][]
let ran: unknown[]
let broken: Error | undefined

beforeEach(() => {
  documents.mine = { owner: "ada", locked: false }
  documents.locked = { owner: "ada", locked: true }
  batches = []
  ran = []
  broken = undefined
  const actions = ["view", "update", "share"]
  const record = (action: string) =>
    [...schema.actions.values()].find((found) => found.id === action)!.appliesTo!.context as never
  setAuthz({
    engine: () => import("../server/authz/check.ts"),
    entities: async () => ({
      default: defineEntities({
        principal: ({ request }) => {
          const id = request.headers.get("x-user")
          return id === null ? null : { type: "User", id }
        },
        sources: {
          Document(ids) {
            batches.push([...ids])
            if (broken) throw broken
            return ids.flatMap((id) =>
              documents[id]
                ? [{ id, attrs: { owner: { type: "User", id: documents[id].owner }, locked: documents[id].locked } }]
                : [],
            )
          },
        },
      }),
    }),
    policies: async () => ({
      default: {
        policies: POLICIES.map((policy, at) => ({ id: IDS[at]!, source: `docs.cedar:${policy.loc.line}`, policy })),
        index: Object.fromEntries(actions.map((action) => [`${action}|User|Document`, ALL])),
        contexts: Object.fromEntries(actions.map((action) => [action, record(action)])),
        actions: Object.fromEntries(actions.map((id) => [id, { type: "Action", id, groups: [] }])),
        entityTypes: schema.entityTypes,
      },
    }),
  })
})
afterEach(() => setAuthz(undefined))

const ID = "0123456789abcdef"
const input = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value: unknown) =>
      typeof (value as { id?: unknown } | null)?.id === "string"
        ? { value: { id: (value as { id: string }).id } }
        : { issues: [{ message: "id is missing" }] },
    jsonSchema: { input: () => ({ type: "object" }), output: () => ({ type: "object" }) },
  },
} as unknown as StandardSchemaV1<{ id: string }, { id: string }> & StandardJSONSchemaV1<{ id: string }>
const rule = { action: "update", resource: ({ id }: { id: string }) => ({ type: "Document", id }) }
const handler = ({ id }: { id: string }) => {
  ran.push(id)
  return id
}

const ws = { upgrade: "websocket", connection: "Upgrade" }
const as = (user?: string, more: Record<string, string> = {}) => ({ ...more, ...(user ? { "x-user": user } : {}) })
const request = (user?: string) => createEvent(new Request("http://localhost/", { headers: as(user) }))
const doc = (id: string) => ({ type: "Document", id })

function route(fn: unknown, path: string, method: string, more: Partial<LazyServerRoute["fn"]> = {}): LazyServerRoute {
  return {
    name: path,
    path,
    method,
    fn: { id: ID, name: path, file: "server/documents.ts", export: "doc", raw: false, ...more },
    handler: async () => ({ default: fn }) as never,
  }
}

function app(
  fn?: Handler<any, any>,
  serverRoutes: LazyServerRoute[] = [],
  routeRules = {},
  more: Partial<AppHandlerOptions> = {},
) {
  return createAppHandler({
    routes: [{ name: "home", path: "/home", children: [], component: async () => ({ default: "home" }) }],
    adapter: { render: async () => ({ body: "<p>home</p>" }) } as never,
    rootId: "r",
    server: { logLevel: "silent" },
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    serverRoutes,
    routeRules,
    serverFunctions: fn
      ? new Map([[ID, { name: "doc", label: "documents.ts#doc", method: fn.method, load: async () => fn }]])
      : undefined,
    ...more,
  })
}

test("authorize after synchronous fallthrough sees the context set by the caller of next", async () => {
  const fn = defineHandler({
    middleware: [
      defineMiddleware(({ event, next }) => {
        const answer = next()
        event.context.x = 1
        ran.push("return")
        return answer
      }),
      defineMiddleware(() => undefined),
    ],
    authorize: {
      action: "view",
      resource: (_value, event) => {
        ran.push(event.context.x)
        return doc("mine")
      },
    },
    handler: () => ran.push("handler"),
  })
  await runServerFunction(fn, undefined, request("ada"))
  expect(ran).toEqual(["return", 1, "handler"])
})

describe("every path of a handler runs its check", () => {
  const CASES = [
    ["ada", "mine", 200],
    ["ada", "locked", 403],
    ["eve", "mine", 403],
    ["ada", "gone", 404],
    [undefined, "mine", 401],
  ] as const

  test("the id endpoint", async () => {
    const { fetch } = app(defineHandler({ input, authorize: rule, handler }))
    for (const [user, id, status] of CASES) {
      const response = await fetch(
        new Request(`http://localhost/_hamur/fn/${ID}`, {
          method: "POST",
          body: stringify({ id }),
          headers: as(user, { "content-type": "application/json" }),
        }),
      )
      expect(response.status).toBe(status)
      expect(await response.text()).not.toContain("doc-")
    }
    expect(ran).toEqual(["mine"])
  })

  test("a route, also under a caching rule", async () => {
    const fn = defineHandler({ route: "/api/docs/:id", method: "GET", input, authorize: rule, handler })
    const { fetch } = app(undefined, [route(fn, "/api/docs/:id", "GET", { authorize: { action: "update" } })], {
      "/api/**": { swr: 60 },
    })
    for (const [user, id, status] of CASES)
      expect((await fetch(new Request(`http://localhost/api/docs/${id}`, { headers: as(user) }))).status).toBe(status)
    expect(ran).toEqual(["mine"])
  })

  test("a route under isr, which a CDN keeps, answers private, no-store with no CDN header", async () => {
    const fn = defineHandler({ route: "/api/docs/:id", method: "GET", input, authorize: rule, handler })
    for (const name of ["vercel", "netlify"]) {
      const { fetch } = app(
        undefined,
        [route(fn, "/api/docs/:id", "GET", { authorize: { action: "update" } })],
        { "/api/**": { isr: 60 } },
        { runtime: { name }, cdnTagHeader: `${name}-cache-tag`, cdnCacheHeader: `${name}-cdn-cache-control` },
      )
      const { status, headers } = await fetch(new Request("http://localhost/api/docs/mine", { headers: as("ada") }))
      expect([status, headers.get("cache-control")]).toEqual([200, "private, no-store"])
      expect(headers.has(`${name}-cdn-cache-control`) || headers.has(`${name}-cache-tag`)).toBe(false)
    }
  })

  test("a cached page behind a middleware that checks is kept by the server and by no CDN", async () => {
    mountStorage("cache", memoryDriver())
    try {
      const guard = eventHandler((event) => authorize(event, "view", doc("mine")))
      const { fetch } = app(
        undefined,
        [],
        { "/home": { swr: 60 } },
        { serverMiddleware: [{ name: "guard", handler: async () => ({ default: guard }) as never }] },
      )
      const get = (user: string) =>
        fetch(new Request("http://localhost/home", { headers: as(user, { accept: "text/html" }) }))
      for (const _ of ["miss", "hit"]) {
        const { status, headers } = await get("ada")
        expect([status, headers.get("cache-control")]).toEqual([200, "private, no-store"])
      }
      expect((await get("eve")).status).toBe(403)
    } finally {
      await unmountStorage("cache")
    }
  })

  test("a no-JS form post", async () => {
    const { fetch } = app(defineHandler({ input, authorize: rule, handler }))
    for (const [user, id, status] of CASES) {
      const response = await fetch(
        new Request(`http://localhost/home?_fn=${ID}`, {
          method: "POST",
          body: new URLSearchParams({ id }),
          headers: as(user, { "content-type": "application/x-www-form-urlencoded" }),
        }),
      )
      expect(response.status).toBe(status)
    }
    expect(ran).toEqual(["mine"])
  })

  test("a call in process, single and batched", async () => {
    const single = defineHandler({ input, authorize: rule, handler })
    const batched = defineHandler({
      input,
      authorize: rule,
      batch: true,
      handler: (inputs: Array<{ id: string }>) => inputs.map(handler),
    })
    for (const fn of [single, batched] as unknown as Array<Handler<{ id: string }, string>>) {
      ran = []
      for (const [user, id, status] of CASES) {
        const answer = await fn({ id }, { event: request(user) }).then(
          () => 200,
          (error: { status: number }) => error.status,
        )
        expect(answer).toBe(status)
      }
      expect(ran).toEqual(["mine"])
    }
  })

  test("a socket upgrade, with input from the params and the query; a denial never upgrades", async () => {
    const fn = defineHandler({ route: "/ws/:id", websocket: {}, authorize: rule as never })
    const { fetch } = app(undefined, [route(fn, "/ws/:id", "GET", { raw: true, websocket: true })])
    let upgraded = 0
    for (const [user, id, status] of CASES) {
      const before = upgraded
      const response = await fetch(new Request(`http://localhost/ws/${id}`, { headers: as(user, ws) }), {
        upgrade: () => (upgraded++, true),
      })
      expect(upgraded - before).toBe(status === 200 ? 1 : 0)
      if (status !== 200) expect(response.status).toBe(status)
    }
  })

  test("each live connection and reconnect", async () => {
    const fn = defineHandler({
      live: true,
      input,
      authorize: rule,
      async *handler({ id }: { id: string }) {
        yield id
      },
    })
    const { fetch } = app(fn as unknown as Handler<any, any>)
    const url = `http://localhost/_hamur/fn/${ID}?input=${encodeURIComponent(stringify({ id: "mine" }))}`
    const connect = async () => {
      const response = await fetch(new Request(url, { headers: as("ada") }))
      await response.text()
      return response.status
    }
    expect(await connect()).toBe(200)
    documents.mine!.owner = "eve"
    expect(await connect()).toBe(403)
  })

  test("an MCP tool call", async () => {
    installMcp({ name: "test", version: "1.0.0" })
    const tool = defineHandler({ meta: { description: "Renames" }, input, authorize: rule, handler } as never)
    const fn = defineHandler({ route: "/mcp", mcp: { tools: { rename: tool as never } } })
    const { fetch } = app(undefined, [route(fn, "/mcp", "POST", { raw: true, mcp: true })])
    const failed = async (user: string) => {
      const response = await fetch(
        new Request("http://localhost/mcp", {
          method: "POST",
          headers: as(user, { "content-type": "application/json", "mcp-protocol-version": "2025-11-25" }),
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "rename", arguments: { id: "mine" } },
          }),
        }),
      )
      return ((await response.json()) as { result: { isError?: boolean } }).result.isError === true
    }
    expect([await failed("ada"), await failed("eve")]).toEqual([false, true])
    expect(ran).toEqual(["mine"])
  })

  test("a JSON-RPC method, in each frame of a socket", async () => {
    const rename = defineHandler({ input, authorize: rule, handler })
    const fn = defineHandler({ route: "/rpc", websocket: {}, jsonRpc: { methods: { rename } } })
    const { socketRoute } = app(undefined, [route(fn, "/rpc", "GET", { raw: true, websocket: true, jsonRpc: true })])
    const sent: boolean[] = []
    const socket = {
      data: (await socketRoute("/rpc", new Request("http://localhost/rpc", { headers: as("ada") }), {}, {}))!,
      send: (text: unknown) => void sent.push("result" in JSON.parse(String(text))),
      close() {},
    } as unknown as PlatformSocket
    const events = socketHandlers()
    await events.open(socket)
    const frame = JSON.stringify({ jsonrpc: "2.0", method: "rename", params: { id: "mine" }, id: 1 })
    await events.message(socket, frame)
    documents.mine!.owner = "eve"
    await events.message(socket, frame)
    expect(sent).toEqual([true, false])
    expect(ran).toEqual(["mine"])
  })
})

describe("answers", () => {
  const run = (authorized: object, user?: string, id: unknown = "mine") =>
    runServerFunction(
      defineHandler({ input, authorize: authorized, handler } as never) as never,
      { id },
      request(user),
    ).then(
      () => undefined,
      (error: { status?: number; message: string; data?: unknown }) => error,
    )

  test("the order is input, then the principal, then the resource; denyStatus answers a deny and no error carries data", async () => {
    let asked = 0
    const counted = { ...rule, resource: (value: { id: string }) => (asked++, doc(value.id)) }
    expect((await run(counted, undefined, 1))?.status).toBe(400)
    expect((await run(counted))?.status).toBe(401)
    expect([asked, batches]).toEqual([0, []])
    const denied = await run({ ...rule, denyStatus: 404 }, "eve")
    const missing = await run({ ...rule, denyStatus: 404 }, "eve", "gone")
    expect([denied?.status, denied?.message, denied?.data]).toEqual([missing?.status, missing?.message, undefined])
    expect(denied?.status).toBe(404)
  })

  test("a resource of the wrong shape or type, and a source that throws, fail the call without running the handler", async () => {
    const name = "A server function authorize.resource returned"
    expect((await run({ ...rule, resource: () => ({ id: "42", title: "secret" }) }, "ada"))?.message).toBe(
      diagnostic("HAMUR_E2300", `${name} { id: "42" }, which is not { type, id }`),
    )
    expect((await run({ ...rule, resource: () => ({ type: "Folder", id: "1" }) }, "ada"))?.message).toBe(
      diagnostic("HAMUR_E2300", `${name} a Folder; action "update" applies to Document`),
    )
    broken = new Error("the database is gone")
    expect((await run(rule, "ada"))?.message).toBe("the database is gone")
    expect(ran).toEqual([])
  })

  test("a malformed key fails at definition", () => {
    const define = (options: object) => () => defineHandler({ handler: () => 1, ...options } as never)
    expect(define({ authorize: undefined })).toThrow("authorize must be an object literal; the build reads its action")
    expect(define({ authorize: { ...rule, action: 1 } })).toThrow("authorize.action must be a string literal")
    expect(define({ authorize: { action: "view" } })).toThrow("authorize.resource must be a function")
    expect(define({ authorize: { ...rule, denyStatus: 402 } })).toThrow("authorize.denyStatus must be 403 or 404")
    expect(define({ authorize: { ...rule, resources: 1 } })).toThrow(
      `authorize has no "resources" (it takes: action, resource, context, denyStatus)`,
    )
    expect(define({ method: "GET", cache: { maxAge: 60 }, authorize: rule })).toThrow(
      diagnostic("HAMUR_E2092", "authorize cannot be used with cache or prerender: a stored answer is not checked"),
    )
  })

  test("each deny is one debug line with the request id and the policy", async () => {
    const lines: LogRecord[] = []
    setServerLogger(
      createLogger({ level: "debug", sink: { write: (line: LogRecord) => void lines.push(line) } as never }),
    )
    try {
      const event = request("ada")
      expect([await can(event, "update", doc("locked")), await can(event, "update", doc("locked"))]).toEqual([
        false,
        false,
      ])
      await can(request("eve"), "view", doc("mine"))
      const denies = lines.filter((line) => JSON.stringify(line).includes("authz deny"))
      expect(denies.map((line) => line.msg)).toEqual([
        `authz deny User::"ada" update Document::"locked" (forbid "doc-locked")`,
        `authz deny User::"eve" view Document::"mine" (no permit)`,
      ])
      expect(JSON.stringify(denies[0])).toContain("reqId")
    } finally {
      setServerLogger(createLogger({ sink: false }))
    }
  })
})

describe("the server functions", () => {
  const status = (run: Promise<void>) =>
    run.then(
      () => 200,
      (error: { status?: number }) => error.status,
    )

  test("authorize throws the denial; can answers false for no principal and a missing resource", async () => {
    expect(await status(authorize(request("ada"), "update", doc("mine")))).toBe(200)
    expect(await status(authorize(request("ada"), "update", doc("locked"), { denyStatus: 404 }))).toBe(404)
    expect(await status(authorize(request(), "update", doc("mine")))).toBe(401)
    expect(await can(request(), "view", doc("mine"))).toBe(false)
    expect(await can(request("ada"), "view", doc("gone"))).toBe(false)
  })

  test("canEach answers in order from one call of the source, and a decision is made once per request", async () => {
    const event = request("ada")
    expect(await canEach(event, "view", [doc("mine"), doc("gone"), doc("locked")])).toEqual([true, false, true])
    expect(batches).toEqual([["mine", "gone", "locked"]])
    const first = await explain(event, "update", doc("locked"))
    expect(await explain(event, "update", doc("locked"))).toBe(first)
    expect(first).toMatchObject({
      decision: "deny",
      determining: [{ id: "doc-locked", effect: "forbid", file: "server/policies/docs.cedar", line: 3 }],
      errors: [],
      principal: { type: "User", id: "ada" },
      entities: 0,
    })
    expect(batches.length).toBe(1)
  })

  test("a missing or wrong context fails the check instead of silencing a forbid", async () => {
    const share = (context?: unknown) => can(request("ada"), "share", doc("mine"), { context } as never)
    expect([await share({ internal: true }), await share({ internal: false })]).toEqual([true, false])
    expect(await share().catch(() => "failed")).toBe("failed")
    expect(await share({ internal: "yes" }).catch(() => "failed")).toBe("failed")
  })

  test("a later field of a GraphQL mutation is not decided on what an earlier one changed", async () => {
    const document = parse("mutation { give edit }")
    const built = buildSchema([
      {
        file: "s.graphql",
        document: parse("type Query { ok: Boolean } type Mutation { give: Boolean edit: Boolean }"),
      },
    ])
    const event: HamurEvent = request("ada")
    const allowed = () => can(event, "update", doc("mine"))
    const give = async () => {
      const before = await allowed()
      documents.mine!.owner = "eve"
      return before
    }
    const result = await execute({
      schema: built.schema!,
      resolvers: {
        fields: new Map([
          ["Mutation.give", give],
          ["Mutation.edit", allowed],
        ]),
        abstract: new Map(),
        scalars: new Map(),
      },
      document,
      operation: document.definitions[0] as never,
      plans: createPlanStore(),
      variables: {},
      context: { event },
    })
    expect({ ...result.data }).toEqual({ give: true, edit: false })
  })

  describe("redact", () => {
    const salary = { id: "x", view: 1, edit: 2 }
    const fields = { view: "view", edit: "update" } as const

    test("keeps an allowed field and drops a denied one, without touching the value", async () => {
      expect(await redact(request("ada"), salary, doc("locked"), fields)).toEqual({ id: "x", view: 1 })
      expect(await redact(request("ada"), salary, doc("mine"), fields)).toEqual(salary)
      expect(salary).toEqual({ id: "x", view: 1, edit: 2 })
    })

    test("drops every guarded field for no principal, a missing resource and a deny", async () => {
      expect(await redact(request(), salary, doc("mine"), fields)).toEqual({ id: "x" })
      expect(await redact(request("ada"), salary, doc("gone"), fields)).toEqual({ id: "x" })
      expect(await redact(request("eve"), salary, doc("mine"), fields)).toEqual({ id: "x" })
    })

    test("one check per distinct action", async () => {
      const event = request("ada")
      await redact(event, { a: 1, b: 2, c: 3 }, doc("mine"), { a: "view", b: "view", c: "update" })
      expect(batches).toEqual([["mine"]])
    })

    test("an output schema that requires the key refuses the redacted value", async () => {
      const required = {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: (value: unknown) =>
            "edit" in (value as object) ? { value } : { issues: [{ message: "edit is required" }] },
        },
      } as StandardSchemaV1<unknown, typeof salary>
      const fn = defineHandler({
        output: required,
        handler: (_: unknown, { event }) => redact(event, salary, doc("locked"), fields) as never,
      })
      await expect(fn(undefined, { event: request("ada") })).rejects.toThrow("edit is required")
    })
  })
})
