import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { diagnostic } from "hamur/server/internal"
import { customerState, subscriptionRow, type StateInput } from "../../../../tests/utils/polar.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { tablesOf } from "../../test/databases.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import type { Database } from "../../../db/src/types.ts"
import { cachedHandler, calledNoStore, defineCachedFunction } from "../../../hamur/src/server/cache.ts"
import { sharedRequestContext, type RequestStore } from "../../../hamur/src/server/context.ts"
import { createEvent, eventInternals, type HamurEvent } from "../../../hamur/src/server/event.ts"
import { resolveGraphQL, type ResolvedGraphQLConfig } from "../../../hamur/src/config/graphql.ts"
import { createGraphQL } from "../../../hamur/src/server/graphql/http.ts"
import { parse } from "../../../hamur/src/server/graphql/parser.ts"
import { defineResolvers } from "../../../hamur/src/server/graphql/resolvers.ts"
import { buildSchema } from "../../../hamur/src/server/graphql/schema.ts"
import * as subscriptions from "../../../hamur/src/server/graphql/subscribe.ts"
import { validate } from "../../../hamur/src/server/graphql/validate.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { upgradeSocket } from "../../../hamur/src/server/websocket.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import { createAccess, type AccessOptions, type Who } from "./access.ts"
import { claimCheckout, markPaid, recordCheckout } from "./checkouts.ts"
import { storeState } from "./copy.ts"
import { stateOf, type DatedState } from "./state.ts"

const NOW = Date.parse("2027-01-10T10:00:00Z")
const at = (second: number) => new Date(NOW + second * 1000)
const EMPTY = { access: [], subscriptions: [], meters: {}, activating: [] }

let db: Database
let now = NOW
/** Reads of the copy, and the customers Polar was asked for. */
let reads = 0
let asked: string[] = []
/** What Polar says next. */
let polar: () => Promise<DatedState>

const stateWith = (input: StateInput) => stateOf(customerState("u1", input))!
const store = (id: string, input: StateInput, second = -60, server: "sandbox" | "production" = "sandbox") =>
  storeState(db, server, id, { state: stateWith(input), polarId: undefined, asOf: at(second) })
const userOf = (event: HamurEvent) => /user=([\w-]+)/.exec(event.request.headers.get("cookie") ?? "")?.[1]

/** A session is a `user` cookie; the user `seven` has a number for an ID. */
const access = (over: Partial<AccessOptions> = {}) =>
  createAccess({
    store: async (id, state) => (await storeState(db, "sandbox", id, state)).stored,
    server: "sandbox",
    names: {
      products: {
        "pro-monthly": { interval: "month", benefits: ["pro"] },
        "team-monthly": { interval: "month", benefits: ["pro", "team"] },
        handbook: { benefits: ["handbook"] },
      },
      meters: ["api-calls"],
    },
    customerFile: undefined,
    sessionUser: async (event) => {
      const user = userOf(event)
      return user === undefined ? undefined : { id: user === "seven" ? 7 : user }
    },
    database: () =>
      new Proxy(db, {
        get(target, key) {
          if (key === "first") reads++
          const value: unknown = Reflect.get(target, key)
          return typeof value === "function" ? value.bind(target) : value
        },
      }),
    read: (id) => {
      asked.push(id)
      return polar()
    },
    now: () => now,
    ...over,
  })

const visit = (user?: string, path = "/p") =>
  createEvent(new Request(`http://a.test${path}`, user === undefined ? {} : { headers: { cookie: `user=${user}` } }))
const run = <T>(event: HamurEvent, read: () => T): T =>
  sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!.run({ event }, read)

beforeAll(async () => {
  db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  await db.exec(await tablesOf("sqlite"))
})
afterAll(() => db.close())
beforeEach(async () => {
  sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
  mountStorage("cache", memoryDriver())
  await db.run`delete from polar_customers`
  await db.run`delete from polar_checkouts`
  now = NOW
  asked = []
  polar = async () => ({ state: stateWith({ benefits: ["pro"] }), polarId: undefined, asOf: at(0) })
  await store("u1", { benefits: ["pro", "of-another-app"] })
  reads = 0
})

