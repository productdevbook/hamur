import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import type { AppContext } from "./app.ts"
import {
  announcerActions,
  announcerRole,
  createAnnouncer,
  createRouteAnnouncer,
  disposeAnnouncers,
  hideAnnouncer,
  pageAnnouncement,
  resetAnnouncerClaims,
  writeRouteAnnouncer,
} from "./announcer.ts"

class Fake {
  id = ""
  tag = ""
  attrs = new Map<string, string>()
  style = { cssText: "" }
  textContent = ""
  removed = false
  children: Fake[] = []
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value)
  }
  removeAttribute(name: string) {
    this.attrs.delete(name)
  }
  remove() {
    this.removed = true
    const at = body.children.indexOf(this)
    if (at >= 0) body.children.splice(at, 1)
  }
  matches(selector: string) {
    return this.tag === selector
  }
  querySelectorAll(selector: string): Fake[] {
    return this.children.flatMap((child) => [
      ...(child.matches(selector) ? [child] : []),
      ...child.querySelectorAll(selector),
    ])
  }
}

let body: Fake
let title: string
const saved = Object.getOwnPropertyDescriptor(globalThis, "document")

beforeEach(() => {
  body = new Fake()
  title = ""
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    writable: true,
    value: {
      get title() {
        return title
      },
      body: { children: body.children, append: (element: Fake) => body.children.push(element) },
      createElement: () => new Fake(),
    },
  })
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
  if (saved) Object.defineProperty(globalThis, "document", saved)
  else delete (globalThis as Record<string, unknown>).document
})

const app = (config?: AppContext["config"]["routeAnnouncer"], server = false): AppContext =>
  ({
    config: { public: {}, ...(config === undefined ? {} : { routeAnnouncer: config }) },
    ...(server ? { event: {} } : {}),
  }) as unknown as AppContext
const regionOf = (id: string) => body.children.find((element) => element.id === id)

test("the route announcer reads app.routeAnnouncer: polite by default, assertive, off, or disabled", () => {
  expect(createRouteAnnouncer(app()).get()).toEqual({ message: "", politeness: "polite" })
  expect(createRouteAnnouncer(app()).enabled).toBe(true)
  expect(createRouteAnnouncer(app({ politeness: "assertive" })).get().politeness).toBe("assertive")
  expect(createRouteAnnouncer(app({ politeness: "off" })).get().politeness).toBe("off")
  expect(createRouteAnnouncer(app({})).get().politeness).toBe("polite")
  expect(createRouteAnnouncer(app(false)).enabled).toBe(false)
})

test("there is one route announcer per app", () => {
  const one = app()
  expect(createRouteAnnouncer(one)).toBe(createRouteAnnouncer(one))
  expect(createRouteAnnouncer(one)).not.toBe(createRouteAnnouncer(app()))
  expect(createAnnouncer(one)).toBe(createAnnouncer(one))
})

test("set clears the region at once and writes the text 50 ms later", () => {
  const store = createRouteAnnouncer(app())
  const seen: string[] = []
  store.subscribe(() => seen.push(store.get().message))
  store.set("Results")
  expect(store.get().message).toBe("")
  jest.advanceTimersByTime(49)
  expect(store.get().message).toBe("")
  jest.advanceTimersByTime(1)
  expect(store.get().message).toBe("Results")
  expect(seen).toEqual(["Results"])
})

test("the same text twice in a row is cleared and set again", () => {
  const store = createRouteAnnouncer(app())
  const seen: string[] = []
  store.subscribe(() => seen.push(store.get().message))
  store.set("About")
  jest.advanceTimersByTime(50)
  store.set("About")
  expect(store.get().message).toBe("")
  jest.advanceTimersByTime(50)
  expect(seen).toEqual(["About", "", "About"])
})

test("a newer set inside the gap replaces the older text", () => {
  const store = createRouteAnnouncer(app())
  store.set("one")
  jest.advanceTimersByTime(20)
  store.set("two")
  jest.advanceTimersByTime(49)
  expect(store.get().message).toBe("")
  jest.advanceTimersByTime(1)
  expect(store.get().message).toBe("two")
})

