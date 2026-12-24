import { afterEach, beforeEach, expect, test } from "bun:test"
import { FACADE_SCRIPT, facadeHead } from "./facade.ts"
import { elementTrigger, fromSpec, idleTrigger, interactionTrigger, specOf } from "./triggers.ts"

class FakeTarget {
  readonly listeners = new Map<
    string,
    Array<{ listener: () => void; options: { passive?: boolean; once?: boolean } }>
  >()
  addEventListener(name: string, listener: () => void, options: { passive?: boolean; once?: boolean }): void {
    this.listeners.set(name, [...(this.listeners.get(name) ?? []), { listener, options }])
  }
  removeEventListener(name: string, listener: () => void): void {
    this.listeners.set(
      name,
      (this.listeners.get(name) ?? []).filter((entry) => entry.listener !== listener),
    )
  }
  count = (): number => [...this.listeners.values()].reduce((sum, entries) => sum + entries.length, 0)
  emit(name: string): void {
    for (const { listener } of [...(this.listeners.get(name) ?? [])]) listener()
  }
}

class FakeObserver {
  static all: FakeObserver[] = []
  disconnected = false
  observed: unknown[] = []
  constructor(
    readonly callback: (entries: Array<{ isIntersecting: boolean }>) => void,
    readonly options: { rootMargin: string },
  ) {
    FakeObserver.all.push(this)
  }
  observe(el: unknown): void {
    this.observed.push(el)
  }
  disconnect(): void {
    this.disconnected = true
  }
}

const settled = async (promise: Promise<void>): Promise<boolean> =>
  (await Promise.race([
    promise.then(() => true),
    Promise.resolve()
      .then(() => Promise.resolve())
      .then(() => false),
  ])) as boolean

beforeEach(() => {
  FakeObserver.all = []
  Object.assign(globalThis, { IntersectionObserver: FakeObserver })
})
afterEach(() => {
  for (const name of ["IntersectionObserver", "requestIdleCallback", "cancelIdleCallback", "window", "document"])
    delete (globalThis as Record<string, unknown>)[name]
})

test("idle: resolves when the idle callback runs, asking for the timeout; cancelled when disarmed", async () => {
  const calls: Array<{ run: () => void; timeout: number }> = []
  const cancelled: number[] = []
  Object.assign(globalThis, {
    requestIdleCallback: (run: () => void, options: { timeout: number }) =>
      calls.push({ run, timeout: options.timeout }),
    cancelIdleCallback: (handle: number) => cancelled.push(handle),
  })
  const handle = idleTrigger({ timeout: 500 })
  const stop = handle.arm()
  expect(calls.map((call) => call.timeout)).toEqual([500])
  expect(await settled(handle.promise)).toBe(false)
  stop()
  expect(cancelled).toEqual([1])
  handle.arm()
  calls[1]!.run()
  expect(await settled(handle.promise)).toBe(true)
})

test("idle: without requestIdleCallback it waits the timeout (default 3000)", () => {
  const timers: number[] = []
  const original = globalThis.setTimeout
  Object.assign(globalThis, { setTimeout: (_run: () => void, ms: number) => timers.push(ms) })
  try {
    idleTrigger().arm()
    idleTrigger({ timeout: 10 }).arm()
  } finally {
    globalThis.setTimeout = original
  }
  expect(timers).toEqual([3000, 10])
})

test("interaction: the default events are passive and once on window, and all go when one fires", async () => {
  const target = new FakeTarget()
  Object.assign(globalThis, { window: target })
  const handle = interactionTrigger()
  handle.arm()
  expect([...target.listeners.keys()]).toEqual(["scroll", "pointerdown", "keydown"])
  for (const entries of target.listeners.values()) expect(entries[0]!.options).toEqual({ passive: true, once: true })
  expect(await settled(handle.promise)).toBe(false)
  target.emit("pointerdown")
  expect(await settled(handle.promise)).toBe(true)
  expect(target.count()).toBe(0)
})

test("interaction: custom events on a custom target, and disarming removes every listener", () => {
  const target = new FakeTarget()
  const stop = interactionTrigger(["click", "touchstart"], () => target as unknown as EventTarget).arm()
  expect(target.count()).toBe(2)
  stop()
  expect(target.count()).toBe(0)
})