describe("who is asked about", () => {
  test("is the session's user, whose number is made a string, or the ID that is given", async () => {
    await store("7", { benefits: ["handbook"] })
    const { hasAccess } = access()
    expect(await hasAccess(visit("u1"), "pro")).toBe(true)
    expect(await hasAccess(visit("u1"), "handbook")).toBe(false)
    expect(await hasAccess(visit("seven"), "handbook")).toBe(true)
    expect(await hasAccess(visit("u2"), "pro")).toBe(false)
    expect(await hasAccess(visit(), "pro")).toBe(false)
    expect(await hasAccess({ customer: "u1" }, "pro")).toBe(true)
  })

  test("is the user of an access token, for a request that has one", async () => {
    const event = visit()
    Object.assign(event.context, { accessToken: { id: "t" }, user: { id: "u1" } })
    expect(await access().hasAccess(event, "pro")).toBe(true)
  })

  test("is what the file of polar.customer returns", async () => {
    let customer: unknown = { id: "u1", email: "ada@example.com" }
    const { hasAccess } = access({ customerFile: async () => customer })
    expect(await hasAccess(visit("u2"), "pro")).toBe(true)
    customer = null
    expect(await hasAccess(visit("u1"), "pro")).toBe(false)
  })

  test("is never guessed: a value without an ID is an error that does not repeat it", async () => {
    const message = (subject: string, shown: string) =>
      diagnostic(
        { code: "HAMUR_E7201", message: `${subject} must be a non-empty string or an integer (got ${shown})` },
        {},
      )
    const { hasAccess } = access({ customerFile: async () => ({ email: "ada@example.com" }) })
    await expect(hasAccess(visit(), "pro")).rejects.toThrow(message("the id that polar.customer returns", "undefined"))
    await expect(access().hasAccess({ customer: "" }, "pro")).rejects.toThrow(
      message("hasAccess: customer", "an empty string"),
    )
    await expect(access().getBilling("u1" as unknown as Who)).rejects.toThrow(
      "getBilling: the first argument must be the event or { customer: id } (got string)",
    )
  })
})

test("20 questions of one event read the copy and the link once and never ask Polar", async () => {
  const event = visit("u1")
  const { hasAccess, getBilling, opens } = access()
  const answers = await Promise.all(Array.from({ length: 10 }, () => hasAccess(event, "pro")))
  for (let i = 0; i < 9; i++) answers.push(await hasAccess(event, "pro"))
  answers.push((await opens(event, "pro"))!)
  expect(answers).toEqual(Array.from({ length: 20 }, () => true))
  expect((await getBilling(event)).access).toEqual(["pro"])
  expect([reads, asked]).toEqual([2, []])

  await hasAccess(visit("u1"), "pro")
  expect(reads).toBe(4)
})

describe("a connection that stays open", () => {
  const PRO = { benefits: ["pro"] }

  test("reads the copy at each question of a socket, and not what its upgrade read", async () => {
    const request = new Request("http://a.test/ws", {
      headers: { cookie: "user=u1", upgrade: "websocket", connection: "Upgrade" },
    })
    const event = createEvent(request, { upgrade: () => true })
    const { hasAccess, getBilling } = access()
    expect(await hasAccess(event, "pro")).toBe(true)
    await upgradeSocket(event, {}, "same")
    await store("u1", {}, -50)
    expect([await hasAccess(event, "pro"), (await getBilling(event)).access]).toEqual([false, []])
    await store("u1", PRO, -40)
    expect(await hasAccess(event, "pro")).toBe(true)
    await store("u1", {}, -30)
    expect(await run(event, () => hasAccess({ customer: "u1" }, "pro"))).toBe(false)
  })

  test("reads the copy at each event of a GraphQL subscription", async () => {
    const { hasAccess } = access()
    const resolvers = defineResolvers({
      Query: { ok: () => true },
      Subscription: {
        pro: {
          subscribe: async function* () {
            yield {}
            await store("u1", {}, -50)
            yield {}
            await store("u1", PRO, -40)
            yield {}
          },
          resolve: (_parent: unknown, _args: unknown, { event }: { event: HamurEvent }) => hasAccess(event, "pro"),
        },
      },
    })
    const document = parse("type Query { ok: Boolean } type Subscription { pro: Boolean! }")
    const server = createGraphQL({
      config: resolveGraphQL({}, { dev: false, maxBodySize: 1_048_576 }) as ResolvedGraphQLConfig,
      schema: buildSchema([{ file: "schema.graphql", document }]).compact!,
      resolvers: { resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: resolvers }) }] },
      parse,
      validate,
      subscriptions,
      dev: false,
    })
    const request = new Request("http://a.test/api/graphql", {
      method: "POST",
      headers: { cookie: "user=u1", accept: "text/event-stream", "content-type": "application/json" },
      body: JSON.stringify({ query: "subscription { pro }" }),
    })
    const text = await (await server.serve(createEvent(request))).text()
    expect([...text.matchAll(/"pro":(\w+)/g)].map((match) => match[1])).toEqual(["true", "false", "true"])
  })
})

