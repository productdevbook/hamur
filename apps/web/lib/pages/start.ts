import { childrenOf, elements, isTag, sectionAt, textOf } from "../ast.ts"
import type { Article, DocPage, Variant } from "../article.ts"
import { publishedId } from "../heading-id.ts"
import { escapeHtml } from "../html.ts"
import { copyCommand } from "../page.ts"

const APP_PATH = /^(?:app|server)\/|^\.output\/$/

/** Getting started: numbered steps, and the files of the app that the steps have made so far. */
export function startPage(page: DocPage, { nodes }: Article): Variant {
  const seen = new Set<string>()
  const files: { step: string; file: string }[] = []
  const add = (step: string, names: string[]) => {
    for (const file of names)
      if (!seen.has(file)) {
        seen.add(file)
        files.push({ step, file })
      }
  }
  let command = ""
  nodes.forEach((node, at) => {
    if (!isTag(node, "h2")) return
    const step = publishedId(String(node[1].id))
    const section = sectionAt(nodes, at)
    const init = section.find((block) => isTag(block, "pre") && textOf(block).includes("hamur init"))
    if (init) {
      command = textOf(init).split("\n")[0]!
      add(step, page.starter ?? [])
    }
    add(
      step,
      [...elements(section)]
        .filter((element) => element[0] === "code" || element[0] === "pre")
        .map((element) =>
          element[0] === "pre" ? String(element[1].filename ?? "") : childrenOf(element).map(textOf).join(""),
        )
        .filter((name) => APP_PATH.test(name) && !name.endsWith("pages/")),
    )
  })
  return {
    className: "steps",
    tocTitle: "Steps",
    object: copyCommand(command),
    rail: `<div class="proj"><p class="fname"><code>my-app/</code><span>so far</span></p><ul>${files.map(({ step, file }) => `<li data-from="${escapeHtml(step)}"><code>${escapeHtml(file)}</code></li>`).join("")}</ul></div>`,
  }
}
