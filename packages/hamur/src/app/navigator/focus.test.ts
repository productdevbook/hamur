import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { Navigator, NavigatorOptions } from "./index.ts"
import type { AppContext } from "../app.ts"
import { FakeEl } from "../../../../../tests/utils/fake-element.ts"
import { createRouteAnnouncer } from "../announcer.ts"
import { setLinkState } from "../link.ts"
import { setNavigateTarget } from "../redirect.ts"
import {
  addTodo,
  bindNavigator,
  documentListeners,
  fnRedirect,
  g,
  install,
  makeNavigator,
  page,
  root,
  stubFetch,
  testApp,
  uninstall,
  until,
} from "./test-helpers.ts"

let navigator: Navigator | undefined
beforeEach(install)
beforeEach(() =>
  bindNavigator((made) => {
    navigator = made
  }),
)
afterEach(() => {
  uninstall(navigator)
  navigator = undefined
})

describe("navigation focus", () => {
  const extras = new Map<string, PropertyDescriptor | undefined>()
  const stubGlobal = (name: string, value: unknown) => {
    if (!extras.has(name)) extras.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  }
  afterEach(() => {
    for (const [name, descriptor] of extras) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete g[name]
    }
    extras.clear()
  })

  const doc = () => document as unknown as { activeElement?: unknown; getElementById: (id: string) => unknown }
  const el = (tag: string, attrs: Record<string, string> = {}, ...children: FakeEl[]): FakeEl => {
    const made = new FakeEl(tag)
    for (const [name, value] of Object.entries(attrs)) made.attrs.set(name, value)
    for (const child of children) made.appendChild(child)
    return made
  }
  type Tree = (name: string) => FakeEl[]
  const withHeading: Tree = () => [el("main", {}, el("h1"))]
  const headingOf = (shown: FakeEl[]): FakeEl => shown[0]!.children.find((child) => child.tag === "h1")!
  let observers = 0

  function focusSetup(options: Partial<NavigatorOptions> = {}, tree: Tree = withHeading) {
    const fakeRoot = new FakeEl("root")
    const records: unknown[] = []
    observers = 0
    stubGlobal(
      "MutationObserver",
      class {
        constructor() {
          observers++
        }
        observe() {}
        disconnect() {}
        takeRecords() {
          return records.splice(0)
        }
      },
    )
    const trees: FakeEl[][] = []
    navigator = makeNavigator({
      root: fakeRoot as unknown as Element,
      routes: [page("index", "/"), page("plain", "/plain"), page("other", "/other")],
      baseURL: "/",
      payload: {},
      adapter: {
        update(ctx) {
          const removed = [...fakeRoot.children]
          for (const child of removed) child.remove()
          const added = tree(ctx.route.name)
          for (const child of added) fakeRoot.appendChild(child)
          records.push({
            type: "childList",
            target: fakeRoot,
            removedNodes: removed,
            addedNodes: added,
            nextSibling: null,
          })
          trees.push(added)
        },
      },
      ...options,
    })
    return { fakeRoot, trees, last: () => trees.at(-1)!, navigator: navigator! }
  }

  test("the new h1 has the focus with preventScroll and tabindex -1 until it blurs", async () => {
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    const h1 = headingOf(last())
    expect(doc().activeElement).toBe(h1)
    expect(h1.focusOptions).toEqual([{ preventScroll: true }])
    expect(h1.attrs.get("tabindex")).toBe("-1")
    h1.blur()
    expect(h1.attrs.has("tabindex")).toBe(false)
  })

  test("an app in an iframe the visitor is not using moves no focus, and one the visitor is using focuses the h1", async () => {
    const field = new FakeEl("button")
    for (const [framed, path] of [
      [true, "/plain"],
      [false, "/other"],
    ] as const) {
      stubGlobal("parent", {})
      ;(document as unknown as { hasFocus: () => boolean }).hasFocus = () => !framed
      doc().activeElement = field
      const { navigator, last } = focusSetup()
      await navigator.navigate(path)
      expect(doc().activeElement).toBe(framed ? field : headingOf(last()))
      navigator.destroy()
    }
  })

  test("a tabindex the app set on the h1 stays after the blur", async () => {
    const { navigator, last } = focusSetup({}, () => [el("main", {}, el("h1", { tabindex: "0" }))])
    await navigator.navigate("/plain")
    const h1 = headingOf(last())
    expect(doc().activeElement).toBe(h1)
    h1.blur()
    expect(h1.attrs.get("tabindex")).toBe("0")
  })

  test("the #hash target wins over [autofocus] and the h1, and gets tabindex -1", async () => {
    let target!: FakeEl
    const { navigator, last } = focusSetup({}, () => {
      target = el("section", { id: "part" })
      return [el("main", {}, el("button", { autofocus: "" }), el("h1"), target)]
    })
    doc().getElementById = (id) => (id === "part" ? target : null)
    await navigator.navigate("/plain#part")
    expect(doc().activeElement).toBe(target)
    expect(target.attrs.get("tabindex")).toBe("-1")
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("the first lazy navigation focuses the decoded fragment", async () => {
    const target = el("section", { id: "part one" })
    const { navigator } = focusSetup({ features: { navigate: undefined } }, () => [target])
    doc().getElementById = (id) => (id === "part one" ? target : null)
    await navigator.navigate("/plain#part%20one")
    expect(doc().activeElement).toBe(target)
  })

  test("a #hash with no element falls back to the h1", async () => {
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain#nowhere")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test("[autofocus] wins over the h1 and gets no tabindex", async () => {
    const { navigator, last } = focusSetup({}, () => [el("main", {}, el("h1"), el("button", { autofocus: "" }))])
    await navigator.navigate("/plain")
    const button = last()[0]!.children[1]!
    expect(doc().activeElement).toBe(button)
    expect(button.attrs.has("tabindex")).toBe(false)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("a page with no h1 puts the focus on the root", async () => {
    const { navigator, fakeRoot } = focusSetup({}, () => [el("main")])
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(fakeRoot)
    expect(fakeRoot.attrs.get("tabindex")).toBe("-1")
    fakeRoot.blur()
    expect(fakeRoot.attrs.has("tabindex")).toBe(false)
  })

  test('app.navigation.focus "root" goes to the root, even with an h1', async () => {
    const { navigator, fakeRoot, last } = focusSetup({
      navigation: { focus: "root" },
      app: testApp({ config: { public: {}, routeAnnouncer: false } }),
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(fakeRoot)
    expect(headingOf(last()).focusOptions).toEqual([])
    expect(observers).toBe(0)
  })

  test('app.navigation.focus "none" moves nothing and observes nothing', async () => {
    const before = el("input", { type: "checkbox" })
    doc().activeElement = before
    const { navigator, last } = focusSetup({
      navigation: { focus: "none" },
      app: testApp({ config: { public: {}, routeAnnouncer: false } }),
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
    expect(observers).toBe(0)
  })

  test("the default observes the update to find the entering elements", async () => {
    const { navigator } = focusSetup()
    await navigator.navigate("/plain")
    expect(observers).toBe(1)
  })

  test("an update that added no element searches the root", async () => {
    const fakeRoot = new FakeEl("root")
    const h1 = el("h1")
    fakeRoot.appendChild(el("main", {}, h1))
    stubGlobal(
      "MutationObserver",
      class {
        observe() {}
        disconnect() {}
        takeRecords() {
          return []
        }
      },
    )
    navigator = makeNavigator({
      root: fakeRoot as unknown as Element,
      routes: [page("index", "/"), page("plain", "/plain")],
      baseURL: "/",
      payload: {},
      adapter: { update() {} },
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(h1)
  })

  test("keepFocus: true and scroll: false move no focus", async () => {
    const before = el("a")
    doc().activeElement = before
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain", { keepFocus: true })
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
    await navigator.navigate("/other", { scroll: false })
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test('a link inside data-hamur-keepfocus moves no focus; "false" on the closest one turns it back on', async () => {
    const before = el("a")
    doc().activeElement = before
    const { navigator, last } = focusSetup()
    stubGlobal("HTMLAnchorElement", Object)
    const click = async (href: string, keep: string | null) => {
      const target = {
        getAttribute: (name: string) => (name === "href" ? href : null),
        hasAttribute: () => false,
        closest: (selector: string) =>
          selector === "[data-hamur-keepfocus]" && keep !== null ? { getAttribute: () => keep } : null,
      }
      for (const fn of documentListeners.get("click") ?? [])
        fn({
          target: { closest: () => target },
          composedPath: () => [target],
          button: 0,
          defaultPrevented: false,
          preventDefault() {},
        } as never)
      await until(() => new URL(location.href).pathname === href && navigator.get().state === "idle")
    }
    await click("/plain", "")
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
    await click("/other", "false")
    expect(doc().activeElement).toBe(headingOf(last()))
    expect(navigator.get().state).toBe("idle")
  })

  test('a link inside data-hamur-scroll="false" navigates with scroll: false', async () => {
    const before = el("a")
    doc().activeElement = before
    const { navigator, last } = focusSetup()
    stubGlobal("HTMLAnchorElement", Object)
    const click = async (href: string, scroll: string | null) => {
      const target = {
        getAttribute: (name: string) => (name === "href" ? href : null),
        hasAttribute: () => false,
        closest: (selector: string) =>
          selector === "[data-hamur-scroll]" && scroll !== null ? { getAttribute: () => scroll } : null,
      }
      for (const fn of documentListeners.get("click") ?? [])
        fn({
          target: { closest: () => target },
          composedPath: () => [target],
          button: 0,
          defaultPrevented: false,
          preventDefault() {},
        } as never)
      await until(() => new URL(location.href).pathname === href && navigator.get().state === "idle")
    }
    await click("/plain", "false")
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
    await click("/other", "true")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test('data-hamur-reload and data-hamur-replace are read from the closest element carrying each, "false" turning it off', async () => {
    const { trees } = focusSetup()
    stubGlobal("HTMLAnchorElement", Object)
    const click = async (href: string, carried: Record<string, string>) => {
      let prevented = false
      const before = trees.length
      const target = {
        getAttribute: (name: string) => (name === "href" ? href : null),
        hasAttribute: () => false,
        closest: (selector: string) => {
          const name = selector.slice(1, -1)
          return name in carried ? { getAttribute: () => carried[name] ?? null } : null
        },
      }
      for (const fn of documentListeners.get("click") ?? [])
        fn({
          target: { closest: () => target },
          composedPath: () => [target],
          button: 0,
          defaultPrevented: false,
          preventDefault: () => void (prevented = true),
        } as never)
      if (prevented) await until(() => trees.length > before && navigator!.get().state === "idle")
      else await Bun.sleep(20)
      return prevented
    }
    const length = history.length
    expect(await click("/plain", { "data-hamur-reload": "" })).toBe(false)
    expect(trees).toHaveLength(0)
    expect(await click("/plain", { "data-hamur-reload": "false" })).toBe(true)
    expect(trees).toHaveLength(1)
    expect(history.length).toBe(length + 1)
    expect(await click("/other", { "data-hamur-replace": "" })).toBe(true)
    expect(trees).toHaveLength(2)
    expect(history.length).toBe(length + 1)
    expect(location.href).toBe("http://localhost/other")
    expect(await click("/plain", { "data-hamur-replace": "false" })).toBe(true)
    expect(trees).toHaveLength(3)
    expect(history.length).toBe(length + 2)
  })

  test("a #hash link of the page with replace, scroll false, a state or onBeforeNavigate changes only the hash, as asked", async () => {
    const { navigator, trees } = focusSetup()
    stubGlobal("HTMLAnchorElement", Object)
    const link = (href: string, attributes: Record<string, string> = {}) => ({
      getAttribute: (name: string) => (name === "href" ? href : (attributes[name] ?? null)),
      hasAttribute: () => false,
    })
    const click = async (target: object) => {
      let prevented = false
      for (const fn of documentListeners.get("click") ?? [])
        fn({
          target: { closest: () => target },
          composedPath: () => [target],
          button: 0,
          defaultPrevented: false,
          preventDefault: () => void (prevented = true),
        } as never)
      await Bun.sleep(20)
      return prevented
    }
    await navigator.navigate("/plain")
    const { length } = history
    expect(await click(link("#plain"))).toBe(false)
    expect(await click(link("#a", { "data-hamur-replace": "" }))).toBe(true)
    expect(new URL(location.href).hash).toBe("#a")
    expect(history.length).toBe(length)
    expect(await click(link("#b", { "data-hamur-scroll": "false" }))).toBe(true)
    expect(new URL(location.href).hash).toBe("#b")
    expect(trees).toHaveLength(1)
    const stated = link("#c")
    setLinkState(stated, { from: "list" })
    expect(await click(stated)).toBe(true)
    expect(new URL(location.href).hash).toBe("#c")
    expect(navigator.currentRoute.state).toMatchObject({ from: "list" })
    // The page on screen reads the state, so it renders once more.
    expect(trees).toHaveLength(2)
    const stopped = link("#d")
    const asked: unknown[] = []
    navigator.onBeforeNavigate(() => asked.push("hook"))
    setLinkState(stopped, undefined, (nav) => {
      asked.push(nav.to?.hash)
      nav.cancel()
    })
    expect(await click(stopped)).toBe(true)
    expect(asked).toEqual(["#d"])
    expect(new URL(location.href).hash).toBe("#c")
    expect(trees).toHaveLength(2)
  })

  test("a link's onBeforeNavigate runs after the hooks and nav.cancel() stops its click", async () => {
    const { navigator, trees } = focusSetup()
    stubGlobal("HTMLAnchorElement", Object)
    const order: string[] = []
    navigator.onBeforeNavigate(() => order.push("hook"))
    const target = {
      getAttribute: (name: string) => (name === "href" ? "/plain" : null),
      hasAttribute: () => false,
      closest: () => null,
    }
    setLinkState(target, undefined, (nav) => {
      order.push("link")
      nav.cancel()
    })
    for (const fn of documentListeners.get("click") ?? [])
      fn({
        target: { closest: () => target },
        composedPath: () => [target],
        button: 0,
        defaultPrevented: false,
        preventDefault() {},
      } as never)
    await until(() => order.length === 2)
    await Bun.sleep(20)
    expect(order).toEqual(["hook", "link"])
    expect(trees).toHaveLength(0)
    expect(navigator.get().state).toBe("idle")
  })

  test("a query-only change of the same page moves no focus", async () => {
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(headingOf(last()))
    await navigator.navigate("/plain?q=1")
    expect(headingOf(last()).focusOptions).toEqual([])
    await navigator.navigate("/other")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test("a text input that has the focus keeps it; a checkbox does not", async () => {
    const field = el("input", { type: "search" })
    doc().activeElement = field
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(field)
    expect(headingOf(last()).focusOptions).toEqual([])
    const box = el("input", { type: "checkbox" })
    doc().activeElement = box
    await navigator.navigate("/other")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test("a textarea and role=textbox keep the focus", async () => {
    const { navigator, last } = focusSetup()
    for (const [index, field] of [
      el("textarea"),
      el("div", { role: "textbox" }),
      el("div", { role: "combobox" }),
    ].entries()) {
      doc().activeElement = field
      await navigator.navigate(index % 2 ? "/plain" : "/other")
      expect(doc().activeElement).toBe(field)
      expect(headingOf(last()).focusOptions).toEqual([])
    }
  })

  test("an element the app focused during the update keeps the focus", async () => {
    const { navigator, last } = focusSetup({}, () => {
      const button = el("button")
      const main = el("main", {}, el("h1"), button)
      button.focus()
      return [main]
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(last()[0]!.children[1]!)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("a shallow navigation and navigate with refreshAll move no focus", async () => {
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    const shown = doc().activeElement
    await navigator.navigate("/plain", { refreshAll: true })
    expect(doc().activeElement).toBe(shown)
    expect(headingOf(last()).focusOptions).toEqual([])
    await navigator.navigate("/plain?x=1", { shallow: true })
    expect(doc().activeElement).toBe(shown)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("the page a server function's redirect opens gets the focus", async () => {
    stubFetch(() => fnRedirect("/plain"))
    const { navigator, last } = focusSetup()
    setNavigateTarget({ navigator, href: (to) => String(to), origin: "http://localhost" })
    try {
      await addTodo("x").catch(() => {})
      await until(() => doc().activeElement !== undefined)
      expect(doc().activeElement).toBe(headingOf(last()))
      expect(navigator.currentRoute.path).toBe("/plain")
    } finally {
      setNavigateTarget(undefined)
    }
  })

  test("refresh() moves no focus", async () => {
    const { navigator } = focusSetup()
    await navigator.navigate("/plain")
    const shown = doc().activeElement
    await navigator.refresh()
    expect(doc().activeElement).toBe(shown)
  })

  test("a navigation superseded while the scroll frame runs moves no focus", async () => {
    let once = false
    const { navigator, trees } = focusSetup({}, () => {
      if (!once) {
        once = true
        setTimeout(() => void navigator.navigate("/other"), 0)
      }
      return [el("main", {}, el("h1"))]
    })
    await navigator.navigate("/plain")
    await until(() => trees.length === 2 && navigator.get().state === "idle")
    expect(headingOf(trees[0]!).focusOptions).toEqual([])
    expect(doc().activeElement).toBe(headingOf(trees[1]!))
  })

  test("a hidden [autofocus] element falls through to the h1", async () => {
    const { navigator, last } = focusSetup({}, () => [
      el("main", {}, el("button", { autofocus: "", hidden: "" }), el("h1")),
    ])
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test("an h1 that cannot take the focus falls through to the next h1", async () => {
    const { navigator, last } = focusSetup({}, () => [el("main", {}, el("h1", { hidden: "" }), el("h1"))])
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(last()[0]!.children[1]!)
    expect(headingOf(last()).attrs.has("tabindex")).toBe(false)
  })

  test("a page whose only h1 cannot take the focus puts it on the root", async () => {
    const { navigator, fakeRoot, last } = focusSetup({}, () => [el("main", {}, el("h1", { hidden: "" }))])
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(fakeRoot)
    expect(headingOf(last()).attrs.has("tabindex")).toBe(false)
  })

  test("a #hash target that cannot take the focus falls through to the h1", async () => {
    let target!: FakeEl
    const { navigator, last } = focusSetup({}, () => {
      target = el("section", { id: "part", hidden: "" })
      return [el("main", {}, target, el("h1"))]
    })
    doc().getElementById = (id) => (id === "part" ? target : null)
    await navigator.navigate("/plain#part")
    expect(doc().activeElement).toBe(headingOf(last()))
    expect(target.attrs.has("tabindex")).toBe(false)
  })

  test("a contenteditable ancestor makes the focused element a text entry", async () => {
    const host = el("div", { contenteditable: "" }, el("span"))
    doc().activeElement = host.children[0]!
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(host.children[0]!)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("a text field inside a shadow root keeps the focus", async () => {
    const field = el("input", { type: "text" })
    const host = el("my-search")
    ;(host as unknown as { shadowRoot: unknown }).shadowRoot = { activeElement: field }
    doc().activeElement = host
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(host)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  function patchedInPlace(update: (main: FakeEl) => void) {
    const fakeRoot = new FakeEl("root")
    const h1 = el("h1")
    const main = el("main", {}, h1)
    fakeRoot.appendChild(main)
    const records: unknown[] = []
    stubGlobal(
      "MutationObserver",
      class {
        observe() {}
        disconnect() {}
        takeRecords() {
          return records.splice(0)
        }
      },
    )
    navigator = makeNavigator({
      root: fakeRoot as unknown as Element,
      routes: [page("index", "/"), page("plain", "/plain")],
      baseURL: "/",
      payload: {},
      adapter: {
        update() {
          update(main)
          records.push({
            type: "childList",
            target: main,
            removedNodes: [],
            addedNodes: [main.children.at(-1)],
            nextSibling: null,
          })
        },
      },
    })
    return { h1, main, navigator: navigator! }
  }

  test("an update that adds one small element still focuses the page's h1", async () => {
    const { h1, navigator } = patchedInPlace((main) => void main.appendChild(el("li")))
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(h1)
  })

  test("an element the app focused outside the entering elements keeps the focus", async () => {
    const outside = el("input", { type: "checkbox" })
    const { h1, navigator } = patchedInPlace((main) => {
      main.appendChild(outside)
      main.appendChild(el("li"))
      outside.focus()
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(outside)
    expect(h1.focusOptions).toEqual([])
  })

  test("a superseded render that settles late does not stop the observer of the newer navigation", async () => {
    const fakeRoot = new FakeEl("root")
    const decoy = el("h1")
    fakeRoot.appendChild(decoy)
    const live: Array<{ records: unknown[]; on: boolean }> = []
    stubGlobal(
      "MutationObserver",
      class {
        state = { records: [] as unknown[], on: true }
        constructor() {
          live.push(this.state)
        }
        observe() {}
        disconnect() {
          this.state.on = false
        }
        takeRecords() {
          return this.state.records.splice(0)
        }
      },
    )
    const gates: Array<() => void> = []
    const headings: FakeEl[] = []
    navigator = makeNavigator({
      root: fakeRoot as unknown as Element,
      routes: [page("index", "/"), page("plain", "/plain"), page("other", "/other")],
      baseURL: "/",
      payload: {},
      adapter: {
        update() {
          const h1 = el("h1")
          headings.push(h1)
          const main = el("main", {}, h1)
          fakeRoot.appendChild(main)
          for (const state of live)
            if (state.on)
              state.records.push({
                type: "childList",
                target: fakeRoot,
                removedNodes: [],
                addedNodes: [main],
                nextSibling: null,
              })
          return new Promise<void>((resolve) => gates.push(resolve))
        },
      },
    })
    const older = navigator.navigate("/plain")
    await until(() => gates.length === 1)
    const newer = navigator.navigate("/other")
    await until(() => gates.length === 2)
    gates[0]!()
    await Bun.sleep(5)
    gates[1]!()
    await Promise.all([older, newer])
    expect(doc().activeElement).toBe(headings[1]!)
    expect(decoy.focusOptions).toEqual([])
  })

  const until = async (test: () => boolean) => {
    for (let tries = 0; tries < 500 && !test(); tries++) await Bun.sleep(1)
    expect(test()).toBe(true)
  }
})

describe("route announcer", () => {
  interface Region {
    id: string
    textContent: string
    attrs: Map<string, string>
    style: { cssText: string }
    setAttribute(name: string, value: string): void
    removeAttribute(name: string): void
    remove(): void
  }
  let regions: Region[]
  let title: string

  beforeEach(() => {
    regions = []
    title = ""
    const fake = document as unknown as {
      title: string
      body: { append(element: Region): void }
      createElement(): Region
    }
    Object.defineProperty(fake, "title", { configurable: true, get: () => title })
    fake.body.append = (element) => void regions.push(element)
    fake.createElement = () => {
      const attrs = new Map<string, string>()
      return {
        id: "",
        textContent: "",
        attrs,
        style: { cssText: "" },
        setAttribute: (name, value) => void attrs.set(name, value),
        removeAttribute: (name) => void attrs.delete(name),
        remove() {},
      }
    }
  })

  const announcing = (app: AppContext = testApp(), update: () => void = () => {}) =>
    (navigator = makeNavigator({
      app,
      root,
      routes: [page("index", "/"), page("plain", "/plain"), page("other", "/other")],
      baseURL: "/",
      payload: {},
      adapter: { update },
    }))
  const settle = () => Bun.sleep(70)
  const announcedAs = (text: string) => until(() => regions[0]?.textContent === text)

  test("the page's title is announced once the navigation committed, after the 50 ms gap", async () => {
    title = "Plain page"
    await announcing().navigate("/plain")
    expect(regions).toHaveLength(1)
    expect(regions[0]!.id).toBe("__hamur_announcer")
    expect(regions[0]!.textContent).toBe("")
    expect(regions[0]!.attrs.get("aria-live")).toBe("polite")
    expect(regions[0]!.attrs.get("aria-atomic")).toBe("true")
    expect(regions[0]!.attrs.get("role")).toBe("status")
    await announcedAs("Plain page")
    expect(regions[0]!.textContent).toBe("Plain page")
  })

  test("a page with no title is announced by its path", async () => {
    await announcing().navigate("/plain")
    await announcedAs("/plain")
    expect(regions[0]!.textContent).toBe("/plain")
  })

  test("app.routeAnnouncer politeness assertive gives aria-live assertive and role alert", async () => {
    await announcing(testApp({ config: { public: {}, routeAnnouncer: { politeness: "assertive" } } })).navigate(
      "/plain",
    )
    expect(regions[0]!.attrs.get("aria-live")).toBe("assertive")
    expect(regions[0]!.attrs.get("role")).toBe("alert")
  })

  test("app.routeAnnouncer false creates no region", async () => {
    await announcing(testApp({ config: { public: {}, routeAnnouncer: false } })).navigate("/plain")
    await settle()
    expect(regions).toHaveLength(0)
  })

  test("a call during the navigation replaces its text", async () => {
    const app = testApp()
    title = "Plain page"
    await announcing(app, () => createRouteAnnouncer(app).polite("Results")).navigate("/plain")
    await announcedAs("Results")
    expect(regions[0]!.textContent).toBe("Results")
  })

  test("the page a server function's redirect opens is announced", async () => {
    title = "Plain page"
    stubFetch(() => fnRedirect("/plain"))
    const made = announcing()
    setNavigateTarget({ navigator: made, href: (to) => String(to), origin: "http://localhost" })
    try {
      await addTodo("x").catch(() => {})
      await announcedAs("Plain page")
    } finally {
      setNavigateTarget(undefined)
    }
  })

  test("the same page with another query, a shallow navigation and refresh announce nothing", async () => {
    title = "Plain page"
    const made = announcing()
    await made.navigate("/plain")
    await announcedAs("Plain page")
    regions[0]!.textContent = "kept"
    await made.navigate("/plain?q=b")
    await made.navigate("/plain#part")
    await made.navigate("/plain?q=c", { shallow: true })
    await made.refresh()
    await settle()
    expect(regions[0]!.textContent).toBe("kept")
    expect(regions).toHaveLength(1)
  })

  test("the same text on the next page is announced again", async () => {
    title = "Same"
    const made = announcing()
    await made.navigate("/plain")
    await announcedAs("Same")
    expect(regions[0]!.textContent).toBe("Same")
    await made.navigate("/other")
    expect(regions[0]!.textContent).toBe("")
    await announcedAs("Same")
    expect(regions[0]!.textContent).toBe("Same")
  })

  test("a page announced under keepFocus and scroll false still announces", async () => {
    title = "Quiet"
    await announcing().navigate("/plain", { keepFocus: true, scroll: false })
    await announcedAs("Quiet")
    expect(regions[0]!.textContent).toBe("Quiet")
  })

  test("a committed navigation is announced when the next one is hash-only on the new page", async () => {
    title = "New page"
    let made: Navigator | undefined
    let first = true
    made = announcing(testApp(), () => {
      if (!first) return
      first = false
      setTimeout(() => void made!.navigate("/plain#part"), 0)
    })
    await made.navigate("/plain")
    await announcedAs("New page")
    expect(regions).toHaveLength(1)
    expect(regions[0]!.textContent).toBe("New page")
  })

  test("destroy stops a pending announcement", async () => {
    const made = announcing()
    title = "Gone"
    await made.navigate("/plain")
    made.destroy()
    await settle()
    expect(regions[0]!.textContent).toBe("")
  })
})
