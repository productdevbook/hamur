import { defineDevtoolsApp } from "hamur/app"
import type { DevProcessInfo } from "hamur/kit"
import { element, pill, tab, UI } from "../panel/ui.ts"
import {
  applyProcessEvent,
  filterLogs,
  keep,
  LOG_LEVELS,
  logText,
  parseLogEvent,
  processView,
  requestIdOf,
  statusText,
  type LogEntry,
  type LogLevelName,
  type ProcessEvent,
  type ProcessView,
} from "./terminals-model.ts"

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const SERVER = "server"
const LOGS = "/_hamur/logs"

const DOT_COLORS: Record<string, string> = { running: "bg-green", failed: "bg-red" }
const LEVEL_COLORS: Record<string, string> = { warn: "text-amber", error: "text-red", fatal: "text-red" }
const LINES = "m-0 px-3 py-2 flex-1 min-h-0 list-none overflow-auto bg-field font-mono text-xs"
const BAR = "flex-none flex flex-wrap items-center gap-2 px-3 py-2"
const PANE = "flex flex-col flex-1 min-h-0"

function dot(status: string): HTMLElement {
  const node = element("span", { className: `flex-none size-2 rounded-full ${DOT_COLORS[status] ?? "bg-fg-3"}` })
  node.dataset.status = status
  return node
}

