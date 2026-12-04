import { afterEach, beforeEach, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { rawRoutes } from "../../../../../tests/utils/route.ts"
import type { Handler } from "../../app/server-function.ts"
import { defineHandler, nameServerFunction } from "../../runtime/function.ts"
import { createAppHandler, type LazyRoute } from "../../runtime/handler.ts"
import { refresh } from "../../runtime/refresh.ts"
import type { EntityRef } from "../../shared/authz.ts"
import { parse, stringify } from "../../shared/serialize.ts"
import { useEvent, type RequestStore } from "../context.ts"
import type { HamurEvent } from "../event.ts"
import { socketHandlers, type PlatformSocket } from "../websocket.ts"
import { defineEntities, getPrincipal, setAuthz } from "./define.ts"
import { requestEntities } from "./entities.ts"

const ME_ID = "0123456789abcdef"
const ACT_ID = "fedcba9876543210"
const user = (id: string): EntityRef => ({ type: "User", id })

let signedIn = "ada"
let resolved = 0
let loads = 0

beforeEach(() => {
  signedIn = "ada"
  resolved = 0
  loads = 0
  setAuthz({
    engine: () => import("./check.ts"),
    entities: async () => ({
      default: defineEntities({
        principal: () => (resolved++, user(signedIn)),
        sources: { User: (ids) => (loads++, ids.map((id) => ({ id, attrs: {} }))) },
      }),
    }),
    policies: async () => ({
      default: {
        policies: [],
        index: {},
        contexts: {},
        entityTypes: new Map([
          ["User", { name: "User", attributes: new Map(), ancestors: new Set<string>(), tags: null, enum: null }],
        ]),
        actions: {},
      },
    }),
  })
})
afterEach(() => setAuthz(undefined))

async function facts(event: HamurEvent): Promise<string> {
  const principal = (await getPrincipal(event))!
  const entities = await requestEntities(event)
  return (await entities.find(principal))!.uid.id
}

const me = defineHandler({ method: "GET", handler: (_: unknown, { event }) => facts(event) })
nameServerFunction(me, { id: ME_ID, label: "users.ts#me", url: `/_hamur/fn/${ME_ID}` })

function app(
  fns: Record<string, Handler<never, unknown>>,
  render: () => unknown,
  route: Partial<LazyRoute> = {},
): ReturnType<typeof createAppHandler> {
  return createAppHandler({
    routes: [{ name: "home", path: "/home", children: [], component: async () => ({ default: "home" }), ...route }],
    adapter: {
      render: async () => {
        await render()
        return { body: "<p>home</p>" }
      },
    } as never,
    rootId: "r",
    server: { logLevel: "silent" },
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    serverFunctions: new Map(
      Object.entries(fns).map(([id, fn]) => [
        id,
        { name: `users.${id}`, label: `users.ts#${id}`, method: fn.method, load: async () => fn },
      ]),
    ),
  })
}

test("a read a mutation primed sees the principal and the entities after the mutation, checks after refresh() included", async () => {
  const act = defineHandler({
    async handler(_: unknown, { event }) {
      await refresh(event, me)
      const before = await facts(event)
      signedIn = "eve"
      return before
    },
  })
  const response = await app({ [ME_ID]: me, [ACT_ID]: act }, () => {}).fetch(
    new Request(`http://localhost/_hamur/fn/${ACT_ID}`, {
      method: "POST",
      body: stringify(undefined),
      headers: { "content-type": "application/json" },
    }),
  )
  const answer = parse(await response.text()) as { value: string; reads: Array<[string, unknown]> }
  expect([answer.value, answer.reads.map(([, value]) => value)]).toEqual(["ada", ["eve"]])
  expect([resolved, loads]).toEqual([2, 2])
})

test("the page a form post renders sees the principal and the entities after the handler", async () => {
  const act = defineHandler({
    async handler(_: unknown, { event }) {
      const before = await facts(event)
      signedIn = "eve"
      return before
    },
  })
  const seen: string[] = []
  const handler = app({ [ACT_ID]: act }, async () => seen.push(await facts(useEvent())))
  const response = await handler.fetch(
    new Request(`http://localhost/home?_fn=${ACT_ID}`, {
      method: "POST",
      body: "a=1",
      headers: { "content-type": "application/x-www-form-urlencoded" },
    }),
  )
  expect(response.status).toBe(200)
  await response.text()
  expect(seen).toEqual(["eve"])
})

test("a blocking = false load shares the request's principal and entities", async () => {
  const seen: string[] = []
  const mod = {
    blocking: false as const,
    load: async ({ event }: { event: HamurEvent }) => {
      seen.push(await facts(event))
      return { done: true }
    },
  }
  const handler = app({}, async () => seen.push(await facts(useEvent())), {
    loader: async () => mod,
    sharedLoader: async () => mod,
    loaderFile: "/srv/app/pages/home.load.ts",
  } as unknown as Partial<LazyRoute>)
  const response = await handler.fetch(
    new Request("http://localhost/home", { headers: { accept: "text/html", "user-agent": "facebookexternalhit/1.1" } }),
  )
  await response.text()
  expect(seen).toEqual(["ada", "ada"])
  expect([resolved, loads]).toEqual([1, 1])
})

test("each frame of a JSON-RPC socket resolves the principal and loads the entities again", async () => {
  const socketRoute = defineHandler({ route: "/rpc", websocket: {}, jsonRpc: { methods: { me } } })
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) } as never,
    rootId: "r",
    server: { logLevel: "silent" },
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    serverRoutes: rawRoutes([
      { name: "rpc", path: "/rpc", websocket: true, handler: async () => ({ default: socketRoute }) },
    ]),
  })
  const sent: unknown[] = []
  const socket = {
    data: (await handler.socketRoute("/rpc", new Request("http://localhost/rpc"), {}, {}))!,
    send: (data: unknown) => void sent.push(JSON.parse(String(data)).result),
    close() {},
  } as unknown as PlatformSocket
  const events = socketHandlers()
  await events.open(socket)
  const frame = JSON.stringify({ jsonrpc: "2.0", method: "me", id: 1 })
  await events.message(socket, frame)
  signedIn = "eve"
  await events.message(socket, frame)
  expect(sent).toEqual(["ada", "eve"])
  expect([resolved, loads]).toEqual([2, 2])
})