test("polite and assertive write the politeness before the text", () => {
  const store = createRouteAnnouncer(app())
  const seen: Array<[string, string]> = []
  store.subscribe(() => seen.push([store.get().politeness, store.get().message]))
  store.assertive("Failed")
  jest.advanceTimersByTime(50)
  store.polite("Done")
  jest.advanceTimersByTime(50)
  expect(seen).toEqual([
    ["assertive", ""],
    ["assertive", "Failed"],
    ["polite", ""],
    ["polite", "Done"],
  ])
  store.set("Again")
  expect(store.get().politeness).toBe("polite")
})

test("a set without a politeness uses the configured one", () => {
  const store = createRouteAnnouncer(app({ politeness: "assertive" }))
  store.set("a")
  expect(store.get().politeness).toBe("assertive")
  store.polite("b")
  expect(store.get().politeness).toBe("polite")
  store.set("c")
  expect(store.get().politeness).toBe("assertive")
})

test("the navigator's region is created on the first announcement with aria-live, aria-atomic, role and a hiding style", () => {
  const store = createRouteAnnouncer(app())
  expect(regionOf("__hamur_announcer")).toBeUndefined()
  store.set("Hello")
  const region = regionOf("__hamur_announcer")!
  expect(region.attrs.get("aria-live")).toBe("polite")
  expect(region.attrs.get("aria-atomic")).toBe("true")
  expect(region.attrs.get("role")).toBe("status")
  expect(region.style.cssText).toContain("clip:rect(0,0,0,0)")
  expect(region.textContent).toBe("")
  jest.advanceTimersByTime(50)
  expect(region.textContent).toBe("Hello")
  expect(body.children).toHaveLength(1)
})

test("a region whose body a swap replaced goes into the new body, empty, before its next text", () => {
  const store = createRouteAnnouncer(app())
  store.set("Old")
  jest.advanceTimersByTime(50)
  const region = regionOf("__hamur_announcer")!
  Object.assign(region, { isConnected: false })
  body.children.splice(0)
  store.set("New")
  expect(body.children).toEqual([region])
  expect(region.textContent).toBe("")
  jest.advanceTimersByTime(50)
  expect(region.textContent).toBe("New")
})

test("assertive gives role alert and off gives no role", () => {
  const loud = createRouteAnnouncer(app({ politeness: "assertive" }))
  loud.set("x")
  expect(regionOf("__hamur_announcer")!.attrs.get("aria-live")).toBe("assertive")
  expect(regionOf("__hamur_announcer")!.attrs.get("role")).toBe("alert")
  loud.set("y", "off")
  expect(regionOf("__hamur_announcer")!.attrs.get("aria-live")).toBe("off")
  expect(regionOf("__hamur_announcer")!.attrs.has("role")).toBe(false)
  expect(announcerRole("polite")).toBe("status")
  expect(announcerRole("assertive")).toBe("alert")
  expect(announcerRole("off")).toBeUndefined()
})

test("under routeAnnouncer false the navigator creates no region", () => {
  const store = createRouteAnnouncer(app(false))
  store.set("x")
  jest.advanceTimersByTime(50)
  expect(body.children).toHaveLength(0)
  expect(store.get().message).toBe("x")
})

test("a mounted RouteAnnouncer removes the navigator's region, and the last unmount creates it again", () => {
  const store = createRouteAnnouncer(app())
  store.set("x")
  const first = regionOf("__hamur_announcer")!
  const unmountA = store.mount()
  expect(first.removed).toBe(true)
  expect(body.children).toHaveLength(0)
  store.set("y")
  expect(body.children).toHaveLength(0)
  const unmountB = store.mount()
  unmountA()
  unmountA()
  expect(body.children).toHaveLength(0)
  unmountB()
  expect(body.children).toHaveLength(1)
  expect(regionOf("__hamur_announcer")).toBeDefined()
})

test("a set during a navigation replaces that navigation's text", () => {
  const store = createRouteAnnouncer(app())
  const token = store.begin()
  store.set("Results", "assertive")
  jest.advanceTimersByTime(100)
  expect(store.get().message).toBe("")
  store.finish(token, "Search")
  jest.advanceTimersByTime(50)
  expect(store.get()).toEqual({ message: "Results", politeness: "assertive" })
})

test("the last set during a navigation wins", () => {
  const store = createRouteAnnouncer(app())
  const token = store.begin()
  store.polite("one")
  store.polite("two")
  store.finish(token, "page")
  jest.advanceTimersByTime(50)
  expect(store.get().message).toBe("two")
})

