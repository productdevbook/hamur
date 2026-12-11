/**
 * The nodes the server renders a fragment of custom elements with (`renderFragment` of
 * `@hamur/ui-web/server`): a tokenizer for the HTML an author writes, the part of the DOM the
 * elements read and write when they upgrade, and the serializer. No other DOM: what a part does with the page (listeners, observers, layout) is the
 * browser's and does nothing here.
 */
/**
 * Where there is no `HTMLElement`: a renderer's elements are made on `ServerElementBase`, which this
 * module gives the DOM above, and listen to nothing.
 */
export const SERVER = typeof HTMLElement === 'undefined'

/** The base of a renderer's element classes on the server. */
export class ServerElementBase {}

/** The base of a renderer's element classes: `HTMLElement`, else, on the server, `ServerElementBase`. */
export const HTMLBase: object = SERVER ? ServerElementBase : HTMLElement

/** The names a part reads as its author's when it binds, which a server leaves to the author. */
export const AUTHOR_LABELS = ['aria-label', 'aria-labelledby'] as const

/** Each element class a renderer made, by its tag, the first one of a tag kept: what the server renders with. */
const definitions = new Map<string, new () => object>()

export function defineServerElement(name: string, element: new () => object) {
  if (!definitions.has(name)) definitions.set(name, element)
}

const serverElementOf = (name: string) => definitions.get(name)

const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/
const RAW = /^(?:script|style|textarea|title)$/
const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, name: string) =>
    name[0] === '#'
      ? String.fromCodePoint(
          name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : Number(name.slice(1)),
        )
      : (ENTITIES[name] ?? match),
  )
const escapeAttribute = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeText = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const NOOP = () => {}

const nodesOf = (at: { ownerDocument: ServerDocument }, nodes: (ServerNode | string)[]) =>
  nodes.map((node) => (typeof node === 'string' ? at.ownerDocument.createTextNode(node) : node))

class ServerNode {
  parentNode: ServerParentNode | null = null
  ownerDocument!: ServerDocument

  get nodeType(): number {
    return 0
  }

  get parentElement(): ServerElement | null {
    const parent = this.parentNode
    return parent && parent.nodeType === 1 ? (parent as ServerElement) : null
  }

  get isConnected(): boolean {
    return (
      (this as ServerNode) === this.ownerDocument.fragment || Boolean(this.parentNode?.isConnected)
    )
  }

  get nextSibling(): ServerNode | null {
    const siblings = this.parentNode?.childNodes
    return siblings ? (siblings[siblings.indexOf(this) + 1] ?? null) : null
  }

  get previousSibling(): ServerNode | null {
    const siblings = this.parentNode?.childNodes
    return siblings ? (siblings[siblings.indexOf(this) - 1] ?? null) : null
  }

  getRootNode() {
    return this.ownerDocument
  }

  before(...nodes: (ServerNode | string)[]) {
    for (const node of nodesOf(this, nodes)) this.parentNode?.insertBefore(node, this)
  }

  after(...nodes: (ServerNode | string)[]) {
    const next = this.nextSibling
    for (const node of nodesOf(this, nodes)) this.parentNode?.insertBefore(node, next)
  }

  replaceWith(...nodes: (ServerNode | string)[]) {
    this.before(...nodes)
    this.remove()
  }

  remove() {
    const siblings = this.parentNode?.childNodes
    if (!siblings) return
    const connected = this.isConnected
    siblings.splice(siblings.indexOf(this), 1)
    this.parentNode = null
    if (connected) this.ownerDocument.changed(this, 'disconnectedCallback')
  }

  cloneNode(deep = false): ServerNode {
    const document = this.ownerDocument
    if (this instanceof ServerText)
      return Object.assign(new ServerText(this.raw, this.comment), { ownerDocument: document })
    if (this.nodeType !== 1 && this.nodeType !== 11) return this
    const copy = isElement(this) ? copyElement(this) : document.createDocumentFragment()
    if (deep)
      for (const child of (this as ServerNode as ServerParentNode).childNodes)
        copy.insertBefore(child.cloneNode(true), null)
    return copy
  }

  addEventListener() {}
  removeEventListener() {}
  dispatchEvent() {
    return true
  }

  get ELEMENT_NODE() {
    return 1
  }

  get TEXT_NODE() {
    return 3
  }

  get COMMENT_NODE() {
    return 8
  }

  get DOCUMENT_FRAGMENT_NODE() {
    return 11
  }

  get nodeValue(): string | null {
    return null
  }
}

class ServerText extends ServerNode {
  override get nodeType() {
    return 3
  }

  /** The text as written, entities kept. */
  constructor(
    public raw: string,
    readonly comment = false,
  ) {
    super()
  }

  get data() {
    return this.comment ? this.raw : decode(this.raw)
  }

  set data(value: string) {
    this.raw = this.comment ? value : escapeText(value)
  }

