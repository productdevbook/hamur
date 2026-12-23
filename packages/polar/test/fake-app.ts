import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import { createLogger } from "../../hamur/src/log/logger.ts"
import { createEvent } from "../../hamur/src/server/event.ts"
import { MIGRATIONS_DIR } from "../src/build/migrations.ts"
import { createFake } from "../src/fake/fake.ts"
import { readCopy } from "../src/server/copy.ts"
import { createProducts } from "../src/server/products.ts"
import { readState } from "../src/server/read-state.ts"
import { callPolar, type PolarAccess, type PolarMethod, type PolarRequestOptions } from "../src/server/request.ts"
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

/** The fake with the module's webhook step over a database in memory: an app without a build. */
export async function fakeApp({ baseURL = "/" }: { baseURL?: string } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "hamur-polar-fake-"))
  const file = join(dir, "polar/fake.json")
  const db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  await db.exec(await readFile(join(MIGRATIONS_DIR, "sqlite/0001_polar.sql"), "utf8"))
  const webhooks: SentWebhook[] = []
  const state = { now: Date.parse("2027-01-10T10:00:00Z"), down: false }
  const pending: Array<Promise<void>> = []

  const fake = createFake({
    file,
    baseURL,
    products: PRODUCTS,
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
  const access: PolarAccess = { server: "fake", answer: fake.answer }
  /** The calls of the app to the API. */
  const calls: string[] = []
  const call = (method: PolarMethod, path: string, options?: PolarRequestOptions) => {
    calls.push(`${method} ${path}`)
    return callPolar(access, method, path, options)
  }
  const products = createProducts({
    server: "fake",
    names: { products: PRODUCTS, meters: ["api-calls"] },
    database: () => db,
    call,
    now: () => state.now,
  })
  const webhook = createWebhook({
    server: "fake",
    secret: fake.secret,
    database: () => db,
    read: (id) => readState(access, id),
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
    calls,
    call,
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
