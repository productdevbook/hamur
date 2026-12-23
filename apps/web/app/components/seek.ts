import { escapeHtml } from "../../lib/html.ts"
import { best } from "../utils/match.ts"
import { all, one } from "../utils/dom.ts"

interface Item {
  href: string
  title: string
  group: string
}

const LIMIT = 12

const number = (value: number): string => value.toLocaleString("en-US")

/** The large field on the wall of a page: the best answers stand right under it, and Enter opens the first. */
export default () => {
  const form = one<HTMLFormElement>("[data-seek]")
  const field = one<HTMLInputElement>("[data-seek-field]")
  const say = one("[data-seek-say]")
  const box = one("[data-hits]")
  const tree = document.querySelector<HTMLElement>("[data-tree]")
  const { seek: unit, names, base } = form.dataset
  const first = say.textContent
  const entries = all<HTMLDetailsElement>("[data-entry]")
  let items: Item[] = names
    ? []
    : all<HTMLAnchorElement>("[data-tree] a").map((link) => ({
        href: link.href,
        title: link.textContent,
        group: link.closest("section")!.querySelector("h3")!.textContent,
      }))
  let loading: Promise<void> | undefined

  const find = () => {
    const typed = field.value.trim()
    const byName = (a: Item, b: Item) => a.title.length - b.title.length
    const hits = typed
      ? best(names ? items.toSorted(byName) : items, typed, ({ title, group }) => [title, names ? "" : group])
      : []
    for (const key of all("[data-try]", form)) key.setAttribute("aria-pressed", String(key.dataset.try === typed))
    if (tree) tree.hidden = typed !== ""
    box.hidden = !typed
    if (typed && !items.length) return
    say.textContent = !typed
      ? first
      : hits.length
        ? `${number(hits.length)} ${unit}${hits.length === 1 ? "" : "s"}. Enter opens ${hits[0]!.title}.`
        : `No ${unit} has “${typed}” in it.`
    const row = ({ href, title, group }: Item) =>
      `<li><a href="${escapeHtml(href)}">${names ? `<code>${escapeHtml(title)}</code>` : `<b>${escapeHtml(title)}</b>`}<span>${escapeHtml(group)}</span></a></li>`
    box.innerHTML = !typed
      ? ""
      : hits.length
        ? `<ul>${hits.slice(0, LIMIT).map(row).join("")}</ul>${hits.length > LIMIT ? `<p>${LIMIT} of ${number(hits.length)}. Type one more letter.</p>` : ""}`
        : one<HTMLTemplateElement>("[data-seek-none]").innerHTML
  }

  /** The public names are a file of their own, which the first use of the field asks for. */
  const load = () =>
    (loading ??= names
      ? fetch(names)
          .then((response) => response.json())
          .then((pages: Record<string, [name: string, id: string][]>) => {
            const label = new Map(entries.map((entry) => [entry.dataset.entry, one("code", entry).textContent]))
            items = Object.entries(pages).flatMap(([page, list]) =>
              list.map(([title, id]) => ({ href: `${base}/${page}#${id}`, title, group: label.get(page) ?? page })),
            )
          })
          .catch(() => {
            loading = undefined
          })
      : Promise.resolve())

  const onInput = () => {
    find()
    void load().then(find)
  }
  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    if (field.value.trim()) one<HTMLAnchorElement>("a", box)?.click()
  }
  const onTry = ({ target }: MouseEvent) => {
    const key = target instanceof Element ? target.closest<HTMLElement>("[data-try]") : null
    if (!key) return
    field.value = field.value === key.dataset.try ? "" : key.dataset.try!
    onInput()
  }
  const fill = (entry: HTMLDetailsElement) => {
    const list = one("[data-names]", entry)
    if (!entry.open || list.children.length) return
    void load().then(() => {
      const start = `${base}/${entry.dataset.entry}#`
      list.innerHTML = items
        .filter(({ href }) => href.startsWith(start))
        .map(({ href, title }) => `<li><a href="${escapeHtml(href)}">${escapeHtml(title)}</a></li>`)
        .join("")
    })
  }
  field.addEventListener("input", onInput)
  field.addEventListener("focus", () => void load())
  form.addEventListener("submit", onSubmit)
  form.addEventListener("click", onTry)
  for (const entry of entries) entry.addEventListener("toggle", () => fill(entry))
  if (field.value) onInput()
}
