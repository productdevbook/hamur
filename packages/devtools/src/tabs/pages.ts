import { defineDevtoolsApp } from "hamur/app"
import type { DevRouteMatch, DevRouteTable } from "hamur/kit"
import { element, UI } from "../panel/ui.ts"
import { sourceLink } from "../source-link.ts"
import { declaredInput, startText } from "./reads-model.ts"

type Page = DevRouteTable["pages"][number]

const NONE = "–"
const POLL_MS = 500
const COLUMNS: Array<[string, string, string]> = [
  ["name", "Name", "text-sm font-medium text-fg"],
  ["path", "Pattern", "font-mono text-xs text-fg-2 whitespace-nowrap"],
  ["file", "File", "font-mono text-xs text-fg-4"],
  ["layout", "Layout", "text-xs text-fg-3"],
  ["middleware", "Middleware", "text-xs text-fg-3"],
  ["loader", "Loader", "font-mono text-xs text-fg-4"],
  ["reads", "Reads", "font-mono text-xs text-fg-3"],
  ["rules", "Route rules", "font-mono text-xs text-fg-3"],
  ["copies", "i18n copies", "font-mono text-xs text-fg-3"],
]

const rulesOf = (page: Page): string => (Object.keys(page.rules).length ? JSON.stringify(page.rules) : NONE)

function readsOf(page: Page): Node | string {
  if (!page.reads?.length) return NONE
  return element(
    "div",
    { className: "flex flex-col gap-0.5" },
    ...page.reads.map((read) => {
      const line = element(
        "span",
        {},
        `${read.name}: ${read.handler}(${declaredInput(read.input)})${read.lazy ? ", lazy" : ""} · ${startText(read)}`,
      )
      line.dataset.read = read.name
      return line
    }),
  )
}

function chainView(match: DevRouteMatch | null | undefined, data: Record<string, unknown> | undefined): HTMLElement {
  const box = element("div", { className: "flex flex-col gap-1" })
  if (!match) {
    box.append(element("p", { className: "m-0 text-sm text-fg-3" }, "No page matches"))
    return box
  }
  const list = element("ol", { className: "m-0 p-0 list-none flex flex-col gap-1" })
  for (const route of match.chain) {
    const item = element(
      "li",
      { className: UI.row },
      element("span", { className: `${UI.rowKey} truncate` }, route.name),
      element("span", { className: `${UI.rowValue} font-mono text-xs` }, route.path),
    )
    item.dataset.route = route.name
    const value = data?.[route.name]
    if (value !== undefined) {
      item.className = "flex flex-col gap-1 text-sm"
      item.append(
        element(
          "pre",
          { className: "m-0 px-3 py-2.5 rounded-lg bg-field font-mono text-xs text-fg-2 whitespace-pre-wrap" },
          JSON.stringify(value, null, 2),
        ),
      )
    }
    list.append(item)
  }
  const params = element(
    "p",
    { className: "m-0 font-mono text-xs text-fg-3" },
    Object.keys(match.params).length
      ? Object.entries(match.params)
          .map(([name, value]) => `${name}: ${JSON.stringify(value)}`)
          .join(", ")
      : "no params",
  )
  params.dataset.params = ""
  box.append(list, params)
  return box
}

export default defineDevtoolsApp({
  async init(canvas, ctx) {
    canvas.className = "flex flex-1 min-h-0"
    const hook = ctx.page
    const response = await fetch("api/routes")
    const table = (await response.json()) as DevRouteTable & { error?: string }
    if (!response.ok) throw new Error(table.error ?? `api/routes answered ${response.status}`)

    const input = element("input", {
      type: "text",
      name: "path",
      placeholder: "/blog/a/b",
      className: `${UI.field} w-64 font-mono`,
    })
    input.setAttribute("aria-label", "Path to match")
    const form = element(
      "form",
      { className: UI.strip },
      input,
      element("button", { type: "submit", className: UI.button }, "Match"),
      element("span", { className: "flex-1" }),
      element("span", { className: "text-xs text-fg-4 tabular-nums" }, `${table.pages.length} pages`),
    )
    const result = element("div")
    result.dataset.result = ""

    const status = element("p", { className: "m-0 text-xs text-fg-3" })
    status.dataset.status = ""
    const current = element("div")
    current.dataset.current = ""

    const rows = new Map<string, HTMLTableRowElement>()
    const body = element("tbody")
    for (const page of table.pages) {
      const values: Record<string, string | Node> = {
        name: page.name,
        path: page.path,
        file: sourceLink(page.file),
        layout: page.layout ?? NONE,
        middleware: page.middleware.length ? page.middleware.join(", ") : NONE,
        loader: page.loader ? sourceLink(page.loader) : NONE,
        reads: readsOf(page),
        rules: rulesOf(page),
        copies: page.copies?.length ? page.copies.map((copy) => `${copy.locale} ${copy.path}`).join(", ") : NONE,
      }
      const row = element("tr", { className: `${UI.tr} cursor-pointer` })
      row.dataset.name = page.name
      for (const [key, , look] of COLUMNS) {
        const td = element("td", { className: `${UI.td} ${look}` }, values[key]!)
        td.dataset.col = key
        row.append(td)
      }
      row.addEventListener("click", () => {
        if (!/[:*]/.test(page.path) && hook) void hook.router.navigate(page.path)
        else input.value = page.path
      })
      rows.set(page.name, row)
      body.append(row)
    }
    const grid = element(
      "table",
      { className: "w-full border-collapse" },
      element(
        "thead",
        { className: "sticky top-0 bg-panel" },
        element("tr", {}, ...COLUMNS.map(([, title]) => element("th", { className: UI.th }, title))),
      ),
      body,
    )

    form.addEventListener("submit", async (event) => {
      event.preventDefault()
      result.replaceChildren(
        element("h2", { className: `m-0 ${UI.label}` }, "Match"),
        chainView(await ctx.rpc<DevRouteMatch | null>("devtools:match", { path: input.value }), undefined),
      )
    })

    let shown = ""
    const refresh = async () => {
      if (!hook) {
        status.textContent = "Open the panel from the app's toolbar to see its current route."
        return
      }
      const route = hook.router.current()
      status.textContent = `Current page ${route.path}${hook.router.pending() ? " (navigation pending)" : ""}`
      if (route.path === shown) return
      shown = route.path
      const match = await ctx.rpc<DevRouteMatch | null>("devtools:match", { path: route.path })
      const names = new Set(match?.chain.map((record) => record.name))
      for (const [name, row] of rows) {
        const on = names.has(name)
        row.classList.toggle("bg-active", on)
        row.toggleAttribute("data-current", on)
      }
      current.replaceChildren(
        chainView(match, Object.fromEntries(route.matches.map((matched) => [matched.name, matched.data]))),
      )
    }
    await refresh()
    const timer = setInterval(() => void refresh().catch(() => undefined), POLL_MS)

    canvas.append(
      element(
        "div",
        { className: "flex-1 min-w-0 flex flex-col" },
        form,
        element("div", { className: "flex-1 min-h-0 overflow-auto px-1.5 pb-2" }, grid),
      ),
      element(
        "aside",
        { className: "w-80 flex-none flex flex-col gap-5 p-4 border-l border-line overflow-auto" },
        element(
          "div",
          { className: "flex flex-col gap-1" },
          element("h2", { className: `m-0 ${UI.label}` }, "Current page"),
          status,
          current,
        ),
        result,
      ),
    )
    return () => clearInterval(timer)
  },
})
