import { defineDevtoolsApp } from "hamur/app"
import type { AnalyzeAnswer, AnalyzeListRow } from "../dev/analyze.ts"
import { element, UI } from "../panel/ui.ts"
import { formatBytes } from "./assets.ts"
import { compareRuns, formatDelta, namedChunks, trend, type Delta, type Size } from "./analyze-model.ts"

const NUMBER = "font-mono text-xs text-right whitespace-nowrap tabular-nums"
const TREND: Record<string, string> = { up: "text-red", down: "text-green", same: "text-fg-3" }

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const body = (await response.json().catch(() => ({}))) as T & { error?: string }
  if (!response.ok) throw new Error(body.error ?? `${url} answered ${response.status}`)
  return body
}

const runLabel = (row: AnalyzeListRow): string =>
  `${row.id} · ${formatBytes(row.bytes)} raw, ${formatBytes(row.gzip)} gzip`

function deltaCell(bytes: number): HTMLElement {
  return element("td", { className: `${UI.td} ${NUMBER} ${TREND[trend(bytes)] ?? "text-fg-3"}` }, formatDelta(bytes))
}

function sizeTable(
  head: string,
  rows: Array<{ name: string } & Size>,
  deltas: Map<string, Delta> | undefined,
): HTMLElement {
  const columns = ["", "Raw", "Gzip", ...(deltas ? ["Raw change", "Gzip change"] : [])]
  const header = element(
    "tr",
    {},
    element("th", { className: UI.th }, head),
    ...columns.slice(1).map((column) => element("th", { className: UI.th.replace("text-left", "text-right") }, column)),
  )
  const body = rows.map(({ name, bytes, gzip }) => {
    const change = deltas?.get(name)
    return element(
      "tr",
      { className: UI.tr },
      element("td", { className: `${UI.td} font-mono text-sm font-medium text-fg break-all` }, name),
      element("td", { className: `${UI.td} ${NUMBER} text-fg-2` }, formatBytes(bytes)),
      element("td", { className: `${UI.td} ${NUMBER} text-fg-2` }, formatBytes(gzip)),
      ...(change ? [deltaCell(change.bytes), deltaCell(change.gzip)] : []),
    )
  })
  return element(
    "table",
    { className: "w-full border-collapse" },
    element("thead", {}, header),
    element("tbody", {}, ...body),
  )
}

/** A row a compared run no longer has still shows, at its old size under "removed". */
function removed(deltas: Map<string, Delta>, present: Set<string>): Delta[] {
  return [...deltas.values()].filter((row) => !present.has(row.name))
}

