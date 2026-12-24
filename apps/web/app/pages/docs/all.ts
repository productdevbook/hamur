import { useHead } from "@hamur/adapter-html"
import { count, escapeHtml } from "../../../lib/html.ts"
import { link, menu, pageList, sectionId, sideNav, trail } from "../../../lib/nav.ts"
import { SECTIONS } from "../../../lib/nav-groups.ts"
import { block, frame, wall } from "../../../lib/page.ts"
import { found, seek } from "../../../lib/parts.ts"
import { DISCORD_URL } from "../../../lib/shell.ts"
import { useSocial } from "../../../lib/social.ts"
import seekScript from "../../components/seek.ts?script"
import "../../styles/docs.css"

export const meta = { hydrate: "islands", rules: { prerender: true } }

const PATH = "/docs/all"

export default function EveryPage(): string {
  const pages = menu().pages
  const description = `All ${pages.length} pages of the Hamur docs, by shelf and by name.`
  useHead({
    title: "Every docs page",
    meta: [{ name: "description", content: description }],
    script: [seekScript],
  })
  useSocial("Every docs page", description, { path: PATH, drawing: "o-book" })
  const shelves = SECTIONS.map((section) => {
    const own = pages.filter((page) => page.section === section)
    const groups = section.groups
      .map((group) => ({ group, list: own.filter((page) => page.group === group) }))
      .filter(({ list }) => list.length)
      .map(({ group, list }) => `<section><h3>${escapeHtml(group.title)}</h3>${pageList(list, PATH)}</section>`)
    return `<section class="sv-shelf" id="${sectionId(section)}"><h2>${escapeHtml(section.title)} <span class="sv-count">${own.length}</span></h2><div class="sv-cols">${groups.join("")}</div></section>`
  })
  return frame(
    `${wall({
      crumb: trail([["/docs", "Docs"]], "Every page"),
      title: "Which page do I need?",
      lead: `<span role="status" data-seek-say>${count(pages.length, "page")} on ${SECTIONS.length} shelves.</span>`,
      object: seek({
        label: "A word of the page",
        placeholder: "Type a word",
        tries: ["auth", "cache", "cron", "docker", "form", "stripe"],
        unit: "page",
      }),
    })}${found}
${block(shelves.join(""), 'data-first data-tree aria-label="Every page"')}
<template data-seek-none><p>Try a shorter word, or ask on <a href="${DISCORD_URL}">Discord</a>. ${link("/docs", "Back to the docs")}</p></template>`,
    sideNav(PATH),
  )
}
