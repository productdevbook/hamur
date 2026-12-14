import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import { hydrateOnAttribute, hydrateWrapper, parseHydrateOn, replayInteraction, whenTriggered } from "./hydrate-on.ts"
import type { HydrateOn } from "./hydrate-on.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

class FakeElement extends EventTarget {
  isConnected = true
  parent: FakeElement | null = null
  firstElementChild: FakeElement | null = null
  rest: FakeElement[] = []
  display = "block"
  get children(): FakeElement[] {
    return this.firstElementChild ? [this.firstElementChild, ...this.rest] : this.rest
  }
  get parentElement(): FakeElement | null {
    return this.parent
  }
  ownerDocument: { defaultView: FakeElement } | null = null
  listeners = new Map<string, number>()
  override addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: AddEventListenerOptions | boolean,
  ): void {
    this.listeners.set(type, (this.listeners.get(type) ?? 0) + 1)
    super.addEventListener(type, listener, options)
  }
  override removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: EventListenerOptions | boolean,
  ): void {
    this.listeners.set(type, (this.listeners.get(type) ?? 0) - 1)
    super.removeEventListener(type, listener, options)
  }
  contains(node: unknown): boolean {
    for (let current = node as FakeElement | null; current; current = current.parent) if (current === this) return true
    return false
  }
  held(): number {
    let count = 0
    for (const value of this.listeners.values()) count += value
    return count
  }
}

class FakeObserver {
  static all: FakeObserver[] = []
  observed: unknown[] = []
  disconnected = false
  constructor(
    readonly callback: (entries: Array<{ isIntersecting: boolean }>) => void,
    readonly options: { rootMargin?: string },
  ) {
    FakeObserver.all.push(this)
  }
  observe(target: unknown): void {
    this.observed.push(target)
  }
  disconnect(): void {
    this.disconnected = true
  }
  enter(isIntersecting: boolean): void {
    this.callback([{ isIntersecting }])
  }
}

class FakeQuery {
  static all: FakeQuery[] = []
  listeners = new Set<(event: { matches: boolean }) => void>()
  constructor(
    readonly media: string,
    public matches: boolean,
  ) {
    FakeQuery.all.push(this)
  }
  addEventListener(_type: string, listener: (event: { matches: boolean }) => void): void {
    this.listeners.add(listener)
  }
  removeEventListener(_type: string, listener: (event: { matches: boolean }) => void): void {
    this.listeners.delete(listener)
  }
  change(matches: boolean): void {
    this.matches = matches
    for (const listener of [...this.listeners]) listener({ matches })
  }
}

const idle = {
  requests: [] as Array<{ id: number; callback: () => void; timeout: number | undefined }>,
  cancelled: [] as number[],
}
let mediaMatches = false
let win = new FakeElement()
const g = globalThis as Record<string, unknown>
const KEYS = [
  "IntersectionObserver",
  "matchMedia",
  "requestIdleCallback",
  "cancelIdleCallback",
  "getComputedStyle",
] as const
const saved = new Map<string, PropertyDescriptor | undefined>()

function install(key: string, value: unknown): void {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
}

beforeEach(() => {
  FakeObserver.all = []
  FakeQuery.all = []
  idle.requests = []
  idle.cancelled = []
  mediaMatches = false
  win = new FakeElement()
  for (const key of KEYS) saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
  install("IntersectionObserver", FakeObserver)
  install("matchMedia", (media: string) => new FakeQuery(media, mediaMatches))
  install("requestIdleCallback", (callback: () => void, options?: { timeout?: number }) => {
    const id = idle.requests.length + 1
    idle.requests.push({ id, callback, timeout: options?.timeout })
    return id
  })
  install("cancelIdleCallback", (id: number) => idle.cancelled.push(id))
  install("getComputedStyle", (el: FakeElement) => ({ display: el.display }))
})

afterEach(() => {
  jest.useRealTimers()
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete g[key]
  }
})

function element(): FakeElement {
  const el = new FakeElement()
  el.ownerDocument = { defaultView: win }
  const child = new FakeElement()
  child.parent = el
  el.firstElementChild = child
  return el
}

function inside(el: FakeElement): FakeElement {
  return el.firstElementChild!
}

function reach(target: FakeElement, event: Event): Event {
  let wrapper = target
  while (wrapper.parent) wrapper = wrapper.parent
  Object.defineProperty(event, "target", { value: target, configurable: true })
  ;(event.type === "pointerenter" ? wrapper : win).dispatchEvent(event)
  return event
}

function listening(el: FakeElement): number {
  return win.held() + el.held()
}

const clickEvent = () => new Event("click", { cancelable: true, bubbles: true })

function counted(promise: Promise<void>): { count: number } {
  const state = { count: 0 }
  void promise.then(() => state.count++)
  return state
}

