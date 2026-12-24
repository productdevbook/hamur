import { Link, useRuntimeConfig } from "@hamur/adapter-html"
import { escapeHtml } from "./html.ts"
import { MODULE_FACTS } from "./module-facts.ts"
import { SECTIONS, sectionOf } from "./nav-groups.ts"
import type { Group, Section } from "./nav-groups.ts"
import type { OlderMajor } from "./majors.ts"

interface DocsConfig {
  /** Pages of the menu that this build does not have: an older major can lack one. */
  docsMissingPages: string[]
  docsOlderMajor?: OlderMajor
  docsVersion: string
}

export const docsConfig = (): DocsConfig => useRuntimeConfig().public as unknown as DocsConfig

export const hasPage = (path: string): boolean => !docsConfig().docsMissingPages.includes(path)

export interface MenuPage {
  path: string
  title: string
  section: Section
  group: Group
}

function indexMenu(missing: string[]) {
  const pages: MenuPage[] = []
  const byPath = new Map<string, MenuPage & { index: number }>()
  const groups = new Map<Group, MenuPage[]>()
  for (const section of SECTIONS)
    for (const group of section.groups) {
      const own: MenuPage[] = []
      for (const [path, title] of Object.entries(group.pages)) {
        if (missing.includes(path)) continue
        const page = { path, title, section, group, index: pages.length }
        byPath.set(path, page)
        pages.push(page)
        own.push(page)
      }
      groups.set(group, own)
    }
  return { pages, byPath, groups }
}

// One menu per build's public configuration. Resolve links and active states in the request.
const menus = new WeakMap<string[], ReturnType<typeof indexMenu>>()

/** The pages of the menu that this build has, in its order. */
export function menu(missing = docsConfig().docsMissingPages) {
  let index = menus.get(missing)
  if (!index) {
    index = indexMenu(missing)
    menus.set(missing, index)
  }
  return index
}

/** A link of the app, under `app.baseURL`; `children` is HTML. */
export const link = (to: string, children: string, attributes: Record<string, string> = {}): string =>
  Link({ to, children, ...attributes })

/** The address of a page or a file of the app, under `app.baseURL`. */
export const href = (to: string): string => /href="([^"]*)"/.exec(link(to, ""))![1]!

const withoutSlash = (path: string): string => path.replace(/(.)\/$/, "$1")

export const sectionId = (section: Section): string => section.title.toLowerCase()

interface Area {
  title: string
  path: string
  sections: string[]
}

const DOCS: Area = { title: "Docs", path: "/docs", sections: ["Start", "Guide", "Recipes"] }
const CHANGELOG: Area = { title: "Changelog", path: "/changelog", sections: [] }

/** The areas of the header; the pages of a section are in the area that names it. */
const AREAS: Area[] = [
  DOCS,
  { title: "Modules", path: "/module-list", sections: ["Modules"] },
  { title: "Deploy", path: "/deploy", sections: ["Deploy"] },
  { title: "Reference", path: "/api-reference", sections: ["Reference"] },
  CHANGELOG,
]

/** The pages of the Deploy section that are not about a host are docs. */
const isDeployGuide = (path: string): boolean =>
  sectionOf(path).title === "Deploy" && path !== "/deploy" && !path.startsWith("/deploy/")

/** The page of a module can be in the menu of another section, as `/auth` is. */
const isModule = (path: string): boolean => Object.values(MODULE_FACTS).some(({ page }) => page === path)

function areaOf(path: string): Area | undefined {
  if (path === CHANGELOG.path || path.startsWith(`${CHANGELOG.path}/`)) return CHANGELOG
  if (path === DOCS.path || path.startsWith(`${DOCS.path}/`)) return DOCS
  if (isDeployGuide(path)) return DOCS
  if (isModule(path)) return AREAS.find((area) => area.title === "Modules")
  const listed = /^\/(?:errors|api-reference)\//.test(path) || menu().byPath.has(path)
  return listed ? AREAS.find((area) => area.sections.includes(sectionOf(path).title)) : undefined
}

export function areaLinks(path: string): string[] {
  const here = withoutSlash(path)
  const open = areaOf(here)
  return AREAS.filter((area) => hasPage(area.path)).map((area) =>
    link(area.path, area.title, area === open ? { "aria-current": area.path === here ? "page" : "true" } : {}),
  )
}

