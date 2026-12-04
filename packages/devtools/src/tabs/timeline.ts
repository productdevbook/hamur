import { defineDevtoolsApp, type DevtoolsPage } from "hamur/app"
import type { DevHook } from "hamur/kit"
import type { SpanRow } from "../dev/timeline.ts"
import { element, pill, UI } from "../panel/ui.ts"
import {
  clientEvents,
  formatMs,
  hookRows,
  tickStep,
  timelineRows,
  type MarkLike,
  type ResourceLike,
  type TimelineRow,
} from "./timeline-model.ts"

const POLL_MS = 1000
const MAX_SPAN_ATTEMPTS = 6

type View = "timeline" | "hooks"

const BAR_COLORS: Record<string, string> = {
  server: "bg-fg-3",
  fetch: "bg-accent opacity-55",
  chunk: "bg-accent opacity-55",
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  const body = (await response.json()) as T & { error?: string }
  if (!response.ok) throw new Error(body.error ?? `${url} answered ${response.status}`)
  return body
}

function ruler(total: number): HTMLElement {
  const step = tickStep(total)
  const bar = element("div", { className: "relative h-5 ml-48 mr-18 border-b border-line" })
  for (let at = 0; at <= total; at += step) {
    const tick = element(
      "span",
      { className: "absolute top-0.5 pl-0.5 border-l border-line font-mono text-2xs text-fg-3" },
      formatMs(at),
    )
    tick.style.left = `${(at / total) * 100}%`
    bar.append(tick)
  }
  return bar
}

function rowElement(
  row: TimelineRow,
  t0: number,
  total: number,
  selected: boolean,
  select: (id: string) => void,
): HTMLElement {
  const button = element("button", {
    type: "button",
    className: `grid grid-cols-[12rem_minmax(0,1fr)_4.5rem] items-center w-full h-7 p-0 border-0 border-b border-line text-left text-fg cursor-pointer hover:bg-hover ${selected ? "bg-accent-soft" : "bg-transparent"}`,
  })
  button.dataset.row = ""
  button.dataset.id = row.id
  button.dataset.kind = row.kind
  button.dataset.depth = String(row.depth)
  button.dataset.label = row.label
  button.setAttribute("aria-current", String(selected))
  const label = element(
    "span",
    { className: "truncate font-mono text-xs" },
    element("em", { className: "mr-1.5 not-italic text-fg-3" }, row.kind),
    row.label,
  )
  label.style.paddingLeft = `${row.depth * 1}rem`
  const track = element("span", { className: "relative h-3.5" })
  const bar = element("i", { className: `absolute inset-y-0.5 rounded-sm ${BAR_COLORS[row.kind] ?? "bg-accent"}` })
  bar.style.left = `${((row.start - t0) / total) * 100}%`
  bar.style.width = `max(2px, ${((row.end - row.start) / total) * 100}%)`
  track.append(bar)
  button.append(
    label,
    track,
    element("span", { className: "pr-1.5 text-right font-mono text-2xs text-fg-3" }, formatMs(row.end - row.start)),
  )
  button.addEventListener("click", () => select(row.id))
  return button
}

function detailPane(row: TimelineRow | undefined, t0: number): HTMLElement {
  const pane = element("aside", { className: "w-64 flex-none p-4 border-l border-line overflow-auto" })
  if (!row) {
    pane.append(element("p", { className: UI.hint }, "Select an event"))
    return pane
  }
  const list = element("dl", { className: "m-0" })
  const add = (term: string, value: string) =>
    list.append(
      element("dt", { className: "mt-2 text-xs text-fg-3" }, term),
      element("dd", { className: "m-0 font-mono text-xs text-fg break-all" }, value),
    )
  add("Kind", row.kind)
  add("Start", `+${formatMs(row.start - t0)}`)
  add("Duration", formatMs(row.end - row.start))
  for (const [key, value] of Object.entries(row.detail)) if (value !== "") add(key, value)
  pane.append(element("h2", { className: "m-0 mb-1 font-mono text-sm font-medium text-fg break-all" }, row.label), list)
  return pane
}

function hooksView(rows: ReturnType<typeof hookRows>): HTMLElement {
  if (!rows.length) return element("p", { className: UI.notice }, "No hook has been called yet")
  const body = element("tbody")
  for (const row of rows) {
    const tr = element(
      "tr",
      { className: UI.tr },
      element("td", { className: `${UI.td} font-mono text-sm text-fg` }, row.hook),
      element("td", { className: `${UI.td} text-xs text-fg-3` }, row.kind),
      element("td", { className: `${UI.td} font-mono text-xs text-fg-2 tabular-nums` }, String(row.calls)),
      element("td", { className: `${UI.td} font-mono text-xs text-fg-2 tabular-nums` }, formatMs(row.totalMs)),
    )
    tr.dataset.hook = row.hook
    tr.dataset.kind = row.kind
    body.append(tr)
  }
  return element(
    "table",
    { className: "w-full border-collapse" },
    element(
      "thead",
      { className: "sticky top-0 bg-panel" },
      element("tr", {}, ...["Hook", "Kind", "Calls", "Total"].map((head) => element("th", { className: UI.th }, head))),
    ),
    body,
  )
}

