import { SPONSOR } from "./brand.ts"
import { attribute, escapeHtml } from "./html.ts"
import { href } from "./nav.ts"
import { DISCORD_URL, GITHUB_URL, X_URL } from "./shell.ts"
import { SPONSORS } from "./sponsors-data.ts"

export interface TocItem {
  id: string
  /** HTML. */
  label: string
  /** An `h3` below its `h2`. */
  inner?: boolean
}

/** The `h2` headings of a page, and its `h3` ones with `deep`. */
export const tocOf = (html: string, deep = false): TocItem[] =>
  [
    ...html.matchAll(
      deep ? /<h([23]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g : /<h(2) id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g,
    ),
  ].map(([, depth, id, label]) => ({
    id: id!,
    label: label!
      .replace(/ ?<span class="sv-count">.*?<\/span>/g, "")
      .replace(/<(?!\/?code>)[^>]+>/g, "")
      .trim(),
    inner: depth === "3",
  }))

export interface Wall {
  /** HTML of the way to the page. */
  crumb?: string | undefined
  /** HTML. */
  title: string
  id?: string | undefined
  /** HTML. */
  lead?: string | undefined
  /** HTML below the lead: a field, some keys. */
  object?: string | undefined
}

/** The yellow head of a page. */
export const wall = ({ crumb = "", title, id, lead, object = "" }: Wall): string =>
  `<section class="u-wall sv-top-wall">${crumb}<h1${attribute("id", id)}>${title}</h1>${lead ? `<p class="u-lead">${lead}</p>` : ""}${object}</section>`

/** What stands between the header and the footer; `side` is the menu beside it, as HTML. */
export const frame = (content: string, side?: string): string =>
  `<div class="ds-frame"${side ? " data-side" : ""}>${side ? `<div class="ds-side"><nav class="ds-nav" aria-label="Pages beside this one">${side}</nav></div>` : ""}<main id="main" class="ds-main" tabindex="-1">${content}</main></div>`

export interface Rail {
  toc: TocItem[]
  /** The address of the page's source. */
  source?: string | undefined
  /** HTML before the sponsors. */
  more?: string | undefined
}

const faces = (): string =>
  SPONSORS.sponsors
    .map(
      ({ login, name, avatarSmall }) =>
        `<li><a href="https://github.com/${escapeHtml(login)}" title="${escapeHtml(name)}"><img src="${href(avatarSmall)}" alt="${escapeHtml(name)}" width="36" height="36" loading="lazy"></a></li>`,
    )
    .join("")

/** The column beside a text: its headings, its source and the sponsors. */
export const rail = ({ toc, source, more = "" }: Rail): string =>
  `<aside class="ds-rail" aria-label="Page tools"><div class="ds-rail-in">${
    toc.length
      ? `<nav class="ds-toc" aria-labelledby="toc-t"><h2 id="toc-t">On this page</h2><ul>${toc.map(({ id, label, inner }) => `<li><a href="#${id}"${inner ? " data-inner" : ""}>${label}</a></li>`).join("")}</ul></nav>`
      : ""
  }<ul class="ds-rail-links">${source ? `<li><a href="${escapeHtml(source)}">Source on GitHub</a></li>` : ""}<li><a href="${DISCORD_URL}">Chat on Discord</a></li><li><a href="${X_URL}">Follow on X</a></li></ul>${more}<section aria-labelledby="sp-t"><h2 id="sp-t">Sponsors</h2><ul class="ds-sponsors">${faces()}</ul><a class="ds-become" href="${SPONSOR.url}">Become a sponsor</a></section></div></aside>`

/** A text and the column beside it; `wide` gives the text more room. */
export const article = (html: string, column: Rail, wide = false): string =>
  `<div class="ds-article"><article class="u-prose${wide ? " sv-wide" : ""}">${html}</article>${rail(column)}</div>`

/** A band of a page that has no column beside it. */
export const block = (html: string, attributes: string): string =>
  `<section class="sv-block" ${attributes}>${html}</section>`

/** The address of a file of `content/` on GitHub. */
export const sourceUrl = (source: string): string =>
  `${GITHUB_URL}/blob/main/apps/web/content/${source.split("/").map(encodeURIComponent).join("/")}`