test("one event with two customers does not mix them, and a read that failed is tried again", async () => {
  await store("u2", { benefits: ["handbook"] })
  reads = 0
  const event = visit("u1")
  const { getBilling, hasAccess } = access()
  const both = await run(event, () => Promise.all([getBilling(event), getBilling({ customer: "u2" })]))
  expect(both.map(({ access: open }) => open as string[])).toEqual([["pro"], ["handbook"]])

  let down = true
  const failing = access({
    database: () => {
      if (down) throw new Error("the database is down")
      return db
    },
  })
  const again = visit("u1")
  await expect(failing.hasAccess(again, "pro")).rejects.toThrow("the database is down")
  down = false
  expect(await failing.hasAccess(again, "pro")).toBe(true)
  expect(await hasAccess(event, "pro")).toBe(true)
})

test("a name the config does not list is an error with the ones it does", async () => {
  await expect(access().hasAccess(visit("u1"), "por")).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E7212",
        message: 'hasAccess: "por" is not in the benefits of polar.products (pro, team, handbook)',
      },
      {},
    ),
  )
  await expect(access().hasAccess({ customer: "u1" }, "of-another-app")).rejects.toThrow("HAMUR_E7212")
  await expect(access().opens(visit("u1"), "por")).rejects.toThrow('requireAccess: "por" is not in the benefits')
  expect(reads).toBe(0)
})

test("a state of the sandbox opens nothing in production", async () => {
  const { hasAccess, getBilling } = access({ server: "production" })
  expect(await hasAccess(visit("u1"), "pro")).toBe(false)
  expect(await getBilling({ customer: "u1" })).toEqual(EMPTY)
  await store("u1", { benefits: ["handbook"] }, -60, "production")
  expect((await getBilling(visit("u1"))).access as string[]).toEqual(["handbook"])
})

test("the billing of a customer holds what the config lists, and is empty without a customer", async () => {
  const meter = { id: "m1", consumed_units: 12.5, credited_units: 100, balance: 87.5 }
  await store(
    "u1",
    {
      benefits: ["team", "pro", "of-another-app"],
      subscriptions: [
        subscriptionRow(),
        subscriptionRow({
          id: "sub-2",
          external_product_id: "of-another-app",
          cancel_at_period_end: true,
          ends_at: "2027-01-31T10:00:00Z",
        }),
        subscriptionRow({
          id: "sub-3",
          status: "trialing",
          trial_end: "2027-01-14T10:00:00Z",
          amount: 5000,
          currency: "eur",
        }),
      ],
      meters: [
        { ...meter, external_meter_id: "api-calls" },
        { ...meter, external_meter_id: "of-another-app" },
      ],
    },
    -30,
  )
  const active = {
    quantity: null,
    id: "sub-1",
    product: "pro-monthly",
    status: "active",
    amount: 1000,
    currency: "usd",
    interval: "month",
    intervalCount: 1,
    renewsAt: "2027-01-31T10:00:00.000Z",
    endsAt: null,
    trialEndsAt: null,
  }
  const { getBilling } = access()
  expect((await getBilling(visit("u1"))) as unknown).toEqual({
    access: ["pro", "team"],
    subscriptions: [
      active,
      {
        ...active,
        id: "sub-2",
        product: null,
        intervalCount: null,
        renewsAt: null,
        endsAt: "2027-01-31T10:00:00.000Z",
      },
      {
        ...active,
        id: "sub-3",
        status: "trialing",
        amount: 5000,
        currency: "eur",
        trialEndsAt: "2027-01-14T10:00:00.000Z",
      },
    ],
    meters: { "api-calls": { used: 12.5, included: 100, balance: 87.5 } },
    activating: [],
  })
  expect(await getBilling(visit())).toEqual(EMPTY)
  expect(await getBilling(visit("u2"))).toEqual(EMPTY)
})

test("getBilling names what is paid and not granted yet, for an hour and for its own customer and server", async () => {
  const buy = async (customer: string, product: string, server: "sandbox" | "production" = "sandbox") => {
    const key = { server, customer, product }
    await claimCheckout(db, key, undefined, { to: "/account", back: "/pricing", until: at(0) })
    const id = `${server}-${customer}-${product}`
    await recordCheckout(db, key, at(0), { id, url: `https://polar.test/${id}`, expiresAt: at(60) })
    await markPaid(db, server, id, at(0))
  }
  await buy("u1", "pro-monthly")
  await buy("u1", "team-monthly")
  await buy("u1", "gone")
  await buy("u1", "handbook", "production")
  await buy("u2", "handbook")
  const activating = async (user: string): Promise<string[]> => (await access().getBilling(visit(user))).activating
  expect([await activating("u1"), await activating("u2")]).toEqual([["team-monthly"], ["handbook"]])
  now += 3_599_000
  expect(await activating("u2")).toEqual(["handbook"])
  now += 2_000
  expect(await activating("u2")).toEqual([])
})

