import { defineIsland } from "@hamur/adapter-html"
import { all, demo, one, onSubmit, pop, say, setStatus } from "../utils/demo.ts"
import { moduleSetup } from "../utils/module-setup.ts"

function routing(): void {
  const form = demo("routing")
  const field = one<HTMLInputElement>("input", form)
  const files = all("[data-file]")
  const find = () => {
    const url = `/${field.value
      .trim()
      .split(/[?#]/)[0]!
      .replace(/^\/+|\/+$/g, "")}`
    const matched =
      files.find((file) => file.dataset.pattern && new RegExp(file.dataset.pattern).test(url)) ?? files.at(-1)!
    const { file, pattern, param } = matched.dataset
    const value = pattern && new RegExp(pattern).exec(url)?.[1]
    for (const other of files) other.classList.toggle("on", other === matched)
    say("[data-file-name]", `app/pages/${file}`)
    say(
      "[data-params]",
      param && value
        ? `params.${param} = ${
            param === "path"
              ? `[${value
                  .split("/")
                  .map((part) => JSON.stringify(part))
                  .join(", ")}]`
              : JSON.stringify(value)
          }`
        : "no params",
    )
    setStatus(form, pattern ? 200 : 404)
  }
  form.addEventListener("input", find)
  onSubmit(form, find)
  for (const button of all("[data-try]", form))
    button.addEventListener("click", () => {
      field.value = button.textContent!
      find()
    })
}

function handler(): void {
  const form = demo("handler")
  const field = one<HTMLInputElement>("input", form)
  const send = () => {
    const title = field.value
    setStatus(form, title ? 200 : 400)
    say(
      "[data-answer]",
      title
        ? JSON.stringify({ id: 1, title }, null, 2)
        : '{\n  "status": 400,\n  "message": "Validation failed",\n  "data": { "issues": [{ "in": "body", "path": ["title"], "message": "Write a title" }] }\n}',
    )
    pop(one(".answer"))
  }
  onSubmit(form, send)
  one("[data-empty]", form).addEventListener("click", () => {
    field.value = ""
    send()
  })
}

const LOG_LINES = 7
const PILE_LIMIT = 40

/** The rule of the page keeps an answer for ten minutes, then serves it once more while a new one is rendered. */
function cache(): void {
  const log = one("[data-log]")
  const counts = { rendered: 1, answered: 4 }
  let state: "MISS" | "HIT" | "STALE" = "HIT"
  const note = (html: string) => {
    log.insertAdjacentHTML("beforeend", `<li>${html}</li>`)
    while (log.children.length > LOG_LINES) log.firstElementChild!.remove()
  }
  const steps: Record<string, () => void> = {
    ask() {
      if (counts.answered >= PILE_LIMIT) {
        counts.rendered = counts.answered = 0
        state = "MISS"
      }
      if (state !== "HIT") counts.rendered++
      counts.answered++
      note(`GET /blog/hello <b>200</b> <span>x-hamur-cache:</span> <em class="${state.toLowerCase()}">${state}</em>`)
      state = "HIT"
      for (const [name, count] of Object.entries(counts)) {
        say(`[data-${name}]`, count)
        one(`[data-pile=${name}]`).innerHTML = "<i></i>".repeat(count)
      }
    },
    wait() {
      if (state === "HIT") state = "STALE"
      note("<span>11 minutes later</span>")
    },
    change() {
      state = "MISS"
      note('<span>await revalidatePath("/blog/hello")</span>')
    },
  }
  for (const button of all("[data-cache]")) button.addEventListener("click", steps[button.dataset.cache!]!)
}

function modes(): void {
  const root = demo("modes")
  const paper = one(".paper", root)
  let likes = 2
  root.addEventListener("change", ({ target }) => {
    const mode = target as HTMLInputElement
    paper.dataset.mode = mode.value
    for (const says of all("[data-says]", root)) says.textContent = mode.dataset[says.dataset.says!]!
    say("[data-mode-name]", one("b", mode.parentElement!).textContent!)
    likes = 2
    say("[data-likes]", "Likes 2")
  })
  one("[data-likes]").addEventListener("click", () => {
    if (paper.dataset.mode !== "free") say("[data-likes]", `Likes ${++likes}`)
  })
}

function chat(): void {
  for (const form of all("[data-chat]"))
    onSubmit(form, () => {
      const field = one<HTMLInputElement>("input", form)
      const text = field.value.trim()
      if (!text) return
      for (const list of all("[data-messages]")) {
        const item = document.createElement("li")
        const name = document.createElement("b")
        name.textContent = form.dataset.chat!
        item.append(name, ` ${text}`)
        list.append(item)
        while (list.children.length > 20) list.firstElementChild!.remove()
        list.scrollTop = list.scrollHeight
      }
      field.value = ""
      say("[data-sent]", "publish(room, message) reached 2 peers")
    })
}

