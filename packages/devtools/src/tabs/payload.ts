import { defineDevtoolsApp, type DevtoolsCurrentRoute, type DevtoolsPage, type DevtoolsPayload } from "hamur/app"
import type { DevRouteTable } from "hamur/kit"
import { element, UI } from "../panel/ui.ts"
import { declaredInput, declaredReads, startText } from "./reads-model.ts"

const POLL_MS = 500
const NONE = "–"

/** A value as the tab shows it: JSON, or its string form when JSON cannot write it. */
export function shown(value: unknown, indent?: number): string {
  if (value === undefined) return "undefined"
  try {
    return JSON.stringify(value, null, indent) ?? String(value)
  } catch {
    return String(value)
  }
}

/** The text typed for a `useState` value, read as JSON; a parse error names the key. */
export function parseStateValue(key: string, text: string): unknown {
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new Error(
      `The value of ${JSON.stringify(key)} must be JSON: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

const errorText = (error: unknown): string =>
  typeof error === "object" && error !== null && typeof (error as { message?: unknown }).message === "string"
    ? (error as { message: string }).message
    : shown(error)

function section(name: string, title: string, count: number, ...children: Node[]): HTMLElement {
  const box = element(
    "section",
    {},
    element(
      "h2",
      { className: `m-0 ${UI.groupHead}` },
      element("span", { className: "font-medium text-fg-2" }, title),
      element("span", { className: "text-fg-4" }, String(count)),
    ),
    ...children,
  )
  box.dataset.section = name
  return box
}

function table(heads: string[], rows: HTMLTableRowElement[]): HTMLTableElement {
  return element(
    "table",
    { className: "w-full border-collapse" },
    element("thead", {}, element("tr", {}, ...heads.map((head) => element("th", { className: UI.th }, head)))),
    element("tbody", {}, ...rows),
  )
}

function cell(key: string, look: string, ...children: (Node | string)[]): HTMLTableCellElement {
  const td = element("td", { className: `${UI.td} ${look}` }, ...children)
  td.dataset.col = key
  return td
}

const KEY = "font-mono text-sm font-medium text-fg"
const VALUE = "font-mono text-xs text-fg-2"

function loaderSection(matches: DevtoolsCurrentRoute["matches"]): HTMLElement {
  const list = element(
    "ol",
    { className: "m-0 p-0 list-none" },
    ...matches.map((match) => {
      const item = element(
        "li",
        { className: "flex flex-col gap-1 px-4 py-1.5" },
        element("span", { className: "font-mono text-xs text-fg-3" }, `${match.name}  ${match.path}`),
        element(
          "pre",
          { className: "m-0 px-3 py-2.5 rounded-lg bg-field font-mono text-xs text-fg-2 whitespace-pre-wrap" },
          match.data === undefined ? "no loader data" : shown(match.data, 2),
        ),
      )
      item.dataset.route = match.name
      return item
    }),
  )
  return section(
    "data",
    "Loader data",
    matches.length,
    matches.length ? list : element("p", { className: UI.notice }, "No route matches"),
  )
}

function readsSection(reads: DevtoolsPayload["reads"], pages: DevRouteTable["pages"], current: string): HTMLElement {
  const rows = declaredReads(reads, pages, current).map(({ read, declared }) => {
    const input = read.input === undefined ? declaredInput(declared?.input) : shown(read.input)
    const row = element(
      "tr",
      { className: UI.tr },
      cell("name", KEY, read.name),
      cell("level", "text-xs text-fg-3", read.level),
      cell("handler", VALUE, declared?.handler ?? NONE),
      cell("input", `${VALUE} break-words`, input || NONE),
      cell("start", "text-xs text-fg-3", declared ? startText(declared) : NONE),
      cell("cache", "text-xs text-fg-3", read.cache),
      cell("time", "text-xs text-fg-3 tabular-nums", read.ms === undefined ? NONE : `${read.ms.toFixed(1)} ms`),
      cell("value", `${VALUE} break-words`, "data" in read ? shown(read.data) : NONE),
    )
    row.dataset.read = `${read.level}.${read.name}`
    return row
  })
  return section(
    "reads",
    "Reads",
    rows.length,
    rows.length
      ? table(["Name", "Declared by", "Handler", "Input", "Start", "Cache", "Time", "Value"], rows)
      : element("p", { className: UI.notice }, "No reads"),
  )
}

function stateSection(hook: DevtoolsPage, state: Record<string, unknown>): HTMLElement {
  const rows = Object.entries(state).map(([key, value]) => {
    const input = element("input", {
      type: "text",
      name: "value",
      value: shown(value),
      className: `${UI.field} flex-1 font-mono`,
    })
    input.setAttribute("aria-label", `Value of ${key}`)
    const problem = element("output", { className: `${UI.fail} empty:hidden` })
    problem.dataset.error = ""
    const form = element(
      "form",
      { className: "flex items-center gap-1.5" },
      input,
      element("button", { type: "submit", className: UI.button }, "Set"),
      problem,
    )
    form.addEventListener("submit", (event) => {
      event.preventDefault()
      try {
        hook.setState(key, parseStateValue(key, input.value))
        problem.textContent = ""
        input.blur()
      } catch (error) {
        problem.textContent = error instanceof Error ? error.message : String(error)
      }
    })
    const row = element("tr", { className: UI.tr }, cell("key", KEY, key), cell("value", "", form))
    row.dataset.state = key
    return row
  })
  return section(
    "state",
    "useState",
    rows.length,
    rows.length ? table(["Key", "Value"], rows) : element("p", { className: UI.notice }, "No useState keys"),
  )
}

function asyncSection(
  hook: DevtoolsPage,
  entries: DevtoolsPayload["asyncData"],
  failed: Map<string, string>,
  repaint: () => void,
): HTMLElement {
  const rows = entries.map(({ key, status, error }) => {
    const button = element("button", { type: "button", className: UI.button }, "Refresh")
    button.dataset.refresh = ""
    button.addEventListener("click", () => {
      button.disabled = true
      failed.delete(key)
      hook.refresh(key).then(
        () => repaint(),
        (reason: unknown) => {
          failed.set(key, errorText(reason))
          repaint()
        },
      )
    })
    const row = element(
      "tr",
      { className: UI.tr },
      cell("key", KEY, key),
      cell("status", "text-xs text-fg-3", status),
      cell("error", `${VALUE} break-words`, error === undefined ? (failed.get(key) ?? NONE) : errorText(error)),
      cell("refresh", "text-right", button),
    )
    row.dataset.async = key
    return row
  })
  return section(
    "async",
    "Async data",
    rows.length,
    rows.length
      ? table(["Key", "Status", "Error", ""], rows)
      : element("p", { className: UI.notice }, "No async-data entries"),
  )
}

export default defineDevtoolsApp({
  async init(canvas, ctx) {
    const hook = ctx.page
    if (!hook) {
      const config = JSON.parse(document.getElementById("hamur-devtools-config")!.textContent!) as {
        shortcut: string | false
      }
      canvas.append(
        element(
          "p",
          { className: UI.notice },
          `Open this tab from the app page${config.shortcut === false ? "" : ` (${config.shortcut})`}`,
        ),
      )
      return
    }
    canvas.className = "flex flex-col flex-1 min-h-0"
    const bytes = element("span", { className: "text-xs text-fg-3 tabular-nums" })
    bytes.dataset.bytes = ""
    const data = element("div", { className: "flex-1 min-w-0 pb-2" })
    const state = element("div")
    const entries = element("div")
    canvas.append(
      element("div", { className: UI.strip }, bytes),
      element(
        "div",
        { className: "flex-1 min-h-0 flex overflow-auto" },
        data,
        element("aside", { className: "w-96 flex-none border-l border-line pb-2" }, state, entries),
      ),
    )
    const response = await fetch("api/routes")
    const { pages = [] } = (response.ok ? await response.json() : {}) as Partial<DevRouteTable>
    const failed = new Map<string, string>()
    let last = ""
    const paint = (force = false) => {
      const payload = hook.payload()
      const route = hook.router.current()
      const snapshot = shown({ payload, matches: route.matches, failed: [...failed] })
      if (!force && snapshot === last) return
      const editing = document.activeElement instanceof HTMLInputElement && state.contains(document.activeElement)
      last = editing ? "" : snapshot
      bytes.textContent = `${payload.bytes} bytes`
      data.replaceChildren(readsSection(payload.reads, pages, route.name), loaderSection(route.matches))
      if (!editing) state.replaceChildren(stateSection(hook, payload.state))
      entries.replaceChildren(asyncSection(hook, payload.asyncData, failed, () => paint(true)))
    }
    paint()
    const timer = setInterval(() => paint(), POLL_MS)
    return () => clearInterval(timer)
  },
})
