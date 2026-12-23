import { hasAll, lower, onChange, wordsOf } from "../utils/words.ts"

/** Finds a name in every table of a migration guide: only the matching rows and the headings above them stay. */
export default () =>
  onChange(() => {
    const words = wordsOf(document.querySelector<HTMLInputElement>("[data-row-filter]")!.value)
    const article = document.querySelector<HTMLElement>(".prose")!
    let found = 0
    let heading: Element | undefined
    article.classList.toggle("finding", words.length > 0)
    for (const block of article.children) {
      if (/^H[23]$/.test(block.tagName)) {
        heading = block
        block.classList.remove("hit")
      }
      if (!block.matches(".dt.map")) continue
      const rows = [...block.querySelectorAll<HTMLElement>("tbody tr")]
      for (const row of rows) row.hidden = !hasAll(lower(row), words)
      const hits = rows.filter((row) => !row.hidden).length
      block.classList.toggle("hit", hits > 0)
      if (hits) heading?.classList.add("hit")
      found += hits
    }
    document.querySelector("[data-row-count]")!.textContent = words.length
      ? `${found} ${found === 1 ? "row" : "rows"}`
      : ""
    if (words.length) article.scrollIntoView({ block: "start", behavior: "instant" })
  })
