import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import type { Database } from "../../db/src/types.ts"
import { createLogger, type LogRecord } from "../../hamur/src/log/logger.ts"
import { createEvent, type HamurEvent } from "../../hamur/src/server/event.ts"
import { createFake } from "../src/fake/fake.ts"
import { createAccess } from "../src/server/access.ts"
import { createCheckout } from "../src/server/checkout.ts"
import { readCopy } from "../src/server/copy.ts"
import { createClaim } from "../src/server/claim.ts"
import { createDeletions } from "../src/server/deletions.ts"
import { createEvents } from "../src/server/events.ts"
import { createLicenses } from "../src/server/licenses.ts"
import { createDownloads } from "../src/server/downloads.ts"
import { createHistory } from "../src/server/history.ts"
import { createGuestLimit, createFileLimit } from "../src/server/guests.ts"
import type { HeardWebhook } from "../src/server/heard.ts"
import { createRefundOrder } from "../src/server/refund-order.ts"
import { createOrders } from "../src/server/orders.ts"
import { createPlans } from "../src/server/plans.ts"
import { createPortal } from "../src/server/portal.ts"
import { createProducts } from "../src/server/products.ts"
import { readState } from "../src/server/read-state.ts"
import {
  callPolar,
  unavailable,
  type PolarAccess,
  type PolarAnswer,
  type PolarMethod,
  type PolarRequestOptions,
} from "../src/server/request.ts"
import { createSeats } from "../src/server/seats.ts"
import { createShop } from "../src/server/shop.ts"
import { createSync } from "../src/server/sync.ts"
import { createUsage } from "../src/server/usage.ts"
import { createWebhook } from "../src/server/webhook.ts"
import type { PolarEvents } from "../src/events.ts"
import type { DatedState } from "../src/server/state.ts"
import type { PolarProduct } from "../src/types.ts"
import { tablesOf } from "./databases.ts"

export const ORIGIN = "http://a.test"

export const PRODUCTS: Record<string, PolarProduct> = {
  "pro-monthly": { interval: "month", benefits: ["pro"] },
  "pro-yearly": { interval: "year", benefits: ["pro"] },
  "team-monthly": { interval: "month", benefits: ["pro", "team"] },
  handbook: { benefits: ["handbook"] },
}

export interface SentWebhook {
  headers: Record<string, string>
  body: string
  status: number
}

export interface UsageEvent {
  external_id: string
  external_customer_id?: string
  customer_id?: string
  [field: string]: unknown
}

interface FakeAppState {
  now: number
  /** The app answers no webhook. */
  down: boolean
  /** How many of the next states Polar gives before it has granted anything. */
  ungranted: number
  /** The email that the app has of a visitor, in the place of one at buyer.test. */
  email: string | undefined
  emailVerified: unknown
  /** Runs once, before Polar is asked to make a customer. */
  beforeCustomer: (() => Promise<unknown>) | undefined
  seatRefusal?: number
  afterRemoval?: () => void
  beforeCall?: (method: string, path: string) => void
  afterLookup?: (path: string) => Promise<void>
  /** Runs once, after Polar made a checkout and before the app has its answer. */
  afterCheckout: (() => Promise<unknown>) | undefined
  /** No state can be read. */
  failRead: boolean
  /** The status that a `PATCH` fails with. */
  failPatch: number | undefined
  /** The app's listener of every event, beside the list of what was told. */
  listener: ((name: keyof PolarEvents, payload: unknown) => Promise<unknown>) | undefined
  /** What `polar:sync` reads of a customer, in the place of the fake's answer. */
  answerState: ((id: string) => Promise<DatedState>) | undefined
  /** Whether `polar:sync` gets no answer to a call of this path. */
  silent: ((path: string) => boolean) | undefined
  /** What happens to a request with usage, in the place of the answer of the fake. */
  ingest: ((events: UsageEvent[], send: () => Promise<PolarAnswer>) => Promise<PolarAnswer>) | undefined
  /** What waiting is, in the place of moving the clock. */
  sleep: ((ms: number) => Promise<unknown>) | undefined
  /** The milliseconds the app waited. */
  slept: number[]
}

