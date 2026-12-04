import { defineDevtoolsApp } from "hamur/app"
import { PANEL_CONFIG_ID, type PanelConfig } from "../panel/document.ts"
import { element, FOCUS, tab, UI } from "../panel/ui.ts"
import type { ServerRouteRow } from "../dev/server-routes.ts"
import { sourceLink } from "../source-link.ts"
import {
  addSaved,
  buildRequest,
  cookieWrites,
  fillPattern,
  paramNames,
  prefillBody,
  readSaved,
  routeKey,
  withQuery,
  writeSaved,
  type BodyKind,
  type Pairs,
  type SavedRequests,
  type TesterState,
} from "../tester.ts"

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]
const PANES = ["Params", "Query", "Headers", "Body", "Cookies"] as const
const NONE = "–"

const METHOD_COLORS: Record<string, string> = {
  GET: "text-green",
  POST: "text-blue",
  PUT: "text-amber",
  PATCH: "text-amber",
  DELETE: "text-red",
}

const baseURL = (): string => {
  const config = JSON.parse(document.getElementById(PANEL_CONFIG_ID)?.textContent ?? "{}") as Partial<PanelConfig>
  return (config.baseURL ?? "/").replace(/\/+$/, "")
}

const storage = (): Storage | undefined => {
  try {
    return localStorage
  } catch {
    return undefined
  }
}

function pairsEditor(
  label: string,
  onChange: () => void,
): { node: HTMLElement; get(): Pairs; set(pairs: Pairs): void } {
  const rows = element("div", { className: "flex flex-col" })
  const add = (name = "", value = "") => {
    const nameInput = element("input", {
      type: "text",
      placeholder: "name",
      value: name,
      className: `${UI.field} flex-1 font-mono`,
    })
    nameInput.setAttribute("aria-label", `${label} name`)
    const valueInput = element("input", {
      type: "text",
      placeholder: "value",
      value: value,
      className: `${UI.field} flex-1 font-mono`,
    })
    valueInput.setAttribute("aria-label", `${label} value`)
    const remove = element("button", { type: "button", title: "Remove", className: UI.iconButton }, "×")
    const row = element("div", { className: "flex items-center gap-1.5 my-1" }, nameInput, valueInput, remove)
    row.dataset.pair = ""
    remove.addEventListener("click", () => (row.remove(), onChange()))
    for (const input of [nameInput, valueInput]) input.addEventListener("input", onChange)
    rows.append(row)
  }
  const plus = element("button", { type: "button", className: `${UI.button} self-start` }, `Add ${label.toLowerCase()}`)
  plus.addEventListener("click", () => add())
  const get = (): Pairs =>
    [...rows.querySelectorAll<HTMLElement>("[data-pair]")].map((row) => {
      const [name, value] = row.querySelectorAll("input")
      return [name!.value, value!.value]
    })
  return {
    node: element("div", { className: "flex flex-col gap-1" }, rows, plus),
    get,
    set(pairs) {
      rows.replaceChildren()
      for (const [name, value] of pairs) add(name, value)
    },
  }
}

function jsonTree(value: unknown): HTMLElement {
  const leaf = (item: unknown) => element("code", { className: "text-fg-2" }, JSON.stringify(item) ?? String(item))
  const branch = (item: object, key: string): HTMLElement => {
    const entries = Object.entries(item)
    const list = element("ul", { className: "m-0 pl-4 list-none" })
    for (const [name, child] of entries) {
      const li = element("li")
      li.append(
        typeof child === "object" && child !== null
          ? branch(child, name)
          : element("span", {}, element("span", { className: "text-fg-3" }, name), ": ", leaf(child)),
      )
      list.append(li)
    }
    const summary = `${key}${Array.isArray(item) ? ` [${entries.length}]` : ` {${entries.length}}`}`
    const details = element("details", {}, element("summary", { className: "cursor-pointer text-fg-2" }, summary), list)
    details.open = true
    return details
  }
  const frame = "m-0 px-3.5 py-2.5 list-none rounded-lg bg-field ring-1 ring-inset ring-line font-mono text-xs"
  if (typeof value !== "object" || value === null) return element("p", { className: frame }, leaf(value))
  return element(
    "ul",
    { className: frame },
    element("li", {}, branch(value, Array.isArray(value) ? "array" : "object")),
  )
}