  override get nodeValue() {
    return this.data
  }

  get textContent() {
    return this.comment ? '' : this.data
  }

  set textContent(value: string) {
    this.data = value
  }
}

/** One step of a selector: a tag, an id, classes and attributes. */
interface Compound {
  tag?: string
  id?: string
  classes: string[]
  attributes: { name: string; op?: string; value?: string }[]
  not: Selector[]
  /** `:scope`: the element the query runs on. */
  scope?: boolean
  never?: boolean
}
type Selector = { compound: Compound; combinator: ' ' | '>' }[]

const selectors = new Map<string, Selector[]>()

function parseSelectors(text: string): Selector[] {
  let parsed = selectors.get(text)
  if (parsed) return parsed
  parsed = []
  let at = 0
  const peek = () => text[at]
  const space = () => {
    while (/\s/.test(text[at] ?? '')) at += 1
  }
  const ident = () => {
    const start = at
    while (at < text.length && /[\w-]/.test(text[at]!)) at += 1
    return text.slice(start, at)
  }
  const compound = (): Compound => {
    const out: Compound = { classes: [], attributes: [], not: [] }
    if (peek() === '*') at += 1
    else if (/[\w-]/.test(peek() ?? '')) out.tag = ident().toLowerCase()
    for (;;) {
      const char = peek()
      if (char === '#') {
        at += 1
        out.id = ident()
      } else if (char === '.') {
        at += 1
        out.classes.push(ident())
      } else if (char === '[') {
        at += 1
        space()
        const name = ident().toLowerCase()
        space()
        let op: string | undefined
        let value: string | undefined
        if (peek() !== ']') {
          op = /[~^$*|]/.test(peek()!) ? text.slice(at, (at += 2)) : text.slice(at, (at += 1))
          space()
          const quote = peek()
          if (quote === '"' || quote === "'") {
            const end = text.indexOf(quote, at + 1)
            value = text.slice(at + 1, end)
            at = end + 1
          } else value = ident()
          space()
        }
        at += 1
        out.attributes.push({ name, op, value })
      } else if (text.startsWith(':not(', at)) {
        at += 5
        let depth = 1
        const start = at
        while (at < text.length && depth) {
          if (text[at] === '(') depth += 1
          if (text[at] === ')') depth -= 1
          at += 1
        }
        out.not.push(...parseSelectors(text.slice(start, at - 1)))
      } else if (text.startsWith(':scope', at)) {
        at += 6
        out.scope = true
      } else if (char === ':') {
        // A state the server has none of (`:hover`, `:focus-visible`): it matches nothing.
        at += 1
        if (peek() === ':') at += 1
        ident()
        if (peek() === '(') at = text.indexOf(')', at) + 1
        out.never = true
      } else return out
    }
  }
  let current: Selector = []
  let combinator: ' ' | '>' = ' '
  while (at < text.length) {
    space()
    if (peek() === ',') {
      at += 1
      parsed.push(current)
      current = []
      combinator = ' '
      continue
    }
    if (peek() === '>') {
      at += 1
      combinator = '>'
      continue
    }
    if (at >= text.length) break
    current.push({ compound: compound(), combinator })
    combinator = ' '
  }
  if (current.length) parsed.push(current)
  selectors.set(text, parsed)
  return parsed
}

function matchesCompound(element: ServerElement, compound: Compound, scope: object): boolean {
  if (compound.never || (compound.scope && element !== scope)) return false
  if (compound.tag && element.localName !== compound.tag) return false
  if (compound.id !== undefined && element.getAttribute('id') !== compound.id) return false
  const classes = (element.getAttribute('class') ?? '').split(/\s+/)
  if (compound.classes.some((name) => !classes.includes(name))) return false
  for (const { name, op, value = '' } of compound.attributes) {
    const actual = element.getAttribute(name)
    if (actual === null) return false
    if (op === '=' && actual !== value) return false
    if (op === '~=' && !actual.split(/\s+/).includes(value)) return false
    if (op === '^=' && !actual.startsWith(value)) return false
    if (op === '$=' && !actual.endsWith(value)) return false
    if (op === '*=' && !actual.includes(value)) return false
    if (op === '|=' && actual !== value && !actual.startsWith(`${value}-`)) return false
  }
  return !compound.not.some((selector) => matchesSelector(element, selector, scope))
}

function matchesSelector(
  element: ServerElement,
  selector: Selector,
  scope: object,
  index = selector.length - 1,
): boolean {
  const step = selector[index]!
  if (!matchesCompound(element, step.compound, scope)) return false
  if (index === 0) return true
  if (step.combinator === '>') {
    const parent = element.parentElement
    return Boolean(parent && matchesSelector(parent, selector, scope, index - 1))
  }
  for (let at = element.parentElement; at; at = at.parentElement)
    if (matchesSelector(at, selector, scope, index - 1)) return true
  return false
}

