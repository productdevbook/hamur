import { THEME_KEY } from "../../lib/theme.ts"

const isDark = () => document.documentElement.dataset.theme === "dark"

export default function () {
  const sync = () => {
    for (const toggle of document.querySelectorAll("[data-theme-toggle]"))
      toggle.setAttribute("aria-pressed", String(isDark()))
  }
  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element) || !event.target.closest("[data-theme-toggle]")) return
    const next = isDark() ? "light" : "dark"
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {}
    sync()
  }
  sync()
  document.addEventListener("click", onClick)
  return () => document.removeEventListener("click", onClick)
}
