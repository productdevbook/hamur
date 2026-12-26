import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import {
  isAutomatic,
  isNetworkError,
  isOnline,
  markNetworkError,
  pollInterval,
  startPoll,
  subscribeOnline,
} from "./online.ts"
import { OFFLINE_RETRY, retryOffline } from "./offline-retry.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

type Listener = (event?: unknown) => void
const g = globalThis as Record<string, unknown>
const KEYS = ["document", "addEventListener", "removeEventListener", "navigator"] as const
const saved = new Map<string, PropertyDescriptor | undefined>()
let windowListeners: Map<string, Set<Listener>>
let documentListeners: Map<string, Set<Listener>>
let fakeDocument: {
  visibilityState: "visible" | "hidden"
  addEventListener(type: string, fn: Listener): void
  removeEventListener(type: string, fn: Listener): void
}
let onLine: boolean | undefined

const on = (map: Map<string, Set<Listener>>) => (type: string, fn: Listener) =>
  void (map.get(type) ?? map.set(type, new Set()).get(type)!).add(fn)
const off = (map: Map<string, Set<Listener>>) => (type: string, fn: Listener) => void map.get(type)?.delete(fn)
const fire = (map: Map<string, Set<Listener>>, type: string) => {
  for (const fn of [...(map.get(type) ?? [])]) fn({})
}

beforeEach(() => {
  windowListeners = new Map()
  documentListeners = new Map()
  onLine = true
  fakeDocument = {
    visibilityState: "visible",
    addEventListener: on(documentListeners),
    removeEventListener: off(documentListeners),
  }
  const fakes: Record<string, unknown> = {
    document: fakeDocument,
    addEventListener: on(windowListeners),
    removeEventListener: off(windowListeners),
    navigator: {
      get onLine() {
        return onLine
      },
    },
  }
  for (const key of KEYS) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  }
})

afterEach(() => {
  jest.useRealTimers()
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete g[key]
  }
})

test("pollInterval and startPoll refuse an interval below 1000 ms with the RangeError usePoll() throws", () => {
  expect(() => pollInterval(200)).toThrow(diagnostic("HAMUR_E3044", "usePoll() needs at least 1000 ms (got 200)"))
  expect(() => startPoll(999, () => {})).toThrow(expect.objectContaining({ code: "HAMUR_E3044" }))
  expect(() => pollInterval(Number.NaN)).toThrow(
    diagnostic("HAMUR_E3044", "usePoll() needs at least 1000 ms (got NaN)"),
  )
  expect(pollInterval(1000)).toBe(1000)
})

test("startPoll runs every ms while the document is visible and stops when stopped", () => {
  jest.useFakeTimers()
  let runs = 0
  const stop = startPoll(1000, () => runs++)
  jest.advanceTimersByTime(999)
  expect(runs).toBe(0)
  jest.advanceTimersByTime(1)
  expect(runs).toBe(1)
  jest.advanceTimersByTime(3000)
  expect(runs).toBe(4)
  stop()
  jest.advanceTimersByTime(5000)
  expect(runs).toBe(4)
  expect(documentListeners.get("visibilitychange")?.size ?? 0).toBe(0)
})

test("a tick while the browser is offline is skipped, and a run counts as automatic", () => {
  jest.useFakeTimers()
  const runs: boolean[] = []
  const stop = startPoll(1000, () => runs.push(isAutomatic()))
  onLine = false
  jest.advanceTimersByTime(2000)
  expect(runs).toEqual([])
  onLine = true
  jest.advanceTimersByTime(1000)
  expect(runs).toEqual([true])
  expect(isAutomatic()).toBe(false)
  stop()
})

test("a hidden document polls nothing; showing it starts a new interval", () => {
  jest.useFakeTimers()
  let runs = 0
  fakeDocument.visibilityState = "hidden"
  const stop = startPoll(1000, () => runs++)
  jest.advanceTimersByTime(10_000)
  expect(runs).toBe(0)
  fakeDocument.visibilityState = "visible"
  fire(documentListeners, "visibilitychange")
  jest.advanceTimersByTime(1000)
  expect(runs).toBe(1)
  fakeDocument.visibilityState = "hidden"
  fire(documentListeners, "visibilitychange")
  jest.advanceTimersByTime(10_000)
  expect(runs).toBe(1)
  stop()
})

test("a run that throws or rejects does not stop the poll", async () => {
  jest.useFakeTimers()
  let runs = 0
  const stop = startPoll(1000, () => {
    runs++
    if (runs === 1) throw new Error("sync")
    return Promise.reject(new Error("async"))
  })
  jest.advanceTimersByTime(3000)
  expect(runs).toBe(3)
  stop()
})

test("isOnline follows navigator.onLine and is true when the browser does not say; subscribeOnline hears online and offline", () => {
  expect(isOnline()).toBe(true)
  onLine = false
  expect(isOnline()).toBe(false)
  onLine = undefined
  expect(isOnline()).toBe(true)
  const heard: boolean[] = []
  const unsubscribe = subscribeOnline((online) => heard.push(online))
  fire(windowListeners, "offline")
  fire(windowListeners, "online")
  unsubscribe()
  fire(windowListeners, "offline")
  expect(heard).toEqual([false, true])
})

test("retryOffline waits for the online event and resumes; an error it does not accept is thrown at once", async () => {
  jest.useFakeTimers()
  let calls = 0
  const failure = new TypeError("Failed to fetch")
  markNetworkError(failure)
  const running = retryOffline(async () => {
    if (++calls === 1) throw failure
    return "ok"
  }, isNetworkError)
  await Promise.resolve()
  expect(calls).toBe(1)
  fire(windowListeners, "online")
  expect(await running).toBe("ok")
  expect(calls).toBe(2)
  await expect(retryOffline(async () => Promise.reject(new TypeError("not marked")), isNetworkError)).rejects.toThrow(
    "not marked",
  )
})

test("retryOffline backs off 1, 2, 4 … 30 s and gives up after 5 min with the last error", async () => {
  jest.useFakeTimers()
  const starts: number[] = []
  const begin = Date.now()
  const running = retryOffline(
    async () => {
      starts.push(Date.now() - begin)
      throw new TypeError(`attempt ${starts.length}`)
    },
    () => true,
  ).catch((error: Error) => error.message)
  for (let at = 0; at < 400; at++) {
    await Promise.resolve()
    await Promise.resolve()
    jest.advanceTimersByTime(1000)
  }
  const message = await running
  expect(starts.slice(0, 7)).toEqual([0, 1000, 3000, 7000, 15000, 31000, 61000])
  expect(starts.at(-1)).toBeLessThan(OFFLINE_RETRY.giveUp)
  expect(starts.at(-1)).toBeGreaterThanOrEqual(OFFLINE_RETRY.giveUp - OFFLINE_RETRY.max)
  expect(message).toBe(`attempt ${starts.length}`)
})

test("an abort ends the wait with its reason", async () => {
  jest.useFakeTimers()
  const controller = new AbortController()
  let calls = 0
  const running = retryOffline(
    async () => (calls++, Promise.reject(new TypeError("down"))),
    () => true,
    controller.signal,
  )
  for (let at = 0; at < 5; at++) await Promise.resolve()
  jest.advanceTimersByTime(1000)
  for (let at = 0; at < 5; at++) await Promise.resolve()
  expect(calls).toBe(2)
  controller.abort(new Error("newer navigation"))
  await expect(running).rejects.toThrow("newer navigation")
})
