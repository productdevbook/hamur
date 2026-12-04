import { defineDevtoolsApp } from "hamur/app"
import type { VirtualRow } from "../dev/virtual.ts"
import { element, pill, UI } from "../panel/ui.ts"
import { PANEL_CONFIG_ID, type PanelConfig } from "../panel/document.ts"

/** The rows whose id holds `text`, ignoring case and surrounding spaces. */
export const filterVirtual = (rows: readonly VirtualRow[], text: string): VirtualRow[] => {
  const needle = text.trim().toLowerCase()
  return rows.filter((row) => row.id.toLowerCase().includes(needle))
}

/** The inspect page's address below `app.baseURL`; `theme` follows the panel. */
export const inspectURL = (baseURL: string, theme: string | undefined): string =>
  `${baseURL.replace(/\/+$/, "")}/_hamur/inspect${theme === "light" || theme === "dark" ? `?theme=${theme}` : ""}`

const baseURL = (): string => {
  const config = JSON.parse(document.getElementById(PANEL_CONFIG_ID)?.textContent ?? "{}") as Partial<PanelConfig>
  return config.baseURL ?? "/"
}

function virtualElement(row: VirtualRow): HTMLElement {
  const summary = element(
    "summary",
    { className: "flex items-center gap-2 h-9 px-4 cursor-pointer hover:bg-hover" },
    element("strong", { className: "font-mono text-sm font-medium text-fg" }, row.id),
    ...(row.file ? [element("span", { className: "ml-auto font-mono text-xs text-fg-3" }, row.file)] : []),
  )
  const details = element(
    "details",
    { className: "border-b border-line" },
    summary,
    element(
      "pre",
      { className: "m-0 mx-4 mb-2 px-3 py-2.5 rounded-lg bg-field font-mono text-xs text-fg-2 overflow-auto" },
      row.source,
    ),
  )
  details.dataset.id = row.id
  return details
}

export default defineDevtoolsApp({
  init(canvas) {
    const frame = element("iframe", {
      src: inspectURL(baseURL(), document.documentElement.dataset.theme),
      title: "Transform inspector",
    })
    frame.className = "block flex-1 min-h-0 w-full border-0"
    canvas.className = "flex flex-col flex-1 min-h-0"
    const note = element("p", { className: `m-0 px-4 py-1 ${UI.fail} empty:hidden` })
    note.dataset.error = ""
    const list = element("div")
    const filter = element("input", {
      type: "search",
      placeholder: "Filter virtual files",
      className: `${UI.field} w-56 mx-4 my-2`,
    })
    filter.setAttribute("aria-label", "Filter virtual files")
    const files = element("div", { className: "flex-1 min-h-0 overflow-auto" }, note, filter, list)
    const show = (name: "transforms" | "files"): void => {
      frame.hidden = name !== "transforms"
      files.hidden = name !== "files"
      for (const node of tabs.querySelectorAll("button")) {
        node.setAttribute("aria-pressed", String(node.dataset.view === name))
        node.className = pill(node.dataset.view === name)
      }
    }
    const button = (name: "transforms" | "files", label: string) => {
      const node = element("button", { type: "button" }, label)
      node.dataset.view = name
      node.addEventListener("click", () => show(name))
      return node
    }
    const tabs = element(
      "div",
      { className: UI.strip },
      button("transforms", "Transforms"),
      button("files", "Virtual files"),
    )
    canvas.append(tabs, frame, files)
    show("transforms")
    let rows: VirtualRow[] = []
    const paint = (): void => {
      const shown = filterVirtual(rows, filter.value)
      list.replaceChildren(
        ...(shown.length ? shown.map(virtualElement) : [element("p", { className: UI.notice }, "No virtual files")]),
      )
    }
    filter.addEventListener("input", paint)
    void fetch("api/virtual")
      .then(async (response) => {
        const found = (await response.json()) as VirtualRow[] & { error?: string }
        if (!response.ok) throw new Error(found.error ?? `api/virtual answered ${response.status}`)
        rows = found
        paint()
      })
      .catch((error: unknown) => {
        note.textContent = error instanceof Error ? error.message : String(error)
      })
  },
})
