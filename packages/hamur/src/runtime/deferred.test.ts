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
  expect(deferValues({ page: { a: 1, b: { c: never() }, list: [never()] } }, options())).toBeUndefined()
})

test("each top-level promise is replaced in a copy of its route's reads, in order, and marked when it settles", async () => {
  const own = { fast: 1, slow: Promise.resolve(2) }
  const data: Record<string, Record<string, unknown>> = { layout: { a: Promise.resolve("a") }, page: own }
  const deferred = deferValues(data, options())!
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

test("a rejection becomes the masked error", async () => {
  const data = { page: { bad: Promise.reject(new Error("secret")) } }
  const deferred = deferValues(data, options())!
  await deferred.all()
  expect(settledOf(data.page.bad)).toEqual({ status: "rejected", reason: { masked: "secret" } })
})

test("a value still pending after the timeout is rejected with a 504 Deferred value timed out", async () => {
  jest.useFakeTimers()
  const data = { page: { slow: never() as Promise<unknown> } }
  const deferred = deferValues(data, options())!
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
  const deferred = deferValues(data, options())!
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
  const deferred = deferValues(data, options(controller.signal))!
  const next = deferred.settling([0])
  const waiting = Promise.all([deferred.all(), next()])
  controller.abort()
  expect(await waiting).toEqual([undefined, undefined])
  expect(settledOf(data.page.slow)).toBeUndefined()

  jest.useFakeTimers()
  const other = { page: { slow: never() as Promise<unknown> } }
  const stopped = deferValues(other, options())!
  stopped.stop()
  await stopped.all()
  await advance(5000)
  expect(settledOf(other.page.slow)).toBeUndefined()
})

test("a request aborted before the values are collected never waits", async () => {
  const controller = new AbortController()
  controller.abort()
  const deferred = deferValues({ page: { slow: never() } }, options(controller.signal))!
  await deferred.all()
  expect(await deferred.settling([0])()).toBeUndefined()
})

test("unsettled lists the ids still pending; after stop a late rejection is neither masked nor marked", async () => {
  let fail!: (error: Error) => void
  const masked: unknown[] = []
  const data = { page: { done: Promise.resolve(1), later: new Promise<never>((_, reject) => (fail = reject)) } }
  const deferred = deferValues(data, {
    timeout: 1000,
    mask: (raw) => (masked.push(raw), raw),
    signal: new AbortController().signal,
  })!
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect([...deferred.unsettled()]).toEqual([1])
  deferred.stop()
  fail(new Error("late"))
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(masked).toEqual([])
  expect(settledOf(data.page.later)).toBeUndefined()
})