export default defineDevtoolsApp({
  async init(canvas, ctx) {
    canvas.className = "flex flex-col flex-1 min-h-0"
    const strip = element("div", {
      className: "flex-none flex gap-0.5 px-3 pt-1 border-b border-line overflow-x-auto",
      role: "tablist",
    })
    strip.setAttribute("aria-label", "Processes")
    const note = element("p", { className: `m-0 px-4 py-1 ${UI.fail} empty:hidden` })
    note.dataset.error = ""
    const body = element("div", { className: "flex flex-col flex-1 min-h-0" })
    canvas.append(strip, note, body)

    const records: LogEntry[] = []
    const levels = new Set<LogLevelName>(LOG_LEVELS.filter((level) => level !== "trace" && level !== "debug"))
    let reqId = ""
    let serverStatus = "running"
    const views = new Map<string, ProcessView>()
    let selected = SERVER

    const chips = element("div", { className: "flex flex-wrap gap-1", role: "group" })
    chips.setAttribute("aria-label", "Levels")
    for (const level of LOG_LEVELS) {
      const chip = element("button", { type: "button", className: `${pill(levels.has(level))} font-mono` }, level)
      chip.dataset.level = level
      chip.setAttribute("aria-pressed", String(levels.has(level)))
      chip.addEventListener("click", () => {
        if (levels.has(level)) levels.delete(level)
        else levels.add(level)
        chip.setAttribute("aria-pressed", String(levels.has(level)))
        chip.className = `${pill(levels.has(level))} font-mono`
        paintLogs()
      })
      chips.append(chip)
    }
    const reqInput = element("input", {
      type: "search",
      name: "reqId",
      placeholder: "Request id",
      className: `${UI.field} flex-1 min-w-40 font-mono`,
    })
    reqInput.setAttribute("aria-label", "Request id")
    reqInput.addEventListener("input", () => {
      reqId = reqInput.value
      paintLogs()
    })
    const logList = element("ol", { className: LINES })
    const serverPane = element(
      "section",
      { className: PANE },
      element("div", { className: BAR }, chips, reqInput),
      logList,
    )

    const processLines = element("ol", { className: LINES })
    const processState = element("span", { className: "flex items-center gap-1.5 mr-auto text-sm text-fg-3 break-all" })
    const restart = element("button", { type: "button", className: UI.button }, "Restart")
    const kill = element("button", { type: "button", className: UI.button }, "Kill")
    const processPane = element(
      "section",
      { className: PANE },
      element("div", { className: BAR }, processState, restart, kill),
      processLines,
    )

    function setReqId(id: string): void {
      reqId = id
      reqInput.value = id
      paintLogs()
    }

    function logItem(record: LogEntry): HTMLElement {
      const item = element(
        "li",
        { className: "flex gap-2 whitespace-pre-wrap break-all" },
        element(
          "span",
          { className: `flex-none w-11 uppercase ${LEVEL_COLORS[record.level] ?? "text-fg-3"}` },
          record.level,
        ),
        element("span", { className: "flex-1 min-w-0 text-fg-2" }, logText(record)),
      )
      item.dataset.level = record.level
      const id = requestIdOf(record)
      if (id) {
        item.dataset.reqId = id
        const link = element(
          "button",
          {
            type: "button",
            className: "p-0 border-0 bg-transparent text-fg-3 underline decoration-dotted cursor-pointer",
            title: "Show this request only",
          },
          id,
        )
        link.addEventListener("click", () => setReqId(id))
        item.append(link)
      }
      return item
    }

    function paintLogs(): void {
      if (selected !== SERVER) return
      const shown = filterLogs(records, { levels, reqId })
      const atEnd = logList.scrollTop + logList.clientHeight >= logList.scrollHeight - 4
      logList.replaceChildren(
        ...(shown.length
          ? shown.map(logItem)
          : [
              element(
                "li",
                { className: UI.hint },
                records.length ? "No line matches the filters" : "No server log yet",
              ),
            ]),
      )
      if (atEnd) logList.scrollTop = logList.scrollHeight
    }

    function processItem(line: { text: string; stderr: boolean }): HTMLElement {
      const item = element(
        "li",
        { className: `flex gap-2 whitespace-pre-wrap break-all ${line.stderr ? "text-red" : "text-fg-2"}` },
        element("span", { className: "flex-1 min-w-0" }, line.text),
      )
      if (line.stderr) item.dataset.stream = "stderr"
      return item
    }

    function paintProcess(): void {
      const view = views.get(selected)
      if (!view) return
      processState.replaceChildren(
        dot(view.status),
        element("code", { className: "font-mono text-xs text-fg-2" }, [view.command, ...view.args].join(" ")),
        ` ${statusText(view)}`,
      )
      kill.disabled = view.status !== "running"
      const atEnd = processLines.scrollTop + processLines.clientHeight >= processLines.scrollHeight - 4
      processLines.replaceChildren(
        ...(view.lines.length ? view.lines.map(processItem) : [element("li", { className: UI.hint }, "No output yet")]),
      )
      if (atEnd) processLines.scrollTop = processLines.scrollHeight
    }

    function paintStrip(): void {
      const names = [SERVER, ...views.keys()]
      strip.replaceChildren(
        ...names.map((name) => {
          const status = name === SERVER ? serverStatus : views.get(name)!.status
          const button = element(
            "button",
            { type: "button", role: "tab", className: `${tab(name === selected)} gap-1.5` },
            dot(status),
            name,
          )
          button.dataset.name = name
          button.setAttribute("aria-selected", String(name === selected))
          button.addEventListener("click", () => select(name))
          return button
        }),
      )
    }

    function select(name: string): void {
      selected = views.has(name) ? name : SERVER
      paintStrip()
      if (selected === SERVER) {
        body.replaceChildren(serverPane)
        paintLogs()
      } else {
        body.replaceChildren(processPane)
        paintProcess()
      }
    }

    async function act(action: "restart" | "kill"): Promise<void> {
      const name = selected
      restart.disabled = kill.disabled = true
      try {
        const response = await fetch(`api/processes/${encodeURIComponent(name)}/${action}`, { method: "POST" })
        if (!response.ok)
          throw new Error(
            ((await response.json().catch(() => ({}))) as { error?: string }).error ??
              `api/processes answered ${response.status}`,
          )
        note.textContent = ""
      } catch (error) {
        note.textContent = messageOf(error)
      } finally {
        restart.disabled = false
        if (selected === name) paintProcess()
      }
    }
    restart.addEventListener("click", () => void act("restart"))
    kill.addEventListener("click", () => void act("kill"))

    let pending: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      if (pending !== undefined) return
      pending = setTimeout(() => {
        pending = undefined
        paintStrip()
        if (selected === SERVER) paintLogs()
        else paintProcess()
      }, 50)
    }

    const stream = new EventSource(LOGS)
    let dropped = false
    stream.onopen = () => {
      // A reconnected stream replays the newest records again.
      if (dropped) records.length = 0
      dropped = false
      serverStatus = "running"
      schedule()
    }
    stream.onmessage = (event) => {
      const record = parseLogEvent(String(event.data))
      if (!record) return
      keep(records, record)
      schedule()
    }
    stream.onerror = () => {
      dropped = true
      serverStatus = stream.readyState === EventSource.CLOSED ? "failed" : "exited"
      schedule()
    }

    const off = ctx.on("devtools:process", (data) => {
      if (applyProcessEvent(views, data as ProcessEvent)) schedule()
      else void loadProcesses()
    })

    async function loadProcesses(): Promise<void> {
      try {
        const response = await fetch("api/processes")
        const rows = (await response.json()) as DevProcessInfo[] & { error?: string }
        if (!response.ok) throw new Error(rows.error ?? `api/processes answered ${response.status}`)
        views.clear()
        for (const row of rows) views.set(row.name, processView(row))
        note.textContent = ""
      } catch (error) {
        note.textContent = messageOf(error)
      }
      select(selected)
    }

    select(SERVER)
    await loadProcesses()

    return () => {
      off()
      stream.close()
      clearTimeout(pending)
    }
  },
})