test("a navigation without a call announces its own text, and a later set announces at once", () => {
  const store = createRouteAnnouncer(app())
  const token = store.begin()
  store.finish(token, "About")
  jest.advanceTimersByTime(50)
  expect(store.get().message).toBe("About")
  store.set("Later")
  jest.advanceTimersByTime(50)
  expect(store.get().message).toBe("Later")
})

test("a navigation's text given as a function is read once, when the 50 ms timer writes it", () => {
  const store = createRouteAnnouncer(app())
  const token = store.begin()
  let reads = 0
  store.finish(token, () => {
    reads++
    return "Docs"
  })
  jest.advanceTimersByTime(49)
  expect(reads).toBe(0)
  expect(store.get().message).toBe("")
  jest.advanceTimersByTime(1)
  expect(reads).toBe(1)
  expect(store.get().message).toBe("Docs")
  jest.advanceTimersByTime(100)
  expect(reads).toBe(1)
})

test("a set during a navigation replaces its function, which is never called", () => {
  const store = createRouteAnnouncer(app())
  const token = store.begin()
  store.set("Results")
  let reads = 0
  store.finish(token, () => {
    reads++
    return "Search"
  })
  jest.advanceTimersByTime(50)
  expect(store.get().message).toBe("Results")
  expect(reads).toBe(0)
})

test("an aborted or superseded navigation announces nothing and drops the text a call set", () => {
  const store = createRouteAnnouncer(app())
  const first = store.begin()
  store.set("dropped")
  const second = store.begin()
  store.finish(first, "stale")
  jest.advanceTimersByTime(100)
  expect(store.get().message).toBe("")
  store.abort(second)
  store.set("free")
  jest.advanceTimersByTime(50)
  expect(store.get().message).toBe("free")
  const third = store.begin()
  store.abort(third)
  store.finish(third, "late")
  jest.advanceTimersByTime(100)
  expect(store.get().message).toBe("free")
})

test("on the server the route announcer is inert", () => {
  const store = createRouteAnnouncer(app(undefined, true))
  store.set("x")
  jest.advanceTimersByTime(100)
  expect(store.get()).toEqual({ message: "", politeness: "polite" })
  expect(body.children).toHaveLength(0)
})

test("dispose stops the timer and removes the region", () => {
  const one = app()
  const store = createRouteAnnouncer(one)
  store.set("x")
  expect(body.children).toHaveLength(1)
  disposeAnnouncers(one)
  expect(body.children).toHaveLength(0)
  jest.advanceTimersByTime(100)
  expect(store.get().message).toBe("")
})

test("the page announcer writes into the polite and the assertive region, each with its own aria-live", () => {
  const store = createAnnouncer(app())
  store.assertive("Saved")
  const assertive = regionOf("__hamur_announcer_assertive")!
  const polite = regionOf("__hamur_announcer_polite")!
  expect(assertive.attrs.get("aria-live")).toBe("assertive")
  expect(assertive.attrs.get("role")).toBe("alert")
  expect(polite.attrs.get("aria-live")).toBe("polite")
  expect(polite.attrs.get("role")).toBe("status")
  expect(assertive.textContent).toBe("")
  jest.advanceTimersByTime(50)
  expect(assertive.textContent).toBe("Saved")
  expect(polite.textContent).toBe("")
  expect(store.get()).toEqual({
    message: "Saved",
    politeness: "assertive",
    regions: { polite: "", assertive: "Saved" },
  })
})

test("the same page text twice is cleared and set again, and set defaults to polite", () => {
  const store = createAnnouncer(app())
  const seen: string[] = []
  store.subscribe(() => seen.push(store.get().regions.polite))
  store.set("Saved")
  jest.advanceTimersByTime(50)
  store.set("Saved")
  jest.advanceTimersByTime(50)
  expect(seen).toEqual(["", "Saved", "", "Saved"])
})

test("useAnnouncer({ politeness }) is the default of its set", () => {
  const store = createAnnouncer(app())
  const actions = announcerActions(store, "assertive")
  actions.set("a")
  expect(store.get().politeness).toBe("assertive")
  actions.set("b", "polite")
  expect(store.get().politeness).toBe("polite")
  announcerActions(store).set("c")
  expect(store.get().politeness).toBe("polite")
  actions.polite("d")
  expect(store.get().politeness).toBe("polite")
})