/** `current` is "true" for the page above the open one. */
export const pageList = (
  pages: Pick<MenuPage, "path" | "title">[],
  here: string,
  current: "page" | "true" = "page",
): string =>
  `<ul>${pages.map(({ path, title }) => `<li>${link(path, escapeHtml(title), path === here ? { "aria-current": current } : {})}</li>`).join("")}</ul>`

export const menuGroup = (title: string, list: string): string => `<div><h2>${escapeHtml(title)}</h2>${list}</div>`

const fold = (title: string, count: number, list: string, open = false): string =>
  `<details${open ? " open" : ""}><summary>${escapeHtml(title)} <span>${count}</span></summary>${list}</details>`

const tag = (text: string): string => ` <span class="u-tag">${text}</span>`

const listed = (path: string, label: string, here: string, current: "page" | "true" = "page"): string =>
  `<li>${link(path, label, path === here ? { "aria-current": current } : {})}</li>`

/** The menu of every page of the docs: all their groups, so a page of one tells of the others. */
function docsNav(here: string, current?: "true"): string {
  const { pages, groups: byGroup } = menu()
  const list = (own: MenuPage[]): string =>
    own
      .map(({ path, title }) =>
        listed(path, `${escapeHtml(title)}${isModule(path) ? tag("module") : ""}`, here, current),
      )
      .join("")
  const home = `${listed("/docs", "Docs home", here)}${listed("/docs/all", `Every page${tag(String(pages.length))}`, here)}`
  return SECTIONS.filter((section) => DOCS.sections.includes(section.title))
    .map(({ title, groups }, at) => {
      const [first, rest] = at ? ["", groups] : [`<ul>${home}${list(byGroup.get(groups[0]!)!)}</ul>`, groups.slice(1)]
      const rows = rest.map((group) => {
        const own = byGroup.get(group)!
        return own.length ? fold(group.title, own.length, `<ul>${list(own)}</ul>`, here in group.pages) : ""
      })
      return `<div><h2>${title}</h2>${first}${rows.join("")}</div>`
    })
    .join("")
}

/** The menu beside a page: all of the docs, or the groups of its section, those that start closed as a list to open. */
export function sideNav(path: string, current?: "true"): string {
  const here = withoutSlash(path)
  const section = sectionOf(here)
  if (DOCS.sections.includes(section.title)) return docsNav(here, current)
  const { groups: byGroup } = menu()
  const groups = section.groups.map((group) => {
    const own = byGroup.get(group)!
    if (!own.length) return ""
    const list = pageList(own, here, current)
    return group.collapsed && !(here in group.pages)
      ? fold(group.title, own.length, list)
      : menuGroup(group.title, list)
  })
  return groups.join("")
}

/** Where a page is: its area, or Docs, then its own name in the menu. */
export function crumb(path: string, title: string): string {
  const here = withoutSlash(path)
  const page = menu().byPath.get(here)
  const area = areaOf(here) ?? DOCS
  const way: [string, string][] = area.path === here ? [["/", "Server"]] : [[area.path, area.title]]
  if (isDeployGuide(here)) way.push(["/deploy", "Deploy"])
  // "Overview" says nothing without the group above it.
  const own = area.path === here ? area.title : page?.title === "Overview" ? page.group.title : page?.title
  return trail(way, own ? escapeHtml(own) : title)
}

/** The way to a page: links, then its name, as HTML. */
export const trail = (links: [path: string, label: string][], here: string): string =>
  `<p class="sv-crumb">${[...links.map(([path, label]) => link(path, label)), here].join(" / ")}</p>`

const turn = (rel: "prev" | "next", { path, title }: Pick<MenuPage, "path" | "title">): string =>
  link(path, `<span>${rel === "prev" ? "Previous" : "Next"}</span>${escapeHtml(title)}`, { rel })

/** Two links at the end of a page. */
export const pager = (
  previous: Pick<MenuPage, "path" | "title"> | undefined,
  next: Pick<MenuPage, "path" | "title"> | undefined,
): string =>
  previous || next
    ? `<nav class="u-pager" aria-label="Previous and next">${previous ? turn("prev", previous) : ""}${next ? turn("next", next) : ""}</nav>`
    : ""

/** The pages before and after `path` in the menu. */
export function neighbours(path: string): string {
  const { pages, byPath } = menu()
  const at = byPath.get(withoutSlash(path))?.index
  return at === undefined ? "" : pager(pages[at - 1], pages[at + 1])
}
