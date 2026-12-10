/** A small DOM for client runtimes: nodes with a tree, attributes, classes, `innerHTML`, and mutation records for a `MutationObserver` stand-in. */

export interface FakeRecord {
  type: "childList"
  target: FakeNode
  addedNodes: FakeNode[]
  removedNodes: FakeNode[]
  nextSibling: FakeNode | null
  previousSibling: FakeNode | null
  attributeName: null
  oldValue: null
}

const sinks = new Set<(record: FakeRecord) => void>()
const emit = (record: FakeRecord): void => {
  for (const sink of sinks) sink(record)
}

export class FakeNode {
  nodeType = 0
  parentNode: FakeNode | null = null
  childNodes: FakeNode[] = []
  connected = false

  get ownerDocument(): FakeDocument {
    return fakeDocument
  }
  get isConnected(): boolean {
    return this.connected || (this.parentNode?.isConnected ?? false)
  }
  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null
  }
  get lastChild(): FakeNode | null {
    return this.childNodes[this.childNodes.length - 1] ?? null
  }
  get nextSibling(): FakeNode | null {
    const siblings = this.parentNode?.childNodes
    return siblings?.[siblings.indexOf(this) + 1] ?? null
  }
  get previousSibling(): FakeNode | null {
    const siblings = this.parentNode?.childNodes
    return siblings?.[siblings.indexOf(this) - 1] ?? null
  }
  get parentElement(): FakeNode | null {
    return this.parentNode?.nodeType === 1 ? this.parentNode : null
  }
  get children(): FakeElement[] {
    return this.childNodes.filter((node): node is FakeElement => node.nodeType === 1)
  }
  get firstElementChild(): FakeElement | null {
    return this.children[0] ?? null
  }
  get textContent(): string {
    return this.childNodes.map((node) => node.textContent).join("")
  }
  set textContent(value: string) {
    const removed = this.childNodes.splice(0)
    for (const node of removed) node.parentNode = null
    if (removed.length)
      emit({
        type: "childList",
        target: this,
        addedNodes: [],
        removedNodes: removed,
        nextSibling: null,
        previousSibling: null,
        attributeName: null,
        oldValue: null,
      })
    if (value) this.appendChild(new FakeText(value))
  }

  insertBefore<T extends FakeNode>(node: T, before: FakeNode | null): T {
    if (node.nodeType === 11) {
      for (const child of [...node.childNodes]) this.insertBefore(child, before)
      return node
    }
    if (before === node) before = node.nextSibling
    node.parentNode?.removeChild(node)
    const at = before ? this.childNodes.indexOf(before) : -1
    if (before && at < 0) throw new Error("insertBefore: the reference node is not a child")
    const previousSibling =
      at < 0 ? (this.childNodes[this.childNodes.length - 1] ?? null) : (this.childNodes[at - 1] ?? null)
    this.childNodes.splice(at < 0 ? this.childNodes.length : at, 0, node)
    node.parentNode = this
    emit({
      type: "childList",
      target: this,
      addedNodes: [node],
      removedNodes: [],
      nextSibling: before,
      previousSibling,
      attributeName: null,
      oldValue: null,
    })
    return node
  }
  appendChild<T extends FakeNode>(node: T): T {
    return this.insertBefore(node, null)
  }
  replaceChildren(...nodes: FakeNode[]): void {
    this.textContent = ""
    for (const node of nodes) this.appendChild(node)
  }
  removeChild<T extends FakeNode>(node: T): T {
    const at = this.childNodes.indexOf(node)
    if (at < 0) throw new Error("removeChild: not a child")
    const previousSibling = this.childNodes[at - 1] ?? null
    const nextSibling = this.childNodes[at + 1] ?? null
    this.childNodes.splice(at, 1)
    node.parentNode = null
    emit({
      type: "childList",
      target: this,
      addedNodes: [],
      removedNodes: [node],
      nextSibling,
      previousSibling,
      attributeName: null,
      oldValue: null,
    })
    return node
  }
  replaceChild<T extends FakeNode>(node: FakeNode, old: T): T {
    this.insertBefore(node, old)
    return this.removeChild(old)
  }
  remove(): void {
    this.parentNode?.removeChild(this)
  }
  append(...nodes: FakeNode[]): void {
    for (const node of nodes) this.appendChild(node)
  }
  before(...nodes: FakeNode[]): void {
    for (const node of nodes) this.parentNode?.insertBefore(node, this)
  }
  after(...nodes: FakeNode[]): void {
    const next = this.nextSibling
    for (const node of nodes) this.parentNode?.insertBefore(node, next)
  }
  contains(other: FakeNode | null): boolean {
    for (let node = other; node; node = node.parentNode) if (node === this) return true
    return false
  }
  cloneNode(deep = false): FakeNode {
    const copy = this.shallowClone()
    if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true))
    return copy
  }
  protected shallowClone(): FakeNode {
    return new FakeNode()
  }
  listeners = new Map<string, Array<(event: { target: unknown }) => void>>()
  addEventListener(type: string, fn?: (event: { target: unknown }) => void): void {
    if (fn) this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn])
  }
  removeEventListener(type: string, fn?: (event: { target: unknown }) => void): void {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((item) => item !== fn),
    )
  }
  fire(type: string, target: unknown = this): void {
    for (const fn of this.listeners.get(type) ?? []) fn({ target })
  }
}

