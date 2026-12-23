import type { MdElement } from "hamur/markdown"
import { childrenOf, isTag, readTable, sectionAt, textOf } from "../ast.ts"
import type { Article, DocPage, Variant } from "../article.ts"
import { count, escapeHtml } from "../html.ts"
import { link } from "../nav.ts"
import { SECTIONS } from "../nav-groups.ts"
import { stand } from "../objects.ts"
import { choices, copyCommand, filterField } from "../page.ts"
import { render } from "../render.ts"

const PRESET_PATH = /^\/deploy\/presets\/([^/]+)$/

/** The group of the menu each preset is in. */
const KINDS = new Map(
  SECTIONS.flatMap(({ groups }) =>
    groups.flatMap(({ title, pages }) =>
      Object.keys(pages).flatMap((path) => {
        const preset = PRESET_PATH.exec(path)?.[1]
        return preset ? [[preset, title] as const] : []
      }),
    ),
  ),
)

const PROOF: Record<string, string> = {
  held: "waits for Node 26",
  deployed: "deployed nightly",
  run: "suite run in CI",
  built: "output tested",
}

/** The presets a page names as waiting for their platform. */
function heldPresets(article: Article): string[] {
  const text = article.nodes.find((node) => textOf(node).includes("detected or named:"))
  if (!text || typeof text === "string") return []
  const nodes = childrenOf(text)
  const from = nodes.findIndex((node) => typeof node === "string" && node.includes("detected or named:"))
  const to = nodes.findIndex((node, at) => at > from && typeof node === "string" && node.startsWith("."))
  return nodes
    .slice(from, to)
    .filter((node) => isTag(node, "code"))
    .map(textOf)
}

/** The table of presets as a list that `list-filter.ts` filters; the text of its section stays. */
export function deployPage(_: DocPage, article: Article): Variant {
  const { nodes } = article
  const at = nodes.findIndex((node) => isTag(node, "h2") && node[1].id === "presets")
  const table = at < 0 ? undefined : sectionAt(nodes, at).find((node) => isTag(node, "table"))
  if (!table) return { wide: true, object: stand("p-deploy") }
  const held = heldPresets(article)
  const rows = readTable(table as MdElement).rows.flatMap(([name, output, host, proof]) => {
    const id = name!.map(textOf).join("")
    const kind = KINDS.get(id)
    const tier = proof!.map(textOf).join("").split(":")[0]!
    return kind ? [{ id, kind, state: held.includes(id) ? "held" : tier, output: output!, host: host! }] : []
  })
  const kinds = [...new Set(rows.map((row) => row.kind))]
  const list = rows.map(({ id, kind, state, output, host }) => {
    const text = `${id} ${host.map(textOf).join("")} ${kind}`.toLowerCase()
    return `<li class="${escapeHtml(state)}" data-kind="${escapeHtml(kind)}" data-text="${escapeHtml(text)}">${link(`/deploy/presets/${id}`, `<code>${id}</code>`)}<span>${render(host)}</span><span>${render(output)}</span><em>${escapeHtml(PROOF[state] ?? state)}</em></li>`
  })
  return {
    wide: true,
    nodes: nodes.filter((node) => node !== table),
    object: stand("p-deploy"),
    tools: filterField("--preset", "host or name", "Filter presets by name or host", "data-list-filter"),
    before: `<div class="board" data-list="preset">${choices("host", "Kind of host", [
      { value: "", label: "All", count: rows.length },
      ...kinds.map((kind) => ({ value: kind, label: kind, count: rows.filter((row) => row.kind === kind).length })),
    ])}<p class="count" data-count aria-live="polite">${count(rows.length, "preset")}</p><ul class="plist">${list.join("")}</ul><p class="none" data-none hidden>No preset matches.</p></div>`,
  }
}

export const isPreset = (path: string): boolean => PRESET_PATH.test(path)

/** The page of a preset: its command and facts in the head, its output as a tree of files. */
export function presetPage(page: DocPage, { nodes }: Article): Variant {
  const facts = nodes.find((node) => isTag(node, "table") && String(node[1].class).includes("facts"))
  const at = nodes.findIndex((node) => isTag(node, "h3") && node[1].id === "output")
  const output =
    at < 0 ? undefined : sectionAt(nodes, at).find((node) => isTag(node, "pre") && node[1].language === "text")
  const rows = facts ? readTable(facts as MdElement).rows : []
  return {
    nodes: nodes
      .filter((node) => node !== facts)
      .map((node) => (node === output ? ["output-tree", { text: textOf(childrenOf(node as MdElement)[0]!) }] : node)),
    object: `<div class="pfacts">${copyCommand(`hamur build --preset ${page.path.split("/").at(-1)}`)}<dl>${rows.map(([name, value]) => `<div><dt>${render(name!)}</dt><dd>${render(value!)}</dd></div>`).join("")}</dl></div>`,
  }
}
