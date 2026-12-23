import type { MdElement } from "hamur/markdown"
import { childrenOf, isTag, readTable, sectionAt, textOf } from "../ast.ts"
import type { Article, DocPage, Variant } from "../article.ts"
import { codeBlock } from "../code.ts"
import { count, escapeHtml } from "../html.ts"
import { link, trail } from "../nav.ts"
import { SECTIONS } from "../nav-groups.ts"
import { block } from "../page.ts"
import { bigField, dataTable } from "../parts.ts"

const PRESET_PATH = /^\/deploy\/presets\/([^/]+)$/

/** The name of each preset in the menu. */
const LABELS = new Map(
  SECTIONS.flatMap(({ groups }) =>
    groups.flatMap(({ title, pages }) =>
      Object.entries(pages).flatMap(([path, label]) => {
        const preset = PRESET_PATH.exec(path)?.[1]
        // "Workers" and "Pages" are in the group that names their host.
        return preset ? [[preset, title === "Cloudflare" ? `Cloudflare ${label}` : label] as const] : []
      }),
    ),
  ),
)

const PROOF: Record<string, string> = {
  held: "Waits for Node 26 on the host",
  deployed: "Deployed every night",
  run: "Whole test suite in CI",
  built: "Output tested in CI",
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

/** The table of presets as a list to search; the text of its section stays. */
export function deployPage(_: DocPage, article: Article): Variant {
  const { nodes } = article
  const at = nodes.findIndex((node) => isTag(node, "h2") && node[1].id === "presets")
  const table = sectionAt(nodes, at).find((node): node is MdElement => isTag(node, "table"))
  if (!table) return {}
  const held = heldPresets(article)
  const rows = readTable(table)
    .rows.map(([name, , host, proof]) => {
      const id = name!.map(textOf).join("")
      const tier = proof!.map(textOf).join("").split(":")[0]!
      return {
        id,
        label: LABELS.get(id) ?? id,
        host: host!.map(textOf).join(""),
        state: held.includes(id) ? "held" : tier,
      }
    })
    .toSorted((a, b) => a.label.localeCompare(b.label, "en"))
  return {
    nodes: nodes.filter((node) => node !== table),
    side: "",
    title: "Where can I deploy it?",
    lead: `On ${rows.length} kinds of host. A preset shapes the build for one of them, and on many hosts Hamur finds it by itself.`,
    object: bigField("Host", "Type the name of your host", { "data-host-field": true }),
    bands: block(
      `<p class="sv-count-say" role="status" data-host-say>${count(rows.length, "preset")}</p><div data-hosts>${dataTable(
        ["Host", "Build it", "How it is tested"],
        rows.map(({ id, label, host, state }) => [
          link(`/deploy/presets/${id}`, escapeHtml(label), { "data-host": `${id} ${host}`.toLowerCase() }),
          `<code>hamur build --preset ${id}</code>`,
          escapeHtml(PROOF[state] ?? state),
        ]),
        "Hosts",
      )}</div><p class="sv-lead" data-host-none hidden>No preset has that name. ${link("/deploy/platforms/define-preset", "Write your own preset")}</p>`,
      'data-first aria-label="Hosts"',
    ),
  }
}

export const isPreset = (path: string): boolean => PRESET_PATH.test(path)

const TIER = /^Tier: /

/** The page of a preset: its commands first, then the reference of its output and keys. */
export function presetPage(page: DocPage, { title, nodes }: Article): Variant {
  const tier = nodes.find((node) => isTag(node, "p") && TIER.test(textOf(node)))
  const rest = nodes.filter((node) => node !== tier)
  const at = rest.findIndex((node) => isTag(node, "h2"))
  return {
    nodes: tier ? rest.toSpliced(at + 1, 0, tier) : rest,
    crumb: trail([["/deploy", "Deploy"]], title),
    before: `<h2 id="deploy-it">Deploy it</h2>${codeBlock({ language: "sh", code: page.deploy! })}`,
    deep: true,
  }
}