/** Whether `element` matches `text`, `:scope` being `scope`. */
const matches = (element: ServerElement, text: string, scope: object = element) =>
  parseSelectors(text).some((selector) => matchesSelector(element, selector, scope))

function* descendants(node: { childNodes: ServerNode[] }): Generator<ServerElement> {
  for (const child of node.childNodes.slice())
    if (child.nodeType === 1) {
      yield child as ServerElement
      yield* descendants(child as ServerElement)
    }
}

const textOf = (node: ServerNode): string =>
  node.nodeType === 3
    ? (node as ServerText).textContent
    : (node as ServerElement).childNodes.map(textOf).join('')

const childLists = new WeakMap<object, ServerNode[]>()

const isElement = (node: ServerNode): node is ServerElement => node.nodeType === 1

/** What a parent node has: its children and the ways to change and search them. */
class ServerParentNode extends ServerNode {
  get childNodes(): ServerNode[] {
    let nodes = childLists.get(this)
    if (!nodes) childLists.set(this, (nodes = []))
    return nodes
  }

  set childNodes(nodes: ServerNode[]) {
    childLists.set(this, nodes)
  }

  get children(): ServerElement[] {
    return this.childNodes.filter(isElement)
  }

  get firstChild(): ServerNode | null {
    return this.childNodes[0] ?? null
  }

  get lastChild(): ServerNode | null {
    return this.childNodes[this.childNodes.length - 1] ?? null
  }

  get firstElementChild(): ServerElement | null {
    return this.children[0] ?? null
  }

  get lastElementChild(): ServerElement | null {
    const children = this.children
    return children[children.length - 1] ?? null
  }

  get childElementCount() {
    return this.children.length
  }

  get textContent(): string {
    return this.childNodes.map(textOf).join('')
  }

  set textContent(value: string) {
    for (const child of this.childNodes) child.parentNode = null
    this.childNodes = []
    if (value) this.append(value)
  }

  hasChildNodes() {
    return this.childNodes.length > 0
  }

  contains(node: ServerNode | null) {
    for (let at = node; at; at = at.parentNode) if (at === this) return true
    return false
  }

  insertBefore(node: ServerNode, before: ServerNode | null) {
    const nodes = node.nodeType === 11 ? (node as ServerFragment).childNodes.slice() : [node]
    for (const child of nodes) {
      child.remove()
      const index = before ? this.childNodes.indexOf(before) : -1
      this.childNodes.splice(index < 0 ? this.childNodes.length : index, 0, child)
      child.parentNode = this
      if (child.isConnected) this.ownerDocument.changed(child, 'connectedCallback')
    }
    return node
  }

  appendChild(node: ServerNode) {
    return this.insertBefore(node, null)
  }

  removeChild(node: ServerNode) {
    node.remove()
    return node
  }

  append(...nodes: (ServerNode | string)[]) {
    for (const node of nodesOf(this, nodes)) this.insertBefore(node, null)
  }

  prepend(...nodes: (ServerNode | string)[]) {
    const first = this.firstChild
    for (const node of nodesOf(this, nodes)) this.insertBefore(node, first)
  }

  querySelector(text: string): ServerElement | null {
    for (const element of descendants(this)) if (matches(element, text, this)) return element
    return null
  }

  querySelectorAll(text: string): ServerElement[] {
    return [...descendants(this)].filter((element) => matches(element, text, this))
  }

  replaceChildren(...nodes: (ServerNode | string)[]) {
    for (const child of this.childNodes) child.parentNode = null
    this.childNodes = []
    this.append(...nodes)
  }

  getElementsByTagName(name: string) {
    return [...descendants(this)].filter((element) => element.localName === name)
  }
}

class ServerFragment extends ServerParentNode {
  override get nodeType() {
    return 11
  }
}

/** A computed style: layout is the browser's, so it has no values. */
const style = () =>
  new Proxy(
    { setProperty: NOOP, removeProperty: () => '', getPropertyValue: () => '', cssText: '' },
    {
      get: (target, key) => (key in target ? target[key as keyof typeof target] : ''),
      set: () => true,
    },
  )

const cssName = (key: string) =>
  key.startsWith('--') ? key : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** An element's inline style, kept in its `style` attribute as the browser serializes it. */
