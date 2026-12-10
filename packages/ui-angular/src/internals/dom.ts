/**
 * `ParentNode.append` and `prepend`, written with `insertBefore`: the server's DOM (domino, in
 * `@angular/platform-server`) has neither.
 */
export function appendNodes(parent: Node, ...nodes: Node[]) {
  for (const node of nodes) {
    parent.appendChild(node)
  }
}

export function prependNodes(parent: Node, ...nodes: Node[]) {
  const first = parent.firstChild
  for (const node of nodes) {
    parent.insertBefore(node, first)
  }
}

export function replaceChildNodes(parent: Node, ...nodes: Node[]) {
  while (parent.firstChild) {
    parent.removeChild(parent.firstChild)
  }
  appendNodes(parent, ...nodes)
}
