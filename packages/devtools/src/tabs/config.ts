import { defineDevtoolsApp, type DevtoolsAppContext } from "hamur/app"
import type { ConfigAnswer } from "../dev/config.ts"
import { holdsPlaceholder, MASKED } from "../mask.ts"
import { element, tone, UI } from "../panel/ui.ts"

const isBranch = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).length > 0

const text = (value: unknown): string => (typeof value === "string" ? value : (JSON.stringify(value) ?? String(value)))

/** Every value under the object `value` that is not a non-empty object, with its dot path below `prefix`. */
export function leaves(value: unknown, prefix: string): Array<[string, unknown]> {
  if (!isBranch(value)) return []
  return Object.entries(value).flatMap(([key, item]): Array<[string, unknown]> => {
    const path = prefix ? `${prefix}.${key}` : key
    return isBranch(item) ? leaves(item, path) : [[path, item]]
  })
}

/** The text typed for a public value, read as JSON; a parse error names the path. */
export function parseConfigValue(path: string, typed: string): unknown {
  try {
    return JSON.parse(typed)
  } catch (error) {
    throw new Error(
      `The value of ${JSON.stringify(path)} must be JSON: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

function section(name: string, title: string, note: string, ...children: Node[]): HTMLElement {
  const box = element(
    "section",
    {},
    element(
      "h2",
      { className: `m-0 ${UI.groupHead}` },
      element("span", { className: "font-medium text-fg-2" }, title),
      element("span", { className: "flex-1" }),
      element("span", { className: "text-fg-4" }, note),
    ),
    ...children,
  )
  box.dataset.section = name
  return box
}

function table(heads: string[], rows: HTMLTableRowElement[]): HTMLTableElement | HTMLParagraphElement {
  if (!rows.length) return element("p", { className: UI.notice }, "None")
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

const PATH = "w-64 font-mono text-sm font-medium text-fg break-all"
const VALUE = "font-mono text-xs text-fg-2 break-all"

function statusLine(): HTMLOutputElement {
  const status = element("output")
  tone(status, false)
  return status
}

function publicRow(ctx: DevtoolsAppContext, path: string, value: unknown): HTMLTableRowElement {
  if (holdsPlaceholder(value)) {
    const row = element("tr", { className: UI.tr }, cell("path", PATH, path), cell("value", VALUE, text(value)))
    row.dataset.path = path
    row.dataset.readonly = ""
    return row
  }
  const input = element("input", {
    type: "text",
    name: "value",
    value: JSON.stringify(value) ?? "null",
    className: `${UI.field} flex-1 font-mono`,
  })
  input.setAttribute("aria-label", `Value of ${path}`)
  const status = statusLine()
  const button = element("button", { type: "submit", className: UI.button }, "Set")
  const form = element("form", { className: "flex items-center gap-1.5" }, input, button, status)
  const row = element("tr", { className: UI.tr }, cell("path", PATH, path), cell("value", "", form))
  row.dataset.path = path
  form.addEventListener("submit", async (event) => {
    event.preventDefault()
    tone(status, false)
    let next: unknown
    try {
      next = parseConfigValue(path, input.value)
    } catch (error) {
      tone(status, true)
      status.textContent = error instanceof Error ? error.message : String(error)
      return
    }
    button.disabled = true
    status.textContent = "Restarting the server process…"
    try {
      await ctx.rpc("devtools:config-runtime", { path, value: next })
      status.textContent = "Set until hamur dev restarts; the next page load reads it"
      row.dataset.saved = ""
    } catch (error) {
      tone(status, true)
      status.textContent = error instanceof Error ? error.message : String(error)
    } finally {
      button.disabled = false
    }
  })
  return row
}

function resetButton(ctx: DevtoolsAppContext): HTMLElement {
  const status = statusLine()
  const button = element("button", { type: "button", className: UI.button }, "Reset edits")
  button.dataset.reset = ""
  button.addEventListener("click", async () => {
    button.disabled = true
    tone(status, false)
    status.textContent = "Restarting the server process…"
    try {
      await ctx.rpc("devtools:config-reset", {})
      status.textContent = "Edits dropped; the next page load reads the config file's values"
    } catch (error) {
      tone(status, true)
      status.textContent = error instanceof Error ? error.message : String(error)
    } finally {
      button.disabled = false
    }
  })
  return element("div", { className: "flex items-center gap-2 px-4 py-2" }, button, status)
}

function privateRow(ctx: DevtoolsAppContext, path: string, value: unknown): HTMLTableRowElement {
  const shown = cell("value", VALUE, text(value))
  const row = element("tr", { className: UI.tr }, cell("path", PATH, path), shown)
  row.dataset.path = path
  if (value !== MASKED) return row
  const button = element("button", { type: "button", className: `${UI.button} ml-2` }, "Reveal")
  button.dataset.reveal = ""
  button.addEventListener("click", async () => {
    button.disabled = true
    try {
      const { value: revealed } = await ctx.rpc<{ value: unknown }>("devtools:config-reveal", { path })
      shown.textContent = text(revealed)
      row.dataset.revealed = ""
    } catch (error) {
      shown.replaceChildren(
        element("span", { className: UI.fail }, error instanceof Error ? error.message : String(error)),
      )
    }
  })
  shown.append(" ", button)
  return row
}

function treeList(value: Record<string, unknown>, prefix: string): HTMLUListElement {
  const list = element("ul", { className: `m-0 ${prefix ? "pl-4" : "px-4 py-1"} list-none font-mono text-xs` })
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    const li = element("li", { className: "py-0.5" })
    li.dataset.path = path
    if (isBranch(item))
      li.append(
        element(
          "details",
          {},
          element("summary", { className: "cursor-pointer text-fg-2" }, key),
          treeList(item, path),
        ),
      )
    else {
      li.dataset.leaf = `${path} ${text(item)}`.toLowerCase()
      li.append(
        element("span", { className: "text-fg-3" }, key),
        ": ",
        element("code", { className: "text-fg-2" }, text(item)),
      )
    }
    list.append(li)
  }
  return list
}

/** Shows a leaf when its path or value holds `query`, and a branch when one of its leaves shows; a search opens the branches it keeps. */
export function filterTree(root: HTMLElement, query: string): void {
  const needle = query.trim().toLowerCase()
  for (const li of [...root.querySelectorAll<HTMLLIElement>("li")].reverse()) {
    const leaf = li.dataset.leaf
    if (leaf !== undefined) li.hidden = !leaf.includes(needle)
    else {
      li.hidden = !li.querySelector(":scope > details > ul > li:not([hidden])")
      if (needle) li.querySelector(":scope > details")!.setAttribute("open", "")
    }
  }
}

function tree(name: string, title: string, value: unknown, searchable: boolean): HTMLElement {
  const root = isBranch(value) ? treeList(value, "") : element("p", { className: UI.notice }, "None")
  if (!searchable) return section(name, title, "", root)
  const search = element("input", {
    type: "search",
    placeholder: `Search ${title.toLowerCase()}`,
    className: `${UI.field} w-56 mx-4 my-1.5`,
  })
  search.setAttribute("aria-label", `Search ${title.toLowerCase()}`)
  search.addEventListener("input", () => filterTree(root, search.value))
  return section(name, title, "", search, root)
}

export default defineDevtoolsApp({
  async init(canvas, ctx) {
    let answer: ConfigAnswer
    try {
      answer = await ctx.rpc<ConfigAnswer>("devtools:config", {})
    } catch (error) {
      canvas.append(element("p", { className: UI.error }, error instanceof Error ? error.message : String(error)))
      return
    }
    canvas.className = "flex-1 min-h-0 overflow-auto pb-2"
    canvas.append(
      section(
        "public",
        "runtimeConfig.public",
        "editable until the next restart",
        resetButton(ctx),
        table(
          ["Key", "Value"],
          leaves(answer.runtimeConfig.public, "public").map(([path, value]) => publicRow(ctx, path, value)),
        ),
      ),
      section(
        "private",
        "Private runtime config",
        "server only, masked",
        table(
          ["Key", "Value"],
          leaves(answer.runtimeConfig.private, "").map(([path, value]) => privateRow(ctx, path, value)),
        ),
      ),
      tree("options", "Resolved options", answer.options, true),
    )
  },
})
