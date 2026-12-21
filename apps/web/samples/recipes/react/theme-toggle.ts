export default function () {
  const root = document.documentElement
  const sync = () => {
    for (const toggle of document.querySelectorAll("[data-theme-toggle]"))
      toggle.setAttribute("aria-pressed", String(root.dataset.theme === "dark"))
  }
  const onClick = (event: MouseEvent) => {
    if (!(event.target as Element).closest("[data-theme-toggle]")) return
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"
    try {
      localStorage.setItem("theme", root.dataset.theme)
    } catch {}
    sync()
  }
  sync()
  document.addEventListener("click", onClick)
  return () => document.removeEventListener("click", onClick)
}
