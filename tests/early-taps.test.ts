import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import { brotliCompressSync } from "node:zlib"
// @ts-expect-error jsdom has no type declarations
import { JSDOM } from "jsdom"
import { earlyTaps, holdPendingParts } from "../packages/hamur/src/app/early-taps.ts"
import { whenTriggered } from "../packages/hamur/src/app/hydrate-on.ts"
import * as replay from "../packages/hamur/src/app/replay-taps.ts"
import { earlyTapsSource } from "../packages/hamur/src/build/modules/server-entry.ts"
import { earlyTapsText } from "../packages/hamur/src/runtime/document.ts"

const globals = globalThis as unknown as Record<string, unknown>
const saved = { Event: globals.Event, taps: globals.__hamur_taps, document: globals.document }

const BUDGET = 811

let dom: { window: Window & typeof globalThis }
let log: string[]

/** A page whose head ran the script for `rootId`, or for its islands alone, before `body` was parsed. */
function page(body: string, rootId: string | undefined): Document {
  dom = new JSDOM("<!doctype html><head></head><body></body>", { runScripts: "outside-only", url: "http://localhost/" })
  const { window } = dom
  ;(window as unknown as { setTimeout: unknown }).setTimeout = setTimeout
  window.eval(earlyTapsText(earlyTapsSource(), "hamur", rootId === undefined ? { replay: "/replay.js" } : { rootId }))
  globals.__hamur_taps = (window as unknown as Record<string, unknown>).__hamur_taps
  earlyTaps()!.load = async () => replay
  globals.Event = window.Event
  globals.document = window.document
  window.document.body.innerHTML = body
  log = []
  return window.document
}

const get = <T extends HTMLElement = HTMLInputElement>(id: string) => dom.window.document.getElementById(id) as T
const held = () => earlyTaps()!.held.length
/** As the app, an island or a lazy part does once it hydrated. */
async function release(el: Element) {
  earlyTaps()!(el)
  for (let i = 0; i < 40; i++) await Promise.resolve()
}
const click = (id: string, init: MouseEventInit = {}) => {
  const event = new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, composed: true, ...init })
  get(id).dispatchEvent(event)
  return event
}
const hear = (id: string, ...types: string[]) => {
  for (const type of types)
    get(id).addEventListener(type, (event) => {
      const { value, checked, type: kind } = event.target as HTMLInputElement
      log.push(`${id} ${type}${type === "change" ? ` ${/checkbox|radio/.test(kind) ? checked : value}` : ""}`)
      if (type === "submit") event.preventDefault()
    })
}
const typed = (id: string, value: string) => {
  get(id).value = value
  get(id).dispatchEvent(new dom.window.Event("input", { bubbles: true }))
}

beforeEach(() => jest.useFakeTimers())
afterEach(() => {
  jest.useRealTimers()
  dom?.window.close()
  globals.Event = saved.Event
  globals.document = saved.document
  globals.__hamur_taps = saved.taps
})

test("the script is one small function, the same text on every page of an app", () => {
  const text = earlyTapsText(earlyTapsSource(), "hamur", { rootId: "app" })
  expect(text).toBe(earlyTapsText(earlyTapsSource(), "hamur", { rootId: "app" }))
  expect(text).not.toContain("</")
  // On every page that hydrates.
  expect(brotliCompressSync(text).length).toBeLessThanOrEqual(BUDGET)
})

test("a click before hydration reaches no listener, and its element once after it, in the order of the clicks", async () => {
  const document = page(`<div id="app"><button id="a"><b id="in">A</b></button><p id="b">B</p></div>`, "app")
  let early = 0
  document.addEventListener("click", () => early++)
  hear("a", "click")
  hear("b", "click")
  click("b")
  click("in")
  click("in")
  expect([early, log]).toEqual([0, []])
  await release(get("app"))
  expect(log).toEqual(["b click", "a click"])
  expect(early).toBe(2)
  await release(get("app"))
  click("a")
  expect(log).toEqual(["b click", "a click", "a click"])
})