function inlineStyle(element: ServerElement) {
  const read = () =>
    new Map(
      (element.getAttribute('style') ?? '')
        .split(';')
        .filter((entry) => entry.includes(':'))
        .map((entry) => [
          entry.slice(0, entry.indexOf(':')).trim(),
          entry.slice(entry.indexOf(':') + 1).trim(),
        ]),
    )
  const write = (entries: Map<string, string>) => {
    if (entries.size)
      element.setAttribute(
        'style',
        [...entries].map(([name, value]) => `${name}: ${value};`).join(' '),
      )
    else element.removeAttribute('style')
  }
  const setProperty = (name: string, value: string | null) => {
    const entries = read()
    if (value === null || value === '') entries.delete(name)
    else entries.set(name, String(value))
    write(entries)
  }
  const methods: Record<string, unknown> = {
    setProperty,
    removeProperty: (name: string) => {
      const value = read().get(name) ?? ''
      setProperty(name, null)
      return value
    },
    getPropertyValue: (name: string) => read().get(name) ?? '',
  }
  return new Proxy(methods, {
    get: (target, key) => {
      if (typeof key !== 'string') return undefined
      if (key in target) return target[key]
      if (key === 'cssText') return element.getAttribute('style') ?? ''
      return read().get(cssName(key)) ?? ''
    },
    set: (_, key, value) => {
      if (key === 'cssText') {
        element.removeAttribute('style')
        for (const [name, text] of new Map(
          String(value)
            .split(';')
            .filter((entry) => entry.includes(':'))
            .map((entry) => [
              entry.slice(0, entry.indexOf(':')).trim(),
              entry.slice(entry.indexOf(':') + 1).trim(),
            ]),
        ))
          setProperty(name, text)
      } else setProperty(cssName(String(key)), value as string)
      return true
    },
  })
}

/** A boolean property the element reflects to its attribute (`input.disabled`). */
function reflected(key: string, name: string): PropertyDescriptorMap {
  return {
    [key]: {
      get(this: ServerElement) {
        return this.hasAttribute(name)
      },
      set(this: ServerElement, value: boolean) {
        this.toggleAttribute(name, Boolean(value))
      },
    },
  }
}

/** A string property the element reflects to its attribute (`input.name`). */
function reflectedText(key: string, name: string): PropertyDescriptorMap {
  return {
    [key]: {
      get(this: ServerElement) {
        return this.getAttribute(name) ?? ''
      },
      set(this: ServerElement, value: string) {
        this.setAttribute(name, String(value))
      },
    },
  }
}

/** The state of an element, kept apart so a part element made by its class carries it too. */
interface ElementState {
  localName: string
  attributes: Map<string, string>
  /** The start tag as written, kept while no attribute changed. */
  source: string | undefined
  /** Written `<path />`: no end tag. */
  selfClosing: boolean
  style: object | undefined
  properties: Record<string, unknown>
}
const states = new WeakMap<object, ElementState>()
const templates = new WeakMap<object, ServerFragment>()
const stateOf = (element: object) => states.get(element)!

/** The DOM of an element, on `ServerElementBase` so that a part element's class has it too. */
class ServerElementNode extends ServerParentNode {
  declare disabled: boolean
  declare required: boolean
  declare readOnly: boolean
  declare multiple: boolean
  declare inert: boolean
  declare name: string
  declare placeholder: string
  declare htmlFor: string
  declare title: string

  override get nodeType() {
    return 1
  }

  get localName() {
    return stateOf(this).localName
  }

  get tagName() {
    return stateOf(this).localName.toUpperCase()
  }

  get nodeName() {
    return stateOf(this).localName.toUpperCase()
  }

  get namespaceURI() {
    return 'http://www.w3.org/1999/xhtml'
  }

  get style() {
    const state = stateOf(this)
    return (state.style ??= inlineStyle(this))
  }

  get id() {
    return this.getAttribute('id') ?? ''
  }

  set id(value: string) {
    this.setAttribute('id', value)
  }

  get className() {
    return this.getAttribute('class') ?? ''
  }

  get hidden() {
    return this.hasAttribute('hidden')
  }

  get dataset() {
    const name = (key: string) => `data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`
    return new Proxy(
      {},
      {
        get: (_, key) =>
          typeof key === 'string' ? (this.getAttribute(name(key)) ?? undefined) : undefined,
        set: (_, key, value) => (this.setAttribute(name(String(key)), String(value)), true),
        has: (_, key) => this.hasAttribute(name(String(key))),
        deleteProperty: (_, key) => (this.removeAttribute(name(String(key))), true),
      },
    )
  }