test("element visible: observes with rootMargin 100px and resolves on the first intersecting entry, then disconnects", async () => {
  const el = {} as Element
  const handle = elementTrigger("visible", () => el)
  handle.arm()
  const observer = FakeObserver.all[0]!
  expect(observer.options).toEqual({ rootMargin: "100px" })
  expect(observer.observed).toEqual([el])
  observer.callback([{ isIntersecting: false }])
  expect(await settled(handle.promise)).toBe(false)
  observer.callback([{ isIntersecting: true }])
  expect(await settled(handle.promise)).toBe(true)
  expect(observer.disconnected).toBe(true)
})

test("element visible: without IntersectionObserver the script is not held back; a missing element waits", async () => {
  delete (globalThis as Record<string, unknown>).IntersectionObserver
  const handle = elementTrigger("visible", () => ({}) as Element)
  handle.arm()
  expect(await settled(handle.promise)).toBe(true)
  const missing = elementTrigger("visible", () => null)
  missing.arm()
  expect(await settled(missing.promise)).toBe(false)
})

test('element "mouseover" and a list of events listen on the element and clean up', async () => {
  const hover = new FakeTarget()
  const handle = elementTrigger("mouseover", () => hover as unknown as Element)
  handle.arm()
  expect([...hover.listeners.keys()]).toEqual(["mouseover"])
  hover.emit("mouseover")
  expect(await settled(handle.promise)).toBe(true)
  expect(hover.count()).toBe(0)

  const many = new FakeTarget()
  const stop = elementTrigger(["focus", "click"], () => many as unknown as Element).arm()
  expect(many.count()).toBe(2)
  stop()
  expect(many.count()).toBe(0)
})

test("element click: a facade the page script marked before arming loads at once", async () => {
  const facade = Object.assign(new FakeTarget(), { __hamurClicked: true })
  const handle = elementTrigger(["click"], () => facade as unknown as Element)
  handle.arm()
  expect(await settled(handle.promise)).toBe(true)
  expect(facade.count()).toBe(0)
})

test("the facade script marks the closest [data-hamur-facade] of a click, captured on window, where the page stops it before hydration, and is the one static head script", () => {
  const listeners: Array<{ name: string; run: (event: unknown) => void; capture: boolean }> = []
  class FakeElement {
    __hamurClicked?: boolean
    constructor(readonly facade: FakeElement | null) {}
    closest(selector: string): FakeElement | null {
      expect(selector).toBe("[data-hamur-facade]")
      return this.facade
    }
  }
  const addEventListener = (name: string, run: (event: unknown) => void, capture: boolean) =>
    listeners.push({ name, run, capture })
  new Function("addEventListener", "Element", FACADE_SCRIPT)(addEventListener, FakeElement)
  expect(listeners.map(({ name, capture }) => [name, capture])).toEqual([["click", true]])
  const facade = new FakeElement(null)
  const inside = new FakeElement(facade)
  const outside = new FakeElement(null)
  listeners[0]!.run({ target: outside })
  listeners[0]!.run({ target: {} })
  expect(facade.__hamurClicked).toBeUndefined()
  listeners[0]!.run({ target: inside })
  expect(facade.__hamurClicked).toBe(true)
  expect(facadeHead()).toEqual({ script: [{ key: "hamur-facade", innerHTML: FACADE_SCRIPT, tagPosition: "head" }] })
})

test("a trigger's description is kept for html and rebuilt from it", () => {
  expect(specOf(idleTrigger({ timeout: 40 }).promise)).toEqual({ kind: "idle", timeout: 40 })
  expect(specOf(interactionTrigger(["click"]).promise)).toEqual({ kind: "interaction", events: ["click"] })
  expect(specOf(interactionTrigger(["click"], () => null, "#a").promise)).toEqual({
    kind: "interaction",
    events: ["click"],
    target: "#a",
  })
  expect(specOf(elementTrigger("visible", () => null, "#b").promise)).toEqual({
    kind: "element",
    trigger: "visible",
    el: "#b",
  })
  expect(specOf(elementTrigger("visible", () => null).promise)).toBeUndefined()
  const el = {} as Element
  Object.assign(globalThis, { document: { querySelector: (selector: string) => (selector === "#b" ? el : null) } })
  fromSpec({ kind: "element", trigger: "visible", el: "#b" }).arm()
  expect(FakeObserver.all[0]!.observed).toEqual([el])
})
