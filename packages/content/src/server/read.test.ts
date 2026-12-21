import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { cachedHandler, calledNoStore, defineCachedFunction } from "../../../hamur/src/server/cache.ts"
import { sharedRequestContext, type RequestStore } from "../../../hamur/src/server/context.ts"
import { createEvent, eventInternals, type HamurEvent } from "../../../hamur/src/server/event.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import { markPrerender } from "../../../hamur/src/shared/prerender.ts"
import { grantFor, setClosedRead } from "../runtime/grant.ts"
import { answerQuery, queryStore } from "../runtime/query.ts"
import { setDbStore, setServerStore } from "../runtime/server-store.ts"
import { createStore } from "../runtime/store.ts"
import { contentItem, contentList } from "./graphql.ts"
import { canReadCollection, createClosedRead, eventFor } from "./read.ts"
import { answerRest } from "./rest.ts"

const entries = (collection: string) => [
  { collection, id: "a", stem: "a", extension: "md", path: `/${collection}/a`, title: "Secret plans" },
]
const of = (collection: string, read?: string) => ({
  type: "data" as const,
  expose: true,
  ...(read === undefined ? {} : { read: read as never }),
  load: async () => ({ default: entries(collection) as never }),
})
const store = createStore({
  news: of("news"),
  open: of("open", "everyone"),
  guides: of("guides", "signedIn"),
  board: of("board", "policy"),
  odd: of("odd", "members"),
})

let sessions: HamurEvent[] = []
const userOf = (event: HamurEvent) => /user=(\w+)/.exec(event.request.headers.get("cookie") ?? "")?.[1]

/** A session is a `user` cookie; the policies let ada view every collection. */
const install = (over: Partial<Parameters<typeof createClosedRead>[0]> = {}) =>
  setClosedRead(
    createClosedRead({
      sessionUser: async (event) => {
        sessions.push(event)
        return userOf(event)
      },
      mayView: () => async (event) => userOf(event) === "ada",
      ...over,
    }),
  )

beforeEach(() => {
  sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
  mountStorage("cache", memoryDriver())
  setServerStore(store)
  sessions = []
  install()
})
afterEach(() => {
  setClosedRead(undefined as never)
  setServerStore(undefined as never)
  setDbStore(undefined as never)
})

const visit = (user?: string, path = "/p") =>
  createEvent(new Request(`http://a.test${path}`, user === undefined ? {} : { headers: { cookie: `user=${user}` } }))
const run = <T>(event: HamurEvent, read: () => T): T =>
  sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!.run({ event }, read)

type Ids = Array<{ id: string }>
const idsOf = (found: unknown) => (found as Ids).map(({ id }) => id)

/** What each way to ask for a collection gives the reader of `event`: a handler's query, the door, REST and GraphQL. */
const outlets = async (name: string, event: () => HamurEvent) => {
  const item = (await contentItem(store, name, "id", "a", event())) as { id: string } | null
  return [
    idsOf(await queryStore(store, name, {}, event())),
    idsOf(await answerQuery(store, { collection: name, query: {} }, undefined, event())),
    idsOf(await answerRest(store, name, {}, event())),
    idsOf(await contentList(store, name, {}, event())),
    item ? [item.id] : [],
  ]
}
const ALL = Array.from({ length: 5 }, () => ["a"])
const NONE = Array.from({ length: 5 }, () => [])

describe("each reader gets the entries their right gives, on every outlet", () => {
  test.each<[string, string | undefined, string[][]]>([
    ["news", undefined, ALL],
    ["open", undefined, ALL],
    ["guides", undefined, NONE],
    ["guides", "bob", ALL],
    ["board", undefined, NONE],
    ["board", "bob", NONE],
    ["board", "ada", ALL],
    ["odd", undefined, NONE],
    ["odd", "ada", NONE],
  ])("%s for %s", async (name, user, expected) => {
    expect(await outlets(name, () => visit(user))).toEqual(expected)
    expect(await canReadCollection(visit(user), name)).toBe(expected === ALL)
  })

  test("a count is 0, and a query of a field tells a refused reader nothing of the fields", async () => {
    expect(await queryStore(store, "guides", { count: true }, visit())).toBe(0)
    const where = [{ join: "AND", field: "nope", operator: "=", value: 1 }]
    expect(await queryStore(store, "guides", { where }, visit())).toEqual([])
    await expect(queryStore(store, "guides", { limit: -1 }, visit())).rejects.toThrow(
      "limit must be a non-negative integer",
    )
  })

  test("a collection that everyone reads asks for no session and leaves no cache", async () => {
    const event = visit("ada")
    await outlets("news", () => event)
    expect([sessions, calledNoStore(event)]).toEqual([[], false])
    await queryStore(store, "guides", {}, event)
    expect([sessions.length, calledNoStore(event)]).toEqual([1, true])
  })

  test("a name no collection has is refused", async () => {
    expect(await canReadCollection(visit("ada"), "gone")).toBe(false)
    expect(await canReadCollection(visit("ada"), "constructor")).toBe(false)
  })
})

