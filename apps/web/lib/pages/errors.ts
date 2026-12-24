import type { MdElement, MdNode } from "hamur/markdown"
import { childrenOf, isTag, readTable, sectionAt, textOf } from "../ast.ts"
import type { Article, DocPage, Variant } from "../article.ts"
import { errorMessage } from "../error-message.ts"
import { publishedId } from "../heading-id.ts"
import { count, escapeHtml, inlineCode } from "../html.ts"
import { href, link, pager, sideNav, trail } from "../nav.ts"
import { bigField, copyButton } from "../parts.ts"
import { render } from "../render.ts"
import { GITHUB_URL } from "../shell.ts"

const LIST = "/api-reference/error-codes"

interface Area {
  id: string
  name: string
  codes: { code: string; title: MdNode[]; retired: boolean }[]
}

/** The areas of the page: a heading such as "Server (2001 – 2999)" and the table below it. */
const areasOf = (nodes: MdNode[]): Area[] =>
  nodes.flatMap((node, at) => {
    const table = isTag(node, "h2") ? sectionAt(nodes, at).find((block) => isTag(block, "table")) : undefined
    if (!table) return []
    return [
      {
        id: publishedId(String((node as MdElement)[1].id)),
        name: textOf(node).replace(/ \(\d+ – \d+\)$/, ""),
        codes: readTable(table as MdElement).rows.map(([code, title, retired]) => ({
          code: code!.map(textOf).join(""),
          title: title!,
          retired: retired!.map(textOf).join("").trim() !== "",
        })),
      },
    ]
  })

const codeRow = (code: string, title: string, attributes = ""): string =>
  `<li${attributes}>${link(`/errors/${code}`, `<code>${code}</code><span>${title}</span>`)}</li>`

/** Every code, by area. `error-list.ts` searches the codes, their titles and their messages. */
export function errorListPage(_: DocPage, { nodes }: Article): Variant {
  const areas = areasOf(nodes)
  const total = areas.reduce((sum, area) => sum + area.codes.length, 0)
  const lists = areas.map(
    ({ id, name, codes }) =>
      `<details class="u-details sv-area" data-area id="${id}"><summary>${escapeHtml(name)} <span class="sv-count">${codes.length}</span></summary><ul class="sv-near">${codes
        .map(({ code, title, retired }) =>
          codeRow(code, render(title) + (retired ? " <em>Retired</em>" : ""), retired ? " data-retired" : ""),
        )
        .join("")}</ul></details>`,
  )
  const intro = nodes.slice(
    0,
    nodes.findIndex((node) => isTag(node, "h2")),
  )
  return {
    nodes: intro,
    title: "What does this error mean?",
    lead: "Paste the line your terminal shows, or type a word from it.",
    object: bigField("Code or message", "HAMUR_E2285 useSession was already called", {
      "data-error-search": true,
      "data-messages": href("/error-messages.json"),
    }),
    after: `<div class="sv-matches" data-matches hidden><h2>Matches</h2><ul class="sv-near"></ul><button type="button" class="u-btn" hidden></button></div><div data-areas><h2 id="codes">Every code</h2><p class="sv-fine" role="status" data-error-count>${count(total, "code")} in ${areas.length} areas</p><label class="sv-check"><input type="checkbox" data-show-retired> Show retired codes</label>${lists.join("")}</div>`,
    wide: true,
  }
}

const NAMES: Record<string, string> = { message: "What it says", cause: "Why it happens", fix: "How to fix it" }

const STUCK = `<section aria-labelledby="stuck-t"><h2 id="stuck-t">Still stuck?</h2><ul class="ds-rail-links"><li><a href="${GITHUB_URL}/issues/new">Report an issue</a></li></ul></section>`

/** The page of one code: what it says, the reason and the way out, then the codes beside it. */
export function errorPage(page: DocPage, { nodes }: Article): Variant {
  const { area, from, to, retired, usage, before, after } = page.error!
  const code = page.path.slice("/errors/".length)
  const message = errorMessage(page)
  const facts = [
    ...(usage ? ["The command exits with code 2."] : []),
    ...(message && /<\w+>/.test(message) ? ["The parts in angle brackets are filled in by your app."] : []),
  ].join(" ")
  const fine = facts && `<p class="sv-fine">${facts}</p>`
  const sections = nodes.flatMap((node, at) => {
    if (!isTag(node, "h2")) return []
    const id = publishedId(String(node[1].id))
    const own = sectionAt(nodes, at)
    const isMessage = id === "message" && message
    const rest = isMessage ? own.filter((block) => !isTag(block, "pre")) : own
    return [
      `<h2 id="${id}">${NAMES[id] ?? render(childrenOf(node))}</h2>${isMessage ? `<div class="sv-out" data-copy-box><pre tabindex="0" aria-label="The message">${escapeHtml(message)}</pre>${copyButton()}</div>${fine}` : ""}${render(rest)}`,
    ]
  })
  const near = [...before.toReversed(), ...after]
  const beside = ([first]: typeof before) => first && { path: `/errors/${first.code}`, title: first.code }
  return {
    nodes: [],
    crumb: trail([[LIST, "Error codes"]], code),
    title: inlineCode((page.title ?? "").replace(/^\w+: /, "")),
    lead: `<b>${code}.</b> ${escapeHtml(area)}, codes ${from} to ${to}.${retired ? " It is retired: nothing writes it any more." : ""}`,
    before: `${message ? "" : fine}${sections.join("")}<h2 id="beside">Errors beside it</h2><ul class="sv-near">${near.map(({ code, title }) => codeRow(code, inlineCode(title))).join("")}</ul>`,
    more: STUCK,
    pager: pager(beside(before), beside(after)),
    side: sideNav(LIST, "true"),
  }
}