  get classList() {
    const list = () => (this.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
    const write = (names: string[]) => this.setAttribute('class', names.join(' '))
    return {
      contains: (name: string) => list().includes(name),
      add: (...names: string[]) => write([...new Set([...list(), ...names])]),
      remove: (...names: string[]) => write(list().filter((name) => !names.includes(name))),
      toggle: (name: string, force?: boolean) => {
        const on = force ?? !list().includes(name)
        write(on ? [...new Set([...list(), name])] : list().filter((n) => n !== name))
        return on
      },
    }
  }

  get attributes() {
    return [...stateOf(this).attributes].map(([name, value]) => ({ name, value }))
  }

  getAttributeNames() {
    return [...stateOf(this).attributes.keys()]
  }

  getAttribute(name: string) {
    return stateOf(this).attributes.get(name.toLowerCase()) ?? null
  }

  hasAttribute(name: string) {
    return stateOf(this).attributes.has(name.toLowerCase())
  }

  hasAttributes() {
    return stateOf(this).attributes.size > 0
  }

  setAttribute(name: string, value: string) {
    const state = stateOf(this)
    const key = name.toLowerCase()
    if (state.attributes.get(key) === String(value)) return
    state.attributes.set(key, String(value))
    state.source = undefined
  }

  removeAttribute(name: string) {
    const state = stateOf(this)
    if (state.attributes.delete(name.toLowerCase())) state.source = undefined
  }

  toggleAttribute(name: string, force?: boolean) {
    const on = force ?? !this.hasAttribute(name)
    if (on) {
      if (!this.hasAttribute(name)) this.setAttribute(name, '')
    } else this.removeAttribute(name)
    return on
  }

  matches(text: string) {
    return matches(this, text)
  }

  closest(text: string): ServerElement | null {
    if (matches(this, text)) return this
    return this.parentElement?.closest(text) ?? null
  }

  get nextElementSibling(): ServerElement | null {
    for (let at = this.nextSibling; at; at = at.nextSibling)
      if (at.nodeType === 1) return at as ServerElement
    return null
  }

  get previousElementSibling(): ServerElement | null {
    for (let at = this.previousSibling; at; at = at.previousSibling)
      if (at.nodeType === 1) return at as ServerElement
    return null
  }

  get value() {
    return (
      (stateOf(this).properties.value as string | undefined) ?? this.getAttribute('value') ?? ''
    )
  }

  set value(value: string) {
    stateOf(this).properties.value = value
  }

  get type() {
    return (
      this.getAttribute('type') ??
      (this.localName === 'button' ? 'submit' : this.localName === 'input' ? 'text' : '')
    )
  }

  get checked() {
    return (stateOf(this).properties.checked as boolean | undefined) ?? this.hasAttribute('checked')
  }

  set checked(value: boolean) {
    stateOf(this).properties.checked = value
  }

  set tabIndex(value: number) {
    this.setAttribute('tabindex', String(value))
  }

  set type(value: string) {
    this.setAttribute('type', value)
  }

  set hidden(value: boolean) {
    this.toggleAttribute('hidden', Boolean(value))
  }

  get tabIndex() {
    const value = this.getAttribute('tabindex')
    return value === null ? -1 : Number(value)
  }

  get offsetWidth() {
    return 0
  }

  get offsetHeight() {
    return 0
  }

  get clientWidth() {
    return 0
  }

  get clientHeight() {
    return 0
  }

  get scrollWidth() {
    return 0
  }

  get scrollHeight() {
    return 0
  }

  get scrollTop() {
    return 0
  }

  set scrollTop(_value: number) {}

  get scrollLeft() {
    return 0
  }

  set scrollLeft(_value: number) {}

  getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }
  }

  getClientRects() {
    return []
  }

  getAnimations() {
    return []
  }

  focus() {}

  blur() {}

  click() {}

  scrollIntoView() {}

  scrollTo() {}

  setPointerCapture() {}

  releasePointerCapture() {}

  hasPointerCapture() {
    return false
  }

  attachInternals() {
    return undefined
  }

  get content() {
    let content = templates.get(this)
    if (!content && this.localName === 'template') {
      content = this.ownerDocument.createDocumentFragment()
      templates.set(this, content)
    }
    return content
  }

  compareDocumentPosition(other: ServerNode) {
    const all = [...descendants(this.ownerDocument.fragment)] as ServerNode[]
    const a = all.indexOf(this)
    const b = all.indexOf(other)
    if (this.contains(other)) return 20
    if ((other as ServerElement).contains?.(this)) return 10
    return b > a ? 4 : 2
  }

  animate() {
    return { cancel: NOOP, finished: Promise.resolve() }
  }
}

Object.defineProperties(ServerElementNode.prototype, {
  ...reflected('disabled', 'disabled'),
  ...reflected('required', 'required'),
  ...reflected('readOnly', 'readonly'),
  ...reflected('multiple', 'multiple'),
  ...reflected('inert', 'inert'),
  ...reflectedText('name', 'name'),
  ...reflectedText('placeholder', 'placeholder'),
  ...reflectedText('htmlFor', 'for'),
  ...reflectedText('title', 'title'),
})

/** The element the server makes for a tag no part defines. */
type ServerElement = ServerElementNode
const ServerElement = ServerElementBase as unknown as new () => ServerElement
for (const methods of [ServerElementNode, ServerParentNode, ServerNode])
  for (const [key, descriptor] of Object.entries(
    Object.getOwnPropertyDescriptors(methods.prototype),
  ))
    if (key !== 'constructor' && !(key in ServerElementBase.prototype))
      Object.defineProperty(ServerElementBase.prototype, key, descriptor)

