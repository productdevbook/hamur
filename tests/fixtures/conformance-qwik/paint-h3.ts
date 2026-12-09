type Node = { type: string; tagName?: string; properties?: Record<string, unknown>; children?: unknown[] }

/** A rehype plugin giving each `h3` a `background-color`, as a highlighter or a table alignment gives an element a multi-word style property. */
export default function paintH3() {
  const visit = (node: Node) => {
    if (node.type === "element" && node.tagName === "h3")
      node.properties = { ...node.properties, style: "background-color: #fff" }
    for (const child of node.children ?? []) visit(child as Node)
  }
  return visit
}
