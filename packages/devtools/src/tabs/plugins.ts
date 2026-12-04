import { defineDevtoolsApp, type DevtoolsPage } from "hamur/app"
import type { PluginsAnswer } from "../dev/modules.ts"
import { element, UI } from "../panel/ui.ts"
import { pluginRows, type PluginRow } from "./plugins-model.ts"
import { formatMs, type MarkLike } from "./timeline-model.ts"

const POLL_MS = 1000

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

function rowElement(row: PluginRow, slowest: number): HTMLTableRowElement {
  const time = element("td", { className: `${UI.td} w-40 font-mono text-xs text-fg-2` })
  if (row.ms !== null) {
    const bar = element("i", { className: "block h-1 mt-1 rounded-full bg-accent" })
    bar.style.width = `${Math.max(2, (row.ms / slowest) * 100)}%`
    time.append(element("span", { className: "tabular-nums" }, formatMs(row.ms)), bar)
  } else time.append("–")
  const tr = element(
    "tr",
    { className: UI.tr },
    element("td", { className: `${UI.td} font-mono text-sm font-medium text-fg` }, row.name),
    element("td", { className: `${UI.td} text-xs text-fg-3` }, row.kind === "app" ? `app (${row.mode})` : "server"),
    element("td", { className: `${UI.td} font-mono text-xs text-fg-4 break-all` }, row.file),
    element("td", { className: `${UI.td} font-mono text-xs text-fg-3 tabular-nums` }, String(row.order)),
    time,
  )
  tr.dataset.kind = row.kind
  tr.dataset.name = row.name
  if (row.ms !== null) tr.dataset.ms = String(row.ms)
  return tr
}

export default defineDevtoolsApp({
  init(canvas, ctx) {
    const page: DevtoolsPage | undefined = ctx.page
    if (!page) {
      canvas.append(element("p", { className: UI.notice }, "Open this tab from the app page"))
      return
    }
    canvas.className = "flex flex-col flex-1 min-h-0"
    let answer: PluginsAnswer | undefined
    let last = ""
    const note = element("p", { className: `m-0 px-4 py-1 ${UI.fail} empty:hidden` })
    note.dataset.error = ""
    const body = element("div", { className: "flex-1 min-h-0 overflow-auto px-1.5 pb-2" })
    canvas.append(note, body)

    async function load(): Promise<void> {
      try {
        const response = await fetch("api/plugins")
        const found = (await response.json()) as PluginsAnswer & { error?: string }
        if (!response.ok) throw new Error(found.error ?? `api/plugins answered ${response.status}`)
        answer = found
        note.textContent = ""
      } catch (error) {
        note.textContent = messageOf(error)
      }
    }

    function paint(): void {
      if (!answer) return
      const rows = pluginRows(answer, page!.marks() as unknown as MarkLike[])
      const snapshot = JSON.stringify(rows)
      if (snapshot === last) return
      last = snapshot
      if (!rows.length) return void body.replaceChildren(element("p", { className: UI.notice }, "No plugins"))
      const slowest = Math.max(1, ...rows.map((row) => row.ms ?? 0))
      const head = element(
        "thead",
        { className: "sticky top-0 bg-panel" },
        element(
          "tr",
          {},
          ...["Name", "Kind", "File", "Order", "Setup"].map((title) => element("th", { className: UI.th }, title)),
        ),
      )
      body.replaceChildren(
        element(
          "table",
          { className: "w-full border-collapse" },
          head,
          element("tbody", {}, ...rows.map((row) => rowElement(row, slowest))),
        ),
      )
    }

    void load().then(paint)
    const stop = page.on("mark", paint)
    const timer = setInterval(paint, POLL_MS)
    return () => {
      stop()
      clearInterval(timer)
    }
  },
})
