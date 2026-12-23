import type { MdElement, MdNode } from "hamur/markdown"
import { childrenOf, isTag, readTable, sectionAt, textOf } from "../ast.ts"
import type { Article, DocPage } from "../article.ts"
import { errorMessage } from "../error-message.ts"
import { publishedId } from "../heading-id.ts"
import { count, escapeHtml, inlineCode } from "../html.ts"
import { link } from "../nav.ts"
import { stand } from "../objects.ts"
import { pageFoot, pageHead, requestLine, sheetMenu } from "../page.ts"
import { render } from "../render.ts"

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

/** Every code, by area. `error-list.ts` shows one area at a time and searches the codes, titles and messages. */
export function errorListPage(page: DocPage, { title, id, nodes }: Article): string {
  const areas = areasOf(nodes)
  const total = areas.reduce((sum, area) => sum + area.codes.length, 0)
  const messages = /href="([^"]*)"/.exec(link("/error-messages.json", ""))![1]!
  const menu = areas
    .map(
      ({ id, name, codes }) => `<li><a href="#${id}"><span>${escapeHtml(name)}</span><b>${codes.length}</b></a></li>`,
    )
    .join("")
  const lists = areas
    .map(
      ({ id, name, codes }) =>
        `<section data-area><h2 id="${id}">${escapeHtml(name)}</h2><ul class="elist">${codes
          .map(
            ({ code, title, retired }) =>
              `<li${retired ? " data-retired" : ""}>${link(`/errors/${code}`, `<code>${code}</code><span>${render(title)}</span>${retired ? "<em>Retired</em>" : ""}`)}</li>`,
          )
          .join("")}</ul></section>`,
    )
    .join("")
  const intro = nodes.slice(
    0,
    nodes.findIndex((node) => isTag(node, "h2")),
  )
  return `${pageHead(page.path, { title, id, lead: "Paste the line your terminal shows, or type a word from it.", object: stand("o-err") })}
${requestLine(page.path, { toc: false })}
<div class="ebig"><div class="wrap"><label><span class="sr">Code or message</span><input type="search" data-error-search data-messages="${messages}" autocomplete="off" spellcheck="false" placeholder="HAMUR_E2285 useSession was already called"></label><p data-error-count aria-live="polite">${count(total, "code")} in ${areas.length} areas</p></div></div>
${sheetMenu(page.path)}
<div class="wrap egrid"><nav class="eside" aria-label="Areas"><h2>Area</h2><ul>${menu}</ul><label class="chk"><input type="checkbox" data-show-retired> Show retired codes</label></nav>
<main id="main" tabindex="-1"><div class="first-p">${render(intro)}</div><section data-matches hidden><h2>Matches</h2><ul class="elist"></ul><button type="button" class="btn" hidden></button></section><div data-areas>${lists}</div>${pageFoot(page.path, page.source)}</main></div>`
}

const NAMES: Record<string, string> = { message: "What happened", cause: "Why", fix: "How to fix it" }

/** The page of one code: its line, the reason and the way out. */
export function errorPage(page: DocPage, { id, nodes }: Article): string {
  const { area, from, to, retired, usage, previous, next } = page.error!
  const code = page.path.slice("/errors/".length)
  const message = errorMessage(page)
  const facts = [
    ...(usage ? ["The command exits with code 2."] : []),
    ...(message && /<\w+>/.test(message) ? ["The parts in angle brackets are filled in by your app."] : []),
  ].join(" ")
  const fine = facts && `<p class="fine">${facts}</p>`
  const line = (text: string) =>
    `<div class="term"><p class="ln">${escapeHtml(text)}</p><button type="button" data-copy>Copy</button></div>`
  const sections = nodes.flatMap((node, at) => {
    if (!isTag(node, "h2")) return []
    const id = publishedId(String(node[1].id))
    const own = sectionAt(nodes, at)
    const rest = id === "message" ? own.filter((block) => !isTag(block, "pre")) : own
    return [
      `<section${id === "fix" ? ' class="fixit"' : ""}><h2 id="${id}">${NAMES[id] ?? render(childrenOf(node))}</h2>${id === "message" && message ? line(message) + fine : ""}${render(rest)}</section>`,
    ]
  })
  const beside = (neighbour: typeof previous) =>
    neighbour &&
    link(`/errors/${neighbour.code}`, `<span>${neighbour.code}</span><b>${inlineCode(neighbour.title)}</b>`)
  const place = `<p class="crumb">${[link("/docs", "Docs"), link("/api-reference/error-codes", "Error codes"), escapeHtml(area)].join(" / ")}</p>`
  const title = (page.title ?? "").replace(/^\w+: /, "")
  return `${pageHead(page.path, { title: code, id, titleClass: "ecode", place, lead: escapeHtml(title), object: stand("o-err") })}
${requestLine(page.path, { toc: false })}
${sheetMenu(page.path)}
<main id="main" tabindex="-1" class="wrap epage">${message ? "" : fine}${sections.join("")}
<dl><div><dt>Area</dt><dd>${escapeHtml(area)}</dd></div><div><dt>Codes</dt><dd>${from} to ${to}</dd></div><div><dt>Status</dt><dd>${retired ? "Retired" : "In use"}</dd></div></dl>
<nav class="pn" aria-label="Neighbouring codes">${beside(previous) ?? "<i></i>"}${beside(next) ?? ""}</nav></main>`
}