test("a pointer's click comes back with its press; a keyboard's does not", async () => {
  page(`<div id="app"><button id="a">A</button><button id="b">B</button></div>`, "app")
  for (const id of ["a", "b"]) hear(id, "pointerdown", "mousedown", "pointerup", "mouseup", "click")
  click("a", { detail: 1 })
  click("b")
  await release(get("app"))
  expect(log).toEqual(["a pointerdown", "a mousedown", "a pointerup", "a mouseup", "a click", "b click"])
})

test("what the browser answers itself passes: links, summaries, text fields, popovers, commands and forms with an action", () => {
  page(
    `<div id="app"><a id="link" href="#x">L</a><details><summary id="summary">S</summary></details>
    <input id="text"><select id="select"></select><button id="popover" popovertarget="p">P</button>
    <button id="command" commandfor="p" command="show-modal">C</button>
    <form action="/go"><button id="go">Go</button></form><form><button id="to" formaction="/to">To</button></form></div>`,
    "app",
  )
  const ids = ["link", "summary", "text", "select", "popover", "command", "go", "to"]
  for (const id of ids) {
    let heard = false
    get(id).addEventListener("click", (event) => {
      heard = true
      expect(event.defaultPrevented).toBe(false)
      event.preventDefault()
    })
    click(id)
    expect([id, heard]).toEqual([id, true])
  }
  expect(held()).toBe(0)
})

test("a form without an action is submitted after hydration, by its button or by Enter, with what was typed before", async () => {
  page(
    `<div id="app"><form id="f"><input id="q" name="q"><button id="send">Send</button></form><form id="g"><input id="r"></form></div>`,
    "app",
  )
  hear("f", "submit")
  hear("g", "submit")
  hear("q", "input", "change")
  hear("send", "click")
  typed("q", "a")
  typed("q", "ab")
  expect(click("send").defaultPrevented).toBe(true)
  const enter = new dom.window.Event("submit", { bubbles: true, cancelable: true })
  get("g").dispatchEvent(enter)
  expect(enter.defaultPrevented).toBe(true)
  await release(get("app"))
  expect(log).toEqual(["q input", "q change ab", "send click", "f submit", "g submit"])
})

test("a field that hydration reset gets the visitor's value back, set past the element's own property", async () => {
  page(`<div id="app"><input id="q"><select id="s"><option>a</option><option>b</option></select></div>`, "app")
  const proto = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")!
  typed("q", "abc")
  typed("s", "b")
  get("q").value = ""
  get("s").value = "a"
  const tracked: string[] = []
  Object.defineProperty(get("q"), "value", {
    configurable: true,
    get: () => proto.get!.call(get("q")),
    set: (value: string) => {
      tracked.push(value)
      proto.set!.call(get("q"), value)
    },
  })
  hear("q", "change")
  hear("s", "change")
  await release(get("app"))
  expect(log).toEqual(["q change abc", "s change b"])
  expect(tracked).toEqual([""])
})

test("each toggle of a checkbox comes back, whatever hydration left it at", async () => {
  page(`<div id="app"><label id="l"><input type="checkbox" id="c">C</label></div>`, "app")
  click("c")
  expect(get("c").checked).toBe(true)
  click("l")
  click("c")
  expect(get("c").checked).toBe(true)
  get("c").checked = false
  hear("c", "click", "change")
  await release(get("app"))
  expect(log.filter((line) => line.includes("change"))).toEqual(["c change true", "c change false", "c change true"])
  expect(log.filter((line) => line === "c click")).toHaveLength(3)
  expect(get("c").checked).toBe(true)
})

test("an element that hydration replaced gets nothing, and one that streamed in late is held as any other", async () => {
  const document = page(`<div id="app"><button id="a">A</button></div>`, "app")
  get("app").insertAdjacentHTML("beforeend", `<button id="late">Late</button>`)
  const old = get("a")
  hear("a", "click")
  hear("late", "click")
  click("a")
  click("late")
  const next = document.createElement("button")
  next.id = "a"
  old.replaceWith(next)
  hear("a", "click")
  await release(get("app"))
  expect(log).toEqual(["late click"])
})

