import { defineDevtoolsApp } from "hamur/app"
import type { OverviewAnswer } from "../dev/overview.ts"
import { element, UI } from "../panel/ui.ts"

const VERSIONS: Array<[keyof OverviewAnswer["versions"], string]> = [
  ["hamur", "hamur"],
  ["adapter", "Adapter"],
  ["library", "Library"],
  ["bun", "Bun"],
]

const COUNTS: Array<[keyof OverviewAnswer["counts"], string]> = [
  ["pages", "Pages"],
  ["serverRoutes", "Server routes"],
  ["modules", "Modules"],
  ["appPlugins", "App plugins"],
  ["serverPlugins", "Server plugins"],
]

const TIMINGS = ["responseStart", "domContentLoadedEventEnd"] as const

const NONE = "–"

type Timing = Record<(typeof TIMINGS)[number], number>

/** Navigation Timing of the app page, read from the parent of the panel's frame; `undefined` when the panel is opened alone. */
function pageTiming(): Timing | undefined {
  if (window.parent === window) return undefined
  const entry = window.parent.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined
  if (!entry) return undefined
  return Object.fromEntries(TIMINGS.map((key) => [key, Math.round(entry[key])])) as Timing
}

function tile(key: string, label: string, value: string): HTMLElement {
  const number = element("span", { className: "text-xl font-semibold tracking-tight tabular-nums" }, value)
  number.dataset.count = key
  return element(
    "div",
    { className: "flex flex-col gap-0.5 px-3.5 py-3" },
    number,
    element("span", { className: "text-xs text-fg-3" }, label),
  )
}

function loadBar(timing: Timing | undefined): HTMLElement {
  const bar = element("div", { className: "flex gap-0.5" })
  if (!timing || timing.domContentLoadedEventEnd <= 0) return bar
  const first = Math.min(100, (timing.responseStart / timing.domContentLoadedEventEnd) * 100)
  const response = element("span", { className: "h-1.5 rounded-full bg-blue" })
  response.style.width = `${first}%`
  const rest = element("span", { className: "h-1.5 rounded-full bg-accent" })
  rest.style.width = `${100 - first}%`
  bar.append(response, rest)
  return bar
}

export default defineDevtoolsApp({
  async init(canvas) {
    canvas.className = "flex flex-1 min-h-0 overflow-auto"
    const response = await fetch("api/overview")
    const answer = (await response.json()) as OverviewAnswer & { error?: string }
    if (!response.ok) throw new Error(answer.error ?? `api/overview answered ${response.status}`)
    const timing = pageTiming()
    const timings = TIMINGS.map((key) => {
      const value = element("span", { className: "text-fg tabular-nums" }, timing ? `${timing[key]} ms` : NONE)
      value.dataset.timing = key
      return element("span", {}, `${key} `, value)
    })
    const versions = VERSIONS.map(([key, label]) => {
      const value = element("span", { className: "font-mono text-xs text-fg-2" }, answer.versions[key] ?? NONE)
      value.dataset.version = key
      return element(
        "div",
        { className: UI.row },
        element("span", { className: UI.rowKey }, label),
        element("span", { className: UI.rowValue }, value),
      )
    })
    canvas.append(
      element(
        "div",
        { className: "flex-1 min-w-0 flex flex-col gap-3.5 px-4 py-3.5" },
        element(
          "div",
          { className: "grid grid-cols-4 rounded-lg bg-field" },
          ...COUNTS.map(([key, label]) => tile(key, label, String(answer.counts[key] ?? NONE))),
        ),
        element(
          "section",
          { className: "flex flex-col gap-2.5" },
          element("h2", { className: "m-0 text-xs font-medium text-fg-2" }, "Last document load"),
          loadBar(timing),
          element("div", { className: "flex flex-wrap gap-4 text-xs text-fg-3" }, ...timings),
        ),
      ),
      element(
        "aside",
        { className: "w-72 flex-none flex flex-col gap-1 px-4 py-3.5 border-l border-line" },
        element("h2", { className: `m-0 ${UI.label}` }, "Versions"),
        ...versions,
      ),
    )
  },
})
