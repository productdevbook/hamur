import { hasAll, lower, onChange, wordsOf } from "../utils/words.ts"

/** Filters the list of exports beside an API page. */
export default () =>
  onChange(() => {
    const words = wordsOf(document.querySelector<HTMLInputElement>("[data-toc-filter]")!.value)
    for (const item of document.querySelectorAll<HTMLElement>(".rail .toc li"))
      item.hidden = !hasAll(lower(item), words)
  })