export default defineDevtoolsApp({
  async init(canvas) {
    canvas.className = "flex flex-col flex-1 min-h-0"
    const run = element("button", { type: "button", className: UI.primary }, "Run analysis")
    const status = element("output", { className: `${UI.hint} empty:hidden` })
    const current = element("select", { name: "run", className: `${UI.field} w-72 font-mono` })
    current.setAttribute("aria-label", "Run")
    const other = element("select", { name: "compare", className: `${UI.field} w-72 font-mono` })
    other.setAttribute("aria-label", "Compare with")
    const field = (label: string, select: HTMLSelectElement) =>
      element("label", { className: "flex items-center gap-1.5 text-xs text-fg-3" }, label, select)
    const bar = element(
      "div",
      { className: UI.strip },
      run,
      field("Run", current),
      field("Compare with", other),
      status,
    )
    const note = element("p", { className: `m-0 px-4 py-1 ${UI.fail} empty:hidden` })
    note.dataset.error = ""
    const result = element("div", { className: "flex-1 min-h-0 overflow-auto flex flex-col gap-3.5 p-4" })
    canvas.append(bar, note, result)

    let rows: AnalyzeListRow[] = []
    const loaded = new Map<string, AnalyzeAnswer>()
    const fetchRun = async (id: string): Promise<AnalyzeAnswer> => {
      const found = loaded.get(id) ?? (await request<AnalyzeAnswer>(`api/analyze/${encodeURIComponent(id)}`))
      loaded.set(id, found)
      return found
    }

    function fillPickers(): void {
      const shown = current.value
      const compared = other.value
      current.replaceChildren(...rows.map((row) => element("option", { value: row.id, textContent: runLabel(row) })))
      other.replaceChildren(
        element("option", { value: "", textContent: "Nothing" }),
        ...rows.map((row) => element("option", { value: row.id, textContent: runLabel(row) })),
      )
      current.value = rows.some((row) => row.id === shown) ? shown : (rows[0]?.id ?? "")
      other.value = rows.some((row) => row.id === compared) ? compared : ""
    }

    async function paint(): Promise<void> {
      note.textContent = ""
      if (!current.value) {
        result.replaceChildren(
          element(
            "p",
            { className: UI.hint },
            "No saved runs. Run an analysis to build the client bundle and save its sizes.",
          ),
        )
        return
      }
      const id = current.value
      const baseId = other.value && other.value !== id ? other.value : undefined
      try {
        const [shown, base] = await Promise.all([fetchRun(id), baseId ? fetchRun(baseId) : undefined])
        if (current.value !== id) return
        const comparison = base ? compareRuns(base, shown) : undefined
        const chunkDeltas = comparison && new Map(comparison.chunks.map((row) => [row.name, row]))
        const routeDeltas = comparison && new Map(comparison.routes.map((row) => [row.name, row]))
        const chunks = [...namedChunks(shown.client.chunks)]
          .map(([name, size]) => ({ name, ...size }))
          .sort((a, b) => b.bytes - a.bytes)
        const routes = shown.routes
          .map((route) => ({ name: route.path, bytes: route.bytes, gzip: route.gzip }))
          .sort((a, b) => b.bytes - a.bytes)
        const map = element("div", {})
        map.dataset.treemap = ""
        map.innerHTML = shown.treemap
        const gone = (deltas: Map<string, Delta> | undefined, names: string[]): Delta[] =>
          deltas ? removed(deltas, new Set(names)) : []
        const goneChunks = gone(
          chunkDeltas,
          chunks.map((chunk) => chunk.name),
        )
        const goneRoutes = gone(
          routeDeltas,
          routes.map((route) => route.name),
        )
        const summary = comparison
          ? ` · ${formatDelta(comparison.bytes)} raw, ${formatDelta(comparison.gzip)} gzip against ${baseId}`
          : ""
        result.replaceChildren(
          element(
            "p",
            { className: "m-0 text-sm text-fg-2" },
            `${shown.client.chunks.length} chunks, ${formatBytes(shown.client.bytes)} raw, ${formatBytes(shown.client.gzip)} gzip${summary}`,
          ),
          map,
          element("h2", { className: "m-0 text-xs font-medium text-fg-2" }, "JS per route (first load)"),
          sizeTable("Route", routes, routeDeltas),
          ...(goneRoutes.length
            ? [
                element(
                  "p",
                  { className: UI.hint },
                  `Not in this run: ${goneRoutes.map((row) => `${row.name} (${formatDelta(row.bytes)} raw)`).join(", ")}`,
                ),
              ]
            : []),
          element("h2", { className: "m-0 text-xs font-medium text-fg-2" }, "Chunks"),
          sizeTable("Chunk", chunks, chunkDeltas),
          ...(goneChunks.length
            ? [
                element(
                  "p",
                  { className: UI.hint },
                  `Not in this run: ${goneChunks.map((row) => `${row.name} (${formatDelta(row.bytes)} raw)`).join(", ")}`,
                ),
              ]
            : []),
        )
      } catch (error) {
        note.textContent = messageOf(error)
      }
    }

    async function refresh(): Promise<void> {
      rows = await request<AnalyzeListRow[]>("api/analyze")
      fillPickers()
      await paint()
    }

    current.addEventListener("change", () => void paint())
    other.addEventListener("change", () => void paint())
    run.addEventListener("click", () => {
      run.disabled = true
      status.textContent = "Building…"
      note.textContent = ""
      void request<AnalyzeAnswer>("api/analyze", { method: "POST" })
        .then(async (answer) => {
          loaded.set(answer.id, answer)
          rows = await request<AnalyzeListRow[]>("api/analyze")
          fillPickers()
          current.value = answer.id
          status.textContent = `Saved ${answer.id}`
          await paint()
        })
        .catch((error: unknown) => {
          status.textContent = ""
          note.textContent = messageOf(error)
        })
        .finally(() => {
          run.disabled = false
        })
    })

    await refresh().catch((error: unknown) => {
      note.textContent = messageOf(error)
    })
  },
})
