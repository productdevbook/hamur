export const one = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!

export const all = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
]

/** The reader asked for less motion. */
export const still = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches

/** Keys of which one is down: `onPick` runs with the one that was pressed. */
export function pickOne(group: HTMLElement, onPick: (key: HTMLElement) => void): void {
  group.addEventListener("click", ({ target }) => {
    const key = target instanceof Element ? target.closest<HTMLElement>("[aria-pressed]") : null
    if (!key) return
    for (const other of all("[aria-pressed]", group)) other.setAttribute("aria-pressed", String(other === key))
    onPick(key)
  })
}
