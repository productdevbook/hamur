/** The page's own menu and contents, which a sheet of a narrow screen shows a copy of. */
const CONTENTS: Record<string, string> = { side: ".snav", toc: ".toc" }

export default function () {
  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return
    const { target } = event
    const name = target.closest<HTMLElement>("[data-open]")?.dataset.open
    if (name) {
      const sheet = document.querySelector<HTMLDialogElement>(`[data-sheet=${name}]`)!
      const contents = CONTENTS[name] && document.querySelector(CONTENTS[name])
      if (contents) {
        const copy = contents.cloneNode(true) as Element
        for (const item of copy.querySelectorAll<HTMLElement>("li")) item.hidden = false
        sheet.lastElementChild!.replaceChildren(copy)
      }
      sheet.showModal()
      sheet.querySelector("[aria-current=page]")?.scrollIntoView({ block: "center" })
      return
    }
    const sheet = target.closest<HTMLDialogElement>("[data-sheet]")
    if (sheet && (target === sheet || target.closest("[data-close], a"))) sheet.close()
  }
  document.addEventListener("click", onClick)
  return () => document.removeEventListener("click", onClick)
}