export default defineDevtoolsApp({
  init(canvas, ctx) {
    const page: DevtoolsPage | undefined = ctx.page
    if (!page) {
      canvas.append(element("p", { className: UI.notice }, "Open this tab from the app page"))
      return
    }
    canvas.className = "flex flex-col flex-1 min-h-0"
    const parent = window.parent
    let view: View = "timeline"
    let selected: string | undefined
    let since = 0
    let runnerHooks: DevHook[] = []
    let problem = ""
    let last = ""
    const spans = new Map<string, SpanRow[]>()
    const attempts = new Map<string, number>()
    const asking = new Set<string>()

    const bar = element("div", { className: UI.strip })
    const tabs = (["timeline", "hooks"] as const).map((name) => {
      const button = element(
        "button",
        { type: "button", className: pill(name === view) },
        name === "timeline" ? "Timeline" : "Hooks",
      )
      button.dataset.view = name
      button.addEventListener("click", () => {
        view = name
        last = ""
        void refresh()
      })
      return button
    })
    const clear = element("button", { type: "button", className: UI.button }, "Clear")
    clear.dataset.clear = ""
    clear.addEventListener("click", () => {
      since = Date.now()
      last = ""
      void refresh()
    })
    bar.append(...tabs, element("span", { className: "flex-1" }), clear)
    const body = element("div", { className: "flex-1 min-h-0 overflow-auto" })
    const note = element("p", { className: `m-0 px-4 py-1 ${UI.fail} empty:hidden` })
    note.dataset.error = ""
    canvas.append(bar, note, body)

    const loadSpans = (trace: string): void => {
      const tried = attempts.get(trace) ?? 0
      if (asking.has(trace) || tried >= MAX_SPAN_ATTEMPTS || (spans.get(trace)?.length ?? 0) > 0) return
      asking.add(trace)
      attempts.set(trace, tried + 1)
      getJson<SpanRow[]>(`api/spans?trace=${trace}`)
        .then(
          (rows) => {
            spans.set(trace, rows)
            if (rows.length) last = ""
          },
          (error: unknown) => void (problem = messageOf(error)),
        )
        .finally(() => asking.delete(trace))
    }

    async function refresh(): Promise<void> {
      const marks = page!.marks() as unknown as MarkLike[]
      if (view === "hooks") {
        try {
          runnerHooks = await getJson<DevHook[]>("api/hooks")
          problem = ""
        } catch (error) {
          problem = messageOf(error)
        }
        const rows = hookRows(runnerHooks, marks)
        const snapshot = JSON.stringify(["hooks", problem, rows])
        paint(snapshot, () => hooksView(rows))
        return
      }
      const resources = parent.performance.getEntriesByType("resource") as unknown as ResourceLike[]
      const events = clientEvents(marks, resources, parent.performance.timeOrigin).filter((event) => event.end >= since)
      for (const event of events) if (event.trace) loadSpans(event.trace)
      const rows = timelineRows(events, spans)
      const snapshot = JSON.stringify(["timeline", selected, problem, rows.map((row) => [row.id, row.start, row.end])])
      paint(snapshot, () => {
        if (!rows.length)
          return element(
            "p",
            { className: UI.notice },
            "No events yet. Navigate in the app; marks are written while devServer.timing is on.",
          )
        const t0 = Math.min(...rows.map((row) => row.start))
        const total = Math.max(1, Math.max(...rows.map((row) => row.end)) - t0)
        const chosen = rows.find((row) => row.id === selected)
        const list = element(
          "div",
          { className: "flex-1 min-w-0" },
          ruler(total),
          ...rows.map((row) =>
            rowElement(row, t0, total, row.id === selected, (id) => ((selected = id), (last = ""), void refresh())),
          ),
        )
        return element("div", { className: "flex items-start" }, list, detailPane(chosen, t0))
      })
    }

    function paint(snapshot: string, make: () => HTMLElement): void {
      for (const button of tabs) {
        button.setAttribute("aria-pressed", String(button.dataset.view === view))
        button.className = pill(button.dataset.view === view)
      }
      note.textContent = problem
      if (snapshot === last) return
      last = snapshot
      body.replaceChildren(make())
    }

    void refresh()
    const stop = page.on("mark", () => void refresh())
    const timer = setInterval(() => void refresh(), POLL_MS)
    return () => {
      stop()
      clearInterval(timer)
    }
  },
})
