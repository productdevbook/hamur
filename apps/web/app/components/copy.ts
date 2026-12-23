const SAID_FOR = 1600

/** The text a button copies: its own `data-copy-text`, the address with the heading the reader is at, or the code it stands beside. */
function textFor(button: HTMLElement): { text: string; from?: Element } {
  if (button.dataset.copyText !== undefined) return { text: button.dataset.copyText }
  if ("copyLink" in button.dataset)
    return { text: `${location.origin}${location.pathname}${document.querySelector("[data-here]")?.textContent ?? ""}` }
  const box = button.closest("figure, .cmd, .term")
  const from =
    box?.querySelector("[role=tabpanel]:not([hidden]) pre") ??
    box?.querySelector("pre") ??
    box?.querySelector("code, .ln")
  return { text: from?.textContent ?? "", ...(from ? { from } : {}) }
}

export default function () {
  const waiting = new Map<HTMLElement, { label: string; timer: ReturnType<typeof setTimeout> }>()
  const say = (button: HTMLElement, text: string) => {
    const before = waiting.get(button)
    if (before) clearTimeout(before.timer)
    const label = before?.label ?? button.textContent ?? ""
    button.textContent = text
    const timer = setTimeout(() => {
      button.textContent = label
      waiting.delete(button)
    }, SAID_FOR)
    waiting.set(button, { label, timer })
  }
  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return
    const button = event.target.closest<HTMLElement>("[data-copy], [data-copy-text], [data-copy-link]")
    if (!button) return
    const { text, from } = textFor(button)
    navigator.clipboard.writeText(text).then(
      () => say(button, "Copied"),
      () => {
        if (from) getSelection()?.selectAllChildren(from)
        say(button, from ? "Selected" : "Could not copy")
      },
    )
  }
  document.addEventListener("click", onClick)
  return () => document.removeEventListener("click", onClick)
}
