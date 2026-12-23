import { escapeHtml } from "./html.ts"
import { crumb, neighbours, sideNav } from "./nav.ts"
import { DISCORD_URL, GITHUB_URL } from "./shell.ts"

export interface TocItem {
  id: string
  /** HTML. */
  label: string
  depth: 0 | 1
}

/** The page's `h2` and `h3` headings, `h3` one step in. */
export const tocOf = (html: string): TocItem[] =>
  [...html.matchAll(/<h([23]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)].map((match) => ({
    id: match[2]!,
    label: match[3]!
      .replace(/ <a class="anc"[\s\S]*?<\/a>/g, "")
      .replace(/<(?!\/?code>)[^>]+>/g, "")
      .trim(),
    depth: match[1] === "3" ? 1 : 0,
  }))

export const toc = (items: TocItem[], title = "On this page"): string =>
  items.length
    ? `<nav class="toc" aria-label="${title}"><h2>${title}</h2><ul>${items.map(({ id, label, depth }) => `<li class="d${depth}"><a href="#${id}">${label}</a></li>`).join("")}</ul></nav>`
    : ""

export interface Head {
  /** HTML. */
  title: string
  id?: string | undefined
  /** HTML of the page's place in the menu; the menu's own by default. */
  place?: string | undefined
  /** HTML. */
  lead?: string | undefined
  /** What stands beside the title: a drawing, a command, some facts. */
  object?: string | undefined
  titleClass?: string
}

/** The yellow head of a page. */
export const pageHead = (
  path: string,
  { title, id, place = crumb(path), lead, object = "", titleClass }: Head,
): string =>
  `<div class="dh"><div class="wrap dhead"><div>${place}<h1${id ? ` id="${escapeHtml(id)}"` : ""}${titleClass ? ` class="${titleClass}"` : ""}>${title}</h1>${lead ? `<p class="dlead">${lead}</p>` : ""}</div>${object}</div></div>`

/** The request line below the head: the page's address, the heading the reader is at, and the buttons of the page. */
export const requestLine = (path: string, { toc = true, tools = "" }: { toc?: boolean; tools?: string } = {}): string =>
  `<div class="line dline"><div class="wrap"><button type="button" class="ghost only-s" data-open="side" aria-haspopup="dialog">Menu</button><b class="verb get">GET</b><code class="where"><span>${escapeHtml(path)}</span><em data-here></em></code><b class="stat ok">200</b>${tools}<span class="grow"></span>${toc ? `<button type="button" class="ghost" data-open="toc" aria-haspopup="dialog">On this page</button>` : ""}<button type="button" class="ghost" data-copy-link>Copy link</button></div></div>`

/** The menu of the docs for a page that shows it only in the sheet of a narrow screen. */
export const sheetMenu = (path: string): string => `<div hidden>${sideNav(path)}</div>`

export const copyCommand = (command: string, className = "cmd"): string =>
  `<span class="${className}"><code>${escapeHtml(command)}</code><button type="button" data-copy>Copy</button></span>`

const editUrl = (source: string): string =>
  `${GITHUB_URL}/edit/main/apps/web/content/${source.split("/").map(encodeURIComponent).join("/")}`

/** The end of a page: how to correct it, and the pages beside it. `source` is its file in `content/`. */
export const pageFoot = (path: string, source?: string): string =>
  `<div class="dend"><p>${source ? `<a href="${escapeHtml(editUrl(source))}" rel="noreferrer">Edit this page</a>` : ""}<a href="${GITHUB_URL}" rel="noreferrer">Source on GitHub</a><a href="${GITHUB_URL}/issues/new" rel="noreferrer">Report an issue</a><a href="${DISCORD_URL}" rel="noreferrer">Chat on Discord</a></p>${neighbours(path)}</div>`

export interface Choice {
  value: string
  label: string
  count?: number
}

/** One choice of several, as a row of buttons; the first is chosen. */
export const choices = (name: string, legend: string, list: Choice[]): string =>
  `<fieldset class="kinds" data-choices><legend class="sr">${escapeHtml(legend)}</legend>${list
    .map(
      ({ value, label, count }, at) =>
        `<label><input type="radio" name="${name}" value="${escapeHtml(value)}"${at ? "" : " checked"}><span>${escapeHtml(label)}${count === undefined ? "" : ` <b>${count}</b>`}</span></label>`,
    )
    .join("")}</fieldset>`

export const filterField = (prefix: string, placeholder: string, label: string, attributes: string): string =>
  `<label class="path filt"><span>${escapeHtml(prefix)}</span><input type="search" ${attributes} placeholder="${escapeHtml(placeholder)}" autocomplete="off" spellcheck="false" aria-label="${escapeHtml(label)}"></label>`
