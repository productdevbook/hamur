import { defineIsland } from "@hamur/adapter-html"
import { THEME_KEY } from "../../lib/theme.ts"

/** The heading whose section is at the top: the last one that has passed this line. */
const TOP = 120
const COPIED_FOR = 1500

const isDark = () => document.documentElement.dataset.theme === "dark"

function syncToggles(): void {
  for (const toggle of document.querySelectorAll("[data-theme-toggle]"))
    toggle.setAttribute("aria-pressed", String(isDark()))
}

function markSection(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>(".ds-toc a")]
  if (!links.length) return
  let current = links[0]
  for (const link of links) {
    const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)))
    if (heading && heading.getBoundingClientRect().top <= TOP) current = link
  }
  for (const link of links) {
    if (link === current) link.setAttribute("aria-current", "location")
    else link.removeAttribute("aria-current")
  }
}

function filterModules(): void {
  const list = document.querySelector("[data-module-list]")
  if (!list) return
  const term = list.querySelector<HTMLInputElement>("[data-module-filter]")?.value.trim().toLowerCase() ?? ""
  const category = list.querySelector<HTMLSelectElement>("[data-module-category]")?.value ?? ""
  let shown = 0
  for (const row of list.querySelectorAll<HTMLElement>("[data-module]")) {
    const match = row.dataset.search!.includes(term) && (!category || row.dataset.category === category)
    row.hidden = !match
    if (match) shown++
  }
  list.querySelector<HTMLElement>("[data-module-empty]")!.hidden = shown > 0
}

function onClick(event: MouseEvent): void {
  if (!(event.target instanceof Element)) return
  const target = event.target

  if (target.closest("[data-theme-toggle]")) {
    const next = isDark() ? "light" : "dark"
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {}
    syncToggles()
    return
  }

  const sheet = document.querySelector<HTMLDialogElement>("dialog[data-nav]")
  if (target.closest("[data-nav-open]")) return sheet?.showModal()
  if (
    sheet?.open &&
    (target === sheet || target.closest("[data-nav-close]") || target.closest("dialog[data-nav] a[href]"))
  )
    return sheet.close()

  const copy = target.closest<HTMLButtonElement>("[data-copy]")
  const code = copy?.closest(".ds-code")?.querySelector("pre")
  if (copy && code) {
    void navigator.clipboard.writeText(code.textContent ?? "").then(
      () => {
        copy.textContent = "Copied"
        setTimeout(() => (copy.textContent = "Copy"), COPIED_FOR)
      },
      () => (copy.textContent = "Could not copy"),
    )
  }
}

export default defineIsland({
  render: () => "",
  hydrate() {
    syncToggles()
    markSection()

    let frame = 0
    const onScroll = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0
          markSection()
        })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    document.addEventListener("input", filterModules)
    document.addEventListener("click", onClick)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      document.removeEventListener("input", filterModules)
      document.removeEventListener("click", onClick)
    }
  },
})