describe("a preview link", () => {
  /** `?<collection>=<id>` stands for a link that opens the entry. */
  const link = (user: string | undefined, query: string) => visit(user, `/p?${query}`)
  beforeEach(() =>
    install({ previewed: () => (event, collection) => event.url.searchParams.get(collection) ?? undefined }),
  )

  test.each<[string, string | undefined, string, string[][]]>([
    ["guides", undefined, "guides=a", ALL],
    ["guides", undefined, "guides=b", NONE],
    ["guides", undefined, "board=a", NONE],
    ["board", "bob", "board=a", ALL],
    ["board", "bob", "board=b", NONE],
    ["board", "ada", "board=b", ALL],
    ["odd", "ada", "odd=a", NONE],
  ])("opens %s for %s with %s by its one entry alone", async (name, user, query, expected) => {
    expect(await outlets(name, () => link(user, query))).toEqual(expected)
  })

  test("is no right to read the collection, comes before the 401, and leaves the caches", async () => {
    const event = link(undefined, "guides=a")
    expect(await canReadCollection(event, "guides")).toBe(false)
    expect(calledNoStore(event)).toBe(true)
    const ask = { collection: "guides", query: {}, signIn: true }
    expect(idsOf(await answerQuery(store, ask, undefined, link(undefined, "guides=a")))).toEqual(["a"])
    await expect(answerQuery(store, ask, undefined, link(undefined, "board=a"))).rejects.toMatchObject({ status: 401 })
  })

  test("the database is asked for that entry", async () => {
    const asked: unknown[] = []
    setDbStore({
      query: async (grant) => {
        asked.push({ ...grant })
        return entries("events") as never
      },
      merge: async (_, files) => [...files],
      collection: async () => ({ type: "data", read: "signedIn" }),
    })
    await queryStore(store, "events", {}, link(undefined, "events=a"))
    await queryStore(store, "events", {}, link(undefined, "events=b"))
    await queryStore(store, "events", {}, link("bob", "events=b"))
    expect(asked).toMatchObject([{ collection: "events", only: "a" }, { only: "b" }, { collection: "events" }])
    expect(asked[2]).not.toHaveProperty("only", "b")
    expect(await queryStore(store, "events", {}, visit())).toEqual([])
    expect(asked).toHaveLength(3)
  })
})

test("without @hamur/auth, without the CMS, and before the server has started, a closed collection is closed", async () => {
  install({ sessionUser: undefined, mayView: () => undefined })
  expect(await outlets("guides", () => visit("ada"))).toEqual(NONE)
  expect(await outlets("board", () => visit("ada"))).toEqual(NONE)
  setClosedRead(undefined as never)
  expect(await outlets("guides", () => visit("ada"))).toEqual(NONE)
})

test("a session or a policy check that fails is thrown, never answered as an open collection", async () => {
  install({
    sessionUser: () => Promise.reject(new Error("the session store is down")),
    mayView: () => () => Promise.reject(new Error("the policies are down")),
  })
  await expect(queryStore(store, "guides", {}, visit("ada"))).rejects.toThrow("the session store is down")
  await expect(queryStore(store, "board", {}, visit("ada"))).rejects.toThrow("the policies are down")
})

test("a request with an access token reads as the token's user, not as the session beside it", async () => {
  const withToken = (user: unknown) => {
    const event = visit("ada")
    Object.assign(event.context, { accessToken: { scopes: [] }, user })
    return event
  }
  expect(await outlets("guides", () => withToken({ id: "ada" }))).toEqual(ALL)
  expect(await outlets("guides", () => withToken(undefined))).toEqual(NONE)
  expect(sessions).toEqual([])
})

test("signIn answers 401 to a reader who is signed out, for any query alike, and no entries to one who may not read", async () => {
  const ask = (user: string | undefined, name: string, query: object = {}) =>
    answerQuery(store, { collection: name, query, signIn: true }, undefined, visit(user))
  const refused = { status: 401, message: "Unauthorized" }
  for (const id of ["a", "none"]) {
    const where = [{ join: "AND", field: "id", operator: "=", value: id }]
    await expect(ask(undefined, "guides", { where })).rejects.toMatchObject(refused)
  }
  await expect(ask(undefined, "board")).rejects.toMatchObject(refused)
  expect(await ask("bob", "board")).toEqual([])
  expect(idsOf(await ask("bob", "guides"))).toEqual(["a"])
  expect(idsOf(await ask(undefined, "news"))).toEqual(["a"])
  await expect(
    answerQuery(store, { collection: "guides", query: {}, signIn: "yes" }, undefined, visit("ada")),
  ).rejects.toThrow('signIn must be a boolean (got "yes")')
})

