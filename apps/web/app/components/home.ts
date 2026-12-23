import type { BenchResult } from "../../build/home-source.ts"
import { METRICS, barList, barsOf } from "../../lib/bench.ts"
import { lamp } from "../../lib/parts.ts"
import { all, one, pickOne } from "../utils/dom.ts"
import { listenToTabs } from "../utils/tabs.ts"
import { Wires } from "../utils/wires.ts"

const BOOKS: Record<string, { title: string; reviews: number }> = {
  dune: { title: "Dune", reviews: 1 },
  emma: { title: "Emma", reviews: 0 },
}
const MOVED: Record<string, string> = { "emma-1815": "emma" }
const PARTS = ["book", "reviews"] as const
/** How long the sample's `listReviews` takes. */
const REVIEWS_MS = 300

/** The first screen: the page shows what is plugged in. */
function books(): () => void {
  const wires = new Wires(one("[data-wires]"))
  const plugged = { book: true, reviews: true }
  const [title, reviews, log, url, hint] = ["title", "reviews", "log", "url", "hint"].map((name) =>
    one(`[data-${name}]`),
  ) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement]
  let book = "emma"
  let turn = 0

  const say = (element: HTMLElement, text: string, gone = false) => {
    element.textContent = text
    element.classList.toggle("sv-gone", gone)
  }
  const answer = (status: number) => (one(".sv-addr .sv-lamp").outerHTML = lamp(status))
  const note = (html: string) => log.insertAdjacentHTML("beforeend", `<span>${html}</span>`)

  /** One request; a newer one ends it. */
  async function ask(): Promise<void> {
    const mine = ++turn
    const show = (id: string) => (url.textContent = `localhost:3000/books/${id}`)
    const ended = async (work: Promise<unknown>) => {
      await work
      return mine !== turn
    }
    const trip = async () => {
      await wires.pulse("book", 200)
      await wires.pulse("book", 200, true)
    }
    let id = book
    show(id)
    log.replaceChildren()
    if (plugged.book) {
      if (await ended(trip())) return
      const to = MOVED[id]
      if (to) {
        note(`${lamp(301)} /books/${to}`)
        id = to
        show(id)
        if (await ended(trip())) return
      }
      if (!BOOKS[id]) {
        note(lamp(404))
        answer(404)
        say(title, "404")
        return say(reviews, "No such book")
      }
      say(title, BOOKS[id]!.title)
    } else say(title, "No book: its cable is out", true)
    note(lamp(200))
    answer(200)
    if (!plugged.reviews) return say(reviews, "No reviews: their cable is out", true)
    say(reviews, "Loading reviews")
    void wires.pulse("reviews", REVIEWS_MS, true)
    if (await ended(new Promise((done) => setTimeout(done, REVIEWS_MS)))) return
    const number = BOOKS[MOVED[id] ?? id]?.reviews ?? 0
    say(reviews, `${number} ${number === 1 ? "review" : "reviews"}`)
    note(`reviews ${REVIEWS_MS} ms later`)
  }

  for (const part of PARTS) {
    const [from, to] = [one(`[data-port=page-${part}]`), one(`[data-port=srv-${part}]`)]
    wires.set(part, from, to)
    wires.drag(part, from, to, (on) => {
      plugged[part] = on
      from.setAttribute("aria-pressed", String(on))
      from.closest(".sv-row")!.toggleAttribute("data-out", !on)
      wires.set(part, from, on ? to : null)
      hint.textContent =
        plugged.book && plugged.reviews
          ? "Pull a plug out, or press it: the page loses that part."
          : "Press the socket again to plug it back in."
      void ask()
    })
  }
  pickOne(one(".sv-ask .sv-caps"), (key) => {
    book = key.dataset.book!
    void ask()
  })
  return () => {
    turn++
    wires.stop()
  }
}

/** The cache: what each of its lights was answered from. */
function cache(): void {
  const lights = all(".sv-leds i")
  const lines = one("[data-lines]")
  let state = "HIT"
  let rendered = 1
  let asked = lights.filter((light) => light.dataset.l).length
  const note = (html: string) => {
    lines.insertAdjacentHTML("beforeend", `<p>${html}</p>`)
    while (lines.children.length > 6) lines.firstElementChild!.remove()
  }
  const steps: Record<string, () => void> = {
    ask() {
      if (asked === lights.length) {
        asked = rendered = 0
        state = "MISS"
        for (const light of lights) delete light.dataset.l
      }
      if (state !== "HIT") rendered++
      lights[asked++]!.dataset.l = state
      note(`GET /blog/hello <b>200</b> <span>x-hamur-cache:</span> <em>${state}</em>`)
      state = "HIT"
      one("[data-rendered]").textContent = String(rendered)
      one("[data-answered]").textContent = String(asked)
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
  for (const key of all("[data-do]")) key.addEventListener("click", steps[key.dataset.do!]!)
}

/** Two windows on one topic: what one sends, both show. */
function chat(): void {
  const windows = all<HTMLFormElement>("[data-chat]")
  for (const form of windows)
    form.addEventListener("submit", (event) => {
      event.preventDefault()
      const input = one<HTMLInputElement>("input", form)
      const text = input.value.trim()
      if (!text) return input.focus()
      input.value = ""
      for (const other of windows) {
        const line = document.createElement("li")
        const name = document.createElement("b")
        name.textContent = form.dataset.chat!
        line.append(name, text)
        line.toggleAttribute("data-me", other === form)
        const list = one("ol", other)
        list.append(line)
        while (list.children.length > 12) list.firstElementChild!.remove()
      }
      one("[data-sent]").textContent = "publish(room, message) reached 2 peers"
    })
}

function benchmarks(): () => void {
  const box = one("[data-bench]")
  const results = JSON.parse(box.dataset.bench!) as Record<string, BenchResult[]>
  const tabs = all("[role=tab]", box)
  let metric = METRICS[0]!
  let library = "react"
  const show = () => {
    one("[data-metric-name]").textContent = metric.name
    one("[data-metric-way]").textContent = metric.high ? "Longer is better" : "Shorter is better"
    one("[data-bars]").innerHTML = barList(barsOf(results[library]!, metric))
  }
  pickOne(one(".sv-caps", box), (key) => {
    library = key.dataset.results!
    show()
  })
  return listenToTabs((tab) => {
    metric = METRICS[tabs.indexOf(tab)]!
    one("#metric").setAttribute("aria-labelledby", tab.id)
    show()
  })
}

/** What the home page lets the reader try. */
export default () => {
  pickOne(one("[data-libs]"), ({ dataset: { lib } }) => {
    for (const code of all("[data-lib-code]")) code.hidden = code.dataset.libCode !== lib
    one("[data-lib-package]").textContent = `@hamur/adapter-${lib}`
  })
  pickOne(one(".sv-close .sv-caps"), ({ dataset: { init } }) => {
    one("[data-init-command] span").textContent = `--framework ${init}`
  })
  cache()
  chat()
  const stops = [books(), benchmarks()]
  return () => stops.forEach((stop) => stop())
}
