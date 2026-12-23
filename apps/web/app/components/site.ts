import { THEME_KEY } from "../../lib/theme.ts"
import { all, still } from "../utils/dom.ts"

type Stop = () => void

const isDark = () => document.documentElement.dataset.theme === "dark"

function theme(target: Element | null): void {
  const toggle = document.querySelector("[data-theme-toggle]")!
  if (target) {
    const next = isDark() ? "light" : "dark"
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {}
  }
  toggle.setAttribute("aria-pressed", String(isDark()))
}

const dialogOf = (name: string) => document.querySelector<HTMLDialogElement>(`[data-dialog=${name}]`)!

/** The menu of a narrow screen gets a copy of the menu beside the page when it opens for the first time. */
function open(name: string): void {
  const dialog = dialogOf(name)
  if (name === "menu") {
    const menu = dialog.querySelector("[data-menu]")!
    const side = document.querySelector(".ds-side > nav")
    if (side && menu.children.length === 2) {
      const copy = side.cloneNode(true) as Element
      copy.removeAttribute("class")
      menu.append(copy)
    }
  }
  dialog.showModal()
  if (name === "search") dialog.querySelector<HTMLElement>("[data-search-input]")!.focus()
}

const SAID_FOR = 1500

async function copy(button: HTMLElement): Promise<void> {
  const box = button.closest(".u-codeblock, .u-cmd, [data-copy-box]")!
  const from = box.querySelector("[role=tabpanel]:not([hidden]) code") ?? box.querySelector("pre, code")!
  let said = "Copied"
  try {
    await navigator.clipboard.writeText(from.textContent)
  } catch {
    getSelection()?.selectAllChildren(from)
    said = "Selected"
  }
  const label = (button.dataset.label ??= button.textContent)
  button.textContent = said
  setTimeout(() => (button.textContent = label), SAID_FOR)
}

const RUN_TIME = 3400
let frame = 0

/** Plays the CI run of the strip above the footer: each key lights when its job ended. */
function playRun(strip: HTMLElement): void {
  if (still()) return
  const find = (name: string) => strip.querySelector<HTMLElement>(`[data-${name}]`)!
  const [run, label, result, note, number] = ["run", "run-label", "r", "m", "n"].map(find) as HTMLElement[]
  const texts = (strip.dataset.texts ??= JSON.stringify([label, result, note, number].map((part) => part!.textContent)))
  const end = Number(strip.dataset.end)
  const jobs = all(".sv-ci-keys li", strip).map((key) => ({
    key,
    at: Number(key.dataset.at),
    length: Number(key.dataset.d),
    tests: Number(key.dataset.p),
  }))
  cancelAnimationFrame(frame)
  run!.dataset.on = ""
  label!.textContent = "Playing it again"
  result!.textContent = "tests passed"
  const from = performance.now()
  const step = (now: number) => {
    const second = Math.min(1, (now - from) / RUN_TIME) * end
    let passed = 0
    for (const { key, at, length, tests } of jobs) {
      const state = second >= at + length ? "ok" : second >= at ? "run" : "off"
      if (key.dataset.s !== state) key.dataset.s = state
      passed += tests * Math.max(0, Math.min(1, (second - at) / length))
    }
    number!.textContent = Math.round(passed).toLocaleString("en-US")
    note!.textContent = `Minute ${Math.floor(second / 60)} of ${Math.round(end / 60)} on`
    if (second < end) {
      frame = requestAnimationFrame(step)
      return
    }
    delete run!.dataset.on
    const before = JSON.parse(texts) as string[]
    ;[label, result, note, number].forEach((part, at) => (part!.textContent = before[at]!))
    find("ci-status").textContent = `${before[3]} ${before[1]}`
  }
  frame = requestAnimationFrame(step)
}

/** Marks the heading whose part is at the top of the screen: the last one that passed the line where a link to it stops. */
function headings(): Stop {
  const links = all<HTMLAnchorElement>(".ds-toc a")
  if (!links.length) return () => {}
  const parts = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))))
  const page = document.documentElement
  let here = -1
  const mark = () => {
    // The browser may stop a heading a fraction of a pixel below the padding.
    const line = parseFloat(getComputedStyle(page).scrollPaddingTop) + 2
    const passed = parts.findLastIndex((part) => part && part.getBoundingClientRect().top <= line)
    // At the end of the page a heading that was asked for can be too low to reach the line.
    const isEnd = scrollY + innerHeight >= page.scrollHeight - 2
    const asked = isEnd ? links.findIndex((link) => link.hash === location.hash) : -1
    const at = Math.max(0, passed, asked)
    if (at === here) return
    links[here]?.removeAttribute("aria-current")
    links[at]!.setAttribute("aria-current", "location")
    here = at
    const list = links[at]!.closest("ul")!
    if (list.scrollHeight > list.clientHeight)
      list.scrollTop = links[at]!.offsetTop - list.offsetTop - list.clientHeight / 2
  }
  addEventListener("scroll", mark, { passive: true })
  addEventListener("hashchange", mark)
  mark()
  return () => {
    removeEventListener("scroll", mark)
    removeEventListener("hashchange", mark)
  }
}

/** Shows the page the reader is on in the menu beside it. */
function showCurrentPage(): void {
  const side = document.querySelector<HTMLElement>(".ds-side")
  const page = side?.querySelector("[aria-current]")
  if (!side || !page) return
  const top = page.getBoundingClientRect().top - side.getBoundingClientRect().top
  if (top > side.clientHeight - 80) side.scrollTop = top - side.clientHeight / 2
}

/** What every page has: the theme, the dialogs, Copy, the CI run and the place in the page. */
export default (): Stop => {
  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return
    const { target } = event
    const opener = target.closest<HTMLElement>("[data-open]")
    if (opener) return open(opener.dataset.open!)
    const button = target.closest<HTMLElement>("[data-copy]")
    if (button) return void copy(button)
    if (target.closest("[data-theme-toggle]")) return theme(target)
    const run = target.closest("[data-run]")
    if (run) return playRun(run.closest<HTMLElement>(".sv-ci")!)
    const dialog = target.closest("dialog")
    if (dialog && (target === dialog || target.closest("[data-close], a"))) dialog.close()
  }
  const onKeydown = (event: KeyboardEvent) => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return
    event.preventDefault()
    const dialog = dialogOf("search")
    if (dialog.open) dialog.close()
    else open("search")
  }
  theme(null)
  showCurrentPage()
  const stop = headings()
  document.addEventListener("click", onClick)
  document.addEventListener("keydown", onKeydown)
  return () => {
    stop()
    cancelAnimationFrame(frame)
    document.removeEventListener("click", onClick)
    document.removeEventListener("keydown", onKeydown)
  }
}
