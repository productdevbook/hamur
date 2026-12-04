// Run by head.test.ts in its own process: the adapter reads `window` when it loads to tell the browser from the server; prints JSON.
export {}
const noop = () => {}
Object.assign(globalThis, { window: {} })
const { Component, h, render } = await import("preact")
const { useState } = await import("preact/hooks")
const { createHead } = await import("hamur/adapter")
const { HeadContext } = await import("../context.ts")
const { useHead } = await import("../index.ts")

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
const container = {
  nodeType: 1,
  localName: "div",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  firstChild: null,
  childNodes: [],
}
const show = (node: unknown) =>
  render(h(HeadContext.Provider, { value: head as never }, node as never), container as never)
const titleNow = () => /<title>(.*?)<\/title>/.exec(base.render().head.join(""))?.[1]
const settle = () => new Promise((resolve) => setTimeout(resolve, 60))

function Page() {
  useHead({ title: "Page" })
  return null
}
function Layout({ children }: { children?: unknown }) {
  useHead({ title: "Layout", meta: [{ name: "layout" }] })
  return children as never
}
show(h(Layout, null, h(Page, null)))
const order = { title: titleNow(), live: liveEntries() }
show(null)
const quickLeave = { live: liveEntries() }
await settle()
const afterFrame = { live: liveEntries() }

class Boundary extends Component<{ children?: unknown }, { failed: boolean }> {
  override state = { failed: false }
  override componentDidCatch() {
    this.setState({ failed: true })
  }
  override render() {
    return this.state.failed ? null : (this.props.children as never)
  }
}
function Thrower(): null {
  useHead({ title: "Thrower" })
  throw new Error("boom")
}
log.length = 0
show(h(Boundary, null, h(Thrower, null)))
await settle()
const thrown = { pushes: liveEntries() }
show(null)
await settle()

let setTitle: (title: string) => void = noop
function Patching() {
  const [title, set] = useState("one")
  setTitle = set
  useHead({ title })
  return null
}
show(h(Patching, null))
await settle()
setTitle("two")
await settle()
const patched = titleNow()
show(null)
await settle()
console.log(JSON.stringify({ order, quickLeave, afterFrame, thrown, patched, final: titleNow() ?? null }))
