import { afterEach, expect, jest, test } from "bun:test"
import type { AppContext } from "./app.ts"
import {
  createLoadingIndicator,
  defaultEstimatedProgress,
  loadingIndicatorOptions,
  paintLoadingIndicator,
} from "./loading-indicator.ts"
import type { LoadingIndicatorSource, LoadingIndicatorState } from "./loading-indicator.ts"

afterEach(() => {
  jest.useRealTimers()
})

const app = (server = false): AppContext => (server ? { event: {} } : {}) as unknown as AppContext

function navigation(): LoadingIndicatorSource & { set(state: "idle" | "loading"): void } {
  let state: "idle" | "loading" = "idle"
  const listeners = new Set<() => void>()
  return {
    get: () => ({ state }),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next) {
      state = next
      for (const listener of [...listeners]) listener()
    },
  }
}

function setup() {
  jest.useFakeTimers()
  const source = navigation()
  const store = createLoadingIndicator(app())
  const seen: LoadingIndicatorState[] = []
  store.subscribe(() => seen.push(store.get()))
  store.follow(source)
  return { source, store, seen }
}

test("a 150 ms navigation never shows the bar", () => {
  const { source, store, seen } = setup()
  source.set("loading")
  jest.advanceTimersByTime(150)
  source.set("idle")
  jest.advanceTimersByTime(5000)
  expect(seen.some((state) => state.isLoading)).toBe(false)
  expect(store.get()).toEqual({ progress: 0, isLoading: false, error: false })
})

test("a 1 s navigation shows the bar after the throttle and hides it within hideDelay + resetDelay of the end", () => {
  const { source, store } = setup()
  source.set("loading")
  jest.advanceTimersByTime(199)
  expect(store.get().isLoading).toBe(false)
  jest.advanceTimersByTime(1)
  expect(store.get().isLoading).toBe(true)
  jest.advanceTimersByTime(800)
  expect(store.get().progress).toBeGreaterThan(0)
  expect(store.get().progress).toBeLessThan(100)
  source.set("idle")
  expect(store.get()).toEqual({ progress: 100, isLoading: true, error: false })
  jest.advanceTimersByTime(499)
  expect(store.get().isLoading).toBe(true)
  jest.advanceTimersByTime(1)
  expect(store.get().isLoading).toBe(false)
  jest.advanceTimersByTime(400)
  expect(store.get()).toEqual({ progress: 0, isLoading: false, error: false })
})

test("the store starts and finishes once per navigation of the navigator store", () => {
  const { source, store } = setup()
  const start = jest.spyOn(store, "start")
  const finish = jest.spyOn(store, "finish")
  for (let navigationCount = 0; navigationCount < 3; navigationCount++) {
    source.set("loading")
    jest.advanceTimersByTime(300)
    source.set("idle")
    jest.advanceTimersByTime(1000)
  }
  expect(start).toHaveBeenCalledTimes(3)
  expect(finish).toHaveBeenCalledTimes(3)
})

test("finish({ error: true }) sets error until the reset", () => {
  const { store } = setup()
  store.start()
  jest.advanceTimersByTime(300)
  store.finish({ error: true })
  expect(store.get().error).toBe(true)
  jest.advanceTimersByTime(900)
  expect(store.get()).toEqual({ progress: 0, isLoading: false, error: false })
})

test("finish({ force: true }) hides at once", () => {
  const { store } = setup()
  store.start()
  jest.advanceTimersByTime(300)
  store.finish({ force: true })
  expect(store.get()).toEqual({ progress: 0, isLoading: false, error: false })
})

test("a navigation that starts during the hide delay restarts cleanly", () => {
  const { source, store } = setup()
  source.set("loading")
  jest.advanceTimersByTime(600)
  source.set("idle")
  jest.advanceTimersByTime(200)
  source.set("loading")
  expect(store.get()).toEqual({ progress: 0, isLoading: false, error: false })
  jest.advanceTimersByTime(200)
  expect(store.get().isLoading).toBe(true)
  jest.advanceTimersByTime(1000)
  expect(store.get().isLoading).toBe(true)
  source.set("idle")
  jest.advanceTimersByTime(900)
  expect(store.get()).toEqual({ progress: 0, isLoading: false, error: false })
})

