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

/** The pages of the menu that this build has, in its order. */
export function menuPages(sections: Section[] = SECTIONS): MenuPage[] {
  const { docsMissingPages } = docsConfig()
  return sections.flatMap((section) =>
    section.groups.flatMap((group) =>
      Object.entries(group.pages)
        .filter(([path]) => !docsMissingPages.includes(path))
        .map(([path, title]) => ({ path, title, section, group })),
    ),
  )
}

/** A link of the app, under `app.baseURL`; `children` is HTML. */
export const link = (to: string, children: string, attributes: Record<string, string> = {}): string =>
  Link({ to, children, ...attributes })

const withoutSlash = (path: string): string => path.replace(/(.)\/$/, "$1")

export const sectionId = (section: Section): string => section.title.toLowerCase()

/** The links of the header: the start of the docs, then the first page of each section but the first. */
export function sectionLinks(path: string): string {
  const here = withoutSlash(path)
  const pages = menuPages()
  const listed = pages.some((page) => page.path === here) || here.startsWith("/errors/")
  const open = listed ? sectionOf(here) : undefined
  const current = (on: boolean): Record<string, string> => (on ? { "aria-current": "true" } : {})
  return [
    link("/docs", "All docs", current(here === "/docs")),
    ...SECTIONS.slice(1).flatMap((section) => {
      const first = pages.find((page) => page.section === section)
      return first ? [link(first.path, escapeHtml(section.title), current(section === open))] : []
    }),
  ].join("")
}

const list = (pages: MenuPage[], here: string): string =>
  `<ul>${pages.map(({ path, title }) => `<li>${link(path, escapeHtml(title), path === here ? { "aria-current": "page" } : {})}</li>`).join("")}</ul>`

/** The sections, then the pages of the section `path` is in. */
export function sideNav(path: string): string {
  const here = withoutSlash(path)
  const open = sectionOf(here)
  const pages = menuPages()
  const sections = SECTIONS.flatMap((section) => {
    const first = pages.find((page) => page.section === section)
    return first
      ? [link(first.path, escapeHtml(section.title), section === open ? { "aria-current": "true" } : {})]
      : []
  }).join("")
  const groups = open.groups
    .map((group) => {
      const own = pages.filter((page) => page.group === group)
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
  const page = menuPages().find((page) => page.path === withoutSlash(path))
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
  const pages = menuPages()
  const at = pages.findIndex((page) => page.path === withoutSlash(path))
  return at < 0
    ? ""
    : `<nav class="pn" aria-label="Previous and next page">${turn("prev", pages[at - 1])}${turn("next", pages[at + 1])}</nav>`
}
