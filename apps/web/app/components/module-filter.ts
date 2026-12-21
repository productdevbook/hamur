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

export default function () {
  document.addEventListener("input", filterModules)
  return () => document.removeEventListener("input", filterModules)
}
