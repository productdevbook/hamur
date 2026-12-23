import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import { gzipSync } from "node:zlib"
// @ts-expect-error jsdom has no type declarations
import { JSDOM } from "jsdom"
import type { LazyRoute } from "../app/routes.ts"
import { resolveCsp } from "../config/defaults.ts"
import { cspHash } from "../shared/csp.ts"
import { createAppHandler } from "./handler.ts"
import type { RenderContext } from "../adapter/types.ts"
import { releaseTaps, type EarlyTaps } from "../app/early-taps.ts"
import { earlyTapsSource } from "../build/modules/server-entry.ts"
import { earlyTapsText } from "./document.ts"

const globals = globalThis as unknown as Record<string, unknown>
const saved = { Event: globals.Event, taps: globals.__hamur_taps }

let dom: { window: Window & typeof globalThis }
let log: string[]

/** A page whose head ran the script for `rootId`, or for its islands alone, before `body` was parsed. */
function page(body: string, rootId: string | undefined): Document {
  dom = new JSDOM("<!doctype html><head></head><body></body>", { runScripts: "outside-only", url: "http://localhost/" })
  const { window } = dom
  ;(window as unknown as { setTimeout: unknown }).setTimeout = setTimeout
  window.eval(earlyTapsText(earlyTapsSource(), "hamur", rootId))
  globals.__hamur_taps = (window as unknown as Record<string, unknown>).__hamur_taps
  globals.Event = window.Event
  window.document.body.innerHTML = body
  log = []
  return window.document
}

const get = <T extends HTMLElement = HTMLInputElement>(id: string) => dom.window.document.getElementById(id) as T
const held = () => (globals.__hamur_taps as EarlyTaps).held.length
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
  globals.__hamur_taps = saved.taps
})

test("the script is one small function, the same text on every page of an app", () => {
  const text = earlyTapsText(earlyTapsSource(), "hamur", "app")
  expect(text).toBe(earlyTapsText(earlyTapsSource(), "hamur", "app"))
  expect(text).not.toContain("</")
  expect(gzipSync(text).length).toBeLessThan(700)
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
  await releaseTaps(get("app"))
  expect(log).toEqual(["b click", "a click"])
  expect(early).toBe(2)
  await releaseTaps(get("app"))
  click("a")
  expect(log).toEqual(["b click", "a click", "a click"])
})

test("a pointer's click comes back with its press; a keyboard's does not", async () => {
  page(`<div id="app"><button id="a">A</button><button id="b">B</button></div>`, "app")
  for (const id of ["a", "b"]) hear(id, "pointerdown", "mousedown", "pointerup", "mouseup", "click")
  click("a", { detail: 1 })
  click("b")
  await releaseTaps(get("app"))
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
  await releaseTaps(get("app"))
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
  await releaseTaps(get("app"))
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
  await releaseTaps(get("app"))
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
  await releaseTaps(get("app"))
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
  await releaseTaps(get("app"))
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
  await releaseTaps(get("two"))
  click("a")
  expect(log.slice(2)).toEqual(["b click"])
  await releaseTaps(get("one"))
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
  ;(globals.__hamur_taps as EarlyTaps).lazy.add(get("part"))
  await releaseTaps(get("app"))
  expect(log).toEqual(["b click"])
  await releaseTaps(get("part"))
  expect(log).toEqual(["b click", "a click"])
  click("a")
  expect(log).toHaveLength(3)
})

const TAPS = "function earlyTaps(){}"
const pageText = earlyTapsText(TAPS, "hamur", "r")
const manifest = { entry: "/_hamur/e.js", css: [], routes: {}, importMap: { "#a": "/_hamur/a.js" } }

async function documentOf(
  meta: Record<string, unknown> | undefined,
  options: Partial<Parameters<typeof createAppHandler>[0]> = {},
) {
  const route: LazyRoute = {
    name: "index",
    path: "/",
    children: [],
    component: async () => ({ default: "index", ...(meta ? { meta } : {}) }),
  }
  const response = await createAppHandler({
    routes: [route],
    adapter: {
      render: async (ctx: RenderContext) => {
        ctx.head.push({ script: [{ src: "/head.js" }] })
        return { body: `<p>${ctx.route.name}</p>` }
      },
    } as never,
    rootId: "r",
    manifest,
    earlyTaps: TAPS,
    ...options,
  }).fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  return { response, text: await response.text() }
}

test("a page that hydrates runs the script after its import map and before its entry and the app's own head; one without client code has none", async () => {
  const { text } = await documentOf(undefined)
  const at = text.indexOf(`<script>${pageText}</script>`)
  expect(at).toBeGreaterThan(text.indexOf("<meta charset"))
  expect(at).toBeGreaterThan(text.indexOf('type="importmap"'))
  expect(at).toBeLessThan(text.indexOf('src="/head.js"'))
  expect(at).toBeLessThan(text.indexOf('src="/_hamur/e.js"'))
  expect(text.split("earlyTaps").length).toBe(2)
  expect((await documentOf({ scripts: false })).text).not.toContain("earlyTaps")
  expect((await documentOf({ hydrate: "islands" })).text).not.toContain("earlyTaps")
  expect((await documentOf(undefined, { ssr: false })).text).not.toContain("earlyTaps")
  expect((await documentOf(undefined, { earlyTaps: undefined })).text).not.toContain("earlyTaps")
})

test("the script carries the request's nonce, and a hash policy lists its hash", async () => {
  const strict = await documentOf(undefined, { server: { csp: resolveCsp({ mode: "nonce" }) } })
  const nonce = strict.response.headers.get("content-security-policy")!.match(/'nonce-([^']+)'/)![1]
  expect(strict.text).toContain(`<script nonce="${nonce}">${pageText}</script>`)
  const hashed = await documentOf(undefined, { server: { csp: resolveCsp({ mode: "hash" }) } })
  expect(hashed.response.headers.get("content-security-policy")).toContain(await cspHash(pageText))
})
