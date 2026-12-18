import { defineDevtoolsApp } from "hamur/app"
import type { MigrationState } from "./runtime/migrate.ts"

interface Tables {
  connection: string
  connections: string[]
  dialect: string
  tables: string[]
}

interface Rows {
  table: string
  page: number
  pageSize: number
  total: number
  columns: string[]
  rows: Array<Record<string, unknown>>
}

interface QueryResult {
  columns: string[]
  rows: Array<Record<string, unknown>>
  truncated: boolean
  ms: number
}

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
const BUTTON = `inline-flex items-center gap-1.5 h-6 px-2 rounded-md border-0 bg-transparent text-fg-2 ring-1 ring-inset ring-line-strong font-medium text-sm whitespace-nowrap cursor-pointer hover:bg-hover hover:text-fg disabled:opacity-40 disabled:cursor-default ${FOCUS}`
const PRIMARY = `inline-flex items-center gap-1.5 h-6 px-2 rounded-md border-0 bg-fg text-app font-medium text-sm whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-default ${FOCUS}`
const FIELD = `h-6 min-w-0 px-2 rounded-md border-0 bg-field ring-1 ring-inset ring-line text-xs text-fg ${FOCUS}`
const TABLE_BUTTON = `flex items-center w-full min-h-7 px-2.5 py-1 border-0 rounded-md bg-transparent text-left font-mono text-sm font-medium text-fg break-all cursor-pointer hover:bg-hover ${FOCUS}`
const HEAD = "flex items-center gap-2 h-8 mt-1 px-4 bg-field text-xs font-medium text-fg-2"
const HINT = "m-0 px-4 py-2 text-xs text-fg-3"
const FAIL = "m-0 px-4 py-2 text-xs text-red whitespace-pre-wrap"
const CHIP_COLORS: Record<string, string> = { applied: "text-green", changed: "text-red", "missing file": "text-red" }

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`api/db/${path}`, init)
  const body = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) throw new Error(body.error ?? `api/db/${path} answered ${response.status}`)
  return body as T
}

/** A cell as the grid shows it: `NULL` for null, JSON for an object. */
export function cellText(value: unknown): string {
  if (value === null || value === undefined) return "NULL"
  return typeof value === "object" ? JSON.stringify(value) : String(value)
}

/** The pages a table of `total` rows has, at least one. */
export const pageCount = (total: number, pageSize: number): number => Math.max(1, Math.ceil(total / pageSize))

function grid(columns: string[], rows: Array<Record<string, unknown>>): HTMLElement {
  if (!columns.length) return element("p", { className: HINT }, "No rows")
  const table = element(
    "table",
    { className: "w-full border-collapse font-mono text-xs" },
    element(
      "thead",
      { className: "sticky top-0 bg-panel" },
      element(
        "tr",
        {},
        ...columns.map((column) =>
          element(
            "th",
            { className: "h-8 px-2.5 border-b border-line text-left font-medium text-fg-3 whitespace-nowrap" },
            column,
          ),
        ),
      ),
    ),
    element(
      "tbody",
      {},
      ...rows.map((row) =>
        element(
          "tr",
          { className: "hover:bg-hover" },
          ...columns.map((column) =>
            element("td", { className: "h-7 px-2.5 text-fg-2 whitespace-nowrap" }, cellText(row[column])),
          ),
        ),
      ),
    ),
  )
  return element("div", { className: "overflow-auto max-h-96" }, table)
}