function rows(): void {
  const form = demo("rows")
  const body = one("tbody", form)
  const field = one<HTMLInputElement>("[name=title]", form)
  let next = 4
  const ran = (verb: string, id: string | number, status: number, sql: string) => {
    say("[data-verb]", verb)
    say("[data-url]", `/api/todos${id && `/${id}`}`)
    say("[data-row-status]", status)
    say("[data-sql]", sql)
  }
  const idOf = (target: EventTarget | null) => (target as HTMLElement).closest<HTMLElement>("[data-row]")!.dataset.row!
  body.addEventListener("change", ({ target }) => {
    const id = idOf(target)
    ran("PATCH", id, 200, `update todos set done = 1 - done where id = ${id}`)
  })
  body.addEventListener("click", ({ target }) => {
    if (!(target as HTMLElement).matches(".del")) return
    const id = idOf(target)
    one(`[data-row="${id}"]`, body).remove()
    ran("DELETE", id, 200, `delete from todos where id = ${id}`)
    field.focus()
  })
  onSubmit(form, () => {
    const title = field.value.trim()
    if (!title) return field.focus()
    const row = one<HTMLTemplateElement>("template", form).content.firstElementChild!.cloneNode(true) as HTMLElement
    const [id, name] = row.children
    row.dataset.row = id!.textContent = String(next++)
    name!.textContent = title
    for (const control of all("[aria-label]", row)) control.ariaLabel += title
    if (body.children.length > 6) body.firstElementChild!.remove()
    body.append(row)
    ran("POST", "", 201, `insert into todos (title) values ('${title.replaceAll("'", "''")}')`)
    field.value = ""
  })
}

/** Whether a field of a cron line, `*`, `*` with a step or a number, holds `value`. */
const holds = (field: string, value: number): boolean =>
  field === "*" || (field.startsWith("*/") ? value % Number(field.slice(2)) === 0 : Number(field) === value)

function schedule(): void {
  const root = one(".cron")
  const show = () => {
    const [minute, hour, , , day] = one<HTMLInputElement>(":checked", root)
      .value.replace("@daily", "0 0 * * *")
      .split(" ")
    const time = new Date()
    time.setUTCSeconds(0, 0)
    const runs: string[] = []
    while (runs.length < 3) {
      time.setUTCMinutes(time.getUTCMinutes() + 1)
      if (holds(minute!, time.getUTCMinutes()) && holds(hour!, time.getUTCHours()) && holds(day!, time.getUTCDay()))
        runs.push(
          time.toLocaleString("en-GB", {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
          }),
        )
    }
    one("[data-runs]", root).innerHTML = runs.map((run) => `<li>${run}</li>`).join("")
  }
  show()
  root.addEventListener("change", show)
}

function modules(): void {
  const root = demo("modules")
  root.addEventListener("click", ({ target }) => {
    const button = (target as Element).closest(".mod")
    if (!button) return
    button.ariaPressed = String(button.ariaPressed !== "true")
    const setup = moduleSetup(
      all(".mod[aria-pressed=true]", root).map(({ dataset }) => ({
        name: dataset.module!,
        options: dataset.options ?? "",
        kind: dataset.kind!,
        react: "react" in dataset,
      })),
    )
    say("[data-setup=command]", setup.command)
    say("[data-setup=output]", setup.output)
    one("[data-setup=config]", root).innerHTML = setup.config
  })
}

/** The commands for the way and the framework that are chosen. */
function move(): void {
  const root = demo("move")
  const from = one<HTMLInputElement>(":checked", root)
  const way = one("[aria-selected=true]", root)
  const { page, command } = from.dataset
  const byHand = way.dataset.command === undefined
  const guide = `<a href="${page}">the ${from.value} guide</a>`
  const panel = one("[role=tabpanel]", root)
  panel.hidden = false
  panel.setAttribute("aria-labelledby", way.id)
  one("[data-copy]", panel).hidden = byHand && !command
  say("[data-move]", way.dataset.command ?? command ?? `# no codemod for ${from.value} yet`)
  one("[data-move-note]", root).innerHTML = !byHand
    ? `The plugin reads ${guide} and works on a new branch.`
    : command
      ? `It writes hamur-migration.md: what your app uses, where, and what replaces it. Then follow ${guide}.`
      : `Follow ${guide} row by row.`
}

/** The demos below the first screen of the home page; their markup is the page's. */
export default defineIsland({
  render: () => "",
  hydrate() {
    for (const start of [routing, handler, cache, modes, chat, rows, schedule, modules]) start()
    demo("move").addEventListener("change", move)
  },
})
