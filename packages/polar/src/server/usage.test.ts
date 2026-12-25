import { afterEach, beforeEach, expect, test } from "bun:test"
import { createError } from "hamur/server"
import { DiagnosticError } from "hamur/server/internal"
import { onEachDatabase } from "../../test/databases.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import type { PolarAnswer } from "./request.ts"
import type { TrackOptions } from "./usage.ts"

const METER = "api-calls" as never
const MINUTE = 60_000
const NOW = Date.parse("2027-01-10T10:00:00Z")

const refusal = (detail: unknown): PolarAnswer => ({
  ok: false,
  status: 422,
  type: "RequestValidationError",
  detail,
  at: undefined,
})

onEachDatabase("hamur_polar_usage", (db) => {
  let app: FakeApp
  beforeEach(async () => {
    await db().run`delete from polar_usage`
    await db().run`delete from polar_sync`
    await db().run`delete from polar_customers`
    app = await fakeApp({ db: db() })
  })
  afterEach(async () => {
    await app.close()
    expect(JSON.stringify(app.logs)).not.toMatch(/u1|u2|buyer\.test/)
  })

  const track = (customer: string, options?: TrackOptions) => app.usage.trackUsage({ customer }, METER, options)
  const rows = () =>
    db().sql<{ call_id: string | null; amount: number; due_at: unknown; claim: string | null; error: string | null }>`
      select call_id, amount, due_at, claim, error from polar_usage order by call_id`
  /** What Polar counted, in the order it came. */
  const counted = async (): Promise<Array<{ externalCustomerId: string; amount: number; at: string }>> =>
    ((await Bun.file(app.file).exists()) ? await Bun.file(app.file).json() : { usage: [] }).usage
  const amounts = async () => (await counted()).map(({ amount }) => amount)
  const sizes = () => app.ingested.map(({ events }) => events.length)
  const problem = async (work: Promise<unknown>) => {
    const error = await work.then(
      () => undefined,
      (thrown: unknown) => thrown,
    )
    expect(error).toBeInstanceOf(DiagnosticError)
    return (error as DiagnosticError).message
  }
  /** Several calls after their answers, all at once. */
  const atOnce = () => {
    const works: Array<() => Promise<void>> = []
    return {
      usage: app.usageOf((work) => void works.push(work)),
      run: () => Promise.all(works.splice(0).map((work) => work())),
    }
  }

  test("a call is a row before it resolves, Polar is told after the answer, and a sent row is gone", async () => {
    app.state.ingest = () => new Promise(() => {})
    await app.usage.trackUsage(app.visit("u1"), METER, { id: "job-1", amount: 2.5, at: new Date(NOW - 5) })
    expect(app.ingested).toEqual([])
    expect(await rows()).toMatchObject([{ call_id: "job-1", amount: 2.5, claim: null, error: null }])
    app.state.ingest = undefined
    await app.settle()
    expect(await rows()).toEqual([])
    expect(await counted()).toMatchObject([
      { externalCustomerId: "u1", name: "api-calls", amount: 2.5, at: "2027-01-10T09:59:59.995Z" },
    ])
  })

  test("moving the caller's date leaves the usage time and delivery unchanged", async () => {
    const at = new Date(NOW - MINUTE)
    const pending = track("u1", { at })
    at.setTime(NOW + 60 * MINUTE)
    await pending
    await app.settle()
    expect(await counted()).toMatchObject([{ at: new Date(NOW - MINUTE).toISOString() }])
    expect(await rows()).toEqual([])
  })

  test("without options it is one, now", async () => {
    await track("u1")
    await track("u1")
    await app.settle()
    expect(await counted()).toMatchObject([
      { amount: 1, at: "2027-01-10T10:00:00.000Z" },
      { amount: 1, at: "2027-01-10T10:00:00.000Z" },
    ])
  })

  test("a request has at most 100 rows, and one process sends at most one a second", async () => {
    for (let n = 0; n < 230; n++) await track(`c${n % 3}`)
    await app.settle()
    expect(sizes()).toEqual([100, 100, 30])
    const times = app.ingested.map(({ at }) => at)
    for (const [index, at] of times.entries()) if (index) expect(at - times[index - 1]!).toBeGreaterThanOrEqual(1_000)
    expect([await rows(), (await counted()).length]).toEqual([[], 230])
  })

  test("calls that wait for the second to end go in one request", async () => {
    const { usage, run } = atOnce()
    for (let n = 0; n < 20; n++) await usage.trackUsage({ customer: "u1" }, METER, { amount: n + 1 })
    await run()
    expect(sizes().length).toBeLessThanOrEqual(2)
    expect((await amounts()).reduce((sum, amount) => sum + amount)).toBe(210)
  })

  test("two processes that send at once send no row twice", async () => {
    for (let n = 0; n < 150; n++) await track("u1", { id: `job-${n}` })
    app.stop()
    const one = atOnce()
    const two = atOnce()
    await one.usage.trackUsage({ customer: "u1" }, METER, { id: "one" })
    await two.usage.trackUsage({ customer: "u1" }, METER, { id: "two" })
    await Promise.all([one.run(), two.run()])
    const sent = app.ingested.flatMap(({ events }) => events.map((event) => event.external_id))
    expect([sent.length, new Set(sent).size]).toEqual([152, 152])
    expect(await rows()).toEqual([])
  })

  test("a row that another process takes between the look and the claim is not sent again", async () => {
    await track("u1", { id: "job" })
    app.stop()
    const run = { goesOn: () => true, heard: () => {} }
    const taken = new Promise<void>((resolve) => {
      app.state.ingest = () => {
        resolve()
        return new Promise(() => {})
      }
    })
    let looked = false
    const slow = new Proxy(db(), {
      get(target, key) {
        const value: unknown = Reflect.get(target, key)
        if (key !== "sql" || looked) return typeof value === "function" ? value.bind(target) : value
        return async (...query: Parameters<typeof target.sql>) => {
          looked = true
          const found = await target.sql(...query)
          void app.usageOf().sendDue(run)
          await taken
          return found
        }
      },
    })
    await app.usageOf(undefined, () => slow).sendDue(run)
    expect(sizes()).toEqual([1])
  })

  test("one id counts once: twice before it is sent, again after, and after a send whose answer was lost", async () => {
    await track("u1", { id: "job", amount: 3 })
    await track("u1", { id: "job", amount: 3 })
    await app.settle()
    await track("u1", { id: "job", amount: 3 })
    await app.settle()
    expect(await amounts()).toEqual([3])
    app.state.ingest = async (_events, send) => {
      await send()
      throw createError({ status: 503 })
    }
    app.state.now += 2_000
    await track("u1", { id: "lost", amount: 4 })
    await app.settle()
    expect(await rows()).toMatchObject([{ call_id: "lost", claim: null, error: null }])
    app.state.ingest = undefined
    await app.sync()
    expect([await rows(), await amounts()]).toEqual([[], [3, 4]])
    expect(app.ingested.at(-1)!.events[0]!.external_id).toBe(app.ingested.at(-2)!.events[0]!.external_id)
  })

  test("one id is another use for another customer, and with a space at its end", async () => {
    await track("u1", { id: "job" })
    await track("u2", { id: "job" })
    await track("u1", { id: "job " })
    await track("u1", { id: "j".repeat(2_000) })
    await app.settle()
    expect((await counted()).map(({ externalCustomerId }) => externalCustomerId).toSorted()).toEqual([
      "u1",
      "u1",
      "u1",
      "u2",
    ])
  })

  test("a refused row keeps its error and is logged once, and the others are sent without it", async () => {
    for (const id of ["a", "b", "c", "d"]) await track("u1", { id })
    const mine = "ada@buyer.test"
    const bad = app.usage
    app.state.ingest = async (events, send) => {
      for (const event of events)
        if (event.metadata && (event.metadata as { amount: number }).amount === 7) event.metadata = "7"
      return send()
    }
    await bad.trackUsage({ customer: "u1" }, METER, { id: mine, amount: 7 })
    await app.settle()
    await app.sync()
    await app.sync()
    expect(sizes()).toEqual([5, 4])
    expect(await amounts()).toEqual([1, 1, 1, 1])
    const detail = "metadata: Input should be a valid dictionary"
    expect(await rows()).toMatchObject([{ call_id: mine, due_at: null, claim: null, error: detail }])
    const warnings = app.logs.filter(({ msg }) => msg?.includes("W7223"))
    expect(warnings).toHaveLength(1)
    const [kept] = await db().sql<{ id: string }>`select id from polar_usage`
    expect(warnings[0]!.msg).toContain(
      `Polar refused usage ${kept!.id} of "api-calls": ${detail}; it is kept in polar_usage and not sent again`,
    )
  })

  test("a refusal that names no row is found by halves", async () => {
    app.state.ingest = async (events, send) =>
      events.some(({ metadata }) => (metadata as { amount: number }).amount === 13) ? refusal("No.") : send()
    for (let n = 1; n <= 16; n++) await track("u1", { id: String(n), amount: n })
    await app.settle()
    expect((await amounts()).toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16])
    expect(await rows()).toMatchObject([{ call_id: "13", error: "it names no reason" }])
    expect(sizes().length).toBeLessThanOrEqual(9)
  })

  test("an event that is too early by Polar's clock is sent again and not given up", async () => {
    app.state.ingest = async (events, send) => {
      events[0]!.timestamp = new Date(NOW + 60 * MINUTE).toISOString()
      return send()
    }
    await track("u1", { id: "early" })
    await app.settle()
    expect(await rows()).toMatchObject([{ call_id: "early", error: null }])
    app.state.ingest = undefined
    await app.sync()
    expect([await rows(), await amounts()]).toEqual([[], [1]])
  })

  test("one of the next minute waits for its time", async () => {
    await track("u1", { at: new Date(NOW + 30_000) })
    await app.settle()
    expect(app.ingested).toEqual([])
    await app.sync(1)
    expect(await amounts()).toEqual([1])
  })

  test("after a failure this process sends nothing for a minute, and polar:sync sends what is left", async () => {
    app.state.ingest = async () => ({ ok: false, status: 403, type: "Forbidden", detail: "u1", at: undefined })
    await track("u1", { amount: 1 })
    await app.settle()
    await track("u1", { amount: 2 })
    await app.settle()
    expect(sizes()).toEqual([1])
    expect(app.logs.map(({ msg }) => msg)).toEqual([
      "polar: usage is not sent yet, polar:sync sends it: Polar refused POST /v1/events/ingest (403 Forbidden)",
    ])
    app.state.ingest = undefined
    await app.sync()
    expect([await rows(), (await amounts()).toSorted()]).toEqual([[], [1, 2]])
  })

  test("the rows of a process that ended while it sent them are sent when its claim is over", async () => {
    let begun = () => {}
    const sending = new Promise<void>((resolve) => (begun = resolve))
    app.state.ingest = () => {
      begun()
      return new Promise(() => {})
    }
    const { usage, run } = atOnce()
    await usage.trackUsage({ customer: "u1" }, METER, { id: "job" })
    void run()
    await sending
    app.state.ingest = undefined
    await app.sync(5)
    expect(await amounts()).toEqual([])
    await app.sync(5)
    expect([await rows(), await amounts()]).toEqual([[], [1]])
  })

  test("a visitor nobody knows is a 401 and not usage that is lost", async () => {
    await expect(app.usage.trackUsage(app.visit(undefined), METER)).rejects.toMatchObject({ status: 401 })
    expect(await rows()).toEqual([])
  })

  test("of a deleted account it is a 401 too, also when the account is deleted while the row is written", async () => {
    await app.deleteCustomer("u1")
    await expect(app.usage.trackUsage(app.visit("u1"), METER)).rejects.toMatchObject({ status: 401 })
    await expect(track("u1")).rejects.toMatchObject({ status: 401 })
    expect(await rows()).toEqual([])
    const during = new Proxy(db(), {
      get(target, key) {
        const value: unknown = Reflect.get(target, key)
        if (key !== "run") return typeof value === "function" ? value.bind(target) : value
        return async (...query: Parameters<typeof target.run>) => {
          await app.deleteCustomer("u2")
          return target.run(...query)
        }
      },
    })
    await expect(app.usageOf(undefined, () => during).trackUsage({ customer: "u2" }, METER)).rejects.toMatchObject({
      status: 401,
    })
  })

  test("a wrong meter, amount, id or time is an error, and no row", async () => {
    expect(await problem(app.usage.trackUsage({ customer: "u1" }, "calls" as never))).toContain(
      'trackUsage: "calls" is not in polar.meters (api-calls)',
    )
    for (const [amount, shown] of [
      [0, "0"],
      [-1, "-1"],
      [Number.NaN, "NaN"],
      [Number.POSITIVE_INFINITY, "Infinity"],
      [2 ** 53, "9007199254740992"],
      ["2", "string"],
      [null, "object"],
    ] as const)
      expect(await problem(track("u1", { amount: amount as number }))).toContain(
        `trackUsage: amount must be a number above 0 and at most 2^53 - 1 (got ${shown})`,
      )
    expect(await problem(track("u1", { id: "" }))).toContain(
      "trackUsage: id must be a non-empty string (got an empty string)",
    )
    expect(await problem(track("u1", { id: 7 as never }))).toContain("(got number)")
    expect(await problem(track("u1", { at: "2027-01-10" as never }))).toContain(
      "trackUsage: at must be a Date (got string)",
    )
    expect(await problem(track("u1", { at: new Date(Number.NaN) }))).toContain("(got an invalid Date)")
    expect(await problem(track("u1", { at: new Date(NOW + 61 * MINUTE) }))).toContain("at must be a time that has been")
    expect(await rows()).toEqual([])
    await track("u1", { amount: 2 ** 53 - 1 })
    await app.settle()
    expect(await amounts()).toEqual([2 ** 53 - 1])
  })
})
