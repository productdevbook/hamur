import type { MdNode } from "hamur/markdown"
import { childrenOf, elements, isTag, textOf } from "./ast.ts"
import { publishedId } from "./heading-id.ts"

/** A public name and the id of its heading. */
export type ApiName = [name: string, id: string]

const NAME = /^[$@\w][\w$.]*$/

/** The names that the `h2` and `h3` headings of a page of the API reference are about. */
export function namesIn(nodes: MdNode[]): ApiName[] {
  const ids = new Map<string, string>()
  for (const node of nodes) {
    if (!isTag(node, "h2", "h3")) continue
    for (const [name] of [...elements(childrenOf(node))]
      .filter((part) => part[0] === "code")
      .map((part) => [textOf(part)]))
      if (NAME.test(name!) && !ids.has(name!)) ids.set(name!, publishedId(String(node[1].id)))
  }
  return [...ids]
}
