import { defineIsland } from "@hamur/adapter-html"
import { escapeHtml } from "../../lib/html.ts"
import { icon } from "../../lib/icons.ts"
import type { Row } from "../utils/pages.ts"
import type { Found } from "../utils/search-source.ts"

interface Props extends Record<string, unknown> {
  /** The address of the home page: `app.baseURL`. */
  home: string
  /** The pages of the menu that this build does not have. */
  missing: string[]
}

const START: Row[] = [
  { href: "/docs", title: "Docs", group: "Four steps" },
  { href: "/docs/all", title: "Every docs page", group: "By name" },
  { href: "/module-list", title: "Modules", group: "Pick some" },
  { href: "/modules", title: "Make a module", group: "Seven steps" },
  { href: "/deploy", title: "Deploy", group: "Every host" },
  { href: "/api-reference", title: "Reference", group: "By package" },
]

const source = () => import("../utils/search-source.ts")

const heading = (title: string, note: string | number = ""): string =>
  `<li class="sv-hit-title">${title}<span>${note}</span></li>`

const rows = (list: Row[], home: string): string =>
  list
    .map(
      ({ href, title, group }) =>
        `<li><a class="ds-pick-item" href="${escapeHtml(home.replace(/\/$/, "") + href)}">${escapeHtml(title)}<span>${escapeHtml(group)}</span></a></li>`,
    )
    .join("")

const start = ({ home, missing }: Props, title: string): string =>
  heading(title) +
  rows(
    START.filter(({ href }) => !missing.includes(href)),
    home,
  )

const answer = (props: Props, { groups, close }: Found): string =>
  groups.length
    ? groups.map(({ title, count, rows: list }) => heading(title, count) + rows(list, props.home)).join("")
    : close.length
      ? heading("Close to it") + rows(close, props.home)
      : start(props, "Look here")

export default defineIsland<Props>({
  render: (props) =>
    `<div class="ds-pick-search">${icon("search")}<input type="search" placeholder="Search the docs" aria-label="Search the docs" autocomplete="off" spellcheck="false" data-search-input><button type="button" class="ds-pick-close" data-close>Close</button></div><p class="ds-pick-empty" role="status" data-search-empty></p><ul class="ds-pick-list" data-search-list>${start(props, "Start here")}</ul>`,
  hydrate(el, props) {
    const input = el.querySelector<HTMLInputElement>("[data-search-input]")!
    const list = el.querySelector("[data-search-list]")!
    const empty = el.querySelector("[data-search-empty]")!

    const search = async () => {
      const query = input.value.trim()
      if (!query) {
        const { everyPage } = await source()
        if (input.value.trim()) return
        const pages = everyPage(props.missing)
        empty.textContent = ""
        list.innerHTML = start(props, "Start here") + heading("Every page", pages.length) + rows(pages, props.home)
        return
      }
      for await (const found of (await source()).find(query, props.missing)) {
        if (input.value.trim() !== query) return
        list.innerHTML = answer(props, found)
        empty.textContent = found.groups.length || !found.done ? "" : `Nothing is called “${query}”.`
      }
    }

    const onKeydown = (event: Event) => {
      const { key, target } = event as KeyboardEvent
      if (key === "Escape") {
        // A search field takes the first Escape to empty itself.
        event.preventDefault()
        el.closest("dialog")!.close()
        return
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[key]
      if (!step && !(key === "Enter" && target === input)) return
      const links = [...list.querySelectorAll("a")]
      event.preventDefault()
      if (!step) return links[0]?.click()
      const to = links.indexOf(document.activeElement as HTMLAnchorElement) + step
      ;(to < 0 ? input : links[Math.min(to, links.length - 1)])?.focus()
    }

    const onInput = () => void search()
    input.addEventListener("input", onInput)
    el.addEventListener("keydown", onKeydown)
    void source().then(({ warm }) => warm())
    void search()
    return () => {
      input.removeEventListener("input", onInput)
      el.removeEventListener("keydown", onKeydown)
    }
  },
})