test("a read with no request running throws; asApp reads whoever asks", async () => {
  await expect(queryStore(store, "guides", {})).rejects.toThrow(
    'queryCollection("guides"): its read is "signedIn" and no request is running, so nobody is asking; a task reads it with queryCollection(undefined, "guides", { asApp: true })',
  )
  expect(idsOf(await queryStore(store, "guides", {}, undefined, { asApp: true }))).toEqual(["a"])
  expect(idsOf(await queryStore(store, "odd", {}, visit(), { asApp: true }))).toEqual(["a"])
  expect(sessions).toEqual([])
})

test("what is made for every visitor has no grant of a closed collection, whoever makes it", async () => {
  expect(await grantFor(visit("ada"), "guides", { read: "signedIn" }, { as: "anyone" })).toBe("refused")
  expect(await grantFor(undefined, "news", {}, { as: "anyone" })).toMatchObject({ collection: "news" })
})

test("a query without an event asks for the request in context", async () => {
  expect(idsOf(await run(visit("bob"), () => queryStore(store, "guides", {})))).toEqual(["a"])
  expect(await run(visit(), () => queryStore(store, "guides", {}))).toEqual([])
})

test("a collection made at run time follows the read its store gives", async () => {
  setDbStore({
    query: async () => entries("events") as never,
    merge: async (_, files) => [...files],
    collection: async (name) => (name === "events" ? { type: "data", read: "signedIn" } : undefined),
  })
  expect(await queryStore(store, "events", {}, visit())).toEqual([])
  expect(idsOf(await queryStore(store, "events", {}, visit("bob")))).toEqual(["a"])
  expect([await canReadCollection(visit(), "events"), await canReadCollection(visit("bob"), "events")]).toEqual([
    false,
    true,
  ])
})

test("a query without an event finds a collection made at run time by the request in context", async () => {
  const bob = visit("bob")
  expect(await run(bob, async () => eventFor(undefined, "events"))).toBe(bob)
  expect(await run(visit(), async () => eventFor(bob, "events"))).toBe(bob)
  expect(await run(bob, async () => eventFor(undefined, "guides"))).toBeUndefined()
  expect(eventFor(undefined, "events")).toBeUndefined()
})

describe("an answer that a cache would keep", () => {
  const READERS = ["ada", undefined, "bob", undefined]

  test("a cached page gives each reader their own answer and keeps none", async () => {
    const page = cachedHandler(async (event) => idsOf(await queryStore(store, "guides", {}, event)).join(), {
      maxAge: 60,
    })
    const answers: string[] = []
    for (const user of READERS) {
      const event = visit(user)
      answers.push(await (await run(event, () => runHandler(page, event))).text())
      expect(event.response.headers.get("cache-control")).toBe("private, no-store")
    }
    expect(answers).toEqual(["a", "", "a", ""])
  })

  test("a cached function gives each reader their own answer and keeps none", async () => {
    const titles = defineCachedFunction(async () => idsOf(await queryStore(store, "guides", {})), {
      maxAge: 60,
      getKey: () => "titles",
    })
    const answers: string[][] = []
    for (const user of READERS) answers.push(await run(visit(user), () => titles()))
    expect(answers).toEqual([["a"], [], ["a"], []])
  })

  test("a read after the answer has begun gets no entries and is logged once for its path", async () => {
    const lines: string[] = []
    const late = (path: string) => {
      const event = visit("ada", path)
      Object.assign(eventInternals(event).answer, { answered: true, storable: () => true })
      Object.defineProperty(event, "log", { value: { child: () => ({ warn: (line: string) => lines.push(line) }) } })
      return event
    }
    expect(await queryStore(store, "guides", {}, late("/slow"))).toEqual([])
    expect(await queryStore(store, "guides", {}, late("/slow"))).toEqual([])
    expect(await queryStore(store, "guides", {}, late("/other"))).toEqual([])
    expect(sessions).toEqual([])
    const line = (path: string) =>
      `content: ${path} read collection "guides" after its cached answer had begun, so it read no entries; take the cache off the route, or read the collection before the page streams`
    expect(lines).toEqual([line("/slow"), line("/other")])
  })

  test("a prerendered page cannot read a closed collection", async () => {
    const page = createEvent(markPrerender(new Request("http://a.test/guides/a")))
    await expect(queryStore(store, "guides", {}, page)).rejects.toThrow(
      '/guides/a was prerendered and read collection "guides", which has read "signedIn"; a prerendered file is for everyone; remove prerender from its route rule, or add the path to prerender.ignore when a crawled link led to it',
    )
    expect(idsOf(await queryStore(store, "news", {}, page))).toEqual(["a"])
  })
})