async function flush(): Promise<void> {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

const asElement = (el: FakeElement) => el as unknown as Element

test('"load" resolves at once', async () => {
  const fired = counted(whenTriggered(asElement(element()), "load"))
  await flush()
  expect(fired.count).toBe(1)
})

test('"never" never resolves and holds no timer, listener or observer', async () => {
  jest.useFakeTimers()
  const el = element()
  const fired = counted(whenTriggered(asElement(el), "never"))
  jest.advanceTimersByTime(1e9)
  await flush()
  expect(fired.count).toBe(0)
  expect(jest.getTimerCount()).toBe(0)
  expect(el.held()).toBe(0)
  expect(FakeObserver.all).toHaveLength(0)
  expect(FakeQuery.all).toHaveLength(0)
})

test('"idle" waits for requestIdleCallback with a 2000 ms timeout, or the one given', async () => {
  const fired = counted(whenTriggered(asElement(element()), "idle"))
  counted(whenTriggered(asElement(element()), "idle", { timeout: 500 }))
  expect(idle.requests.map((request) => request.timeout)).toEqual([2000, 500])
  await flush()
  expect(fired.count).toBe(0)
  idle.requests[0]!.callback()
  idle.requests[0]!.callback()
  await flush()
  expect(fired.count).toBe(1)
})

test('"idle" falls back to a 200 ms timer without requestIdleCallback', async () => {
  delete g.requestIdleCallback
  jest.useFakeTimers()
  const fired = counted(whenTriggered(asElement(element()), "idle"))
  jest.advanceTimersByTime(199)
  await flush()
  expect(fired.count).toBe(0)
  jest.advanceTimersByTime(1)
  await flush()
  expect(fired.count).toBe(1)
  expect(jest.getTimerCount()).toBe(0)
})

test('"visible" observes the element child with rootMargin "0px" and fires once on intersection', async () => {
  const el = element()
  const fired = counted(whenTriggered(asElement(el), "visible"))
  const observer = FakeObserver.all[0]!
  expect(observer.observed).toEqual([el.firstElementChild])
  expect(observer.options.rootMargin).toBe("0px")
  observer.enter(false)
  await flush()
  expect(fired.count).toBe(0)
  observer.enter(true)
  observer.enter(true)
  await flush()
  expect(fired.count).toBe(1)
  expect(observer.disconnected).toBe(true)
})

test('"visible" passes rootMargin and observes the wrapper when it has no element child', () => {
  const el = new FakeElement()
  void whenTriggered(asElement(el), "visible", { rootMargin: "200px" })
  expect(FakeObserver.all[0]!.options.rootMargin).toBe("200px")
  expect(FakeObserver.all[0]!.observed).toEqual([el])
})

function childOf(parent: FakeElement, display = "block"): FakeElement {
  const child = new FakeElement()
  child.parent = parent
  child.display = display
  if (parent.firstElementChild) parent.rest.push(child)
  else parent.firstElementChild = child
  return child
}

test('"visible" observes every element child, and the children of one with display: contents in its place', async () => {
  const el = new FakeElement()
  el.display = "contents"
  const first = childOf(el)
  const wrapper = childOf(el, "contents")
  const inner = childOf(wrapper)
  const last = childOf(el)
  const fired = counted(whenTriggered(asElement(el), "visible"))
  const observer = FakeObserver.all[0]!
  expect(observer.observed).toEqual([first, inner, last])
  observer.callback([{ isIntersecting: false }, { isIntersecting: true }])
  await flush()
  expect(fired.count).toBe(1)
})

test('"visible" of an empty element with display: contents observes an absolutely placed span inside it until it fires', async () => {
  const el = new FakeElement()
  el.display = "contents"
  const appended: FakeElement[] = []
  const created: Array<{ position?: string }> = []
  Object.assign(el, {
    ownerDocument: {
      defaultView: win,
      createElement: (tag: string) => {
        const span = Object.assign(new FakeElement(), {
          tag,
          style: {} as { position?: string },
          removed: false,
          remove() {
            span.removed = true
          },
        })
        created.push(span.style)
        return span
      },
    },
    append: (child: FakeElement) => void appended.push(child),
  })
  const fired = counted(whenTriggered(asElement(el), "visible"))
  const observer = FakeObserver.all[0]!
  expect(appended).toHaveLength(1)
  expect(appended[0]).toMatchObject({ tag: "span", removed: false })
  expect(created).toEqual([{ position: "absolute" }])
  expect(observer.observed).toEqual(appended)
  observer.enter(true)
  await flush()
  expect(fired.count).toBe(1)
  expect(appended[0]).toMatchObject({ removed: true })
})

test('"interaction" fires on the first of pointerenter, focusin and click, listening until the replay', async () => {
  for (const type of ["pointerenter", "focusin", "click"]) {
    const el = element()
    const fired = counted(whenTriggered(asElement(el), "interaction"))
    expect([...win.listeners.keys()]).toEqual(["focusin", "click"])
    expect([...el.listeners.keys()]).toEqual(["pointerenter"])
    reach(inside(el), new Event(type, { cancelable: true }))
    reach(inside(el), new Event(type, { cancelable: true }))
    await flush()
    expect(fired.count).toBe(1)
    expect(listening(el)).toBe(3)
    replayInteraction(asElement(el))
    expect(listening(el)).toBe(0)
  }
})

test('"interaction" ignores events outside the wrapper', async () => {
  const el = element()
  const fired = counted(whenTriggered(asElement(el), "interaction"))
  const outside = new FakeElement()
  const click = reach(outside, clickEvent())
  reach(outside, new Event("pointerenter"))
  await flush()
  expect(fired.count).toBe(0)
  expect(click.defaultPrevented).toBe(false)
})

test('"interaction" listens to the events given', async () => {
  const el = element()
  const fired = counted(whenTriggered(asElement(el), "interaction", { events: ["keydown"] }))
  reach(inside(el), clickEvent())
  await flush()
  expect(fired.count).toBe(0)
  reach(inside(el), new Event("keydown"))
  await flush()
  expect(fired.count).toBe(1)
  replayInteraction(asElement(el))
  expect(listening(el)).toBe(0)
})

test("a click caught at window capture before hydration is held and replayed once on its target", async () => {
  const el = element()
  const fired = counted(whenTriggered(asElement(el), "interaction"))
  const click = reach(inside(el), clickEvent())
  expect(click.defaultPrevented).toBe(true)
  await flush()
  expect(fired.count).toBe(1)
  const received: Event[] = []
  inside(el).addEventListener("click", (event) => received.push(event))
  replayInteraction(asElement(el))
  replayInteraction(asElement(el))
  expect(received).toHaveLength(1)
  expect(received[0]!.type).toBe("click")
  expect(received[0]!.bubbles).toBe(true)
  expect(received[0]!.defaultPrevented).toBe(false)
  expect(listening(el)).toBe(0)
})

test("a hover that fires the trigger keeps recording, so a click before the load is replayed once", async () => {
  const el = element()
  const fired = counted(whenTriggered(asElement(el), "interaction"))
  reach(inside(el), new Event("pointerenter"))
  await flush()
  expect(fired.count).toBe(1)
  const first = reach(inside(el), clickEvent())
  const second = reach(inside(el), clickEvent())
  expect(first.defaultPrevented).toBe(true)
  expect(second.defaultPrevented).toBe(true)
  let clicks = 0
  inside(el).addEventListener("click", () => clicks++)
  replayInteraction(asElement(el))
  expect(clicks).toBe(1)
  expect(listening(el)).toBe(0)
  const after = reach(inside(el), clickEvent())
  expect(after.defaultPrevented).toBe(false)
  replayInteraction(asElement(el))
  expect(clicks).toBe(1)
})

test("pointerenter and focusin are not replayed, and a click on a removed target is dropped", async () => {
  const el = element()
  void whenTriggered(asElement(el), "interaction")
  reach(inside(el), new Event("pointerenter"))
  reach(inside(el), new Event("focusin"))
  await flush()
  let events = 0
  for (const type of ["click", "pointerenter", "focusin"]) inside(el).addEventListener(type, () => events++)
  replayInteraction(asElement(el))
  expect(events).toBe(0)

  const gone = element()
  void whenTriggered(asElement(gone), "interaction")
  reach(inside(gone), clickEvent())
  inside(gone).isConnected = false
  let goneClicks = 0
  inside(gone).addEventListener("click", () => goneClicks++)
  replayInteraction(asElement(gone))
  expect(goneClicks).toBe(0)
})

test("{ media } resolves at once when it matches, else on the change that makes it match", async () => {
  mediaMatches = true
  const now = counted(whenTriggered(asElement(element()), { media: "(min-width: 1px)" }))
  await flush()
  expect(now.count).toBe(1)
  expect(FakeQuery.all[0]!.listeners.size).toBe(0)

  mediaMatches = false
  const later = counted(whenTriggered(asElement(element()), { media: "(min-width: 900px)" }))
  const query = FakeQuery.all[1]!
  expect(query.media).toBe("(min-width: 900px)")
  query.change(false)
  await flush()
  expect(later.count).toBe(0)
  query.change(true)
  query.change(true)
  await flush()
  expect(later.count).toBe(1)
  expect(query.listeners.size).toBe(0)
})

test("{ time } resolves after the given milliseconds", async () => {
  jest.useFakeTimers()
  const fired = counted(whenTriggered(asElement(element()), { time: 1500 }))
  jest.advanceTimersByTime(1499)
  await flush()
  expect(fired.count).toBe(0)
  jest.advanceTimersByTime(1)
  await flush()
  expect(fired.count).toBe(1)
  expect(jest.getTimerCount()).toBe(0)
})

test("an abort before the trigger releases every timer, listener and observer and leaves the promise pending", async () => {
  jest.useFakeTimers()
  const triggers: HydrateOn[] = ["idle", "visible", "interaction", { media: "(min-width: 900px)" }, { time: 1000 }]
  const controller = new AbortController()
  const el = element()
  const fired = triggers.map((on) => counted(whenTriggered(asElement(el), on, { signal: controller.signal })))
  delete g.requestIdleCallback
  const fallback = counted(whenTriggered(asElement(el), "idle", { signal: controller.signal }))
  expect(jest.getTimerCount()).toBe(2)
  controller.abort()
  expect(idle.cancelled).toEqual([1])
  expect(FakeObserver.all[0]!.disconnected).toBe(true)
  expect(listening(el)).toBe(0)
  expect(FakeQuery.all[0]!.listeners.size).toBe(0)
  expect(jest.getTimerCount()).toBe(0)
  idle.requests[0]!.callback()
  FakeObserver.all[0]!.enter(true)
  const late = reach(inside(el), clickEvent())
  jest.advanceTimersByTime(1e6)
  await flush()
  expect([...fired, fallback].map((state) => state.count)).toEqual([0, 0, 0, 0, 0, 0])
  expect(late.defaultPrevented).toBe(false)
})

test("an aborted signal and an abort after firing hold nothing", async () => {
  const el = element()
  const pending = counted(whenTriggered(asElement(el), "interaction", { signal: AbortSignal.abort() }))
  expect(listening(el)).toBe(0)
  const controller = new AbortController()
  const fired = counted(whenTriggered(asElement(el), "interaction", { signal: controller.signal }))
  reach(inside(el), new Event("focusin"))
  expect(listening(el)).toBe(3)
  controller.abort()
  await flush()
  expect(pending.count).toBe(0)
  expect(fired.count).toBe(1)
  expect(listening(el)).toBe(0)
  let clicks = 0
  inside(el).addEventListener("click", () => clicks++)
  replayInteraction(asElement(el))
  expect(clicks).toBe(0)
})

test("an unknown trigger and a bad time throw the documented TypeErrors", () => {
  const el = asElement(element())
  expect(() => whenTriggered(el, "hover" as HydrateOn)).toThrow(
    new TypeError(
      'defineLazyHydrationComponent: unknown trigger "hover"; use load, idle, visible, interaction, never, { media } or { time }',
    ),
  )
  expect(() => whenTriggered(el, { time: -1 })).toThrow(
    diagnostic("HAMUR_E3028", "defineLazyHydrationComponent: time must be a number of milliseconds (got -1)"),
  )
  expect(() => hydrateOnAttribute({ time: Number.POSITIVE_INFINITY })).toThrow(
    "time must be a number of milliseconds (got Infinity)",
  )
  expect(() => hydrateOnAttribute({ media: 1 } as unknown as HydrateOn)).toThrow('unknown trigger {"media":1}')
  expect(() => hydrateOnAttribute({ media: "a", time: 1 } as unknown as HydrateOn)).toThrow(TypeError)
  expect(() => parseHydrateOn("hover")).toThrow('unknown trigger "hover"')
  expect(() => parseHydrateOn("time:")).toThrow("got NaN")
  expect(() => parseHydrateOn("time:soon")).toThrow("got NaN")
})

test("hydrateOnAttribute and parseHydrateOn are inverses", () => {
  const triggers: HydrateOn[] = [
    "load",
    "idle",
    "visible",
    "interaction",
    "never",
    { media: "(min-width: 768px) and (hover: hover)" },
    { time: 0 },
    { time: 2500 },
  ]
  for (const on of triggers) expect(parseHydrateOn(hydrateOnAttribute(on))).toEqual(on)
  expect(hydrateOnAttribute({ media: "(prefers-reduced-motion: no-preference)" })).toBe(
    "media:(prefers-reduced-motion: no-preference)",
  )
  expect(hydrateOnAttribute({ time: 300 })).toBe("time:300")
})

test("hydrateWrapper escapes the serialized trigger", () => {
  expect(hydrateWrapper("visible", "<p>x</p>")).toBe('<hamur-hydrate on="visible"><p>x</p></hamur-hydrate>')
  const html = hydrateWrapper({ media: '"><script>alert(1)</script>' }, "")
  expect(html).toBe('<hamur-hydrate on="media:&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"></hamur-hydrate>')
  expect(parseHydrateOn('media:"><script>alert(1)</script>')).toEqual({ media: '"><script>alert(1)</script>' })
})
