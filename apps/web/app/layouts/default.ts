import { Link, island, useHead, useRuntimeConfig } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"
import { escapeHtml } from "../../lib/html.ts"
import { ICONS, SHOWCASE_URL, controls, logo, productSwitch, searchButton, searchDialog } from "../../lib/shell.ts"
import { versionBanner } from "../../lib/majors.ts"
import type { OlderMajor } from "../../lib/majors.ts"
import { SECTIONS, pagesOf, sectionOf } from "../../lib/nav-groups.ts"
import type { Group } from "../../lib/nav-groups.ts"
import "../../lib/styles.css"
import navDialog from "../components/nav-dialog.ts?script"
import themeToggle from "../components/theme-toggle.ts?script"
import toc from "../components/toc.ts?script"
import Search from "../islands/Search.ts"

function groupOf(group: Group, current: string, missing: string[]): string {
  const pages = Object.entries(group.pages).filter(([path]) => !missing.includes(path))
  if (!pages.length) return ""
  const links = pages
    .map(
      ([path, title]) =>
        `<li>${Link({ to: path, class: "ds-link", children: escapeHtml(title), ...(path === current ? { "aria-current": "page" } : {}) })}</li>`,
    )
    .join("")
  const title = escapeHtml(group.title)
  return group.collapsed
    ? `<details class="ds-group"${current in group.pages ? " open" : ""}><summary class="ds-group-title">${title}</summary><ul>${links}</ul></details>`
    : `<div class="ds-group"><h2 class="ds-group-title">${title}</h2><ul>${links}</ul></div>`
}

/** The sections, then the pages of the section `path` is in. `missing` are pages of the menu that this build does not have. */
function nav(path: string, missing: string[]): string {
  const current = path.replace(/(.)\/$/, "$1")
  const open = sectionOf(current)
  const sections = SECTIONS.map((section) => {
    const to = pagesOf(section).find((page) => !missing.includes(page))!
    return `<li>${Link({ to, class: "ds-link", children: escapeHtml(section.title), ...(section === open ? { "aria-current": "true" } : {}) })}</li>`
  }).join("")
  const groups = open.groups.map((group) => groupOf(group, current, missing)).join("")
  return `<nav class="ds-nav" aria-label="Docs"><ul class="ds-sections">${sections}<li><a href="${SHOWCASE_URL}" class="ds-link" rel="noreferrer">Showcase</a></li></ul>${groups}</nav>`
}

export default function DefaultLayout({ route, children }: HtmlProps): string {
  const { docsMissingPages, docsOlderMajor: older } = useRuntimeConfig().public as {
    docsMissingPages: string[]
    docsOlderMajor?: OlderMajor
  }
  const menu = nav(route.path, docsMissingPages)
  useHead({ script: [themeToggle, navDialog, toc] })
  return `<div class="ds">
  <a href="#main" class="ds-skip">Skip to content</a>
  ${older ? versionBanner(older, route.path, escapeHtml) : ""}
  <div class="ds-accent" aria-hidden="true"></div>
  <div class="ds-topbar">
    <button type="button" class="ds-icon ds-narrow" data-nav-open aria-label="Open navigation" aria-haspopup="dialog">${ICONS.menu}</button>
    <span class="ds-narrow">${logo()}</span>
    ${searchButton(true)}
    ${controls()}
  </div>
  <dialog class="ds-sheet" data-nav aria-label="Navigation">
    <div class="ds-sheet-head">${logo()}<button type="button" class="ds-icon" data-nav-close aria-label="Close navigation">${ICONS.close}</button></div>
    ${productSwitch()}
    ${menu}
  </dialog>
  <div class="ds-frame">
    <aside class="ds-side" aria-label="Site">
      ${logo()}
      ${productSwitch()}
      ${searchButton(false)}
      <div class="ds-side-controls">${controls()}</div>
      ${menu}
    </aside>
    ${children}
  </div>
  ${searchDialog()}
  ${island(Search)}
</div>`
}