function copyElement(element: ServerElement) {
  const copy = element.ownerDocument.createElement(element.localName)
  const state = stateOf(element)
  const into = stateOf(copy)
  into.attributes = new Map(state.attributes)
  into.source = state.source
  into.selfClosing = state.selfClosing
  const content = templates.get(element)
  if (content) templates.set(copy, content.cloneNode(true) as ServerFragment)
  return copy
}

/** Gives `element` (a `ServerElement`, or a part element made by its class) its tag and state. */
function initElement<T extends object>(element: T, document: ServerDocument, localName: string): T {
  states.set(element, {
    localName,
    attributes: new Map(),
    source: undefined,
    selfClosing: false,
    style: undefined,
    properties: {},
  })
  const node = element as unknown as ServerNode
  node.parentNode = null
  node.ownerDocument = document
  return element
}

class ServerDocument {
  readonly nodeType = 9
  /** Whether a part's element that enters or leaves the fragment connects or disconnects. */
  live = false
  /** A window of the stand-ins: what a part reaches through its document does nothing. */
  get defaultView() {
    return SERVER_WINDOW
  }
  readonly activeElement = null
  readonly fragment: ServerFragment
  /** Makes the element of a tag: a part's class for a part's tag. */
  constructor(readonly make: (localName: string) => ServerElement | undefined = () => undefined) {
    this.fragment = new ServerFragment()
    this.fragment.ownerDocument = this
  }

  get documentElement() {
    return this.fragment.firstElementChild
  }

  get body() {
    return this.fragment
  }

  /** A node entered or left the fragment: its parts' elements connect or disconnect, as in the browser. */
  changed(node: ServerNode, callback: 'connectedCallback' | 'disconnectedCallback') {
    if (!this.live || (node.nodeType !== 1 && node.nodeType !== 11)) return
    const elements = [
      ...(node.nodeType === 1 ? [node as ServerElement] : []),
      ...descendants(node as ServerParentNode),
    ]
    for (const element of elements)
      (element as unknown as Record<string, (() => void) | undefined>)[callback]?.()
  }

  /** Walks nothing: what walks the text (a live region's announcement marker) is the browser's. */
  createTreeWalker(root: ServerNode) {
    return { currentNode: root, nextNode: () => null }
  }

  importNode(node: ServerNode, deep = false) {
    const copy = node.cloneNode(deep)
    for (const child of copy.nodeType === 11 ? (copy as ServerFragment).childNodes : [copy]) {
      imported.add(child)
      if (child.nodeType !== 1) continue
      for (const element of [child as ServerElement, ...descendants(child as ServerParentNode)])
        copied.set(element, new Set(element.getAttributeNames()))
    }
    return copy
  }

  createElement(name: string) {
    const localName = name.toLowerCase()
    return this.make(localName) ?? initElement(new ServerElement(), this, localName)
  }

  createElementNS(_namespace: string, name: string) {
    return this.createElement(name)
  }

  createTextNode(text: string) {
    const node = new ServerText(escapeText(text))
    node.ownerDocument = this
    return node
  }

  createComment(text: string) {
    const node = new ServerText(text, true)
    node.ownerDocument = this
    return node
  }

  createDocumentFragment() {
    const fragment = new ServerFragment()
    fragment.ownerDocument = this
    return fragment
  }

  getElementById(id: string) {
    return this.fragment.querySelector(`[id="${id}"]`)
  }

  querySelector(text: string) {
    return this.fragment.querySelector(text)
  }

  querySelectorAll(text: string) {
    return this.fragment.querySelectorAll(text)
  }

  addEventListener() {}
  removeEventListener() {}
}

/**
 * Parses `html` into `document`'s fragment. Each element is made by `document.make` and appended
 * as the parser reaches it; `opened` runs for it once its subtree is parsed.
 */
