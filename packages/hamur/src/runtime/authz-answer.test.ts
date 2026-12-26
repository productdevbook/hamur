import { afterEach, beforeEach, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { can, PRINCIPAL_HEADER } from "../app/authz.ts"
import { createError } from "../app/error.ts"
import type { Handler } from "../app/server-function.ts"
import { parsePolicies } from "../authz/parse.ts"
import { parseSchema } from "../authz/schema.ts"
import { resolveSchema } from "../authz/validate.ts"
import { defineEntities, setAuthz } from "../server/authz/define.ts"
import { exposeDecisions, withPrincipal } from "../server/authz/expose.ts"
import { deleteCookie, getCookie, getSignedCookie, setCookie } from "../server/cookie.ts"
import { useEvent, type RequestStore } from "../server/context.ts"
import { createEvent, type HamurEvent } from "../server/event.ts"
import { payloadId } from "../shared/app-id.ts"
import { markPrerender } from "../shared/prerender.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { defineHandler } from "./function.ts"
import { createAppHandler, type AppHandlerOptions } from "./handler.ts"

const { schema } = resolveSchema([
  parseSchema(
    `entity User;
entity Document { locked: Bool };
action view, update appliesTo { principal: [User], resource: [Document] };`,
    "schema.cedarschema",
  ),
])
const policies = parsePolicies("permit (principal, action, resource) unless { resource.locked };", "docs.cedar")
const doc = (id: string) => ({ type: "Document", id })
const SECRET = "a secret of at least 32 characters"
const broken = (): never => {
  throw new Error("the database is down")
}
let locked: boolean
let resolved: number
let resolving: ((event: HamurEvent) => unknown) | undefined

beforeEach(() => {
  locked = false
  resolved = 0
  resolving = undefined
  const actions = ["view", "update"]
  const contextOf = (action: string) =>
    [...schema.actions.values()].find((found) => found.id === action)!.appliesTo!.context as never
  setAuthz({
    engine: () => import("../server/authz/check.ts"),
    entities: async () => ({
      default: defineEntities({
        async principal(event) {
          resolved++
          await resolving?.(event)
          const { context, request } = event
          const id =
            "user" in context
              ? context.user
              : ((await getSignedCookie(event, "user", SECRET)) ?? request.headers.get("x-user"))
          return typeof id === "string" && id ? { type: "User", id } : null
        },
        sources: { Document: (ids) => ids.map((id) => ({ id, attrs: { locked } })) },
      }),
    }),
    policies: async () => ({
      default: {
        policies: [{ id: "open", source: "docs.cedar:1", policy: policies[0]! }],
        index: Object.fromEntries(actions.map((action) => [`${action}|User|Document`, [0]])),
        contexts: Object.fromEntries(actions.map((action) => [action, contextOf(action)])),
        actions: Object.fromEntries(actions.map((id) => [id, { type: "Action", id, groups: [] }])),
        entityTypes: schema.entityTypes,
      },
    }),
  })
})
afterEach(() => setAuthz(undefined))

const ID = "0123456789abcdef"

function app(more: Partial<AppHandlerOptions>) {
  return createAppHandler({
    routes: [{ name: "home", path: "/home", children: [], component: async () => ({ default: "home" }) }],
    adapter: { render: async () => ({ body: "<p>home</p>" }) } as never,
    rootId: "r",
    server: { logLevel: "silent" },
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    ...more,
  })
}

async function call(fn: Handler<any, any>, headers: Record<string, string> = {}): Promise<Response> {
  const post = fn.method === "POST"
  return app({
    serverFunctions: new Map([[ID, { name: "doc", label: "docs.ts#doc", method: fn.method, load: async () => fn }]]),
  }).fetch(
    new Request(`http://localhost/_hamur/fn/${ID}`, {
      method: fn.method,
      headers: { "x-user": "ada", ...(post ? { "content-type": "application/json" } : {}), ...headers },
      ...(post ? { body: stringify(undefined) } : {}),
    }),
  )
}

const expose = (event: HamurEvent) => exposeDecisions(event, ["view", "update"], [doc("42")])
const decisions = { principal: 'User::"ada"', decisions: { 'Document::"42"': { view: 1, update: 1 } } }

test("a value answer carries the decisions beside its value, and no cache keeps it", async () => {
  const fn = defineHandler({
    method: "GET",
    async handler(_input, { event }) {
      event.response.headers.set("cache-control", "public, max-age=60")
      await expose(event)
      return "x"
    },
  })
  const response = await call(fn)
  expect(parse(await response.text())).toEqual({ value: "x", decisions })
  expect(response.headers.get("cache-control")).toBe("private, no-store")
  expect(parse(await (await call(defineHandler({ method: "GET", handler: () => "x" }))).text())).toEqual({ value: "x" })
})

test("a Response, a stream, a file and a route carry none", async () => {
  const results = [
    () => new Response("plain"),
    () => new Blob(["plain"]),
    () =>
      (async function* () {
        yield "plain"
      })(),
  ]
  for (const result of results) {
    const fn = defineHandler({
      method: "GET",
      async handler(_input, { event }) {
        await expose(event)
        return result() as unknown
      },
    })
    expect(await (await call(fn)).text()).not.toContain("ada")
  }
  const route = defineHandler({
    route: "/api/doc",
    method: "GET",
    async handler(_input, { event }) {
      await expose(event)
      return { plain: true }
    },
  })
  const { fetch } = app({
    serverRoutes: [
      {
        name: "doc",
        path: "/api/doc",
        method: "GET",
        fn: { id: ID, name: "doc", file: "server/docs.ts", export: "doc", raw: false },
        handler: async () => ({ default: route }) as never,
      },
    ],
  })
  const answer = await fetch(new Request("http://localhost/api/doc", { headers: { "x-user": "ada" } }))
  expect(await answer.json()).toEqual({ plain: true })
})

test("a mutation exposes what holds after its writes", async () => {
  const fn = defineHandler({
    authorize: { action: "update", resource: () => doc("42") },
    async handler(_input, { event }) {
      locked = true
      await expose(event)
      return 1
    },
  })
  expect(parse(await (await call(fn)).text())).toEqual({
    value: 1,
    decisions: { principal: 'User::"ada"', decisions: { 'Document::"42"': { view: 0, update: 0 } } },
  })
})

test("decisions exposed before a logout are not sent", async () => {
  const fn = defineHandler({
    async handler(_input, { event }) {
      await expose(event)
      event.context.user = null
      return 1
    },
  })
  expect(parse(await (await call(fn)).text())).toEqual({ value: 1 })
})

test("an answer that sets a cookie names who the next request acts as", async () => {
  const login = defineHandler({
    handler(_input, { event }) {
      setCookie(event, "user", "eve", { signed: SECRET })
      return 1
    },
  })
  const answer = await call(login, { "x-user": "" })
  expect(answer.headers.get(PRINCIPAL_HEADER)).toBe(encodeURIComponent('User::"eve"'))
  const cookie = answer.headers.getSetCookie()[0]!.split(";")[0]!
  const keep = defineHandler({
    handler(_input, { event }) {
      setCookie(event, "theme", "dark")
      return 1
    },
  })
  expect((await call(keep, { cookie, "x-user": "" })).headers.get(PRINCIPAL_HEADER)).toBe(
    encodeURIComponent('User::"eve"'),
  )
  const logout = defineHandler({
    handler(_input, { event }) {
      deleteCookie(event, "user")
      return 1
    },
  })
  expect((await call(logout, { cookie, "x-user": "" })).headers.get(PRINCIPAL_HEADER)).toBe("")
})

test("an answer that sets no cookie does not run the principal resolver", async () => {
  const refused = defineHandler({
    handler() {
      throw createError({ status: 429 })
    },
  })
  for (const fn of [refused, defineHandler({ handler: () => 1 })])
    expect((await call(fn, { cookie: "s=1" })).headers.has(PRINCIPAL_HEADER)).toBe(false)
  expect(resolved).toBe(0)
})

test("a resolver that throws or is slow names no one, and the decisions of the answer are dropped when it throws", async () => {
  for (const next of [broken, () => new Promise(() => {})]) {
    resolving = undefined
    const fn = defineHandler({
      async handler(_input, { event }) {
        if (next === broken) await expose(event)
        setCookie(event, "theme", "dark")
        resolving = next
        return 1
      },
    })
    const answer = await call(fn)
    expect(answer.status).toBe(200)
    expect(answer.headers.get(PRINCIPAL_HEADER)).toBe("")
    expect(parse(await answer.text())).toEqual({ value: 1 })
  }
})

test("a cookie the resolver sets for the next request reaches the browser", async () => {
  const fn = defineHandler({
    handler(_input, { event }) {
      setCookie(event, "token", "one")
      setCookie(event, "theme", "dark")
      resolving = (next) => {
        expect(getCookie(next, "token")).toBe("one")
        setCookie(next, "token", "two")
        setCookie(next, "seen", "yes", { signed: SECRET })
      }
      return 1
    },
  })
  const answer = await call(fn)
  expect(answer.headers.get(PRINCIPAL_HEADER)).toBe(encodeURIComponent('User::"ada"'))
  const pairs = answer.headers.getSetCookie().map((line) => line.split(";")[0]!)
  expect(pairs).toHaveLength(3)
  expect(pairs).toEqual(expect.arrayContaining(["theme=dark", "token=two", expect.stringMatching(/^seen=yes/)]))
})

test("a resolver for the next request catches what a server function it calls threw, and no hook hears of it", async () => {
  const expired = new Error("expired")
  const lookup = defineHandler({
    handler: (_: null) => {
      throw expired
    },
  })
  const fn = defineHandler({
    method: "POST",
    handler(_input, { event }) {
      setCookie(event, "theme", "dark")
      return 1
    },
  })
  const caught: unknown[] = []
  resolving = (next) => lookup(null, { event: next }).catch((error: unknown) => void caught.push(error))
  const handler = app({
    serverFunctions: new Map([[ID, { name: "doc", label: "docs.ts#doc", method: "POST", load: async () => fn }]]),
  })
  const heard: unknown[] = []
  handler.hooks.hook("function:error", (error) => void heard.push(error))
  const answer = await handler.fetch(
    new Request(`http://localhost/_hamur/fn/${ID}`, {
      method: "POST",
      headers: { "x-user": "ada", "content-type": "application/json" },
      body: stringify(undefined),
    }),
  )
  expect(answer.headers.get(PRINCIPAL_HEADER)).toBe(encodeURIComponent('User::"ada"'))
  expect(caught).toHaveLength(1)
  expect(caught[0]).toBe(expired)
  expect(heard).toEqual([])
})

test("an answer that names no principal comes back as it is, with no promise around it", async () => {
  const event = createEvent(new Request("http://localhost/", { method: "POST" }))
  const plain = new Response("ok")
  expect(withPrincipal(event, plain)).toBe(plain)
  const signedIn = new Response("ok", { headers: { "set-cookie": "s=1" } })
  expect(withPrincipal(event, signedIn)).toBeInstanceOf(Promise)
  setAuthz(undefined)
  expect(withPrincipal(event, signedIn)).toBe(signedIn)
})

test("more than 1000 decisions per answer throw", async () => {
  const event = createEvent(new Request("http://localhost/", { headers: { "x-user": "ada" } }))
  const docs = (count: number, from = 0) => Array.from({ length: count }, (_, at) => doc(String(from + at)))
  await exposeDecisions(event, ["view"], docs(1000))
  await exposeDecisions(event, ["view"], docs(1000))
  await expect(exposeDecisions(event, ["view"], docs(500, 1000))).rejects.toMatchObject({
    status: 500,
    message:
      "exposeDecisions: an answer carries at most 1000 decisions (got 1500); expose fewer actions or page the list",
  })
})

test("a page's payload carries the decisions its render read, and a prerendered page none", async () => {
  const rendered: boolean[] = []
  const { fetch } = app({
    adapter: {
      async render() {
        rendered.push(can("view", doc("42")))
        await expose(useEvent())
        rendered.push(can("update", doc("42")))
        return { body: "<p>home</p>" }
      },
    } as never,
  })
  const page = () => new Request("http://localhost/home", { headers: { accept: "text/html", "x-user": "ada" } })
  const payloadOf = async (response: Response) => {
    const script = new RegExp(`<script[^>]* id="${payloadId()}"[^>]*>(.*?)</script>`)
    return parse((await response.text()).match(script)![1]!) as { modules?: unknown }
  }
  const response = await fetch(page())
  expect(response.headers.get("cache-control")).toBe("private, no-store")
  expect((await payloadOf(response)).modules).toEqual({
    authz: { principal: 'User::"ada"', decisions: { 'Document::"42"': { update: 1 } } },
  })
  expect(rendered).toEqual([false, true])
  expect((await payloadOf(await fetch(markPrerender(page())))).modules).toBeUndefined()
})
