import { Link, useRuntimeConfig } from "@hamur/adapter-html"
import { escapeHtml } from "./html.ts"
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

export interface MenuPage {
  path: string
  title: string
  section: Section
  group: Group
}

function indexMenu(missing: string[]) {
  const pages: MenuPage[] = []
  const byPath = new Map<string, MenuPage & { index: number }>()
  const first = new Map<Section, MenuPage>()
  const groups = new Map<Group, MenuPage[]>()
  for (const section of SECTIONS) {
    for (const group of section.groups) {
      const own: MenuPage[] = []
      for (const [path, title] of Object.entries(group.pages)) {
        if (missing.includes(path)) continue
        const page = { path, title, section, group, index: pages.length }
        if (!first.has(section)) first.set(section, page)
        byPath.set(path, page)
        pages.push(page)
        own.push(page)
      }
      groups.set(group, own)
    }
  }
  return { pages, byPath, first, groups }
}

// One menu per build's public configuration. Resolve links and active states in the request.
const menus = new WeakMap<string[], ReturnType<typeof indexMenu>>()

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

const withoutSlash = (path: string): string => path.replace(/(.)\/$/, "$1")

export const sectionId = (section: Section): string => section.title.toLowerCase()

/** The links of the header: the start of the docs, then the first page of each section but the first. */
export function sectionLinks(path: string): string {
  const here = withoutSlash(path)
  const { byPath, first } = menu()
  const listed = byPath.has(here) || here.startsWith("/errors/")
  const open = listed ? sectionOf(here) : undefined
  const current = (on: boolean): Record<string, string> => (on ? { "aria-current": "true" } : {})
  return [
    link("/docs", "All docs", current(here === "/docs")),
    ...SECTIONS.slice(1).flatMap((section) => {
      const start = first.get(section)
      return start ? [link(start.path, escapeHtml(section.title), current(section === open))] : []
    }),
  ].join("")
}

const list = (pages: MenuPage[], here: string): string =>
  `<ul>${pages.map(({ path, title }) => `<li>${link(path, escapeHtml(title), path === here ? { "aria-current": "page" } : {})}</li>`).join("")}</ul>`

/** The sections, then the pages of the section `path` is in. */
export function sideNav(path: string): string {
  const here = withoutSlash(path)
  const open = sectionOf(here)
  const { groups: byGroup, first } = menu()
  const sections = SECTIONS.flatMap((section) => {
    const start = first.get(section)
    return start
      ? [link(start.path, escapeHtml(section.title), section === open ? { "aria-current": "true" } : {})]
      : []
  }).join("")
  const groups = open.groups
    .map((group) => {
      const own = byGroup.get(group)!
      if (!own.length) return ""
      const title = escapeHtml(group.title)
      return group.collapsed
        ? `<details${here in group.pages ? " open" : ""}><summary>${title}</summary>${list(own, here)}</details>`
        : `${group.title === open.title ? "" : `<h2>${title}</h2>`}${list(own, here)}`
    })
    .join("")
  return `<nav class="snav" aria-label="${escapeHtml(open.title)} pages"><div class="secs">${sections}</div>${groups}</nav>`
}

/** Where a page of the menu is: Docs, its section, its group. */
export function crumb(path: string): string {
  const page = menu().byPath.get(withoutSlash(path))
  return page
    ? `<p class="crumb">${[
        link("/docs", "Docs"),
        link(`/docs#${sectionId(page.section)}`, escapeHtml(page.section.title)),
        ...(page.group.title === page.section.title ? [] : [escapeHtml(page.group.title)]),
      ].join(" / ")}</p>`
    : ""
}

const turn = (rel: "prev" | "next", page: MenuPage | undefined): string =>
  page
    ? link(page.path, `<span>${rel === "prev" ? "Previous" : "Next"}</span><b>${escapeHtml(page.title)}</b>`, { rel })
    : rel === "prev"
      ? "<i></i>"
      : ""

/** The pages before and after `path` in the menu. */
export function neighbours(path: string): string {
  const { pages, byPath } = menu()
  const at = byPath.get(withoutSlash(path))?.index
  return at === undefined
    ? ""
    : `<nav class="pn" aria-label="Previous and next page">${turn("prev", pages[at - 1])}${turn("next", pages[at + 1])}</nav>`
}
