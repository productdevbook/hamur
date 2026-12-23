import type { MdElement } from "hamur/markdown"
import type { DocPage } from "./article.ts"
import { childrenOf, isTag, sectionAt, textOf } from "./ast.ts"

/** The line the terminal shows for a code, with `<name>` where the app fills something in. */
export function errorMessage(page: Pick<DocPage, "body">): string | undefined {
  const nodes = childrenOf(page.body as unknown as MdElement)
  const at = nodes.findIndex((node) => isTag(node, "h2") && node[1].id === "message")
  const block = at < 0 ? undefined : sectionAt(nodes, at).find((node) => isTag(node, "pre"))
  return block && textOf(block).trim()
}