function parseFragment(html: string, document: ServerDocument) {
  const stack: (ServerElement | ServerFragment)[] = [document.fragment]
  const top = () => stack[stack.length - 1]!
  const tag =
    /<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/y
  const attribute = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  let at = 0
  let text = ''
  const flush = () => {
    if (text)
      top().insertBefore(Object.assign(new ServerText(text), { ownerDocument: document }), null)
    text = ''
  }
  while (at < html.length) {
    const lt = html.indexOf('<', at)
    if (lt < 0) {
      text += html.slice(at)
      break
    }
    text += html.slice(at, lt)
    at = lt
    if (html.startsWith('<!--', at)) {
      flush()
      const end = html.indexOf('-->', at + 4)
      const stop = end < 0 ? html.length : end
      top().insertBefore(document.createComment(html.slice(at + 4, stop)), null)
      at = stop + 3
      continue
    }
    tag.lastIndex = at
    const match = tag.exec(html)
    if (!match) {
      text += '<'
      at += 1
      continue
    }
    flush()
    at = tag.lastIndex
    const [source, closing, name, attributes = '', selfClosing] = match
    const localName = name!.toLowerCase()
    if (closing) {
      let index = stack.length - 1
      while (index > 0 && (stack[index] as ServerElement).localName !== localName) index -= 1
      if (index > 0) stack.length = index
      continue
    }
    const element = document.createElement(localName)
    for (const [, key, double, single, bare] of attributes.matchAll(attribute))
      stateOf(element).attributes.set(key!.toLowerCase(), decode(double ?? single ?? bare ?? ''))
    stateOf(element).source = source
    stateOf(element).selfClosing = Boolean(selfClosing)
    top().insertBefore(element, null)
    if (VOID.test(localName) || selfClosing) continue
    if (RAW.test(localName)) {
      const end = html.toLowerCase().indexOf(`</${localName}`, at)
      const stop = end < 0 ? html.length : end
      if (stop > at)
        element.insertBefore(
          Object.assign(new ServerText(html.slice(at, stop)), { ownerDocument: document }),
          null,
        )
      at = stop
      continue
    }
    stack.push(
      localName === 'template'
        ? (element as unknown as { content: ServerFragment }).content
        : element,
    )
  }
  flush()
  remember(document.fragment)
}

const startTag = (state: ElementState) =>
  `<${state.localName}${[...state.attributes]
    .map(([name, value]) => (value === '' ? ` ${name}` : ` ${name}="${escapeAttribute(value)}"`))
    .join('')}>`

/**
 * The nodes as the author wrote them: each parent's children and each text, as parsed. The server
 * writes attributes only; what a part adds, moves or removes is the browser's to do when it upgrades.
 */
const written = new WeakMap<object, ServerNode[] | string>()

function remember(node: ServerNode | ServerFragment) {
  if (node.nodeType === 3) return written.set(node, (node as ServerText).raw)
  const children = [...(node as ServerFragment).childNodes]
  written.set(node, children)
  for (const child of children) remember(child)
  const content = node.nodeType === 1 ? templates.get(node) : undefined
  if (content) remember(content)
}

let kept: (node: ServerNode) => boolean = () => false

function childrenOf(node: ServerNode) {
  const now = (node as ServerFragment).childNodes
  const own = written.get(node) as ServerNode[] | undefined
  // A node added since (a copy) is written with all its children.
  if (!own) return now
  const children = [...own]
  for (const [index, child] of now.entries())
    if (!written.has(child) && kept(child))
      children.splice(index ? children.indexOf(now[index - 1]!) + 1 : 0, 0, child)
  return children
}

function serializeNode(node: ServerNode): string {
  if (node.nodeType === 3) {
    const text = node as ServerText
    const raw = (written.get(text) as string | undefined) ?? text.raw
    return text.comment ? `<!--${raw}-->` : raw
  }
  if (node.nodeType === 11) return childrenOf(node).map(serializeNode).join('')
  const element = node as ServerElement
  const state = stateOf(element)
  const content = state.localName === 'template' ? templates.get(element) : undefined
  if (content) return `${state.source ?? startTag(state)}${serializeNode(content)}</template>`
  const start = state.source ?? startTag(state)
  const children = childrenOf(element)
  if (VOID.test(state.localName) || (state.selfClosing && !children.length)) return start
  return `${start}${children.map(serializeNode).join('')}</${state.localName}>`
}

/**
 * The fragment's HTML as parsed, with the attributes its elements have now: the start tags of
 * elements whose attributes did not change as written. A node added since is left out unless
 * `keep` takes it.
 */
function serializeFragment(document: ServerDocument, keep = kept) {
  kept = keep
  try {
    return serializeNode(document.fragment)
  } finally {
    kept = () => false
  }
}

/** The nodes a part copied from a `<template>` (a list's rows), which the browser takes as its copies. */
const imported = new WeakSet<ServerNode>()
/** The attributes each element of such a copy had in the template: its author's. */
const copied = new WeakMap<ServerElement, Set<string>>()

class Unobserved {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}

/**
 * The browser globals a part's binding reaches for (its observers, a frame, the computed style),
 * doing nothing: a part's bind runs on the server for what it writes, never for what it watches.
 */
const STAND_INS: Record<string, unknown> = {
  MutationObserver: Unobserved,
  ResizeObserver: Unobserved,
  IntersectionObserver: Unobserved,
  NodeFilter: { SHOW_ELEMENT: 1, SHOW_TEXT: 4 },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: NOOP,
  getComputedStyle: () => style(),
  matchMedia: () => ({ matches: false, addEventListener: NOOP, removeEventListener: NOOP }),
}

const SERVER_WINDOW = {
  ...STAND_INS,
  devicePixelRatio: 1,
  Node: { prototype: { getRootNode: ServerNode.prototype.getRootNode } },
  customElements: { upgrade: NOOP, get: () => undefined },
  addEventListener: NOOP,
  removeEventListener: NOOP,
}

