// Run by index.test.ts in its own process: Preact renders into a stub DOM, and the adapter reads `window` when it loads; prints JSON.
export {}
const noop = () => {}
const HTML = "http://www.w3.org/1999/xhtml"
interface FakeNode {
  insertBefore?(child: FakeNode, before: FakeNode | null): FakeNode
  removeChild?(child: FakeNode): FakeNode
  nodeType: number
  localName: string
  nodeName: string
  parentNode: FakeNode | null
  childNodes: FakeNode[]
  [key: string]: unknown
}
function node(nodeType: number, name: string): FakeNode {
  const attributes = new Map<string, string>()
  const self: FakeNode = {
    nodeType,
    localName: name.toLowerCase(),
    nodeName: name.toUpperCase(),
    namespaceURI: HTML,
    parentNode: null,
    childNodes: [],
    get firstChild() {
      return self.childNodes[0] ?? null
    },
    get nextSibling() {
      const siblings = self.parentNode?.childNodes ?? []
      return siblings[siblings.indexOf(self) + 1] ?? null
    },
    style: { setProperty: noop },
    data: "",
    setAttribute: (key: string, value: string) => void attributes.set(key, String(value)),
    removeAttribute: (key: string) => void attributes.delete(key),
    getAttribute: (key: string) => attributes.get(key) ?? null,
    addEventListener: noop,
    removeEventListener: noop,
    appendChild: (child: FakeNode) => self.insertBefore!(child, null),
    insertBefore(child: FakeNode, before: FakeNode | null) {
      if (child.parentNode) child.parentNode.childNodes.splice(child.parentNode.childNodes.indexOf(child), 1)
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
    remove() {
      self.parentNode?.removeChild!(self)
    },
  }
  return self
}
const document = {
  createElement: (tag: string) => node(1, tag),
  createElementNS: (_ns: string, tag: string) => node(1, tag),
  createTextNode: (text: string) => Object.assign(node(3, "#text"), { data: text }),
}
Object.assign(globalThis, { window: { document }, document })

const { createRef, h, render } = await import("preact")
const { Link } = await import("../index.ts")
const { linkStateOf } = await import("../../../hamur/src/app/link.ts")

const objectRef = createRef<FakeNode>()
const called: Array<string | null> = []
const callbackRef = (element: FakeNode | null) => void called.push(element ? element.localName : null)
const container = node(1, "div")
render(
  h(
    "div",
    null,
    h(Link, { to: "/b", state: { from: "list" }, ref: objectRef }, "B"),
    h(Link, { to: "/c", ref: callbackRef }, "C"),
  ),
  container as never,
)
await new Promise((resolve) => setTimeout(resolve, 20))
const anchor = objectRef.current
const shown = {
  objectRef: anchor?.localName ?? null,
  objectState: anchor ? (linkStateOf(anchor as never) ?? null) : null,
}
render(null, container as never)
console.log(JSON.stringify({ ...shown, callbackRef: called }))
