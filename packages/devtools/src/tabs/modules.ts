import { defineDevtoolsApp } from "hamur/app"
import { element, UI } from "../panel/ui.ts"
import type { ModuleRow } from "../dev/modules.ts"

/** The options of a module as the text its expandable row shows. */
export const optionsText = (options: unknown): string => JSON.stringify(options, null, 2) ?? "undefined"

function moduleElement(row: ModuleRow): HTMLElement {
  const chips = element(
    "span",
    { className: "flex items-center gap-2 ml-auto font-mono text-xs text-fg-3" },
    element("span", {}, row.version ?? "–"),
  )
  if (row.configKey !== null) {
    const chip = element("code", { className: UI.chip }, row.configKey)
    chip.dataset.configKey = row.configKey
    chips.append(chip)
  }
  const empty = row.options !== null && typeof row.options === "object" && Object.keys(row.options).length === 0
  const summary = element(
    "summary",
    { className: "flex items-center gap-2 h-9 px-4 cursor-pointer hover:bg-hover" },
    element("strong", { className: "font-mono text-sm font-medium text-fg" }, row.name),
    chips,
  )
  const details = element(
    "details",
    { className: "border-b border-line" },
    summary,
    element(
      "pre",
      { className: "m-0 mx-4 mb-2 px-3 py-2.5 rounded-lg bg-field font-mono text-xs text-fg-2 overflow-auto" },
      empty ? "No options" : optionsText(row.options),
    ),
  )
  details.dataset.name = row.name
  return details
}

export default defineDevtoolsApp({
  async init(canvas) {
    canvas.className = "flex-1 min-h-0 overflow-auto"
    const note = element("p", { className: `m-0 px-4 py-1 ${UI.fail} empty:hidden` })
    note.dataset.error = ""
    const list = element("div")
    canvas.append(note, list)
    try {
      const response = await fetch("api/modules")
      const rows = (await response.json()) as ModuleRow[] & { error?: string }
      if (!response.ok) throw new Error(rows.error ?? `api/modules answered ${response.status}`)
      list.replaceChildren(
        ...(rows.length ? rows.map(moduleElement) : [element("p", { className: UI.notice }, "No modules")]),
      )
    } catch (error) {
      note.textContent = error instanceof Error ? error.message : String(error)
    }
  },
})
