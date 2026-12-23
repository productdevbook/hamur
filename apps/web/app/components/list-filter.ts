import { hasAll, onChange, wordsOf } from "../utils/words.ts"

/** Filters the modules or the presets by a word and a kind. */
export default () => {
  const run = () => {
    const board = document.querySelector<HTMLElement>("[data-list]")!
    const words = wordsOf(document.querySelector<HTMLInputElement>("[data-list-filter]")!.value)
    const kind = board.querySelector<HTMLInputElement>("[data-choices] :checked")!.value
    const items = [...board.querySelectorAll<HTMLElement>("li[data-kind]")]
    for (const item of items)
      item.hidden = !((!kind || item.dataset.kind === kind) && hasAll(item.dataset.text!, words))
    const shown = items.filter((item) => !item.hidden).length
    const noun = `${board.dataset.list}s`
    board.querySelector("[data-count]")!.textContent =
      shown === items.length ? `${shown} ${noun}` : `${shown} of ${items.length} ${noun}`
    board.querySelector<HTMLElement>("[data-none]")!.hidden = shown > 0
  }
  // The browser can bring back a field and a choice when the reader returns.
  run()
  return onChange(run)
}