test("a mounted Announcer removes the regions the store made, and the store makes none while it is mounted", () => {
  const store = createAnnouncer(app())
  store.polite("x")
  expect(body.children).toHaveLength(2)
  const unmount = store.mount()
  expect(body.children).toHaveLength(0)
  store.assertive("y")
  expect(body.children).toHaveLength(0)
  unmount()
  store.assertive("z")
  expect(body.children).toHaveLength(2)
})

test("on the server the page announcer is inert", () => {
  const store = createAnnouncer(app(undefined, true))
  store.assertive("x")
  jest.advanceTimersByTime(100)
  expect(store.get().regions).toEqual({ polite: "", assertive: "" })
  expect(body.children).toHaveLength(0)
})

test("hideAnnouncer and writeRouteAnnouncer write through the element", () => {
  const element = new Fake()
  hideAnnouncer(element as unknown as HTMLElement)
  expect(element.style.cssText).toContain("position:absolute")
  writeRouteAnnouncer(element as unknown as Element, { message: "Hi", politeness: "assertive" })
  expect([
    element.attrs.get("aria-live"),
    element.attrs.get("aria-atomic"),
    element.attrs.get("role"),
    element.textContent,
  ]).toEqual(["assertive", "true", "alert", "Hi"])
  writeRouteAnnouncer(element as unknown as Element, { message: "", politeness: "off" })
  expect(element.attrs.has("role")).toBe(false)
})

test("the text of a navigation is the title, else the first h1 among the entering elements, else the path", () => {
  const root = new Fake()
  const heading = new Fake()
  heading.tag = "h1"
  heading.textContent = "  The   heading "
  const main = new Fake()
  main.tag = "main"
  main.children.push(heading)
  const empty = new Fake()
  empty.tag = "h1"
  title = "Page title"
  expect(pageAnnouncement([main as unknown as Element], root as unknown as Element, "/a")).toBe("Page title")
  title = ""
  expect(pageAnnouncement([main as unknown as Element], root as unknown as Element, "/a")).toBe("The heading")
  expect(
    pageAnnouncement([empty as unknown as Element, heading as unknown as Element], root as unknown as Element, "/a"),
  ).toBe("The heading")
  expect(pageAnnouncement([empty as unknown as Element], root as unknown as Element, "/a")).toBe("/a")
  root.children.push(heading)
  expect(pageAnnouncement([], root as unknown as Element, "/a")).toBe("The heading")
  expect(pageAnnouncement([new Fake() as unknown as Element], root as unknown as Element, "/a")).toBe("/a")
})

test("only the first claimed RouteAnnouncer speaks; a release hands the claim over", () => {
  const store = createRouteAnnouncer(app())
  const a = {}
  const b = {}
  expect(store.claim(a)).toBe(true)
  expect(store.claim(a)).toBe(true)
  expect(store.claim(b)).toBe(false)
  store.release(a)
  expect(store.claim(b)).toBe(true)
})

test("after dispose the route store makes no element and no timer, even when a mounted component unmounts later", () => {
  const one = app()
  const store = createRouteAnnouncer(one)
  const unmount = store.mount()
  disposeAnnouncers(one)
  unmount()
  expect(body.children).toHaveLength(0)
  store.set("late")
  jest.advanceTimersByTime(100)
  expect(store.get().message).toBe("")
  expect(body.children).toHaveLength(0)
})

test("after dispose the page store makes no element and no timer", () => {
  const one = app()
  const store = createAnnouncer(one)
  disposeAnnouncers(one)
  store.assertive("late")
  jest.advanceTimersByTime(100)
  expect(body.children).toHaveLength(0)
  expect(store.get().regions.assertive).toBe("")
})

test("an owner that releases promotes the next claim, and a new render pass drops every claim", () => {
  const one = app()
  const store = createRouteAnnouncer(one)
  const promoted: string[] = []
  const a = {}
  const b = {}
  store.claim(a)
  expect(store.claim(b, () => promoted.push("b"))).toBe(false)
  store.release(a)
  expect(promoted).toEqual(["b"])
  expect(store.claim(b)).toBe(true)
  expect(store.claim(a)).toBe(false)
  resetAnnouncerClaims(one)
  expect(store.claim(a)).toBe(true)
})
