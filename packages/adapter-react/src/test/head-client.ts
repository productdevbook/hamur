// Run by head.test.ts in its own process: React's client renders into a stub container, which needs a `window`; prints JSON.
export {}
const noop = () => {}
Object.assign(globalThis, {
  window: { event: undefined, HTMLIFrameElement: class {}, document: { activeElement: null, body: null } },
})
const { Component, Suspense, createElement, use, useState } = await import("react")
const { createRoot } = await import("react-dom/client")
const { createHead } = await import("hamur/adapter")
const { HeadContext } = await import("../context.ts")
const { useHead } = await import("../index.ts")

console.error = noop
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))
const container = {
  nodeType: 1,
  tagName: "DIV",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  ownerDocument: { nodeType: 9, addEventListener: noop, removeEventListener: noop },
  addEventListener: noop,
  removeEventListener: noop,
  firstChild: null,
  childNodes: [],
}

const log: string[] = []
const base = createHead()
const head = {
  ...base,
  apply: noop,
  push(input: Parameters<typeof base.push>[0]) {
    const entry = base.push(input)
    log.push("push")
    return {
      patch: entry.patch,
      dispose() {
        log.push("dispose")
        entry.dispose()
      },
    }
  },
}
const liveEntries = () =>
  log.filter((entry) => entry === "push").length - log.filter((entry) => entry === "dispose").length
const root = createRoot(container as never)
const show = (node: unknown) =>
  root.render(createElement(HeadContext.Provider, { value: head as never }, node as never))
const titleNow = () => /<title>(.*?)<\/title>/.exec(base.render().head.join(""))?.[1]

let release: (value: string) => void = noop
const waiting = new Promise<string>((resolve) => (release = resolve))
function Suspending() {
  useHead({ title: "Suspending" })
  use(waiting)
  return null
}
show(createElement(Suspense, { fallback: null }, createElement(Suspending)))
await settle()
const whileSuspended = { log: [...log], title: titleNow() }
release("done")
await new Promise((resolve) => setTimeout(resolve, 400))
const afterCommit = { log: [...log], title: titleNow() }
show(null)
await settle()
const afterUnmount = { log: [...log], title: titleNow() }

log.length = 0
function Page() {
  useHead({ title: "Page" })
  return null
}
function Layout({ children }: { children?: unknown }) {
  useHead({ title: "Layout", meta: [{ name: "layout" }] })
  return children as never
}
show(createElement(Layout, null, createElement(Page)))
await settle()
const order = { title: titleNow(), live: liveEntries() }
show(null)
await settle()

class Boundary extends Component<{ children?: unknown }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : (this.props.children as never)
  }
}
function Thrower(): null {
  useHead({ title: "Thrower" })
  throw new Error("boom")
}
log.length = 0
show(createElement(Boundary, null, createElement(Thrower)))
await settle()
const thrown = { title: titleNow(), pushes: liveEntries() }
show(null)
await settle()

let setTitle: (title: string) => void = noop
function Patching() {
  const [title, set] = useState("one")
  setTitle = set
  useHead({ title })
  return null
}
show(createElement(Patching))
await settle()
setTitle("two")
await settle()
const patched = titleNow()
root.unmount()
await settle()
console.log(
  JSON.stringify({ whileSuspended, afterCommit, afterUnmount, order, thrown, patched, final: titleNow() ?? null }),
)
