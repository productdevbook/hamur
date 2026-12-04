export interface SourceLocation {
  file: string
  line: number
  column: number
}

const LOCATION = /^(.+):(\d+):(\d+)$/

/** The value of `data-hamur-src`, `<file>:<line>:<column>`; `undefined` for any other text. */
export function parseLocation(value: string | null | undefined): SourceLocation | undefined {
  const found = LOCATION.exec(value ?? "")
  return found ? { file: found[1]!, line: Number(found[2]), column: Number(found[3]) } : undefined
}

/** The nearest element at or above `element` that carries a source locator, with what it says. */
export function nearestLocation(element: Element | null): { element: Element; location: SourceLocation } | undefined {
  for (
    let node = element?.closest("[data-hamur-src]") ?? null;
    node;
    node = node.parentElement?.closest("[data-hamur-src]") ?? null
  ) {
    const location = parseLocation(node.getAttribute("data-hamur-src"))
    if (location) return { element: node, location }
  }
  return undefined
}

/** An island's component name and hydration directive from its `component` chunk key and `on` attributes. */
export function describeIsland(component: string | null, on: string | null): { name: string; directive: string } {
  return { name: (component ?? "").split("/").pop() || "unknown", directive: on || "load" }
}
