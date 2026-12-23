import type { MdElement } from "hamur/markdown"
import { childrenOf, elements, isTag, readTable, textOf, withChildren } from "../ast.ts"
import type { Article, DocPage, Variant } from "../article.ts"
import { escapeHtml } from "../html.ts"
import { object, stand } from "../objects.ts"
import { copyCommand, filterField } from "../page.ts"

export const isMigration = (path: string): boolean => path.startsWith("/migrating-from-")

const HERE = /\bhamur\b|^Here$|^After /i
const POST_FILE = /^\S*blog\/\[\w+\]\S*\.\w+$/

/** The same page file under its old and its new name, when a row of the guide has both. */
function movedFile(tables: MdElement[]): string {
  for (const table of tables)
    for (const [before, after] of readTable(table).rows) {
      const name = (cell: typeof before) =>
        [...elements(cell ?? [])]
          .filter((node) => node[0] === "code")
          .map(textOf)
          .find((text) => POST_FILE.test(text))
      const [from, to] = [name(before), name(after)]
      if (from && to)
        return `<div class="swap" role="group" aria-label="A page file before and after"><code>${escapeHtml(from)}</code>${object("p-move")}<code>${escapeHtml(to)}</code></div>`
    }
  return stand("p-move")
}

/** A migration guide: the column with Hamur's names stands out, and a field finds a name in every table. */
export function migrationPage(page: DocPage, { nodes }: Article): Variant {
  const tables = nodes.filter((node): node is MdElement => isTag(node, "table"))
  const command = [...elements(nodes)]
    .filter((node) => node[0] === "code")
    .map((node) => /(?:bunx )?(hamur migrate [a-z][\w-]*)/.exec(textOf(node))?.[1])
    .find((found) => found !== undefined && found !== "hamur migrate config")
  const old = page.path.slice("/migrating-from-".length)
  const maps = nodes.map((node) => {
    if (!isTag(node, "table")) return node
    const at = readTable(node).heads.findIndex((head, at) => at > 0 && HERE.test(head))
    return at < 0
      ? node
      : withChildren(node, childrenOf(node), { class: `${node[1].class} map${at === 2 ? " m3" : ""}`.trim() })
  })
  return {
    wide: true,
    className: "migr",
    nodes: maps,
    object: movedFile(tables),
    tools: `${filterField("find", old === "next" ? "next/link" : "a name you know", "Find a name in the tables", "data-row-filter")}<span class="mute" data-row-count aria-live="polite"></span>`,
    before: command ? copyCommand(`bunx ${command}`, "cmd dk") : "",
  }
}
