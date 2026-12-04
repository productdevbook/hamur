// Just enough of the DOM for Svelte's client runtime to mount components that render no elements; used by nest-client.ts.
class FakeNode {
  parentNode: FakeNode | null = null
  childNodes: FakeNode[] = []
  nodeType = 1
  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null
  }
  get nextSibling(): FakeNode | null {
    const siblings = this.parentNode?.childNodes
    return siblings?.[siblings.indexOf(this) + 1] ?? null
  }
  insertBefore(node: FakeNode, before: FakeNode | null): FakeNode {
    for (const child of node instanceof FakeFragment ? [...node.childNodes] : [node]) {
      child.remove()
      child.parentNode = this
      this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, child)
    }
    if (node instanceof FakeFragment) node.childNodes = []
    return node
  }
  removeChild(node: FakeNode): FakeNode {
    node.remove()
    return node
  }
  appendChild(node: FakeNode): FakeNode {
    return this.insertBefore(node, null)
  }
  append(...nodes: FakeNode[]): void {
    for (const node of nodes) this.insertBefore(node, null)
  }
  before(...nodes: FakeNode[]): void {
    for (const node of nodes) this.parentNode!.insertBefore(node, this)
  }
  remove(): void {
    if (!this.parentNode) return
    this.parentNode.childNodes.splice(this.parentNode.childNodes.indexOf(this), 1)
    this.parentNode = null
  }
}
class FakeElement extends FakeNode {}
class FakeText extends FakeNode {
  nodeType = 3
  constructor(public data = "") {
    super()
  }
}
class FakeComment extends FakeNode {
  nodeType = 8
  constructor(public data = "") {
    super()
  }
}
class FakeFragment extends FakeNode {
  nodeType = 11
}

export const target = new FakeElement()

Object.assign(globalThis, {
  Node: FakeNode,
  Element: FakeElement,
  Text: FakeText,
  Comment: FakeComment,
  window: globalThis,
  navigator: { userAgent: "" },
  document: {
    createTextNode: (data: string) => new FakeText(data),
    createComment: (data: string) => new FakeComment(data),
    createDocumentFragment: () => new FakeFragment(),
    createElement: () => new FakeElement(),
  },
})