export interface FakeAppOptions {
  customerFile?: (event: HamurEvent) => Promise<unknown>
  baseURL?: string
  products?: Record<string, PolarProduct>
  /** For how many milliseconds a benefit has to be gone before it is told. */
  settle?: number
  /** A database with the tables of the module, in the place of one in memory. */
  db?: Database
}

/** The fake with what the module runs on a server, over a database in memory: an app without a build. */
export async function fakeApp({
  baseURL = "/",
  products: listed = PRODUCTS,
  customerFile,
  settle: gone = 0,
  db: given,
}: FakeAppOptions = {}) {
  const dir = await mkdtemp(join(tmpdir(), "hamur-polar-fake-"))
  const file = join(dir, "polar/fake.json")
  const db =
    given ??
    createDatabase("default", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
  if (!given) await db.exec(await tablesOf("sqlite"))
  const webhooks: SentWebhook[] = []
  const state: FakeAppState = {
    now: Date.parse("2027-01-10T10:00:00Z"),
    down: false,
    ungranted: 0,
    email: undefined,
    emailVerified: undefined,
    beforeCustomer: undefined,
    afterCheckout: undefined,
    failRead: false,
    failPatch: undefined,
    listener: undefined,
    answerState: undefined,
    silent: undefined,
    ingest: undefined,
    sleep: undefined,
    slept: [],
  }
  const pending: Array<Promise<void>> = []
  /** What the app does once its answers are sent. */
  const afterwards: Array<() => Promise<void>> = []
  const told: Array<{ name: keyof PolarEvents; payload: unknown }> = []
  const logs: LogRecord[] = []
  const heard: HeardWebhook[] = []

  const fake = createFake({
    file,
    baseURL,
    products: listed,
    meters: ["api-calls"],
    origin: () => ORIGIN,
    async post(headers, body) {
      const request = new Request(`${ORIGIN}/_hamur/polar/webhook`, { method: "POST", headers, body })
      const { status } = state.down ? new Response(null, { status: 500 }) : await webhook(createEvent(request))
      webhooks.push({ headers, body, status })
      return status
    },
    after: (work) => void pending.push(work),
    log: () => createLogger({ sink: false }),
    now: () => state.now,
  })
  const polar: PolarAccess = { server: "fake", answer: fake.answer }
  /** The calls of the app to the API. */
  const calls: string[] = []
  const call = async (method: PolarMethod, path: string, options?: PolarRequestOptions) => {
    state.beforeCall?.(method, path)
    calls.push(`${method} ${path}`)
    const before = state.beforeCustomer
    if (method === "POST" && path === "/v1/customers/" && before) {
      state.beforeCustomer = undefined
      await before()
    }
    const failing = method === "PATCH" ? state.failPatch : undefined
    if (failing) await fake.control({ method: "fail", args: [failing] })
    const answer = await callPolar(polar, method, path, options).finally(async () => {
      if (failing) await fake.control({ method: "fail", args: [null] })
    })
    if (method === "DELETE" && path.startsWith("/v1/customer-seats/")) state.afterRemoval?.()
    if (method === "GET") await state.afterLookup?.(path)
    const after = state.afterCheckout
    if (method === "POST" && path === "/v1/checkouts/" && after) {
      state.afterCheckout = undefined
      await after()
    }
    return answer
  }
  const seats = Object.values(listed).some((p) => p.per === "seat")
  const read = async (id: string) => {
    calls.push("GET state")
    if (state.failRead) throw new Error("no state")
    const answer = await readState(polar, id, undefined, seats)
    return state.ungranted-- > 0 ? { ...answer, state: { ...answer.state, benefits: [] } } : answer
  }
  const base = {
    server: "fake",
    names: { products: listed, meters: ["api-calls"] },
    database: () => db,
    call,
    read,
    now: () => state.now,
  } as const
  const log = createLogger({ sink: { write: (record) => void logs.push(record) } })
  const telling = {
    ...base,
    settle: gone,
    async emit(name: keyof PolarEvents, payload: unknown) {
      await state.listener?.(name, payload)
      told.push({ name, payload })
    },
    log: () => log,
  }
  const events = createEvents({ ...telling, later: (work) => void afterwards.push(work) })
  const shared = { ...base, store: events.store }
  const products = createProducts(shared)
  /** What a webhook asks Polar is not among the calls. */
  const quiet = { ...shared, call: (...args: Parameters<typeof call>) => callPolar(polar, ...args) }
  const orders = createOrders({
    later: (work) => void afterwards.push(work),
    ...quiet,
    externalIdOf: createProducts(quiet).externalIdOf,
    events,
    settle: gone,
    log: () => log,
  })
  /** The calls of `polar:sync`. */
  const synced: string[] = []
  const syncing = {
    ...quiet,
    async call(...[method, path, options]: Parameters<typeof call>) {
      state.beforeCall?.(method, path)
      synced.push(`${method} ${path}`)
      if (method === "POST" && path === "/v1/customer-seats" && state.seatRefusal)
        return { at: undefined, ok: false as const, status: state.seatRefusal, type: "InvalidInput", detail: null }

      if (state.silent?.(path)) throw unavailable("did not answer", {})
      return callPolar(polar, method, path, options)
    },
  }
  const untold = createEvents({ ...telling, later: () => {} })
  /** A visitor is who the header `x-user` names. */
  const access = createAccess({
    ...shared,
    customerFile:
      customerFile ??
      (async (event) => {
        const id = event.request.headers.get("x-user")
        const { email = `${id}@buyer.test`, emailVerified } = state
        return id === null ? null : { id, email, emailVerified, name: "Ada Lovelace" }
      }),
    sessionUser: undefined,
  })
  const sleep = async (ms: number) => {
    state.slept.push(ms)
    if (state.sleep) await state.sleep(ms)
    else state.now += ms
  }
  /** The usage in each request for it, and when that was sent. */
  const ingested: Array<{ at: number; events: UsageEvent[] }> = []
  /** One process of the app that counts usage. */
  const usageOf = (later = (work: () => Promise<void>) => void afterwards.push(work), database = base.database) =>
    createUsage({
      ...telling,
      database,
      async call(method, path, options) {
        const { events: sent } = options!.body as { events: UsageEvent[] }
        ingested.push({ at: state.now, events: sent })
        const send = () => callPolar(polar, method, path, options)
        return state.ingest ? state.ingest(sent, send) : send()
      },
      asked: access.asked,
      later,
      sleep,
    })
  const usage = usageOf()
  const sync = createSync({
    ...syncing,
    async read(id) {
      synced.push(`GET state ${id}`)
      return state.answerState ? state.answerState(id) : readState(polar, id, undefined, seats)
    },
    events: untold,
    orders: createOrders({
      ...syncing,
      externalIdOf: createProducts(syncing).externalIdOf,
      events: untold,
      settle: gone,
      log: () => log,
    }),
    products: createProducts(syncing),
    usage,
    deletions: createDeletions({ ...syncing, usage, later: () => {}, log: () => log }),
  })
  const limitGuest = createGuestLimit({ ...base, key: () => "key" })
  const shop = createShop({
    getProducts: products.getProducts,
    link: events.link,
    ...shared,
    baseURL,
    externalIdOf: products.externalIdOf,
    redirect: { pricing: "/pricing", account: "/account" },
    customer: access.customer,
    limitGuest,
    origin: () => ORIGIN,
    sleep,
  })
  const webhook = createWebhook({
    seats,
    server: "fake",
    secret: fake.secret,
    database: () => db,
    read: (id) => readState(polar, id, undefined, seats),
    store: events.store,
    products,
    orders,
    now: () => state.now,
    heard: (answered) => void heard.unshift(answered),
  })

  /** Waits for the webhooks that follow a call of the API, and for what the app does after its answers. */
  const settle = async () => {
    for (const work of pending.splice(0)) await work
    for (const work of afterwards.splice(0)) await work()
  }

  return {
    fake,
    file,
    state,
    webhooks,
    /** What the devtools hear of the webhooks, the newest first. */
    heard,
    settle,
    events,
    orders,
    synced,
    readAt: (id: string) => readState(polar, id, undefined, seats),
    /** One run of `polar:sync`, `minutes` later. */
    async sync(minutes = 5, signal = new AbortController().signal, all = false) {
      state.now += minutes * 60_000
      return sync.run({ signal, log, all })
    },
    isDue: () => sync.isDue(),
    /** The events whose listeners are done. */
    told,
    logs,
    /** The process ends before it does what was left for after its answers. */
    stop: () => void afterwards.splice(0),
    db,
    products,
    access,
    teamSeats: createSeats(shop, (work) => afterwards.push(work)),
    checkout: createCheckout(shop),
    refundWith: (send: typeof call = call) =>
      createRefundOrder({ ...base, call: send, externalIdOf: products.externalIdOf, log: () => log }),
    licenses: createLicenses(shop, access),
    downloads: createDownloads(shop, access, polar, createFileLimit({ ...base, key: () => "key" }, "download")),
    history: createHistory(shop, access, createPortal(shop), createFileLimit({ ...base, key: () => "key" })),
    historyWith: (send: typeof call) =>
      createHistory(
        { ...shop, call: send },
        access,
        createPortal(shop),
        createFileLimit({ ...base, key: () => "key" }),
      ),
    plans: createPlans(shop, access),
    portal: createPortal(shop),
    claimPurchases: createClaim(shop),
    limitGuest,
    deleteCustomer: createDeletions({
      ...base,
      usage,
      later: (work) => void afterwards.push(work),
      log: () => log,
    }).deleteCustomer,
    usage,
    /** Another process of the app. */
    usageOf,
    ingested,
    calls,
    call,
    /** The request of a visitor, `undefined` for one nobody knows. */
    visit: (user: string | undefined, url = "/", address?: string): HamurEvent =>
      createEvent(
        new Request(new URL(url, ORIGIN), user === undefined ? {} : { headers: { "x-user": user } }),
        address === undefined ? {} : { address },
      ),
    /** The raw answer, before the client of the module reads it. */
    answer: (method: string, path: string, body?: unknown) =>
      fake.answer(
        new Request(`http://localhost${path}`, {
          method,
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
      ),
    async act(method: string, ...args: unknown[]): Promise<unknown> {
      const answer = await fake.control({ method, args })
      if ("problem" in answer) throw new Error(JSON.stringify(answer.problem))
      return answer.result
    },
    page(kind: "checkout" | "portal" | "invoice" | "download", key: string, form?: Record<string, string>) {
      const init = form && { method: "POST", body: new URLSearchParams(form) }
      return fake.page(createEvent(new Request(`${ORIGIN}/_hamur/polar/fake/${kind}/${key}`, init)), kind, key)
    },
    /** The benefits in the app's copy; `undefined` for someone it does not know. */
    benefits: async (id = "u1") =>
      (await readCopy(db, "fake", id)).state?.benefits.map(({ benefit }) => benefit).toSorted(),
    copy: async (id = "u1") => (await readCopy(db, "fake", id)).state,
    async close() {
      await settle()
      if (!given) await db.close()
      await rm(dir, { recursive: true, force: true })
    },
  }
}

export type FakeApp = Awaited<ReturnType<typeof fakeApp>>