test("set clamps, and 100 hides the bar after the delays", () => {
  const { store } = setup()
  store.start()
  jest.advanceTimersByTime(300)
  store.set(150)
  expect(store.get().progress).toBe(100)
  jest.advanceTimersByTime(900)
  expect(store.get().isLoading).toBe(false)
  store.set(-5)
  expect(store.get().progress).toBe(0)
})

test("clear stops every timer; the last follower removed clears the store", () => {
  jest.useFakeTimers()
  const store = createLoadingIndicator(app())
  const source = navigation()
  const first = store.follow(source)
  const second = store.follow(source)
  source.set("loading")
  jest.advanceTimersByTime(300)
  expect(store.get().isLoading).toBe(true)
  first()
  expect(store.get().isLoading).toBe(true)
  second()
  expect(store.get()).toEqual({ progress: 0, isLoading: false, error: false })
  expect(jest.getTimerCount()).toBe(0)
  source.set("idle")
  source.set("loading")
  expect(jest.getTimerCount()).toBe(0)
})

test("a navigation already running when the store follows starts it", () => {
  jest.useFakeTimers()
  const source = navigation()
  source.set("loading")
  const store = createLoadingIndicator(app())
  store.follow(source)
  jest.advanceTimersByTime(250)
  expect(store.get().isLoading).toBe(true)
})

test("one store per app, the first call's options win", () => {
  jest.useFakeTimers()
  const shared = app()
  const first = createLoadingIndicator(shared, { throttle: 0 })
  expect(createLoadingIndicator(shared, { throttle: 1000 })).toBe(first)
  expect(createLoadingIndicator(app())).not.toBe(first)
  first.start()
  expect(first.get().isLoading).toBe(true)
})

test("the options hideDelay, resetDelay, duration and estimatedProgress apply", () => {
  jest.useFakeTimers()
  const store = createLoadingIndicator(app(), {
    throttle: 0,
    hideDelay: 10,
    resetDelay: 20,
    duration: 100,
    estimatedProgress: (duration, elapsed) => (elapsed / duration) * 60,
  })
  store.start()
  jest.advanceTimersByTime(50)
  expect(store.get().progress).toBe(30)
  store.finish()
  jest.advanceTimersByTime(10)
  expect(store.get().isLoading).toBe(false)
  jest.advanceTimersByTime(20)
  expect(store.get().progress).toBe(0)
})

test("on the server the store is inert: no timers, no follow", () => {
  jest.useFakeTimers()
  const store = createLoadingIndicator(app(true))
  const source = navigation()
  store.follow(source)()
  store.start()
  store.finish()
  store.set(40)
  expect(store.get()).toEqual({ progress: 0, isLoading: false, error: false })
  expect(jest.getTimerCount()).toBe(0)
})

test("the default estimate rises toward 100 and loadingIndicatorOptions keeps the defined options", () => {
  expect(defaultEstimatedProgress(2000, 0)).toBe(0)
  expect(defaultEstimatedProgress(2000, 1000)).toBeGreaterThan(defaultEstimatedProgress(2000, 500))
  expect(defaultEstimatedProgress(2000, 100_000)).toBeLessThan(100)
  expect(loadingIndicatorOptions({ duration: 1, throttle: undefined })).toEqual({ duration: 1 })
})

test("paintLoadingIndicator writes width, opacity, color and the view transition name through element.style", () => {
  const properties = new Map<string, string>()
  const element = {
    style: { setProperty: (name: string, value: string) => void properties.set(name, value) },
  } as unknown as HTMLElement
  paintLoadingIndicator(element, { progress: 40, isLoading: true, error: false }, { height: 5 })
  expect(Object.fromEntries(properties)).toMatchObject({
    width: "40%",
    opacity: "1",
    background: "#2563eb",
    height: "5px",
    position: "fixed",
    "view-transition-name": "hamur-loading-indicator",
  })
  paintLoadingIndicator(element, { progress: 100, isLoading: false, error: true }, { errorColor: "red" })
  expect(Object.fromEntries(properties)).toMatchObject({
    width: "100%",
    opacity: "0",
    background: "red",
    height: "3px",
  })
})