export class FakeText extends FakeNode {
  override nodeType = 3
  constructor(public data = "") {
    super()
  }
  get nodeValue(): string {
    return this.data
  }
  set nodeValue(value: string) {
    this.data = value
  }
  override get textContent(): string {
    return this.data
  }
  override set textContent(value: string) {
    this.data = value
  }
  protected override shallowClone(): FakeNode {
    return new FakeText(this.data)
  }
}

export class FakeComment extends FakeNode {
  override nodeType = 8
  constructor(public data = "") {
    super()
  }
  get nodeValue(): string {
    return this.data
  }
  set nodeValue(value: string) {
    this.data = value
  }
  override get textContent(): string {
    return ""
  }
  override set textContent(value: string) {
    this.data = value
  }
  protected override shallowClone(): FakeNode {
    return new FakeComment(this.data)
  }
}

export class FakeFragment extends FakeNode {
  override nodeType = 11
  protected override shallowClone(): FakeNode {
    return new FakeFragment()
  }
}

const VOID = new Set(["br", "hr", "img", "input", "meta", "link"])
const TOKEN =
  /<!--([\s\S]*?)-->|<\/([\w-]+)>|<([\w-]+)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g
const ATTRIBUTE = /([^\s=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g

/** Tags, attributes, text and comments; no entities and no implied end tags. */
export function parseHTML(html: string, into: FakeNode): void {
  const stack: FakeNode[] = [into]
  for (const match of html.matchAll(TOKEN)) {
    const top = stack[stack.length - 1]!
    if (match[1] !== undefined) top.appendChild(new FakeComment(match[1]))
    else if (match[2] !== undefined) {
      if (stack.length > 1) stack.pop()
    } else if (match[3] !== undefined) {
      const element = new FakeElement(match[3])
      for (const attribute of (match[4] ?? "").matchAll(ATTRIBUTE))
        element.setAttribute(attribute[1]!, attribute[2] ?? attribute[3] ?? attribute[4] ?? "")
      top.appendChild(element)
      if (!match[5] && !VOID.has(match[3])) stack.push(element)
    } else if (match[6] !== undefined) top.appendChild(new FakeText(match[6]))
  }
}

export class FakeElement extends FakeNode {
  override nodeType = 1
  attrs = new Map<string, string>()
  classes = new Set<string>()
  style: Record<string, string> & { setProperty(name: string, value: string): void } = Object.defineProperty(
    {} as Record<string, string>,
    "setProperty",
    {
      value(name: string, value: string) {
        this[name] = value
      },
    },
  ) as never
  content: FakeFragment | undefined
  namespaceURI = "http://www.w3.org/1999/xhtml"

  constructor(public localName = "div") {
    super()
    if (localName === "template") this.content = new FakeFragment()
  }

  get dataset(): Record<string, string> {
    const data: Record<string, string> = {}
    for (const [name, value] of this.attrs)
      if (name.startsWith("data-"))
        data[name.slice(5).replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())] = value
    return data
  }
  get tagName(): string {
    return this.localName.toUpperCase()
  }
  get nodeName(): string {
    return this.tagName
  }
  get className(): string {
    return [...this.classes].join(" ")
  }
  set className(value: string) {
    this.setAttribute("class", value)
  }
  get id(): string {
    return this.attrs.get("id") ?? ""
  }
  set id(value: string) {
    this.attrs.set("id", value)
  }
  set innerHTML(html: string) {
    const target = this.content ?? this
    target.textContent = ""
    const parsed = new FakeFragment()
    parseHTML(html, parsed)
    target.appendChild(parsed)
  }
  get innerHTML(): string {
    return ""
  }
  classList = {
    add: (...names: string[]) => void names.forEach((name) => this.classes.add(name)),
    remove: (...names: string[]) => void names.forEach((name) => this.classes.delete(name)),
    contains: (name: string) => this.classes.has(name),
  }

  getAttribute(name: string): string | null {
    return name === "class"
      ? this.classes.size
        ? this.className
        : (this.attrs.get("class") ?? null)
      : (this.attrs.get(name) ?? null)
  }
  setAttribute(name: string, value: string): void {
    if (name === "class") {
      this.classes = new Set(value.split(/\s+/).filter(Boolean))
      return
    }
    this.attrs.set(name, String(value))
  }
  removeAttribute(name: string): void {
    if (name === "class") this.classes.clear()
    else this.attrs.delete(name)
  }
  hasAttribute(name: string): boolean {
    return name === "class" ? this.classes.size > 0 : this.attrs.has(name)
  }
  descendants(): FakeElement[] {
    return this.children.flatMap((child) => [child, ...child.descendants()])
  }
  querySelectorAll(selector: string): FakeElement[] {
    if (selector === "*") return this.descendants()
    const present = /^\[([\w-]+)\]$/.exec(selector)
    if (present) return this.descendants().filter((node) => node.attrs.has(present[1]!))
    return []
  }
  querySelector(): null {
    return null
  }
  closest(selector: string): FakeElement | null {
    const match = /^\[([\w-]+)="([^"]*)"\]$/.exec(selector)
    if (!match) return null
    for (let node: FakeNode | null = this; node; node = node.parentNode) {
      if (node instanceof FakeElement && node.attrs.get(match[1]!) === match[2]) return node
    }
    return null
  }
  protected override shallowClone(): FakeNode {
    const copy = new FakeElement(this.localName)
    for (const [name, value] of this.attrs) copy.attrs.set(name, value)
    copy.classes = new Set(this.classes)
    if (this.content) for (const child of this.content.childNodes) copy.content!.appendChild(child.cloneNode(true))
    return copy
  }
}

