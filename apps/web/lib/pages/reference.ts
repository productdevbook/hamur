import type { MdNode } from "hamur/markdown"
import { elements, isTag, readTable, textOf } from "../ast.ts"
import type { Article, DocPage, Variant } from "../article.ts"
import { escapeHtml } from "../html.ts"
import { MODULES } from "../module-list.ts"
import { href, link, menuPages, sideNav, trail } from "../nav.ts"
import { found, seek } from "../parts.ts"
import { render } from "../render.ts"

const START = "/api-reference/"

/** The packages that every app has or that a module is written with; the others are modules. */
const CORE = ["hamur", "app", "server", "adapters", "adapter-qwik", "adapter", "kit", "markdown", "test"]

interface Entry {
  page: string
  name: string
  /** HTML. */
  about: string
  from?: MdNode[]
  tier?: MdNode[]
}

/** The rows of the page's table, then the modules it does not list. */
function entriesOf(nodes: MdNode[], counts: Record<string, number>): Entry[] {
  const table = nodes.find((node) => isTag(node, "table"))
  const rows = isTag(table, "table") ? readTable(table).rows : []
  const listed = rows.map(([title, from, tier, about]): Entry => {
    const [anchor] = [...elements(title!)].filter((node) => node[0] === "a")
    return {
      page: String(anchor![1].href).slice(START.length),
      name: title!.map(textOf).join(""),
      about: render(about!),
      from: from!,
      tier: tier!,
    }
  })
  const labels = new Map(menuPages().map(({ path, title }) => [path, title]))
  const others = MODULES.filter(({ name }) => counts[name] && !listed.some(({ page }) => page === name)).map(
    ({ name, npm, description }): Entry => ({
      page: name,
      name: labels.get(START + name) ?? npm,
      about: escapeHtml(description),
    }),
  )
  return [...listed, ...others]
}

const upper = (html: string): string => html.replace(/^[a-z]/, (letter) => letter.toUpperCase())

const ELSEWHERE: [path: string, code: string, text: string][] = [
  ["/cli", "hamur", "Commands of the CLI and their flags"],
  ["/api-reference/error-codes", "HAMUR_E…", "Every error code, with its cause and its fix"],
  ["/api-reference/configuration-details", "hamur.config.ts", "Every key of the config"],
]

/** Every package with its names, which `seek.ts` also finds from the field on the wall. */
export function referencePage({ apiCounts = {} }: DocPage, { nodes }: Article): Variant {
  const entries = entriesOf(nodes, apiCounts)
  const total = entries.reduce((sum, { page }) => sum + (apiCounts[page] ?? 0), 0)
  const row = ({ page, name, about, from, tier }: Entry): string =>
    `<details class="u-details sv-entry" id="${page}" data-entry="${page}"><summary><code>${escapeHtml(name)}</code><span>${upper(about)}</span><span class="sv-count">${apiCounts[page] ?? 0}</span></summary><p class="sv-from-line">${from && tier ? `Import from ${render(from)}, ${render(tier)}. ` : ""}${link(START + page, "The whole page", { "aria-label": `The whole page of ${name}` })}</p><ul class="sv-names" data-names></ul></details>`
  const isCore = ({ page }: Entry) => CORE.includes(page)
  const core = CORE.flatMap((page) => entries.find((entry) => entry.page === page) ?? [])
  const modules = entries.filter((entry) => !isCore(entry)).toSorted((a, b) => a.name.localeCompare(b.name, "en"))
  return {
    nodes: [],
    title: "Where is it imported from?",
    lead: `<span role="status" data-seek-say>${total.toLocaleString("en-US")} public names.</span>`,
    object: seek({
      label: "A public name",
      placeholder: "Type a name, as defineHandler",
      tries: ["read", "defineHandler", "defineConfig", "Link", "defineModule", "setup"],
      unit: "name",
      list: { "data-names": href("/api-names.json"), "data-base": href("/api-reference") },
    }),
    bands: `${found}<template data-seek-none><p>A command, an error code or a config key is looked up <a href="#something-else">somewhere else</a>.</p></template>`,
    before: `<h2 id="hamur-itself">Hamur itself</h2>${core.map(row).join("")}<h2 id="modules">Modules</h2>${modules.map(row).join("")}<h2 id="something-else">Looked up by something else</h2><ul class="sv-near">${ELSEWHERE.map(([path, code, text]) => `<li>${link(path, `<code>${code}</code>${text}`)}</li>`).join("")}</ul>`,
    wide: true,
  }
}

/** The exports of one package: their names are in the list of headings too. */
export const apiPage = (path: string): Variant => ({
  deep: true,
  ...(path === "/api-reference/app"
    ? {
        before: `<p>${link("/api-reference/app/read", "<code>read()</code>")} has a page of its own, with the parts most pages need.</p>`,
      }
    : {}),
})

export const isFunction = (path: string): boolean => /^\/api-reference\/[^/]+\/./.test(path)

/** The page of one function: its name is code, and its way goes through the page of its package. */
export function functionPage({ path }: DocPage, { title }: Article): Variant {
  const [, , page, name] = path.split("/") as [string, string, string, string]
  const parent = menuPages().find((entry) => entry.path === START + page)
  return {
    crumb: trail(
      [
        ["/api-reference", "Reference"],
        [START + page, escapeHtml(parent?.title ?? page)],
      ],
      escapeHtml(name),
    ),
    title: `<span class="sv-fn">${title}()</span>`,
    side: sideNav(START + page, "true"),
  }
}
