import { hasAll, lower, onChange, wordsOf } from "../utils/words.ts"

const field = () => document.querySelector<HTMLInputElement>("[data-docs-filter] input")!

function run(): void {
  const words = wordsOf(field().value)
  let shown = 0
  for (const section of document.querySelectorAll<HTMLElement>("[data-section]")) {
    let inSection = 0
    for (const group of section.querySelectorAll<HTMLElement>("[data-group]")) {
      const title = lower(group.querySelector("h3, summary"))
      const items = [...group.querySelectorAll<HTMLElement>("li")]
      for (const item of items) item.hidden = !hasAll(`${lower(item)} ${title}`, words)
      const hits = items.filter((item) => !item.hidden).length
      group.hidden = !hits
      if (group instanceof HTMLDetailsElement) group.open = words.length > 0 && hits > 0
      inSection += hits
    }
    section.hidden = !inSection
    shown += inSection
  }
  document.querySelector("[data-docs-filter] [data-count]")!.textContent = `${shown} ${shown === 1 ? "page" : "pages"}`
  document.querySelector<HTMLElement>("[data-none]")!.hidden = shown > 0
}

/** Filters the pages of the docs start by the words of their names and groups; Enter opens the first one. */
export default () => {
  const onSubmit = (event: SubmitEvent) => {
    if (!(event.target instanceof Element) || !event.target.matches("[data-docs-filter]")) return
    event.preventDefault()
    if (field().value.trim())
      document.querySelector<HTMLElement>("[data-section]:not([hidden]) li:not([hidden]) a")?.click()
  }
  if (field().value) run()
  const stop = onChange(run)
  document.addEventListener("submit", onSubmit)
  return () => {
    stop()
    document.removeEventListener("submit", onSubmit)
  }
}
