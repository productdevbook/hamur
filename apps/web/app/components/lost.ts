import { escapeHtml } from "../../lib/html.ts"
import { best, near } from "../utils/match.ts"
import { one } from "../utils/dom.ts"
import { PAGES } from "../utils/pages.ts"

const LIMIT = 5

/** The field of the page that is not there: the pages with the word in their name, and Enter opens the first. */
export default () => {
  const form = one("[data-lost]")
  const field = one<HTMLInputElement>("[data-lost-field]")
  const list = one("[data-lost-list]")
  const home = one<HTMLAnchorElement>(".ds-logo").href.replace(/\/$/, "")
  field.addEventListener("input", () => {
    const typed = field.value.trim()
    const called = best(PAGES, typed, ({ title, group }) => [title, group])
    const rows = (called.length ? called : near(PAGES, typed, ({ title }) => title)).slice(0, LIMIT)
    list.innerHTML = !typed
      ? ""
      : rows
          .map(
            ({ href, title, group }) =>
              `<li><a href="${home}${href}">${escapeHtml(title)}<span>${escapeHtml(group)}</span></a></li>`,
          )
          .join("") || "<li><span>No page has that in its name.</span></li>"
  })
  form.addEventListener("submit", (event) => {
    event.preventDefault()
    list.querySelector("a")?.click()
  })
}
