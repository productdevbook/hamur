/** A DOM element with only what the transition code reads: classes, attributes, a parent and children, events. */
export class FakeEl {
  classes = new Set<string>()
  log: string[] = []
  attrs = new Map<string, string>()
  listeners = new Map<string, Array<(event: { target: unknown }) => void>>()
  parentNode: FakeEl | null = null
  children: FakeEl[] = []
  nodeType = 1
  constructor(public tag = "div") {}
  classList = {
    add: (...names: string[]) => {
      for (const name of names) {
        this.classes.add(name)
        this.log.push(`+${name}`)
      }
    },
    remove: (...names: string[]) => {
      for (const name of names) {
        this.classes.delete(name)
        this.log.push(`-${name}`)
      }
    },
  }
  get isConnected(): boolean {
    return this.parentNode === null ? this.tag === "root" : this.parentNode.isConnected
  }
  get nextSibling(): FakeEl | null {
    const siblings = this.parentNode?.children ?? []
    return siblings[siblings.indexOf(this) + 1] ?? null
  }
  addEventListener(type: string, fn: (event: { target: unknown }) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn])
  }
  removeEventListener(type: string, fn: (event: { target: unknown }) => void) {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((item) => item !== fn),
    )
  }
  fire(type: string, target: unknown = this) {
    for (const fn of this.listeners.get(type) ?? []) fn({ target })
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value)
  }
  removeAttribute(name: string) {
    this.attrs.delete(name)
  }
  hasAttribute(name: string) {
    return this.attrs.has(name)
  }
  get localName(): string {
    return this.tag
  }
  descendants(): FakeEl[] {
    return this.children.flatMap((child) => [child, ...child.descendants()])
  }
  querySelectorAll(selector: string) {
    return this.descendants().filter((node) => node.matches(selector))
  }
  closest(selector: string): FakeEl | null {
    for (let node: FakeEl | null = this; node; node = node.parentNode) if (node.matches(selector)) return node
    return null
  }
  /** Whether the element or an ancestor is `hidden`, `inert` or `display: none`, so `focus()` does nothing. */
  get unfocusable(): boolean {
    return (
      this.attrs.has("hidden") ||
      this.attrs.has("inert") ||
      /display\s*:\s*none/.test(this.attrs.get("style") ?? "") ||
      (this.parentNode?.unfocusable ?? false)
    )
  }
  scrollIntoView() {}
  focusOptions: unknown[] = []
  focus(options?: unknown) {
    this.focusOptions.push(options)
    if (this.unfocusable) return
    const { document } = globalThis as { document?: { activeElement?: unknown } }
    if (document) document.activeElement = this
  }
  blur() {
    const { document } = globalThis as { document?: { activeElement?: unknown } }
    if (document?.activeElement === this) document.activeElement = null
    this.fire("blur")
  }
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null
  }
  matches(selector: string): boolean {
    return splitTop(selector).some((compound) => matchesCompound(this, compound.trim()))
  }
  querySelector(selector: string): FakeEl | null {
    return this.descendants().find((node) => node.matches(selector)) ?? null
  }
  contains(other: FakeEl): boolean {
    return other === this || this.children.some((child) => child.contains(other))
  }
  cloneNode() {
    const copy = new FakeEl(this.tag)
    for (const [name, value] of this.attrs) copy.attrs.set(name, value)
    for (const child of this.children) copy.appendChild(child.cloneNode())
    return copy
  }
  insertBefore(node: FakeEl, before: FakeEl) {
    node.remove()
    this.children.splice(this.children.indexOf(before), 0, node)
    node.parentNode = this
    return node
  }
  appendChild(node: FakeEl) {
    node.remove()
    this.children.push(node)
    node.parentNode = this
    return node
  }
  remove() {
    this.parentNode?.children.splice(this.parentNode.children.indexOf(this), 1)
    this.parentNode = null
  }
}

function splitTop(selector: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let at = 0; at < selector.length; at++) {
    const char = selector[at]
    if (char === "(") depth++
    else if (char === ")") depth--
    else if (char === "," && depth === 0) {
      parts.push(selector.slice(start, at))
      start = at + 1
    }
  }
  parts.push(selector.slice(start))
  return parts
}

/** A tag, then `[name]`, `[name="value"]` and `:not(compound)` in any number: all a navigator test selector uses. */
function matchesCompound(element: FakeEl, compound: string): boolean {
  const tag = /^(?:\*|[a-z][a-z0-9]*)/i.exec(compound)?.[0]
  if (tag && tag !== "*" && element.localName !== tag) return false
  let rest = compound.slice(tag?.length ?? 0)
  while (rest) {
    const attribute = /^\[([\w-]+)(?:="([^"]*)")?\]/.exec(rest)
    if (attribute) {
      const value = element.attrs.get(attribute[1]!)
      if (value === undefined || (attribute[2] !== undefined && value !== attribute[2])) return false
      rest = rest.slice(attribute[0].length)
      continue
    }
    const not = /^:not\(/.exec(rest)
    if (!not) return false
    let depth = 1
    let at = not[0].length
    while (at < rest.length && depth) {
      if (rest[at] === "(") depth++
      else if (rest[at] === ")") depth--
      at++
    }
    if (matchesCompound(element, rest.slice(not[0].length, at - 1))) return false
    rest = rest.slice(at)
  }
  return true
}
