import { afterEach, expect, test } from "bun:test"
type Indicator = typeof import("./indicator.ts")

let fresh = 0
/** Each test gets its own copy of the module, whose state is module-wide. */
async function load(): Promise<Indicator> {
  const specifier = `./indicator.ts?test=${fresh++}`
  return (await import(specifier)) as Indicator
}

interface Fake {
  parentNode: Fake | undefined
  dataset: Record<string, string>
  textContent: string
  innerHTML: string
  children: Fake[]
  append(node: Fake): void
  remove(): void
  attachShadow(): Fake
  querySelector(selector: string): Fake
}

const saved = {
  document: Object.getOwnPropertyDescriptor(globalThis, "document"),
  observer: Object.getOwnPropertyDescriptor(globalThis, "MutationObserver"),
  location: Object.getOwnPropertyDescriptor(globalThis, "location"),
}
let created: Fake[] = []

function fake(): Fake {
  const node: Fake = {
    parentNode: undefined,
    dataset: {},
    textContent: "",
    innerHTML: "",
    children: [],
    append(child) {
      child.parentNode = node
      node.children.push(child)
    },
    remove() {
      node.parentNode?.children.splice(node.parentNode.children.indexOf(node), 1)
      node.parentNode = undefined
    },
    attachShadow: () => node,
    querySelector: () => node,
  }
  return node
}

function install(pathname = "/") {
  const body = fake()
  created = []
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { body, createElement: () => (created.push(fake()), created.at(-1)) },
  })
  Object.defineProperty(globalThis, "MutationObserver", {
    configurable: true,
    value: class {
      observe() {}
      disconnect() {}
    },
  })
  Object.defineProperty(globalThis, "location", { configurable: true, value: { pathname } })
  return body
}

afterEach(() => {
  for (const [key, descriptor] of Object.entries(saved)) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete (globalThis as Record<string, unknown>)[key]
  }
})

const MODES = {
  "blog-slug": { path: "/blog/:slug", mode: "cached swr 60" },
  about: { path: "/about", mode: "request" },
}

test("the text is the route name and its mode, `blog-slug · cached swr 60` for a swr: 60 route", async () => {
  const { installIndicator, setBadgeRoute, badgeText, badge } = await load()
  const body = install()
  installIndicator({ position: "bottom-left", modes: MODES, baseURL: "/" })
  expect(body.children).toHaveLength(0)
  setBadgeRoute("blog-slug")
  expect(badgeText()).toBe("blog-slug · cached swr 60")
  expect(body.children).toHaveLength(1)
  expect(body.children[0]!.dataset.position).toBe("bottom-left")
  expect(body.children[0]!.textContent).toBe("blog-slug · cached swr 60")
  setBadgeRoute("about")
  expect(badge()).toBe("about · request")
})

test("a build that is not up to date leads the text and the element follows the position", async () => {
  const { installIndicator, setBadgeRoute, badge } = await load()
  const body = install()
  const indicator = installIndicator({ position: "bottom-right", modes: MODES, baseURL: "/" })
  setBadgeRoute("about")
  indicator.status("building")
  expect(badge()).toBe("rebuilding · about · request")
  indicator.status("failed")
  expect(badge()).toBe("build failed · about · request")
  expect(body.children[0]!.dataset).toMatchObject({ position: "bottom-right", build: "failed" })
  indicator.status("ok")
  expect(badge()).toBe("about · request")
})

test("with the toolbar on the page the element is not drawn and the text stays on the hook", async () => {
  const { installIndicator, setBadgeRoute, setToolbarPresent, badge } = await load()
  const body = install()
  installIndicator({ position: "bottom-left", modes: MODES, baseURL: "/" })
  setBadgeRoute("about")
  expect(body.children).toHaveLength(1)
  setToolbarPresent(true)
  expect(body.children).toHaveLength(0)
  expect(badge()).toBe("about · request")
})

test("without installIndicator, as with devServer.indicator false, the text is empty and nothing is drawn", async () => {
  const body = install()
  const { setBadgeRoute, badge } = await load()
  setBadgeRoute("about")
  expect(badge()).toBe("")
  expect(body.children).toHaveLength(0)
})

test("a page with no router finds its route by its static path below the base", async () => {
  const { installIndicator, routeAt } = await load()
  expect(routeAt(MODES, "/about", "/")).toBe("about")
  expect(routeAt(MODES, "/docs/about/", "/docs/")).toBe("about")
  expect(routeAt(MODES, "/blog/x", "/")).toBeUndefined()
  const body = install("/about")
  installIndicator({ position: "bottom-left", modes: MODES, baseURL: "/", route: true })
  expect(body.children).toHaveLength(1)
})
