import { SITE_URL as MIGRATE_URL } from "@hamur/migrate-site/data/frameworks"
import { island } from "@hamur/adapter-html"
import Search from "../app/islands/Search.ts"
import { SOCIAL, logo } from "./brand.ts"
import { escapeHtml } from "./html.ts"
import { icon } from "./icons.ts"
import { areaLinks, docsConfig, hasPage, href, link } from "./nav.ts"

export const GITHUB_URL = "https://github.com/productdevbook/hamur"
export const DISCORD_URL = SOCIAL.discord.url
export const X_URL = SOCIAL.x.url
export const UI_URL = "https://hamur.dev"
const SHOWCASE_URL = "https://showcase.hamur.dev"

const home = (ground?: "yellow"): string =>
  link("/", logo(22, ground), { class: "ds-logo", "aria-label": "Hamur Server, home" })

const iconButton = (name: "theme" | "menu" | "close", label: string, attributes: string): string =>
  `<button type="button" class="ds-icon" ${attributes} aria-label="${label}">${icon(name)}</button>`

/** The bar over every page: the three products, the areas of this one, search, links and the theme. */
export const header = (path: string): string =>
  `<header class="ds-head"${path === "/" ? " data-on" : ""}>${home(path === "/" ? "yellow" : undefined)}<nav class="ds-seg" aria-label="Product"><a href="${UI_URL}">UI</a>${link("/", "Server", { "aria-current": "true" })}<a href="${MIGRATE_URL}">Migrate</a></nav><nav class="ds-main-nav" aria-label="Main">${areaLinks(path).join("")}</nav><span class="ds-grow"></span><button type="button" class="ds-search" data-open="search" aria-haspopup="dialog" aria-label="Search the docs" aria-keyshortcuts="Meta+K Control+K">${icon("search")}<span>Search</span><kbd class="u-cap">⌘K</kbd></button><a class="ds-icon ds-ext" href="${GITHUB_URL}" aria-label="GitHub">${icon("github")}</a><a class="ds-icon ds-ext" href="${DISCORD_URL}" aria-label="Discord">${icon("discord")}</a><a class="ds-icon ds-ext" href="${X_URL}" aria-label="X">${icon("x")}</a>${iconButton("theme", "Dark theme", 'data-theme-toggle aria-pressed="false"')}<span class="ds-narrow">${iconButton("menu", "Menu", 'data-open="menu" aria-haspopup="dialog"')}</span></header>`

/** The search box: `site.ts` opens it, and the island in it loads when the reader is there. */
export const searchDialog = (): string =>
  `<dialog class="sv-search" data-dialog="search" aria-label="Search the docs">${island(Search, { home: href("/"), missing: docsConfig().docsMissingPages }, { on: "interaction" })}</dialog>`

const list = (links: string[]): string => `<ul>${links.map((html) => `<li>${html}</li>`).join("")}</ul>`

/** The menu of a narrow screen. `site.ts` adds the page's own side menu on the first open. */
export const menuDialog = (path: string): string =>
  `<dialog class="sv-menu ds" data-dialog="menu" aria-label="Navigation"><div class="ds-sheet-head">${home()}${iconButton("close", "Close", "data-close")}</div><div class="ds-nav" data-menu><nav aria-label="Pages"><h2>Hamur Server</h2>${list([...areaLinks(path), ...pageLinks([["/modules", "Make a module"]])])}</nav><nav aria-label="Products"><h2>More of Hamur</h2>${list([`<a href="${UI_URL}">Hamur UI</a>`, `<a href="${MIGRATE_URL}">Move an app</a>`, `<a href="${GITHUB_URL}">GitHub</a>`, `<a href="${DISCORD_URL}">Discord</a>`, `<a href="${X_URL}">X</a>`])}</nav></div></dialog>`

const pageLinks = (pages: [path: string, label: string][]): string[] =>
  pages.filter(([path]) => hasPage(path.split("#")[0]!)).map(([path, label]) => link(path, label))

const column = (title: string, links: string[]): string => `<div><h2>${title}</h2>${list(links)}</div>`

export function footer(): string {
  const away = (url: string, label: string) => `<a href="${url}">${label}</a>`
  return `<footer class="ds-foot"><div class="ds-foot-cols"><div>${logo(30)}<p>Hamur is free and MIT licensed. Hamur Server ${escapeHtml(docsConfig().docsVersion)}.</p></div>${[
    column("Docs", [
      ...pageLinks([
        ["/docs", "Server docs"],
        ["/docs/all", "Every docs page"],
        ["/modules", "Make a module"],
      ]),
      away(`${UI_URL}/components`, "UI docs"),
      away(MIGRATE_URL, "Move an app"),
      ...pageLinks([
        ["/api-reference", "Reference"],
        ["/ai-and-editors", "MCP and editors"],
      ]),
    ]),
    column("News", [
      ...pageLinks([["/changelog", "Changelog"]]),
      away(`${UI_URL}/benchmarks`, "Benchmarks"),
      away(`${UI_URL}/blog`, "Blog"),
    ]),
    column("Community", [
      away(GITHUB_URL, "GitHub"),
      away(DISCORD_URL, "Discord"),
      away(X_URL, "X"),
      away(SOCIAL.bluesky.url, "Bluesky"),
      away(`${GITHUB_URL}/issues/new`, "Report an issue"),
    ]),
    column("Project", [
      away(SHOWCASE_URL, "Showcase"),
      ...pageLinks([["/#sponsors", "Sponsors"]]),
      away(`${UI_URL}/brand`, "Brand"),
      away(`${UI_URL}/privacy`, "Privacy"),
    ]),
  ].join("")}</div></footer>`
}
