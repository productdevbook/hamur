import { afterEach, expect, jest, test } from "bun:test"
import { settledOf } from "../shared/deferred.ts"
import { deferValues } from "./deferred.ts"

afterEach(() => jest.useRealTimers())

async function advance(ms: number): Promise<void> {
  for (let i = 0; i < 10; i++) await Promise.resolve()
  jest.advanceTimersByTime(ms)
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

const never = () => new Promise<never>(() => {})
const options = (signal = new AbortController().signal) => ({
  timeout: 1000,
  mask: (raw: unknown) => ({ masked: (raw as Error).message }),
  signal,
})

test("reads without a promise as a value have no deferred values; a nested one is left to the serializer", () => {
  expect(deferValues({}, options(), { page: { a: 1, b: { c: never() } }, list: [never()] })).toBeUndefined()
})

test("each top-level promise is replaced in a copy of its route's reads, in order, and marked when it settles", async () => {
  const own = { fast: 1, slow: Promise.resolve(2) }
  const data: Record<string, unknown> = { layout: { a: Promise.resolve("a") }, page: own }
  const deferred = deferValues({}, options(), data)!
  expect(own.slow).toBeInstanceOf(Promise)
  expect(data.page).not.toBe(own)
  const page = data.page as { fast: number; slow: Promise<number> }
  expect(page.fast).toBe(1)
  expect(page.slow).not.toBe(own.slow)
  expect([...deferred.ids.values()]).toEqual([0, 1])
  expect(deferred.ids.get(page.slow)).toBe(1)
  expect(deferred.roots).toEqual(["payload.reads.layout.a", "payload.reads.page.slow"])
  await deferred.all()
  expect(settledOf(page.slow)).toEqual({ status: "fulfilled", value: 2 })
  expect(await page.slow).toBe(2)
})

test("the promises of the reads follow those of the data, each replaced in its own record", () => {
  const load = Promise.resolve(1)
  const read = Promise.resolve(2)
  const data: Record<string, unknown> = { page: { late: load } }
  const reads: Record<string, unknown> = { page: { late: read, now: 3 } }
  const deferred = deferValues(data, options(), reads)!
  expect(deferred.roots).toEqual(["payload.data.page.late", "payload.reads.page.late"])
  const at = (values: Record<string, unknown>) => (values.page as { late: Promise<unknown> }).late
  expect([deferred.ids.get(at(data)), deferred.ids.get(at(reads))]).toEqual([0, 1])
  expect(reads.page).toMatchObject({ now: 3 })
  expect(at(reads)).not.toBe(read)
  deferred.stop()
})

test("a rejection becomes the masked error", async () => {
  const data = { page: { bad: Promise.reject(new Error("secret")) } }
  const deferred = deferValues({}, options(), data)!
  await deferred.all()
  expect(settledOf(data.page.bad)).toEqual({ status: "rejected", reason: { masked: "secret" } })
})

test("a value still pending after the timeout is rejected with a 504 Deferred value timed out", async () => {
  jest.useFakeTimers()
  const data = { page: { slow: never() as Promise<unknown> } }
  const deferred = deferValues({}, options(), data)!
  await advance(999)
  expect(settledOf(data.page.slow)).toBeUndefined()
  await advance(1)
  const settled = settledOf(data.page.slow)
  expect(settled?.status).toBe("rejected")
  const reason = (settled as { reason: { status: number; message: string } }).reason
  expect([reason.status, reason.message]).toEqual([504, "Deferred value timed out"])
  await deferred.all()
})

test("settling gives the pending ids in the order their values settle, then undefined", async () => {
  let first!: (value: string) => void
  let second!: (value: string) => void
  const data = {
    page: {
      a: new Promise<string>((resolve) => (first = resolve)),
      b: new Promise<string>((resolve) => (second = resolve)),
      c: Promise.resolve("c"),
    },
  }
  const deferred = deferValues({}, options(), data)!
  const next = deferred.settling([0, 1])
  const order: Array<number | undefined> = []
  const reading = (async () => {
    for (let id = await next(); id !== undefined; id = await next()) order.push(id)
    order.push(undefined)
  })()
  second("b")
  await new Promise((resolve) => setTimeout(resolve, 0))
  first("a")
  await reading
  expect(order).toEqual([1, 0, undefined])
})

test("an aborted request stops every wait and clears the timers; stop does the same", async () => {
  const controller = new AbortController()
  const data = { page: { slow: never() as Promise<unknown> } }
  const deferred = deferValues({}, options(controller.signal), data)!
  const next = deferred.settling([0])
  const waiting = Promise.all([deferred.all(), next()])
  controller.abort()
  expect(await waiting).toEqual([undefined, undefined])
  expect(settledOf(data.page.slow)).toBeUndefined()

  jest.useFakeTimers()
  const other = { page: { slow: never() as Promise<unknown> } }
  const stopped = deferValues({}, options(), other)!
  stopped.stop()
  await stopped.all()
  await advance(5000)
  expect(settledOf(other.page.slow)).toBeUndefined()
})

test("a request aborted before the values are collected never waits", async () => {
  const controller = new AbortController()
  controller.abort()
  const deferred = deferValues({}, options(controller.signal), { page: { slow: never() } })!
  await deferred.all()
  expect(await deferred.settling([0])()).toBeUndefined()
})

test("unsettled lists the ids still pending; after stop a late rejection is neither masked nor marked", async () => {
  let fail!: (error: Error) => void
  const masked: unknown[] = []
  const data = { page: { done: Promise.resolve(1), later: new Promise<never>((_, reject) => (fail = reject)) } }
  const deferred = deferValues(
    {},
    {
      timeout: 1000,
      mask: (raw) => (masked.push(raw), raw),
      signal: new AbortController().signal,
    },
    data,
  )!
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect([...deferred.unsettled()]).toEqual([1])
  deferred.stop()
  fail(new Error("late"))
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(masked).toEqual([])
  expect(settledOf(data.page.later)).toBeUndefined()
})
