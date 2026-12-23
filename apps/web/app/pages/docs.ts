import { useHead } from "@hamur/adapter-html"
import { count, escapeHtml } from "../../lib/html.ts"
import { link, menuPages, sectionId } from "../../lib/nav.ts"
import type { MenuPage } from "../../lib/nav.ts"
import { SECTIONS } from "../../lib/nav-groups.ts"
import type { Section } from "../../lib/nav-groups.ts"
import { object, stand } from "../../lib/objects.ts"
import type { ObjectName } from "../../lib/objects.ts"
import { pageHead } from "../../lib/page.ts"
import { useSocial } from "../../lib/social.ts"
import docsFilter from "../components/docs-filter.ts?script"
import "../styles/docs.css"

export const meta = { hydrate: "islands", rules: { prerender: true } }

const DESCRIPTION =
  "Every page of the Hamur documentation, by the job it does: start, guide, modules, deploy and reference."

const OBJECTS: Record<string, ObjectName> = {
  Start: "p-page",
  Guide: "o-book",
  Modules: "m-vite-compat",
  Deploy: "p-deploy",
  Reference: "o-api",
}

function section({ title, groups }: Section, pages: MenuPage[]): string {
  const lists = groups.map((group) => {
    const own = pages.filter((page) => page.group === group)
    if (!own.length) return ""
    const list = `<ul>${own.map((page) => `<li>${link(page.path, escapeHtml(page.title))}</li>`).join("")}</ul>`
    const name = escapeHtml(group.title)
    return group.collapsed
      ? `<details data-group><summary>${name} <span>${own.length}</span></summary>${list}</details>`
      : `<div data-group><h3>${name}</h3>${list}</div>`
  })
  return `<section id="${sectionId({ title, groups })}" data-section><div class="wrap"><h2>${object(OBJECTS[title] ?? "p-page")}${escapeHtml(title)}<span>${pages.length}</span></h2><div class="dgroups">${lists.join("")}</div></div></section>`
}

export default function DocsStart(): string {
  useHead({ title: "Docs", meta: [{ name: "description", content: DESCRIPTION }], script: [docsFilter] })
  useSocial("Docs", DESCRIPTION, { path: "/docs", drawing: "o-book" })
  const pages = menuPages()
  return `${pageHead("/docs", { title: "All the docs, by job.", place: "", object: stand(...Object.values(OBJECTS)) })}
<form class="line dline" data-docs-filter role="search"><div class="wrap"><b class="verb get">GET</b><label class="path filt big1"><span>/</span><input type="search" name="page" placeholder="type a word: sessions, uploads, tasks" autocomplete="off" aria-label="Filter the pages of the docs"></label><b class="stat ok" data-count aria-live="polite">${count(pages.length, "page")}</b></div></form>
<main id="main" tabindex="-1" class="docs">${SECTIONS.map((entry) =>
    section(
      entry,
      pages.filter((page) => page.section === entry),
    ),
  ).join("")}
<p class="wrap none" data-none hidden>No page has this word in its name. <button type="button" data-search-open>Search titles and headings</button></p></main>`
}
