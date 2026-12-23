import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import { createLogger } from "../../hamur/src/log/logger.ts"
import { createEvent, type HamurEvent } from "../../hamur/src/server/event.ts"
import { MIGRATIONS_DIR } from "../src/build/migrations.ts"
import { createFake } from "../src/fake/fake.ts"
import { createAccess } from "../src/server/access.ts"
import { createCheckout } from "../src/server/checkout.ts"
import { readCopy } from "../src/server/copy.ts"
import { createPortal } from "../src/server/portal.ts"
import { createProducts } from "../src/server/products.ts"
import { readState } from "../src/server/read-state.ts"
import { callPolar, type PolarAccess, type PolarMethod, type PolarRequestOptions } from "../src/server/request.ts"
import { createShop } from "../src/server/shop.ts"
import { createWebhook } from "../src/server/webhook.ts"
import type { PolarProduct } from "../src/types.ts"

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

interface FakeAppState {
  now: number
  /** The app answers no webhook. */
  down: boolean
  /** How many of the next states Polar gives before it has granted anything. */
  ungranted: number
  /** The email that the app has of a visitor, in the place of one at example.com. */
  email: string | undefined
  /** Runs once, before Polar is asked to make a customer. */
  beforeCustomer: (() => Promise<unknown>) | undefined
  /** How many of the next questions about a checkout find its payment under way. */
  confirmed: number
  /** Runs once, after Polar made a checkout and before the app has its answer. */
  afterCheckout: (() => Promise<unknown>) | undefined
  /** The status that a `PATCH` fails with. */
  failPatch: number | undefined
  /** What waiting is, in the place of moving the clock. */
  sleep: ((ms: number) => Promise<unknown>) | undefined
  /** The milliseconds the app waited. */
  slept: number[]
}

export interface FakeAppOptions {
  baseURL?: string
  products?: Record<string, PolarProduct>
}

/** The fake with what the module runs on a server, over a database in memory: an app without a build. */
export async function fakeApp({ baseURL = "/", products: listed = PRODUCTS }: FakeAppOptions = {}) {
  const dir = await mkdtemp(join(tmpdir(), "hamur-polar-fake-"))
  const file = join(dir, "polar/fake.json")
  const db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  await db.exec(await readFile(join(MIGRATIONS_DIR, "sqlite/0001_polar.sql"), "utf8"))
  const webhooks: SentWebhook[] = []
  const state: FakeAppState = {
    now: Date.parse("2027-01-10T10:00:00Z"),
    down: false,
    ungranted: 0,
    email: undefined,
    beforeCustomer: undefined,
    confirmed: 0,
    afterCheckout: undefined,
    failPatch: undefined,
    sleep: undefined,
    slept: [],
  }
  const pending: Array<Promise<void>> = []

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
    calls.push(`${method} ${path}`)
    const before = state.beforeCustomer
    if (method === "POST" && path === "/v1/customers/" && before) {
      state.beforeCustomer = undefined
      await before()
    }
    const failing = method === "PATCH" ? state.failPatch : undefined
    if (failing) await fake.control({ method: "fail", args: [failing] })
    const answer = await callPolar(polar, method, path, options)
    if (failing) await fake.control({ method: "fail", args: [null] })
    const after = state.afterCheckout
    if (method === "POST" && path === "/v1/checkouts/" && after) {
      state.afterCheckout = undefined
      await after()
    }
    if (method === "GET" && path.startsWith("/v1/checkouts/") && answer.ok && state.confirmed-- > 0)
      return { ...answer, data: { ...(answer.data as object), status: "confirmed" } }
    return answer
  }
  const read = async (id: string) => {
    calls.push("GET state")
    const answer = await readState(polar, id)
    return state.ungranted-- > 0 ? { ...answer, state: { ...answer.state, benefits: [] } } : answer
  }
  const shared = {
    server: "fake",
    names: { products: listed, meters: ["api-calls"] },
    database: () => db,
    call,
    read,
    now: () => state.now,
  } as const
  const products = createProducts(shared)
  /** A visitor is who the header `x-user` names. */
  const access = createAccess({
    ...shared,
    customerFile: async (event) => {
      const id = event.request.headers.get("x-user")
      return id === null ? null : { id, email: state.email ?? `${id}@example.com`, name: "Ada Lovelace" }
    },
    sessionUser: undefined,
  })
  const shop = createShop({
    ...shared,
    baseURL,
    externalIdOf: products.externalIdOf,
    redirect: { pricing: "/pricing", account: "/account" },
    customer: access.customer,
    origin: () => ORIGIN,
    async sleep(ms) {
      state.slept.push(ms)
      if (state.sleep) await state.sleep(ms)
      else state.now += ms
    },
  })
  const webhook = createWebhook({
    server: "fake",
    secret: fake.secret,
    database: () => db,
    read: (id) => readState(polar, id),
    products,
    now: () => state.now,
  })

  /** Waits for the webhooks that follow a call of the API. */
  const settle = async () => {
    for (const work of pending.splice(0)) await work
  }

  return {
    fake,
    file,
    state,
    webhooks,
    settle,
    db,
    products,
    access,
    checkout: createCheckout(shop),
    portal: createPortal(shop),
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
    page(kind: "checkout" | "portal", key: string, form?: Record<string, string>) {
      const init = form && { method: "POST", body: new URLSearchParams(form) }
      return fake.page(createEvent(new Request(`${ORIGIN}/_hamur/polar/fake/${kind}/${key}`, init)), kind, key)
    },
    /** The benefits in the app's copy; `undefined` for someone it does not know. */
    benefits: async (id = "u1") =>
      (await readCopy(db, "fake", id)).state?.benefits.map(({ benefit }) => benefit).toSorted(),
    copy: async (id = "u1") => (await readCopy(db, "fake", id)).state,
    async close() {
      await settle()
      await db.close()
      await rm(dir, { recursive: true, force: true })
    },
  }
}

export type FakeApp = Awaited<ReturnType<typeof fakeApp>>
