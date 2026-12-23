const STEPS: Record<string, Record<string, number>> = {
  horizontal: { ArrowRight: 1, ArrowLeft: -1 },
  vertical: { ArrowDown: 1, ArrowUp: -1 },
}

const panelOf = (tab: HTMLElement) => document.getElementById(tab.getAttribute("aria-controls") ?? "")

/** Marks `tab` as the chosen one of its list and shows the panel it controls. */
export function choose(tab: HTMLElement): void {
  const list = tab.closest<HTMLElement>("[role=tablist]")!
  for (const other of list.querySelectorAll<HTMLElement>("[role=tab]")) {
    const on = other === tab
    other.setAttribute("aria-selected", String(on))
    other.tabIndex = on ? 0 : -1
    panelOf(other)?.toggleAttribute("hidden", !on)
  }
  // The tabs of one list can share a panel.
  panelOf(tab)?.removeAttribute("hidden")
  if (list.scrollWidth > list.clientWidth) list.scrollLeft = tab.offsetLeft - list.offsetLeft - 40
}

/** Clicks and the arrow keys, Home and End on every tab list of the page; `onChoose` runs after the panels changed. */
export function listenToTabs(onChoose: (tab: HTMLElement) => void = () => {}): () => void {
  const tabOf = (event: Event) =>
    event.target instanceof Element ? event.target.closest<HTMLElement>("[role=tab]") : null
  const pick = (tab: HTMLElement) => {
    choose(tab)
    onChoose(tab)
  }
  const onClick = (event: MouseEvent) => {
    const tab = tabOf(event)
    if (tab) pick(tab)
  }
  const onKeydown = (event: KeyboardEvent) => {
    const tab = tabOf(event)
    if (!tab) return
    const list = tab.closest("[role=tablist]")!
    const all = [...list.querySelectorAll<HTMLElement>("[role=tab]")]
    const step = STEPS[list.getAttribute("aria-orientation") ?? "horizontal"]![event.key]
    const next =
      step === undefined
        ? { Home: 0, End: all.length - 1 }[event.key]
        : (all.indexOf(tab) + step + all.length) % all.length
    if (next === undefined) return
    event.preventDefault()
    all[next]!.focus()
    pick(all[next]!)
  }
  document.addEventListener("click", onClick)
  document.addEventListener("keydown", onKeydown)
  return () => {
    document.removeEventListener("click", onClick)
    document.removeEventListener("keydown", onKeydown)
  }
}