test("without hydration a tap is let go after 10 s: the page's own listener and the form get it once", async () => {
  page(`<div id="app"><button id="a">A</button><form id="f"><button id="send">Send</button></form></div>`, "app")
  hear("a", "click")
  hear("f", "submit")
  click("a")
  jest.advanceTimersByTime(5_000)
  click("send")
  jest.advanceTimersByTime(5_000)
  expect(log).toEqual(["a click"])
  jest.advanceTimersByTime(5_000)
  expect(log).toEqual(["a click", "f submit"])
  await release(get("app"))
  expect(log).toHaveLength(2)
})

test("on an island page only the server's islands hold, each until it hydrated", async () => {
  page(
    `<button id="out">O</button><hamur-island ssr id="one"><button id="a">A</button></hamur-island><hamur-island ssr id="two"><button id="b">B</button></hamur-island><hamur-island id="made"><button id="c">C</button></hamur-island>`,
    undefined,
  )
  for (const id of ["out", "a", "b", "c"]) hear(id, "click")
  for (const id of ["a", "b", "out", "c"]) click(id)
  expect(log).toEqual(["out click", "c click"])
  await release(get("two"))
  click("a")
  expect(log.slice(2)).toEqual(["b click"])
  await release(get("one"))
  expect(log.slice(2)).toEqual(["b click", "a click"])
})

test("a part that waits for its trigger keeps its taps when the page around it hydrates", async () => {
  page(
    `<div id="app"><hamur-hydrate id="part"><button id="a">A</button></hamur-hydrate><button id="b">B</button></div>`,
    "app",
  )
  hear("a", "click")
  hear("b", "click")
  click("a")
  click("b")
  void whenTriggered(get("part"), "load")
  await release(get("app"))
  expect(log).toEqual(["b click"])
  await release(get("part"))
  expect(log).toEqual(["b click", "a click"])
  click("a")
  expect(log).toHaveLength(3)
})

test("a tap held for a part or an island is known to its interaction trigger, and code that does not load leaves later taps alone", async () => {
  page(
    `<div id="app"><hamur-hydrate id="part"><button id="a">A</button></hamur-hydrate><hamur-island ssr id="one"><button id="b">B</button></hamur-island></div>`,
    "app",
  )
  hear("b", "click")
  click("a")
  click("b")
  let fired = false
  void whenTriggered(get("part"), "interaction").then(() => (fired = true))
  await Promise.resolve()
  expect(fired).toBe(true)
  expect(get("one")).toHaveProperty("hamurTapped", true)
  earlyTaps()!.load = () => Promise.reject(new Error("offline"))
  await release(get("one"))
  expect(log).toEqual(["b click"])
  click("b")
  jest.advanceTimersByTime(10_000)
  expect(log).toEqual(["b click", "b click"])
})

test("a submission keeps its button, and an address of the form or of the button is the browser's", async () => {
  page(
    `<div id="app"><form id="f"><button id="keep" name="do" value="keep">K</button><button id="remove" name="do" value="remove">R</button>
    <button id="to" formaction="/to">T</button><button id="shut" formmethod="dialog">S</button></form></div>`,
    "app",
  )
  const sent: Array<string | undefined> = []
  get("f").addEventListener("submit", (event) => {
    event.preventDefault()
    sent.push((event as SubmitEvent).submitter?.id)
  })
  const form = get<HTMLFormElement>("f")
  form.requestSubmit(get<HTMLButtonElement>("remove"))
  form.requestSubmit()
  expect(sent).toEqual([])
  form.requestSubmit(get<HTMLButtonElement>("to"))
  click("shut")
  expect(sent).toEqual(["to", "shut"])
  await release(get("app"))
  expect(sent.slice(2).map((id) => id || undefined)).toEqual(["remove", undefined])
})

