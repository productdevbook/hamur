import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { anchorLike, decideIntercept } from "../app/intercept.ts"
import { startTrigger, type StartFunction } from "./start-trigger.ts"

interface Listener {
  on: "document" | "window"
  type: string
  fn: (event: Event) => void
  capture: boolean
}

const NAME = "__hamur_start"
const holder = globalThis as unknown as Record<string, unknown>
const saved = new Map<string, PropertyDescriptor | undefined>()
let listeners: Listener[] = []
let roots: Record<string, { contains(node: unknown): boolean }> = {}
let assigned: string[] = []
let dir = ""
let entries = 0

function eventTarget(on: Listener["on"]) {
  return {
    addEventListener: (type: string, fn: (event: Event) => void, capture?: boolean) =>
      void listeners.push({ on, type, fn, capture: capture === true }),
    removeEventListener: (type: string, fn: (event: Event) => void, capture?: boolean) => {
      listeners = listeners.filter(
        (entry) => !(entry.on === on && entry.type === type && entry.fn === fn && entry.capture === (capture === true)),
      )
    },
  }
}

beforeEach(() => {
  listeners = []
  roots = {}
  assigned = []
  dir = mkdtempSync(join(tmpdir(), "hamur-start-trigger-"))
  const fakes: Record<string, unknown> = {
    location: {
      href: "http://localhost/docs/",
      origin: "http://localhost",
      assign: (href: string) => assigned.push(href),
    },
    document: { getElementById: (id: string) => roots[id] ?? null, ...eventTarget("document") },
    window: eventTarget("window"),
  }
  for (const [key, value] of Object.entries(fakes)) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
  }
})

afterEach(() => {
  for (const [key, descriptor] of saved) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete holder[key]
  }
  saved.clear()
  delete holder[NAME]
  delete holder.__startTriggerLoads
  delete holder.__startTriggerSettle
  rmSync(dir, { recursive: true, force: true })
})

/** A client entry that counts its loads and exports `started`, settled by the returned function; `failed` exports none, as an entry whose app modules did not load. */
function entry(failed = false): { url: string; settle: () => void } {
  let settle: () => void = () => {}
  holder.__startTriggerSettle = (done: () => void) => void (settle = done)
  const file = join(dir, `entry-${++entries}.mjs`)
  writeFileSync(
    file,
    `globalThis.__startTriggerLoads = (globalThis.__startTriggerLoads ?? 0) + 1;\nexport const started = ${failed ? "undefined" : "new Promise((resolve) => globalThis.__startTriggerSettle(resolve))"};\n`,
  )
  return { url: pathToFileURL(file).href, settle: () => settle() }
}

function anchor(href: string, attrs: Record<string, string> = {}) {
  const all: Record<string, string> = { href, ...attrs }
  const element = {
    getAttribute: (name: string) => all[name] ?? null,
    hasAttribute: (name: string) => name in all,
    closest: (selector: string) =>
      selector === "a[href]"
        ? element
        : selector === "[data-hamur-reload]" && "data-hamur-reload" in all
          ? element
          : null,
  }
  return element
}

function fire(
  type: string,
  link: ReturnType<typeof anchor>,
  extra: Partial<MouseEvent> = {},
  app?: (event: { preventDefault(): void }) => void,
  onWindow?: (event: { preventDefault(): void }) => void,
): { prevented: boolean } {
  const state = { prevented: false }
  const event = {
    type,
    target: { closest: (selector: string) => (selector === "a[href]" ? link : null) },
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    preventDefault() {
      state.prevented = true
      event.defaultPrevented = true
    },
    ...extra,
  }
  const run = (on: Listener["on"], capture: boolean) => {
    for (const listener of listeners.filter(
      (entry) => entry.on === on && entry.type === type && entry.capture === capture,
    ))
      listener.fn(event as unknown as Event)
  }
  run("window", true)
  run("document", true)
  app?.(event)
  run("document", false)
  onWindow?.(event)
  run("window", false)
  return state
}

/** Waits for the entry the trigger imported to evaluate, settles it and awaits each start, so no import outlives the test. */
async function finish(settle: () => void, ...starts: StartFunction[]): Promise<void> {
  while (loads() === 0) await Bun.sleep(1)
  settle()
  await Promise.all(starts.map((start) => start()))
}

const loads = () => (holder.__startTriggerLoads as number | undefined) ?? 0
const startOf = () => holder[NAME] as StartFunction

test("a hover or focus of an app link imports the entry once; every call returns the same start", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  fire("pointerover", anchor("/docs/guide"))
  fire("focusin", anchor("/docs/api"))
  const first = startOf()()
  expect(startOf()()).toBe(first)
  await Bun.sleep(20)
  expect(loads()).toBe(1)
  settle()
  await first
})

test("a plain click on an app link is prevented, held and handed over; the start is called", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  expect(fire("click", anchor("/docs/guide")).prevented).toBe(true)
  await Bun.sleep(20)
  expect(loads()).toBe(1)
  expect(startOf().clicks.stop()?.href).toBe("http://localhost/docs/guide")
  expect(startOf().clicks.stop()).toBeUndefined()
  settle()
  await startOf()()
})