const sizeText = (bytes: number): string => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} kB`)

function defaultState(route: ServerRouteRow): TesterState {
  const method = route.method === "*" ? "GET" : route.method
  const body = route.bodySchema ? JSON.stringify(prefillBody(route.bodySchema), null, 2) : ""
  const params = Object.fromEntries(paramNames(route.path).map((name) => [name, ""]))
  return {
    method,
    url: `${baseURL()}${route.path}`,
    params,
    query: [],
    headers: [],
    bodyKind: route.bodySchema ? "json" : "none",
    json: body,
    form: [],
    cookies: [],
  }
}

function tester(route: ServerRouteRow, saved: { all: SavedRequests }): HTMLElement {
  const key = routeKey(route.method, route.path)
  const initial = defaultState(route)
  const methodSelect = element(
    "select",
    { name: "method", className: `${UI.field} w-28 font-mono` },
    ...[...new Set([initial.method, ...METHODS])].map((method) => element("option", { value: method }, method)),
  )
  methodSelect.value = initial.method
  methodSelect.setAttribute("aria-label", "Method")
  const urlInput = element("input", {
    type: "text",
    name: "url",
    value: initial.url,
    className: `${UI.field} flex-1 h-8 font-mono`,
  })
  urlInput.setAttribute("aria-label", "URL")
  const send = element("button", { type: "submit", className: UI.primary }, "Send")
  const save = element("button", { type: "button", className: UI.button }, "Save")
  const savedSelect = element("select", { name: "saved", className: `${UI.field} w-48` })
  savedSelect.setAttribute("aria-label", "Saved requests")

  const params = new Map<string, HTMLInputElement>()
  const paramsPane = element("div", { className: "flex flex-col gap-1" })
  for (const name of paramNames(route.path)) {
    const input = element("input", { type: "text", placeholder: "value", className: `${UI.field} flex-1 font-mono` })
    input.setAttribute("aria-label", `Param ${name}`)
    params.set(name, input)
    paramsPane.append(
      element(
        "div",
        { className: "flex items-center gap-1.5 my-1" },
        element("code", { className: "flex-none w-24 truncate font-mono text-xs text-fg-2" }, name),
        input,
      ),
    )
  }
  if (!params.size) paramsPane.append(element("p", { className: UI.hint }, "This route has no params"))
  const query = pairsEditor("Query", () => syncURL())
  const headers = pairsEditor("Header", () => {})
  const cookies = pairsEditor("Cookie", () => {})
  const form = pairsEditor("Field", () => {})
  const json = element("textarea", {
    name: "json",
    rows: 8,
    value: initial.json,
    spellcheck: false,
    className: UI.textarea,
  })
  json.setAttribute("aria-label", "JSON body")
  const kind = element(
    "select",
    { name: "bodyKind", className: `${UI.field} w-28 self-start` },
    element("option", { value: "none" }, "None"),
    element("option", { value: "json" }, "JSON"),
    element("option", { value: "form" }, "Form"),
  )
  kind.value = initial.bodyKind
  kind.setAttribute("aria-label", "Body type")
  const bodyPane = element("div", { className: "flex flex-col gap-2" }, kind, json, form.node)
  const syncBody = () => {
    json.hidden = kind.value !== "json"
    form.node.hidden = kind.value !== "form"
  }
  kind.addEventListener("change", syncBody)
  syncBody()

  const paneNodes: Record<(typeof PANES)[number], HTMLElement> = {
    Params: paramsPane,
    Query: query.node,
    Headers: headers.node,
    Body: bodyPane,
    Cookies: cookies.node,
  }
  const tabs = element("div", { className: "flex border-b border-line", role: "tablist" })
  const show = (name: (typeof PANES)[number]) => {
    for (const pane of PANES) {
      paneNodes[pane].hidden = pane !== name
      const button = tabs.querySelector<HTMLElement>(`[data-pane="${pane}"]`)!
      button.setAttribute("aria-selected", String(pane === name))
      button.className = tab(pane === name)
    }
  }
  for (const pane of PANES) {
    const button = element("button", { type: "button", role: "tab" }, pane)
    button.dataset.pane = pane
    button.addEventListener("click", () => show(pane))
    tabs.append(button)
  }
  show(params.size ? "Params" : route.bodySchema ? "Body" : "Query")

  const paramValues = () => Object.fromEntries([...params].map(([name, input]) => [name, input.value]))
  const syncURL = () => {
    urlInput.value = withQuery(fillPattern(`${baseURL()}${route.path}`, paramValues()), query.get())
  }
  for (const input of params.values()) input.addEventListener("input", syncURL)

  const read = (): TesterState => ({
    method: methodSelect.value,
    url: urlInput.value,
    params: paramValues(),
    query: query.get(),
    headers: headers.get(),
    bodyKind: kind.value as BodyKind,
    json: json.value,
    form: form.get(),
    cookies: cookies.get(),
  })
  const write = (state: TesterState) => {
    methodSelect.value = state.method
    urlInput.value = state.url
    for (const [name, input] of params) input.value = state.params[name] ?? ""
    query.set(state.query)
    headers.set(state.headers)
    cookies.set(state.cookies)
    form.set(state.form)
    kind.value = state.bodyKind
    json.value = state.json
    syncBody()
  }

  const fillSaved = () => {
    const list = saved.all[key] ?? []
    savedSelect.replaceChildren(
      element("option", { value: "" }, list.length ? "Saved…" : "No saved requests"),
      ...list.map((item, index) =>
        element(
          "option",
          { value: String(index) },
          `${item.state.method} ${item.state.url} · ${item.savedAt.slice(11, 19)}`,
        ),
      ),
    )
  }
  fillSaved()
  savedSelect.addEventListener("change", () => {
    const item = saved.all[key]?.[Number(savedSelect.value)]
    if (item) write(item.state)
  })
  save.addEventListener("click", () => {
    saved.all = addSaved(saved.all, key, { savedAt: new Date().toISOString(), state: read() })
    writeSaved(storage(), saved.all)
    fillSaved()
  })

  const bar = element("div", { className: "flex flex-col gap-2 pt-3 border-t border-line" })
  bar.dataset.response = ""
  const request = element(
    "form",
    { className: "flex items-center gap-2" },
    methodSelect,
    urlInput,
    send,
    save,
    savedSelect,
  )

  const run = async () => {
    bar.replaceChildren(element("p", { className: UI.hint }, "Sending…"))
    send.disabled = true
    const state = read()
    const previous = new Map(
      document.cookie
        .split("; ")
        .filter(Boolean)
        .map((part) => [part.slice(0, part.indexOf("=")), part] as const),
    )
    const writes = cookieWrites(state.cookies)
    try {
      const { url, init } = buildRequest(state, location.origin)
      for (const text of writes) document.cookie = text
      const started = performance.now()
      const response = await fetch(url, init)
      const text = await response.text()
      const elapsed = Math.round(performance.now() - started)
      let body: HTMLElement
      try {
        body = jsonTree(JSON.parse(text))
        body.dataset.kind = "json"
      } catch {
        body = element(
          "pre",
          {
            className:
              "m-0 px-3.5 py-2.5 rounded-lg bg-field ring-1 ring-inset ring-line font-mono text-xs text-fg-2 whitespace-pre-wrap break-all",
          },
          text,
        )
        body.dataset.kind = "text"
      }
      const status =
        response.type === "opaqueredirect"
          ? "Redirect (not followed)"
          : `${response.status} ${response.statusText}`.trim()
      const summary = element(
        "p",
        { className: "m-0 flex items-center gap-1.5 text-sm text-fg-3" },
        element("strong", { className: response.ok ? "text-green" : "text-red" }, status),
        ` · ${elapsed} ms · ${sizeText(new TextEncoder().encode(text).length)}`,
      )
      summary.dataset.status = String(response.status)
      const headerList = element(
        "table",
        { className: "w-full border-collapse font-mono text-xs" },
        element(
          "tbody",
          {},
          ...[...response.headers].map(([name, value]) =>
            element(
              "tr",
              {},
              element("td", { className: "py-0.5 pr-3 align-top text-fg-3" }, name),
              element("td", { className: "py-0.5 break-all text-fg-2" }, value),
            ),
          ),
        ),
      )
      bar.replaceChildren(
        summary,
        element(
          "details",
          {},
          element(
            "summary",
            { className: "cursor-pointer text-xs text-fg-3" },
            `Headers (${[...response.headers].length})`,
          ),
          headerList,
        ),
        body,
      )
    } catch (error) {
      const failure = element("p", { className: UI.fail }, error instanceof Error ? error.message : String(error))
      failure.dataset.error = ""
      bar.replaceChildren(failure)
    } finally {
      for (const [name] of state.cookies
        .map(([cookie]) => [encodeURIComponent(cookie.trim())] as const)
        .filter(([name]) => name)) {
        document.cookie = previous.has(name) ? previous.get(name)! : `${name}=; path=/; max-age=0`
      }
      send.disabled = false
    }
  }
  request.addEventListener("submit", (event) => {
    event.preventDefault()
    void run()
  })

  const box = element(
    "section",
    { className: "flex flex-col gap-3.5" },
    request,
    tabs,
    paramsPane,
    query.node,
    headers.node,
    bodyPane,
    cookies.node,
    bar,
  )
  box.dataset.tester = ""
  box.dataset.route = key
  return box
}

export default defineDevtoolsApp({
  async init(canvas, ctx) {
    let routes: ServerRouteRow[]
    try {
      routes = await ctx.rpc<ServerRouteRow[]>("devtools:server-routes", {})
    } catch (error) {
      canvas.append(element("p", { className: UI.error }, error instanceof Error ? error.message : String(error)))
      return
    }
    canvas.className = "flex flex-1 min-h-0"
    const saved = { all: readSaved(storage()) }
    const list = element("ul", { className: "m-0 p-0 list-none" })
    const testerHost = element(
      "div",
      { className: "flex-1 min-w-0 overflow-auto p-4" },
      element("p", { className: UI.hint }, routes.length ? "Pick a route" : "This app has no server routes"),
    )
    const buttons = new Map<string, HTMLButtonElement>()
    for (const route of routes) {
      const key = routeKey(route.method, route.path)
      const chip = element(
        "span",
        { className: `flex-none w-12 font-mono text-2xs font-medium ${METHOD_COLORS[route.method] ?? "text-fg-3"}` },
        route.method,
      )
      chip.dataset.method = route.method
      const meta = element(
        "span",
        { className: "text-xs text-fg-4 break-words" },
        `middleware: ${route.middleware.length ? route.middleware.join(", ") : NONE} · rules: ${Object.keys(route.rules).length ? JSON.stringify(route.rules) : NONE}`,
      )
      const button = element(
        "button",
        {
          type: "button",
          className: `flex items-center gap-3 w-full p-0 border-0 bg-transparent text-left text-fg cursor-pointer ${FOCUS}`,
        },
        chip,
        element("code", { className: "flex-1 min-w-0 truncate font-mono text-sm font-medium" }, route.path),
      )
      button.dataset.key = key
      button.addEventListener("click", () => {
        for (const [other, node] of buttons) {
          node.setAttribute("aria-current", String(other === key))
          node.closest("li")!.classList.toggle("bg-active", other === key)
        }
        testerHost.replaceChildren(tester(route, saved))
      })
      buttons.set(key, button)
      list.append(
        element(
          "li",
          { className: "flex flex-col gap-0.5 mx-1.5 px-2.5 py-1.5 rounded-md hover:bg-hover" },
          button,
          element("span", { className: "font-mono text-xs text-fg-3 break-all" }, sourceLink(route.file)),
          meta,
        ),
      )
    }
    canvas.append(
      element("aside", { className: "w-72 flex-none py-1.5 border-r border-line overflow-auto" }, list),
      testerHost,
    )
  },
})
