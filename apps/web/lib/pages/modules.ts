import type { MdNode } from "hamur/markdown"
import { isTag, sectionAt, textOf } from "../ast.ts"
import type { Article, DocPage, Variant } from "../article.ts"
import { codeBlock } from "../code.ts"
import { inlineCode } from "../html.ts"
import { MODULES, moduleList } from "../module-list.ts"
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

const LONGEST = 30

/** A sample up to the end of its first statement after the imports. */
function firstStatement(code: string): string {
  const parts = code.split("\n\n")
  const at = parts.findIndex((part) => !/^(?:import |<script|\/\/)/.test(part))
  return parts.slice(0, at + 1).join("\n\n")
}

/** The page of a first-party module: how to install, configure and use it, before the details. */
export function modulePage(page: DocPage, { nodes }: Article): Variant {
  const { name, kind, usage } = page.module!
  const entry = MODULES.find((entry) => entry.name === name)!
  const samples = nodes.filter((node): node is Extract<MdNode, unknown[]> => isTag(node, "pre"))
  const read = (node: (typeof samples)[number]) => ({
    language: String(node[1].language ?? "text"),
    code: textOf(node).trimEnd(),
    ...(typeof node[1].filename === "string" ? { name: node[1].filename } : {}),
  })
  const short = (code: string) => code.split("\n").length <= LONGEST
  const own = new RegExp(`["']${entry.npm}[/"']`)
  const config = samples.map(read).find(({ code }) => own.test(code) && code.includes("defineConfig(") && short(code))
  const use = samples
    .map(read)
    .filter(({ code }) => own.test(code) && !code.includes("defineConfig("))
    .map((sample) => ({ ...sample, code: firstStatement(sample.code) }))
    .find(({ code }) => short(code))
  const steps = [
    `<h2>1. Install</h2>${codeBlock({ name: "Terminal", language: "sh", code: `hamur module add ${name}` })}<p>${kind === "module" ? `It installs <code>${entry.npm}</code> and lists it in <code>use</code>.` : `It installs <code>${entry.npm}</code>. ${usage ? inlineCode(usage) : ""}`}</p>`,
    ...(config ? [codeBlock(config)] : []).map((code) => `<h2>2. Configure</h2>${code}`),
    ...(use ? [codeBlock(use)] : []).map((code) => `<h2>${config ? 3 : 2}. Use</h2>${code}`),
  ]
  return {
    object: `<div class="stood">${moduleObject(name)}</div>`,
    lead: `${inlineCode(entry.description)}. The package is <code>${entry.npm}</code>${entry.frameworks === "all" ? ", for every UI library" : ""}.`,
    band: `<section class="three" aria-label="Install, configure, use"><div class="wrap">${steps.map((step) => `<div>${step}</div>`).join("")}</div></section>`,
  }
}
