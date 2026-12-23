import { isTag, sectionAt } from "../ast.ts"
import type { Article, DocPage, Variant } from "../article.ts"
import { codeBlock } from "../code.ts"
import { inlineCode } from "../html.ts"
import { MODULES, addCommand, moduleList } from "../module-list.ts"
import { stand, moduleObject } from "../objects.ts"
import { filterField } from "../page.ts"

/** Drops the heading "The list" and its text: the cards above the page take their place. */
export function moduleListPage(page: DocPage, { nodes }: Article): Variant {
  const at = nodes.findIndex((node) => isTag(node, "h2") && node[1].id === "the-list")
  const length = at < 0 ? 0 : sectionAt(nodes, at).length + 1
  return {
    wide: true,
    nodes: nodes.toSpliced(Math.max(at, 0), length),
    object: stand("m-auth", "m-db", "m-image", "m-i18n", "m-mail"),
    tools: filterField("?q=", "name or job", "Filter modules by name, package or description", "data-list-filter"),
    before: `<div id="the-list">${moduleList(page.modulePages)}</div>`,
  }
}

/** The page of a first-party module: how to install, configure and use it, before the details. */
export function modulePage(page: DocPage): Variant {
  const { name, kind, usage, configure, use } = page.module!
  const entry = MODULES.find((entry) => entry.name === name)!
  const steps = [
    `<h2>1. Install</h2>${codeBlock({ name: "Terminal", language: "sh", code: addCommand(name) })}<p>${kind === "module" ? `It installs <code>${entry.npm}</code> and lists it in <code>use</code>.` : `It installs <code>${entry.npm}</code>. ${usage ? inlineCode(usage) : ""}`}</p>`,
    ...(configure ? [codeBlock(configure)] : []).map((code) => `<h2>2. Configure</h2>${code}`),
    ...(use ? [codeBlock(use)] : []).map((code) => `<h2>${configure ? 3 : 2}. Use</h2>${code}`),
  ]
  return {
    object: `<div class="stood">${moduleObject(name)}</div>`,
    lead: `${inlineCode(entry.description)}. The package is <code>${entry.npm}</code>${entry.frameworks === "all" ? ", for every UI library" : ""}.`,
    band: `<section class="three" aria-label="Install, configure, use"><div class="wrap">${steps.map((step) => `<div>${step}</div>`).join("")}</div></section>`,
  }
}
