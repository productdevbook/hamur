import type { MdElement, MdNode, MdProps } from "hamur/markdown"

export const isTag = (node: MdNode | undefined, ...tags: string[]): node is MdElement =>
  Array.isArray(node) && tags.includes(node[0])

export const childrenOf = (node: MdElement): MdNode[] => node.slice(2) as MdNode[]

export const textOf = (node: MdNode): string =>
  typeof node === "string" ? node : childrenOf(node).map(textOf).join("")

export const withChildren = (node: MdElement, children: MdNode[], props: MdProps = {}): MdElement => [
  node[0],
  { ...node[1], ...props },
  ...children,
]

/** Every element below `nodes`, parents first. */
export function* elements(nodes: MdNode[]): Generator<MdElement> {
  for (const node of nodes) {
    if (typeof node === "string") continue
    yield node
    yield* elements(childrenOf(node))
  }
}

export interface Table {
  heads: string[]
  /** The cells of each row, each the nodes of a cell. */
  rows: MdNode[][][]
}

export function readTable(table: MdElement): Table {
  const rows = [...elements([table])]
    .filter((node) => node[0] === "tr")
    .map((row) => childrenOf(row).filter((cell) => isTag(cell, "th", "td")) as MdElement[])
  const isHead = (row: MdElement[]) => row.every((cell) => cell[0] === "th")
  return {
    heads: rows.find(isHead)?.map(textOf) ?? [],
    rows: rows.filter((row) => !isHead(row)).map((row) => row.map(childrenOf)),
  }
}

/** The top-level blocks from the heading `id` to the next heading of its depth or above, without the heading. */
export function sectionAt(nodes: MdNode[], start: number): MdNode[] {
  const depth = (node: MdNode | undefined) => (isTag(node, "h1", "h2", "h3", "h4") ? Number(node[0][1]) : 9)
  const own = depth(nodes[start])
  const end = nodes.findIndex((node, at) => at > start && depth(node) <= own)
  return nodes.slice(start + 1, end < 0 ? undefined : end)
}