export class FakeDocument extends FakeNode {
  override nodeType = 9
  activeElement: null = null
  body: null = null
  defaultView: undefined = undefined
  createElement(tag: string): FakeElement {
    return new FakeElement(tag.toLowerCase())
  }
  createElementNS(_namespace: string, tag: string): FakeElement {
    return new FakeElement(tag)
  }
  createTextNode(data: string): FakeText {
    return new FakeText(data)
  }
  createComment(data: string): FakeComment {
    return new FakeComment(data)
  }
  createDocumentFragment(): FakeFragment {
    return new FakeFragment()
  }
  importNode(node: FakeNode, deep = false): FakeNode {
    return node.cloneNode(deep)
  }
}

export const fakeDocument = new FakeDocument()

/** A `MutationObserver` over the fake tree: every child list change under `observe(target)` is queued until `takeRecords()`. */
export class FakeMutationObserver {
  private records: FakeRecord[] = []
  private target: FakeNode | undefined
  private readonly sink = (record: FakeRecord): void => {
    if (this.target?.contains(record.target)) this.records.push(record)
  }
  constructor(_callback?: unknown) {}
  observe(target: FakeNode): void {
    this.target = target
    sinks.add(this.sink)
  }
  disconnect(): void {
    sinks.delete(this.sink)
  }
  takeRecords(): FakeRecord[] {
    return this.records.splice(0)
  }
}

export interface FakeDom {
  root: FakeElement
  /** Replaces the children of `root` with the parsed `html`. */
  setHTML(html: string): void
}

export function createFakeDom(): FakeDom {
  const root = new FakeElement("div")
  root.connected = true
  root.id = "app"
  return {
    root,
    setHTML(html) {
      root.textContent = ""
      const parsed = new FakeFragment()
      parseHTML(html, parsed)
      root.appendChild(parsed)
    },
  }
}

const GLOBALS = [
  "document",
  "window",
  "Node",
  "Element",
  "Text",
  "Comment",
  "DocumentFragment",
  "SVGElement",
  "Document",
  "MutationObserver",
  "getComputedStyle",
  "navigator",
] as const

/** Puts the fake DOM on `globalThis` for a library that reads the globals; the returned function puts the originals back. */
export function installFakeDom(): () => void {
  const g = globalThis as Record<string, unknown>
  const saved = new Map<string, PropertyDescriptor | undefined>(
    GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const),
  )
  const win = {
    event: undefined,
    HTMLIFrameElement: class {},
    document: fakeDocument,
    addEventListener() {},
    removeEventListener() {},
  }
  const values: Record<(typeof GLOBALS)[number], unknown> = {
    document: fakeDocument,
    window: win,
    Node: FakeNode,
    Element: FakeElement,
    Text: FakeText,
    Comment: FakeComment,
    DocumentFragment: FakeFragment,
    SVGElement: class {},
    Document: FakeDocument,
    MutationObserver: FakeMutationObserver,
    getComputedStyle: () => ({}),
    navigator: { userAgent: "" },
  }
  const put = (name: string, descriptor: PropertyDescriptor): void => {
    try {
      Object.defineProperty(g, name, descriptor)
    } catch {
      g[name] = descriptor.value
    }
  }
  for (const name of GLOBALS) put(name, { value: values[name], configurable: true, writable: true })
  return () => {
    for (const [name, descriptor] of saved) {
      if (descriptor) put(name, descriptor)
      else delete g[name]
    }
  }
}