describe("refreshBilling", () => {
  test("stores what Polar says, and the event that asked sees it from then on", async () => {
    polar = async () => ({ state: stateWith({ benefits: ["handbook"] }), polarId: undefined, asOf: at(0) })
    const event = visit("u1")
    const { hasAccess, refreshBilling } = access()
    expect(await hasAccess(event, "pro")).toBe(true)
    expect((await refreshBilling(event)).access as string[]).toEqual(["handbook"])
    expect([await hasAccess(event, "pro"), await hasAccess(visit("u1"), "handbook")]).toEqual([false, true])
    expect(asked).toEqual(["u1"])
  })

  test("asks Polar once in 5 seconds for one customer, and answers from the copy between", async () => {
    // What Polar answers is older than the 5 seconds, so only this instance's memory keeps it to one read.
    polar = async () => ({ state: stateWith({ benefits: ["pro"] }), polarId: undefined, asOf: new Date(now - 10_000) })
    const { refreshBilling } = access()
    await Promise.all([refreshBilling(visit("u1")), refreshBilling(visit("u1")), refreshBilling({ customer: "u1" })])
    now += 4_999
    expect((await refreshBilling(visit("u1"))).access).toEqual(["pro"])
    expect(asked).toEqual(["u1"])
    await refreshBilling(visit("u2"))
    expect(asked).toEqual(["u1", "u2"])
    now += 1
    await refreshBilling(visit("u1"))
    expect(asked).toEqual(["u1", "u2", "u1"])
  })

  test("asks nothing when another instance has just stored a state", async () => {
    await store("u1", { benefits: ["pro"] }, -2)
    expect((await access().refreshBilling(visit("u1"))).access).toEqual(["pro"])
    expect(asked).toEqual([])
  })

  test("answers with the later state when a webhook overtakes it", async () => {
    polar = async () => {
      await store("u1", { benefits: ["handbook"] }, 3)
      return { state: stateWith({ benefits: ["pro"] }), polarId: undefined, asOf: at(1) }
    }
    expect((await access().refreshBilling(visit("u1"))).access as string[]).toEqual(["handbook"])
  })

  test("throws when Polar cannot say, and leaves the copy", async () => {
    polar = async () => {
      throw new Error("Polar is down")
    }
    const { refreshBilling, hasAccess } = access()
    await expect(refreshBilling(visit("u1"))).rejects.toThrow("Polar is down")
    expect(await hasAccess(visit("u1"), "pro")).toBe(true)
    expect(await access().refreshBilling(visit())).toEqual(EMPTY)
  })
})

describe("an answer that a cache would keep", () => {
  const VISITORS = ["u1", undefined, "u2", "u1"]
  const EXPECTED = [true, false, false, true]

  test("a cached handler gives each customer their own answer and keeps none", async () => {
    const { hasAccess } = access()
    const page = cachedHandler(async (event) => String(await hasAccess(event, "pro")), { maxAge: 60 })
    const answers: string[] = []
    for (const user of VISITORS) {
      const event = visit(user)
      answers.push(await (await run(event, () => runHandler(page, event))).text())
      expect(event.response.headers.get("cache-control")).toBe("private, no-store")
    }
    expect(answers).toEqual(EXPECTED.map(String))
  })

  test("a cached function that asks for a given customer is not kept", async () => {
    const { hasAccess } = access()
    const open = defineCachedFunction(() => hasAccess({ customer: "u1" }, "pro"), { maxAge: 60, getKey: () => "open" })
    expect(await run(visit(), () => open())).toBe(true)
    await store("u1", {}, -10)
    expect(await run(visit(), () => open())).toBe(false)
  })

  test("a question marks the answer private, whoever asks", async () => {
    for (const user of VISITORS) {
      const event = visit(user)
      await access().getBilling(event)
      expect(calledNoStore(event)).toBe(true)
    }
  })

  test("a question after the answer has begun opens nothing and is logged once for its path", async () => {
    const lines: string[] = []
    const event = visit("u1", "/slow")
    Object.assign(eventInternals(event).answer, { answered: true, storable: () => true })
    Object.defineProperty(event, "log", { value: { child: () => ({ warn: (line: string) => lines.push(line) }) } })
    const { hasAccess } = access()
    expect([await hasAccess(event, "pro"), await hasAccess(event, "pro")]).toEqual([false, false])
    expect(lines).toEqual([
      "polar: /slow asked what a customer has after its cached answer had begun, so it was answered as for a visitor without one; take the cache off the route, or ask before the page streams",
    ])
  })
})
