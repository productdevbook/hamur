import { SOCIAL } from "./brand.ts"
import { escapeHtml } from "./html.ts"
import { docsConfig, link, sectionLinks } from "./nav.ts"

export const GITHUB_URL = "https://github.com/productdevbook/hamur"
export const DISCORD_URL = SOCIAL.discord.url
const SHOWCASE_URL = "https://showcase.hamur.dev"
export const UI_URL = "https://hamur.dev"

const svg = (size: number, box: number, body: string) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 ${box} ${box}" aria-hidden="true">${body}</svg>`

const ICONS = {
  discord: svg(
    20,
    24,
    `<path d="M19.3 5.3A17 17 0 0 0 15 4l-.5 1.1a15.6 15.6 0 0 0-5 0L9 4a17 17 0 0 0-4.3 1.3C2 9.4 1.2 13.4 1.6 17.3A17.2 17.2 0 0 0 6.9 20l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 10.6 0l.4.3a11 11 0 0 1-1.7.8l1.1 1.8a17.1 17.1 0 0 0 5.3-2.7c.5-4.5-.8-8.5-3.1-12Zm-11 9.6c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Zm7.4 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Z" fill="currentColor"/>`,
  ),
  search: svg(
    16,
    16,
    `<circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11 11l3 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  ),
  github: svg(
    20,
    24,
    `<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  moon: svg(
    19,
    24,
    `<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>`,
  ),
  menu: svg(
    21,
    24,
    `<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  ),
}

/** The dough: hamur's mark, in a 30 by 22 box. */
const MARK = `<svg width="34" height="25" viewBox="0 0 30 22" aria-hidden="true"><path d="M2 19C2 10 7 3 15 3C23 3 28 10 28 19C24 20.3 20 20.8 15 20.8C10 20.8 6 20.3 2 19Z" fill="#fff" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 11C8.6 8.4 11 7 13.6 6.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>`

/** The bar over every page: the two products, the sections of the docs, search, links and the theme. */
export const header = (path: string): string => `<header class="mast"><div class="top wrap">
  ${link("/", `${MARK}hamur`, { class: "logo", "aria-label": "Hamur server, home" })}
  <nav class="switch" aria-label="Product"><a href="${UI_URL}">Components</a>${link("/", "Server", { "aria-current": "true" })}</nav>
  <nav class="links" aria-label="Docs">${sectionLinks(path)}</nav>
  <span class="grow"></span>
  <button type="button" class="find" data-search-open aria-haspopup="dialog" aria-label="Search the docs" aria-keyshortcuts="Meta+K Control+K">${ICONS.search}<span>Search the docs</span><kbd>⌘K</kbd></button>
  <a class="ico" href="${DISCORD_URL}" aria-label="Discord" rel="noreferrer">${ICONS.discord}</a>
  <a class="ico" href="${GITHUB_URL}" aria-label="GitHub" rel="noreferrer">${ICONS.github}</a>
  <button type="button" class="ico" data-theme-toggle aria-pressed="false" aria-label="Dark mode">${ICONS.moon}</button>
  <button type="button" class="ico menu" data-open="menu" aria-haspopup="dialog" aria-label="Menu">${ICONS.menu}</button>
</div></header>`

const CLOSE = `<button type="button" data-close>Close</button>`

/** The menu of a narrow screen, and the two sheets that `menus.ts` fills with the page's own menu and contents. */
export const menus = (
  path: string,
): string => `<dialog class="sheetmenu" data-sheet="menu" aria-label="Menu">${CLOSE}${link("/getting-started", "Get started")}${sectionLinks(path)}${link("/changelog", "Changelog")}${link("/roadmap", "Roadmap")}<a href="${SHOWCASE_URL}" rel="noreferrer">Showcase</a><a href="${UI_URL}">Components, on hamur.dev</a></dialog>
<dialog class="sheetmenu left" data-sheet="side" aria-label="Docs menu">${CLOSE}<div></div></dialog>
<dialog class="sheetmenu" data-sheet="toc" aria-label="On this page">${CLOSE}<div></div></dialog>`

export function searchDialog(): string {
  const { docsMissingPages } = docsConfig()
  return `<dialog class="pal" data-search data-home="${escapeHtml(/href="([^"]*)"/.exec(link("/", ""))![1]!)}" data-missing="${escapeHtml(docsMissingPages.join(" "))}" aria-label="Search the docs"><label>${ICONS.search}<span class="sr">Search the docs</span><input type="search" data-search-input placeholder="Search the docs" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="hits" aria-autocomplete="list"><button type="button" data-search-close>Close</button></label><div class="hits" id="hits" role="listbox" aria-label="Pages" data-search-list></div><p data-search-count aria-live="polite"></p></dialog>`
}

export const footer = (): string => `<footer><div class="wrap">
  <p class="say">A full-stack web framework for Bun.<br>${link("/changelog", `Version ${escapeHtml(docsConfig().docsVersion)}`)}</p>
  <nav aria-label="Project"><h2>Project</h2>${link("/changelog", "Changelog")}${link("/roadmap", "Roadmap")}<a href="${SHOWCASE_URL}" rel="noreferrer">Showcase</a>${link("/#sponsors", "Sponsors")}</nav>
  <nav aria-label="Help"><h2>Help</h2><a href="${DISCORD_URL}" rel="noreferrer">Chat on Discord</a><a href="${GITHUB_URL}" rel="noreferrer">Source on GitHub</a><a href="${GITHUB_URL}/issues/new" rel="noreferrer">Report an issue</a></nav>
  <nav aria-label="Follow"><h2>Follow</h2><a href="${SOCIAL.x.url}" rel="noreferrer">X</a><a href="${SOCIAL.bluesky.url}" rel="noreferrer">Bluesky</a><a href="${UI_URL}">Hamur components</a></nav>
  <p class="last">MIT licensed. <a href="/fonts/Inter-OFL.txt">Fonts</a></p>
</div></footer>`
