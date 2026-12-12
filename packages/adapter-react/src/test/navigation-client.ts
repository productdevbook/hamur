// Run by index.test.ts in its own process: React's client renders into a stub DOM, which needs a `window`; prints JSON.
export {}
const noop = () => {}
const HTML = "http://www.w3.org/1999/xhtml"
interface FakeNode {
  nodeType: number
  nodeName: string
  tagName?: string
  namespaceURI: string
  ownerDocument: unknown
  parentNode: FakeNode | null
  childNodes: FakeNode[]
  firstChild: FakeNode | null
  [key: string]: unknown
}
const document: Record<string, unknown> = {
  nodeType: 9,
  activeElement: null,
  body: null,
  addEventListener: noop,
  removeEventListener: noop,
}
function node(nodeType: number, name: string): FakeNode {
  const attributes = new Map<string, string>()
  const self: FakeNode = {
    nodeType,
    nodeName: name,
    ...(nodeType === 1 ? { tagName: name } : {}),
    namespaceURI: HTML,
    ownerDocument: document,
    parentNode: null,
    childNodes: [],
    get firstChild() {
      return self.childNodes[0] ?? null
    },
    style: {},
    textContent: "",
    nodeValue: "",
    setAttribute: (key: string, value: string) => void attributes.set(key, String(value)),
    removeAttribute: (key: string) => void attributes.delete(key),
    getAttribute: (key: string) => attributes.get(key) ?? null,
    hasAttribute: (key: string) => attributes.has(key),
    addEventListener: noop,
    removeEventListener: noop,
    appendChild(child: FakeNode) {
      child.parentNode = self
      self.childNodes.push(child)
      return child
    },
    insertBefore(child: FakeNode, before: FakeNode | null) {
      child.parentNode = self
      const at = before ? self.childNodes.indexOf(before) : -1
      if (at < 0) self.childNodes.push(child)
      else self.childNodes.splice(at, 0, child)
      return child
    },
    removeChild(child: FakeNode) {
      self.childNodes.splice(self.childNodes.indexOf(child), 1)
      child.parentNode = null
      return child
    },
  }
  return self
}
Object.assign(document, {
  createElement: (tag: string) => node(1, tag.toUpperCase()),
  createElementNS: (_ns: string, tag: string) => node(1, tag.toUpperCase()),
  createTextNode: (text: string) => Object.assign(node(3, "#text"), { nodeValue: text }),
})
Object.assign(globalThis, { window: { event: undefined, HTMLIFrameElement: class {}, document }, document })

const { stringify } = await import("../../../hamur/src/shared/serialize.ts")
const { setNavigationHookTarget } = await import("../../../hamur/src/app/navigation.ts")
const { linkStateOf } = await import("../../../hamur/src/app/link.ts")
const storage = new Map([["hamur:snapshot", stringify({ k1: { eager: "e", client: "c", lazy: "l" } }, "snapshot")]])
Object.assign(globalThis, {
  sessionStorage: {
    getItem: (name: string) => storage.get(name) ?? null,
    setItem: (name: string, value: string) => void storage.set(name, value),
    removeItem: (name: string) => void storage.delete(name),
  },
})
const after: Array<(navigation: never) => void> = []
const route = {
  name: "p",
  path: "/p",
  fullPath: "/p",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
  key: "k1",
}
setNavigationHookTarget({
  onBeforeNavigate: () => noop,
  onNavigate: () => noop,
  onAfterNavigate: (fn) => (after.push(fn as never), noop),
  currentRoute: route as never,
})

const { Suspense, createElement, createRef, lazy, useState } = await import("react")
const { createRoot } = await import("react-dom/client")
const { ClientOnly, Link, useLinkStatus, useNavigation, useSnapshot } = await import("../index.ts")
const { NavigationContext } = await import("../context.ts")

const restored: Record<string, unknown> = {}
const Keeper = ({ name }: { name: string }) => {
  const [value] = useState("")
  useSnapshot(name, { capture: () => value, restore: (next: string) => void (restored[name] = next) })
  return null
}
let release: () => void = noop
const Lazy = lazy(
  () =>
    new Promise<{ default: () => ReturnType<typeof createElement> }>(
      (resolve) => (release = () => resolve({ default: () => createElement(Keeper, { name: "lazy" }) })),
    ),
)

const objectRef = createRef<unknown>()
const called: unknown[] = []
const callbackRef = (element: unknown) => void called.push(element === null ? null : "a")
let showLate: (on: boolean) => void = noop
const App = () => {
  const [late, setLate] = useState(false)
  showLate = setLate
  return createElement(
    "div",
    null,
    createElement(Keeper, { name: "eager" }),
    late ? createElement(ClientOnly, null, createElement(Keeper, { name: "client" })) : null,
    late ? createElement(Suspense, { fallback: null }, createElement(Lazy)) : null,
    createElement(Link, { to: "/b", state: { from: "list" }, ref: objectRef }, "B"),
    createElement(Link, { to: "/c", state: { from: "grid" }, ref: callbackRef }, "C"),
  )
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))
const container = node(1, "DIV")
const root = createRoot(container as never)
root.render(createElement(App))
await settle()
for (const fn of after) fn({ type: "enter", from: null, to: route } as never)
showLate(true)
await settle()
const beforeLazy = { ...restored }
release()
await new Promise((resolve) => setTimeout(resolve, 500))
const anchor = objectRef.current as FakeNode | null
const shown = {
  beforeLazy,
  restored,
  objectRef: anchor?.tagName ?? null,
  objectState: anchor ? (linkStateOf(anchor as never) ?? null) : null,
}
root.unmount()

const seen = { read: false }
const loading = Object.defineProperty({ state: "loading", to: "/b" }, "pending", {
  enumerable: true,
  get() {
    seen.read = true
    return true
  },
})
const source = { get: () => loading, subscribe: () => noop }
const Label = () => createElement("span", null, String(useLinkStatus().pending))
const Phase = () => createElement("p", null, useNavigation().state)
const Pending = () => createElement("p", null, String(useNavigation().pending))
const readBy = async (Probe: () => ReturnType<typeof createElement>) => {
  seen.read = false
  const probed = createRoot(node(1, "DIV") as never)
  probed.render(
    createElement(
      NavigationContext.Provider,
      { value: source as never },
      createElement(Probe),
      createElement(Link, { to: "/b" }, createElement(Label)),
    ),
  )
  await settle()
  probed.unmount()
  return seen.read
}
const pendingRead = { state: await readBy(Phase), pending: await readBy(Pending) }
console.log(JSON.stringify({ ...shown, callbackRef: called, pendingRead }))