test("a second click counts unless it comes straight after the first on the same element", async () => {
  page(`<div id="app"><button id="a">A</button><button id="b">B</button><input id="q"></div>`, "app")
  for (const id of ["a", "b"]) hear(id, "click")
  hear("q", "change")
  for (const id of ["a", "a", "b", "a"]) click(id)
  typed("q", "x")
  click("a")
  await release(get("app"))
  expect(log).toEqual(["a click", "b click", "a click", "q change x", "a click"])
})

test("every choice of a list comes back, a form is reset once, and a press is stopped with its click", async () => {
  page(
    `<div id="app"><select id="s" multiple><option>x</option><option>y</option><option>z</option></select>
    <form id="f"><input id="q"><button type="reset" id="r">R</button></form></div>`,
    "app",
  )
  hear("f", "reset")
  hear("r", "mousedown", "click")
  const list = get<HTMLSelectElement>("s")
  list.options[0]!.selected = list.options[2]!.selected = true
  list.dispatchEvent(new dom.window.Event("change", { bubbles: true }))
  list.selectedIndex = -1
  typed("q", "old")
  get("r").dispatchEvent(new dom.window.MouseEvent("mousedown", { bubbles: true }))
  click("r", { detail: 1 })
  expect([log, get("q").value]).toEqual([[], "old"])
  await release(get("app"))
  expect(log).toEqual(["r mousedown", "r click", "f reset"])
  expect([...list.selectedOptions].map((option) => option.value)).toEqual(["x", "z"])
  expect(get("q").value).toBe("")
})

test("a page or an island that will not hydrate gives its taps to the browser at once, and a visitor who leaves takes them along", async () => {
  page(`<div id="app"><button id="a">A</button><form id="f"><button id="send">S</button></form></div>`, "app")
  hear("a", "click")
  hear("f", "submit")
  click("send")
  dom.window.dispatchEvent(new dom.window.Event("pagehide"))
  click("a")
  earlyTaps()!(get("app"), true)
  expect(log).toEqual(["a click"])
  click("send")
  expect(log).toEqual(["a click", "f submit"])
})

test("a part whose code still loads keeps its taps, held after the page hydrated too, and the rest gets its own", async () => {
  page(
    `<div id="app"><button id="a">A</button><!--$--><p><button id="b">B</button></p><!--$--><i></i><!--/$--><button id="c">C</button><!--/$--><button id="d">D</button></div>`,
    "app",
  )
  for (const id of ["a", "b", "c", "d"]) hear(id, "click")
  const start = [...get("app").childNodes].find((node) => node.nodeType === 8)!
  let pending: Node[] = [start]
  holdPendingParts(() => pending)
  click("b")
  click("a")
  await release(get("app"))
  expect(log).toEqual(["a click"])
  click("c")
  click("d")
  expect(log).toEqual(["a click", "d click"])
  pending = []
  jest.advanceTimersByTime(50)
  await release(get("app"))
  expect(log).toEqual(["a click", "d click", "b click", "c click"])
  expect(earlyTaps()!.waits).toBeUndefined()
})

test("text an input method composes is left alone until the composition ends", async () => {
  page(`<div id="app"><input id="q"></div>`, "app")
  hear("q", "change")
  const { InputEvent, CompositionEvent } = dom.window
  get("q").value = "に"
  get("q").dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }))
  await release(get("app"))
  expect(log).toEqual([])
  get("q").value = "日本"
  get("q").dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }))
  expect(log).toEqual(["q change 日本"])
})

test("a media part whose query does not match leaves its taps to the page around it", async () => {
  page(`<div id="app"><hamur-hydrate id="part"><button id="a">A</button></hamur-hydrate></div>`, "app")
  hear("a", "click")
  const saved = globals.matchMedia
  globals.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  try {
    void whenTriggered(get("part"), { media: "(max-width: 1px)" })
  } finally {
    globals.matchMedia = saved
  }
  click("a")
  await release(get("app"))
  expect(log).toEqual(["a click"])
})