/** Runs `render` with the stand-ins of the globals the server lacks, and takes them away after. */
function withStandIns<T>(render: () => T): T {
  const added = Object.keys(STAND_INS).filter((key) => !(key in globalThis))
  for (const key of added) (globalThis as Record<string, unknown>)[key] = STAND_INS[key]
  try {
    return render()
  } finally {
    for (const key of added) delete (globalThis as Record<string, unknown>)[key]
  }
}

/**
 * An id a part generates and the attributes that name one: the server's ids are not the ones the
 * browser generates, so the browser writes them when it upgrades.
 */
const GENERATED_IDS = [
  'id',
  'for',
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-activedescendant',
  'aria-owns',
  'aria-errormessage',
]

/**
 * Takes the attributes `target` holds that a part's first write `attrs` would write as written by
 * it, so that they are not written again (`renderAttributes`). On an element `renderFragment` wrote
 * (its `data-slot` there), each of them is the part's whatever its value, but for what the server
 * leaves to the author (labels, the `part`'s options, ids) and the inline style, taken when it is
 * the same: one the browser no longer gives, the part takes away.
 */
export function adoptAttributes(
  part: Element,
  target: Element,
  attrs: Record<string, string | undefined>,
  written: Map<string, string>,
) {
  const served = target.getAttribute('data-slot') === attrs['data-slot']
  const options = (part.constructor as { observedAttributes?: string[] }).observedAttributes ?? []
  const authored = [...AUTHOR_LABELS, ...options, ...GENERATED_IDS]
  for (const name in attrs)
    if (
      target.hasAttribute(name) &&
      (served && name !== 'style'
        ? !authored.includes(name)
        : target.getAttribute(name) === attrs[name])
    )
      written.set(name, target.getAttribute(name)!)
}

type Connected = ServerElement & { connectedCallback(): void; disconnectedCallback(): void }

/**
 * `html` with the attributes each part writes when its element upgrades: the elements of the
 * classes defined before (`defineServerElement`) connect in tree order over the server's nodes and
 * write what they write in the browser; an absent part's element gets only its `hidden`, as there,
 * and an id the author did not write, with the attributes that name one, is the browser's to write.
 * An attribute the elements read as their author's when they
 * upgrade, a part's option (`observedAttributes`) or a label (`AUTHOR_LABELS`) on any element, is
 * kept only where the author wrote it. Of the elements a part adds, only the one its class renders
 * inside its own (`innerTag`) and the copies of a `<template>` are written.
 */
export function renderFragment(html: string): string {
  const document: ServerDocument = new ServerDocument((name) => {
    const Part = serverElementOf(name)
    return Part && initElement(new Part() as unknown as ServerElement, document, name)
  })
  parseFragment(html, document)
  const parts = document.fragment
    .querySelectorAll('*')
    .filter((element): element is Connected => Boolean(serverElementOf(element.localName)))
  const authored = new Map(
    document.fragment
      .querySelectorAll('*')
      .map((element) => [element, new Set(element.getAttributeNames())]),
  )
  return withStandIns(() => {
    document.live = true
    for (const part of parts) if (part.isConnected) part.connectedCallback()
    for (const element of document.fragment.querySelectorAll('*'))
      if (!authored.has(element) && copied.has(element)) authored.set(element, copied.get(element)!)
    // An absent part's element has only its `hidden` in the browser, and its children are out of
    // the document, until the part is present: what is inside it stays as the author wrote it.
    const absent = new Set(
      [...authored]
        .filter(([element, names]) => element.hasAttribute('hidden') && !names.has('hidden'))
        .map(([element]) => element),
    )
    for (const [element, names] of authored) {
      const own = absent.has(element)
      const reset = own || [...absent].some((part) => part !== element && part.contains(element))
      const observed = (element.constructor as { observedAttributes?: string[] }).observedAttributes
      const dropped = reset
        ? element.getAttributeNames()
        : [...(observed ?? []), ...AUTHOR_LABELS, ...GENERATED_IDS]
      for (const name of dropped)
        if (!names.has(name) && !(own && name === 'hidden')) element.removeAttribute(name)
    }
    // The element a part renders inside its own (a thumb's `input`) and the copies of a template
    // are adopted when the elements upgrade.
    const out = serializeFragment(
      document,
      (node) =>
        imported.has(node) ||
        (isElement(node) &&
          (node.parentNode?.constructor as { innerTag?: string } | undefined)?.innerTag ===
            node.localName),
    )
    for (const part of document.fragment.querySelectorAll('*').reverse())
      (part as Partial<Connected>).disconnectedCallback?.()
    // What a part queued for later (a picker's late parts) finds them disconnected.
    document.live = false
    document.fragment.replaceChildren()
    return out
  })
}
