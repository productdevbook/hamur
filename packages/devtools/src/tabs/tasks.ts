import { defineDevtoolsApp } from "hamur/app"
import type { TaskRunRecord } from "hamur/kit"
import { element, tab, UI } from "../panel/ui.ts"
import type { TaskRow } from "../dev/tasks.ts"
import {
  durationText,
  failureText,
  mergeRuns,
  newestFirst,
  payloadBody,
  pendingFirst,
  sizeText,
} from "./tasks-model.ts"

type Part = "tasks" | "runs" | "pending"

const PARTS: Array<[Part, string]> = [
  ["tasks", "Tasks"],
  ["runs", "Runs"],
  ["pending", "Pending"],
]
const STATUS_COLORS: Record<string, string> = {
  running: "text-fg",
  done: "text-green",
  failed: "text-red",
  cancelled: "text-fg-3",
  pending: "text-amber",
}
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))
const time = (epoch: number): string => new Date(epoch).toLocaleTimeString()

function status(run: TaskRunRecord): HTMLElement {
  const node = element(
    "span",
    { className: `font-mono text-xs ${STATUS_COLORS[run.status] ?? "text-fg-3"}` },
    run.status,
  )
  node.dataset.status = run.status
  return node
}

export default defineDevtoolsApp({
  async init(canvas, ctx) {
    canvas.className = "flex flex-col flex-1 min-h-0"
    const strip = element("div", {
      className: "flex-none flex gap-0.5 px-3 pt-1 border-b border-line overflow-x-auto",
      role: "tablist",
    })
    strip.setAttribute("aria-label", "Task views")
    const note = element("p", { className: `m-0 px-4 py-1 ${UI.fail} empty:hidden` })
    note.dataset.error = ""
    const body = element("div", { className: "flex-1 min-h-0 overflow-auto" })
    canvas.append(strip, note, body)

    const runs = new Map<string, TaskRunRecord>()
    const open = new Set<string>()
    let tasks: TaskRow[] = []
    let part: Part = "tasks"
    const outputs = new Map<string, { text: string; failed: boolean }>()

    function paintStrip(): void {
      const pending = pendingFirst(runs).length
      strip.replaceChildren(
        ...PARTS.map(([name, title]) => {
          const button = element(
            "button",
            { type: "button", role: "tab", className: tab(name === part) },
            name === "pending" && pending ? `${title} (${pending})` : title,
          )
          button.dataset.part = name
          button.setAttribute("aria-selected", String(name === part))
          button.addEventListener("click", () => {
            part = name
            paint()
          })
          return button
        }),
      )
      ctx.setBadge(pending ? String(pending) : undefined)
    }

    function taskItem(task: TaskRow): HTMLElement {
      const payload = element("textarea", {
        className: `${UI.textarea} min-h-8`,
        rows: 1,
        placeholder: "Payload (JSON)",
      })
      payload.setAttribute("aria-label", `Payload of ${task.name}`)
      const result = element("pre", { className: "m-0 whitespace-pre-wrap break-all font-mono text-xs empty:hidden" })
      const shown = outputs.get(task.name)
      if (shown) {
        result.textContent = shown.text
        result.className += shown.failed ? " text-red" : " text-fg-2"
      }
      const run = element("button", { type: "button", className: UI.button }, "Run")
      run.addEventListener("click", () => {
        void (async () => {
          run.disabled = true
          let output: { text: string; failed: boolean }
          try {
            const response = await fetch(`../tasks/${encodeURIComponent(task.name)}`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: payloadBody(payload.value),
            })
            const text = await response.text()
            output = response.ok ? { text, failed: false } : { text: failureText(response.status, text), failed: true }
          } catch (error) {
            output = { text: messageOf(error), failed: true }
          }
          outputs.set(task.name, output)
          result.textContent = output.text
          result.className = `m-0 whitespace-pre-wrap break-all font-mono text-xs ${output.failed ? "text-red" : "text-fg-2"}`
          run.disabled = false
        })()
      })
      const item = element(
        "li",
        { className: "flex flex-col gap-1.5 px-4 py-2.5 border-b border-line" },
        element(
          "div",
          { className: "flex items-center gap-2" },
          element("strong", { className: "font-mono text-sm font-medium text-fg" }, task.name),
          ...(task.listener === undefined
            ? []
            : [
                element("span", { className: UI.chip, title: `Runs on the event ${task.listener}` }, "queued listener"),
              ]),
          run,
        ),
        ...(task.description ? [element("span", { className: UI.hint }, task.description)] : []),
        element("code", { className: "font-mono text-xs text-fg-3" }, task.file),
        ...task.schedules.map(({ cron, next }) =>
          element(
            "span",
            { className: "font-mono text-xs text-fg-2" },
            next === undefined ? cron : `${cron}  next ${new Date(next).toLocaleString()}`,
          ),
        ),
        payload,
        result,
      )
      item.dataset.name = task.name
      return item
    }

    function runItem(run: TaskRunRecord): HTMLElement {
      const details = element("details", { className: "border-b border-line" })
      details.dataset.id = run.id
      details.open = open.has(run.id)
      details.addEventListener("toggle", () => {
        if (details.open) open.add(run.id)
        else open.delete(run.id)
      })
      const summary = element(
        "summary",
        { className: "flex items-center gap-3 min-h-9 px-4 cursor-pointer hover:bg-hover text-sm" },
        element("code", { className: "flex-none w-16 font-mono text-xs text-fg-3" }, run.id.slice(0, 8)),
        element("strong", { className: "flex-1 min-w-0 font-mono text-sm font-medium text-fg break-all" }, run.name),
        element("span", { className: "flex-none w-16 font-mono text-xs text-fg-3" }, run.trigger),
        status(run),
        element(
          "span",
          { className: "flex-none w-20 text-xs text-fg-3" },
          run.startedAt === undefined ? "–" : time(run.startedAt),
        ),
        element("span", { className: "flex-none w-16 text-xs text-fg-3" }, durationText(run.duration)),
        element("span", { className: "flex-none w-16 text-xs text-fg-3" }, sizeText(run.payloadSize)),
      )
      const lines: Array<[string, string | undefined]> = [
        ["Payload", run.payload],
        ["Result", run.result],
        ["Error", run.error && [run.error.message, run.error.stack].filter(Boolean).join("\n")],
      ]
      details.append(
        summary,
        ...lines.flatMap(([label, text]) =>
          text === undefined
            ? []
            : [
                element("span", { className: `block mx-4 mt-1 ${UI.label}` }, label),
                element(
                  "pre",
                  {
                    className: `m-0 mx-4 mb-2 px-3 py-2 rounded-lg bg-field font-mono text-xs overflow-auto ${label === "Error" ? "text-red" : "text-fg-2"}`,
                  },
                  text,
                ),
              ],
        ),
      )
      return details
    }

    async function cancel(run: TaskRunRecord, button: HTMLButtonElement): Promise<void> {
      button.disabled = true
      try {
        const response = await fetch("api/tasks/cancel", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: run.id }),
        })
        if (!response.ok)
          throw new Error(
            ((await response.json().catch(() => ({}))) as { error?: string }).error ??
              `api/tasks/cancel answered ${response.status}`,
          )
        note.textContent = ""
      } catch (error) {
        note.textContent = messageOf(error)
        button.disabled = false
      }
    }

    function pendingItem(run: TaskRunRecord): HTMLElement {
      const button = element("button", { type: "button", className: UI.button }, "Cancel")
      button.addEventListener("click", () => void cancel(run, button))
      const item = element(
        "li",
        { className: "flex items-center gap-3 min-h-9 px-4 border-b border-line text-sm" },
        element("strong", { className: "flex-1 min-w-0 font-mono text-sm font-medium text-fg break-all" }, run.name),
        element("code", { className: "flex-none font-mono text-xs text-fg-3" }, run.id.slice(0, 8)),
        element("span", { className: "flex-none text-xs text-fg-2" }, `starts ${time(run.startsAt ?? run.createdAt)}`),
        element("span", { className: "flex-none w-16 text-xs text-fg-3" }, sizeText(run.payloadSize)),
        button,
      )
      item.dataset.id = run.id
      return item
    }

    function paint(): void {
      paintStrip()
      if (part === "tasks")
        body.replaceChildren(
          tasks.length
            ? element("ul", { className: "m-0 p-0 list-none" }, ...tasks.map(taskItem))
            : element("p", { className: UI.notice }, "No task yet"),
        )
      else if (part === "runs") {
        const list = newestFirst(runs)
        body.replaceChildren(
          list.length ? element("div", {}, ...list.map(runItem)) : element("p", { className: UI.notice }, "No run yet"),
        )
      } else {
        const list = pendingFirst(runs)
        body.replaceChildren(
          list.length
            ? element("ul", { className: "m-0 p-0 list-none" }, ...list.map(pendingItem))
            : element("p", { className: UI.notice }, "No pending run"),
        )
      }
    }

    let queued: ReturnType<typeof setTimeout> | undefined
    const repaint = () => {
      if (queued !== undefined) return
      queued = setTimeout(() => {
        queued = undefined
        if (part !== "tasks") paint()
        else paintStrip()
      }, 50)
    }

    const off = ctx.on("devtools:task", (data) => {
      const pushed = (data as { runs?: TaskRunRecord[] }).runs
      if (!Array.isArray(pushed)) return
      mergeRuns(runs, pushed)
      repaint()
    })

    try {
      tasks = (await ctx.rpc<{ tasks: TaskRow[] }>("devtools:tasks")).tasks
      const response = await fetch("api/tasks/runs")
      const answer = (await response.json()) as { runs?: TaskRunRecord[]; error?: string }
      if (!response.ok) throw new Error(answer.error ?? `api/tasks/runs answered ${response.status}`)
      mergeRuns(runs, answer.runs ?? [])
    } catch (error) {
      note.textContent = messageOf(error)
    }
    paint()

    return () => {
      off()
      clearTimeout(queued)
    }
  },
})
