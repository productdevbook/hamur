import { useAsyncData, useHead } from "@hamur/adapter-html"
import { getHome } from "#server"
import { codeBlock } from "../../../lib/code.ts"
import { crumb, link, menu, pageList, sideNav } from "../../../lib/nav.ts"
import type { MenuPage } from "../../../lib/nav.ts"
import { SECTIONS } from "../../../lib/nav-groups.ts"
import type { Section } from "../../../lib/nav-groups.ts"
import { block, frame, wall } from "../../../lib/page.ts"
import { steps } from "../../../lib/parts.ts"
import { escapeHtml } from "../../../lib/html.ts"
import { useSocial } from "../../../lib/social.ts"
import "../../styles/docs.css"

export const meta = { hydrate: "islands", rules: { prerender: true } }

const DESCRIPTION = "Make a Hamur app in four steps, then find every page of the docs."

const shelf = ({ title, groups }: Section, pages: MenuPage[]): string =>
  `<section><h3>${escapeHtml(title)}</h3>${groups
    .map((group) => ({ group, own: pages.filter((page) => page.group === group) }))
    .filter(({ own }) => own.length)
    .map(
      ({ group, own }) =>
        `<details class="u-details"><summary>${escapeHtml(group.title)} <span class="sv-count">${own.length}</span></summary>${pageList(own, "/docs")}</details>`,
    )
    .join("")}</section>`

export default function DocsStart(): string {
  const { data, error } = useAsyncData(getHome)
  if (error) throw error
  if (!data) return ""
  useHead({ title: "Docs", meta: [{ name: "description", content: DESCRIPTION }] })
  useSocial("Docs", DESCRIPTION, { path: "/docs", drawing: "o-book" })
  const { init, dev, firstHandler, firstPage } = data
  const terminal = (code: string) => codeBlock({ name: "Terminal", language: "sh", code })
  const pages = menu().pages
  return frame(
    `${wall({
      crumb: crumb("/docs", "Docs"),
      title: "How do I start?",
      lead: "Four steps, from an empty folder to a page that shows what your server says. You need Bun 1.5 or newer.",
    })}
${block(
  steps(
    [
      {
        title: "Make the app",
        text: "<p>You get a folder with pages, a server and a test.</p>",
        code: terminal(init),
      },
      { title: "Run it", text: "<p>Open <code>localhost:3000</code>.</p>", code: terminal(dev) },
      { title: "Write a handler", text: "<p>It answers at <code>/api/time</code>.</p>", code: codeBlock(firstHandler) },
      {
        title: "Show it on a page",
        text: "<p>The page now shows the time of the server.</p>",
        code: codeBlock(firstPage),
      },
    ],
    "h2",
  ),
  'data-first aria-label="Four steps"',
)}
${block(
  `<h2 id="shelves">Every page, by shelf</h2><p class="sv-fine">${link("/docs/all", "Find one by typing")}</p><div class="sv-shelves">${SECTIONS.map(
    (section) =>
      shelf(
        section,
        pages.filter((page) => page.section === section),
      ),
  ).join("")}</div>`,
  'data-tone="soft" aria-labelledby="shelves"',
)}`,
    sideNav("/docs"),
  )
}