export default defineDevtoolsApp({
  init(canvas) {
    canvas.className = "flex flex-1 min-h-0"
    const heading = (title: string) => element("h2", { className: `m-0 ${HEAD}` }, title)
    const select = element("select", { name: "connection", className: `${FIELD} mx-1.5 mb-1.5` })
    select.setAttribute("aria-label", "Connection")
    const tableList = element("ul", { className: "m-0 px-1.5 list-none" })
    const rowsBox = element("section", {}, heading("Rows"), element("p", { className: HINT }, "Choose a table"))
    const sql = element("textarea", {
      name: "sql",
      rows: 4,
      spellcheck: false,
      placeholder: "select * from …",
      className: `block w-full px-3.5 py-3 rounded-lg border-0 bg-field ring-1 ring-inset ring-line font-mono text-sm text-fg placeholder:text-fg-4 ${FOCUS}`,
    })
    sql.setAttribute("aria-label", "SQL statement")
    const run = element("button", { type: "submit", className: PRIMARY }, "Run")
    const result = element("div")
    const form = element(
      "form",
      { className: "flex flex-col gap-2 px-4 py-3" },
      sql,
      element("div", { className: "flex items-center gap-2.5" }, run),
      result,
    )
    const migrationsBox = element("section", {}, heading("Migrations"))
    canvas.append(
      element(
        "aside",
        { className: "w-60 flex-none flex flex-col py-1.5 border-r border-line overflow-auto" },
        heading("Tables"),
        select,
        tableList,
        migrationsBox,
      ),
      element("div", { className: "flex-1 min-w-0 flex flex-col overflow-auto" }, rowsBox, heading("SQL"), form),
    )

    let connection = "default"
    let table: string | undefined

    async function showRows(name: string, page: number): Promise<void> {
      table = name
      for (const button of tableList.querySelectorAll<HTMLButtonElement>("button[data-table]")) {
        if (button.dataset.table === name) button.setAttribute("aria-current", "true")
        else button.removeAttribute("aria-current")
        button.classList.toggle("bg-active", button.dataset.table === name)
      }
      try {
        const answer = await call<Rows>(`rows?${new URLSearchParams({ connection, table: name, page: String(page) })}`)
        const pages = pageCount(answer.total, answer.pageSize)
        const previous = element("button", { type: "button", disabled: page <= 1, className: BUTTON }, "Previous")
        const next = element("button", { type: "button", disabled: page >= pages, className: BUTTON }, "Next")
        previous.addEventListener("click", () => void showRows(name, page - 1))
        next.addEventListener("click", () => void showRows(name, page + 1))
        const pager = element(
          "div",
          { className: "flex items-center gap-2 px-4 py-2" },
          previous,
          element("span", { className: "text-xs text-fg-3" }, `Page ${page} of ${pages} · ${answer.total} rows`),
          next,
        )
        rowsBox.replaceChildren(heading(name), grid(answer.columns, answer.rows), pager)
        rowsBox.dataset.table = name
        rowsBox.dataset.page = String(page)
      } catch (error) {
        rowsBox.replaceChildren(heading(name), element("p", { className: FAIL }, messageOf(error)))
      }
    }

    async function showMigrations(): Promise<void> {
      try {
        const states = await call<MigrationState[]>(`migrations?${new URLSearchParams({ connection })}`)
        const list = element(
          "ul",
          { className: "m-0 px-1.5 list-none" },
          ...states.map((state) => {
            const chip = element(
              "span",
              { className: `flex-none w-20 text-2xs font-medium ${CHIP_COLORS[state.state] ?? "text-fg-3"}` },
              state.state,
            )
            chip.dataset.state = state.state
            const item = element(
              "li",
              { className: "flex items-center gap-2 min-h-7 px-2.5" },
              chip,
              element(
                "code",
                { className: "min-w-0 truncate font-mono text-xs text-fg" },
                `${state.namespace === undefined ? "" : `${state.namespace}:`}${state.id}_${state.name}`,
              ),
              ...(state.state === "applied"
                ? [element("span", { className: "text-2xs text-fg-4" }, state.appliedAt)]
                : []),
            )
            item.dataset.migration = state.id
            return item
          }),
        )
        migrationsBox.replaceChildren(
          heading("Migrations"),
          states.length ? list : element("p", { className: HINT }, "No migrations"),
        )
      } catch (error) {
        migrationsBox.replaceChildren(heading("Migrations"), element("p", { className: FAIL }, messageOf(error)))
      }
    }

    async function showConnection(): Promise<void> {
      table = undefined
      rowsBox.replaceChildren(heading("Rows"), element("p", { className: HINT }, "Choose a table"))
      try {
        const answer = await call<Tables>(`tables?${new URLSearchParams({ connection })}`)
        select.replaceChildren(
          ...answer.connections.map((name) =>
            element("option", { value: name, selected: name === answer.connection }, name),
          ),
        )
        tableList.replaceChildren(
          ...answer.tables.map((name) => {
            const button = element("button", { type: "button", className: TABLE_BUTTON }, name)
            button.dataset.table = name
            button.addEventListener("click", () => void showRows(name, 1))
            return element("li", {}, button)
          }),
        )
        if (!answer.tables.length) tableList.replaceChildren(element("li", { className: HINT }, "No tables"))
      } catch (error) {
        tableList.replaceChildren(element("li", { className: FAIL }, messageOf(error)))
      }
      await showMigrations()
    }

    select.addEventListener("change", () => {
      connection = select.value
      void showConnection()
    })

    form.addEventListener("submit", async (event) => {
      event.preventDefault()
      run.disabled = true
      try {
        const answer = await call<QueryResult>("query", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ connection, sql: sql.value }),
        })
        const note = `${answer.rows.length}${answer.truncated ? "+" : ""} rows in ${answer.ms} ms${answer.truncated ? `, the first ${answer.rows.length} shown` : ""}`
        const status = element("p", { className: "m-0 text-xs text-fg-3" }, note)
        status.dataset.rows = String(answer.rows.length)
        result.replaceChildren(status, grid(answer.columns, answer.rows))
        const [shown, page] = [table, Number(rowsBox.dataset.page ?? "1")]
        await showConnection()
        if (shown !== undefined) await showRows(shown, page)
      } catch (error) {
        result.replaceChildren(
          element("p", { className: "m-0 text-xs text-red whitespace-pre-wrap" }, messageOf(error)),
        )
      } finally {
        run.disabled = false
      }
    })

    void showConnection()
  },
})