test("a modified or target=_blank click, a download, a data-hamur-reload link and a link outside the base are left alone", async () => {
  const { url } = entry()
  startTrigger(NAME, url, "/docs/")
  const left = [
    fire("click", anchor("/docs/guide"), { metaKey: true }),
    fire("click", anchor("/docs/guide"), { button: 1 }),
    fire("click", anchor("/docs/guide", { target: "_blank" })),
    fire("click", anchor("/docs/file.zip", { download: "" })),
    fire("click", anchor("/docs/guide", { "data-hamur-reload": "" })),
    fire("click", anchor("/blog/post")),
    fire("click", anchor("https://example.com/docs/guide")),
    fire("click", anchor("#section")),
    fire("click", anchor("/docs/?q=1#top", { rel: "nofollow External" })),
  ]
  fire("pointerover", anchor("/blog/post"))
  expect(left.map((state) => state.prevented)).toEqual([false, false, false, false, false, false, false, false, false])
  await Bun.sleep(20)
  expect(loads()).toBe(0)
  expect(startOf().clicks.stop()).toBeUndefined()
})

test("the listeners are gone once the start settled", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  expect(listeners.map((entry) => entry.type).toSorted()).toEqual(["click", "focusin", "pointerover"])
  const started = startOf()()
  await Bun.sleep(20)
  expect(listeners).toHaveLength(3)
  settle()
  await started
  expect(listeners).toEqual([])
})

test("a click is held exactly when decideIntercept without the page probe takes it", async () => {
  const { url, settle } = entry()
  const starts: StartFunction[] = []
  const cases: Array<[string, Record<string, string>?]> = [
    ["/docs/guide"],
    ["/docs"],
    ["/docs/?q=1#top"],
    ["/docs/guide", { target: "_self" }],
    ["/docs/guide", { "data-hamur-reload": "false" }],
    ["guide"],
    ["#section"],
    ["/docs/#top"],
    ["/docs/guide", { rel: "nofollow External" }],
    ["/docsx"],
    ["/blog"],
    ["mailto:a@example.com"],
    ["https://example.com/docs/guide"],
    ["http://[bad"],
    [""],
    ["/docs/guide", { target: "_blank" }],
    ["/docs/guide", { download: "" }],
    ["/docs/guide", { "data-hamur-reload": "" }],
  ]
  const held = cases.map(([href, attrs]) => {
    listeners = []
    startTrigger(NAME, url, "/docs/")
    fire("click", anchor(href, attrs))
    starts.push(startOf())
    return startOf().clicks.stop() !== undefined
  })
  const decided = cases.map(
    ([href, attrs]) =>
      decideIntercept(
        { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false },
        anchorLike(anchor(href, attrs)),
        { current: "http://localhost/docs/", baseURL: "/docs/" },
      ).intercept,
  )
  expect(held).toEqual(decided)
  expect(held.filter(Boolean)).toHaveLength(6)
  await finish(settle, ...starts.filter((_, at) => held[at]))
})

test("a click an app handler prevented, on the link or delegated on window, is left alone; the held copy keeps the real defaultPrevented", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  fire("click", anchor("/docs/guide"), {}, (event) => event.preventDefault())
  fire("click", anchor("/docs/guide"), {}, undefined, (event) => event.preventDefault())
  expect(startOf().clicks.stop()).toBeUndefined()
  startTrigger(NAME, url, "/docs/")
  fire("click", anchor("/docs/guide"))
  expect(startOf().clicks.stop()?.click.defaultPrevented).toBe(false)
  await finish(settle, startOf())
})

test("handing the clicks over removes the listeners, so a later click is the navigator's alone", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  fire("pointerover", anchor("/docs/guide"))
  startOf().clicks.stop()
  expect(listeners).toEqual([])
  expect(fire("click", anchor("/docs/guide")).prevented).toBe(false)
  await Bun.sleep(20)
  expect(loads()).toBe(1)
  settle()
  await startOf()()
})

test("with a root id only a link inside that root starts the app", async () => {
  const { url, settle } = entry()
  const inside = anchor("/docs/guide")
  roots.shop = { contains: (node) => node === inside }
  startTrigger(NAME, url, "/docs/", "shop")
  expect(fire("click", anchor("/docs/guide")).prevented).toBe(false)
  await Bun.sleep(20)
  expect(loads()).toBe(0)
  expect(fire("click", inside).prevented).toBe(true)
  await Bun.sleep(20)
  expect(loads()).toBe(1)
  settle()
  await startOf()()
})

test("an entry that did not start rejects the start, and a click still held loads its document", async () => {
  const { url } = entry(true)
  startTrigger(NAME, url, "/docs/")
  fire("click", anchor("/docs/guide"))
  await expect(startOf()()).rejects.toThrow("[hamur] the app did not start")
  await Bun.sleep(20)
  expect(assigned).toEqual(["http://localhost/docs/guide"])
  expect(listeners).toEqual([])
})
