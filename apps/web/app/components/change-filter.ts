import { onChange } from "../utils/words.ts"

/** Shows one kind of change in every version of the changelog. */
export default () => {
  const run = () => {
    const kind = document.querySelector<HTMLInputElement>("[data-choices] :checked")!.value
    for (const release of document.querySelectorAll<HTMLElement>("[data-release]")) {
      const groups = [...release.querySelectorAll<HTMLElement>("[data-kind]")]
      for (const group of groups) group.hidden = kind !== "" && group.dataset.kind !== kind
      release.classList.toggle("only", kind !== "")
      release.hidden = kind !== "" && groups.every((group) => group.hidden)
    }
  }
  run()
  return onChange(run)
}
