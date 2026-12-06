import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { startTrigger, type StartFunction } from "./start-trigger.ts"

interface Listener {
  type: string
  fn: (event: Event) => void
  capture: boolean
}

const NAME = "__hamur_start"
const holder = globalThis as unknown as Record<string, unknown>
const saved = new Map<string, PropertyDescriptor | undefined>()
let listeners: Listener[] = []
let dir = ""
let entries = 0

beforeEach(() => {
  listeners = []
  dir = mkdtempSync(join(tmpdir(), "hamur-start-trigger-"))
  const fakes: Record<string, unknown> = {
    location: { href: "http://localhost/docs/", origin: "http://localhost", assign() {} },
    document: {
      addEventListener: (type: string, fn: (event: Event) => void, capture?: boolean) =>
        void listeners.push({ type, fn, capture: capture === true }),
      removeEventListener: (type: string, fn: (event: Event) => void, capture?: boolean) => {
        listeners = listeners.filter((entry) => !(entry.type === type && entry.fn === fn && entry.capture === capture))
      },
    },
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

/** A client entry that counts its loads and exports `started`, settled by the returned function. */
function entry(): { url: string; settle: () => void } {
  let settle: () => void = () => {}
  holder.__startTriggerSettle = (done: () => void) => void (settle = done)
  const file = join(dir, `entry-${++entries}.mjs`)
  writeFileSync(
    file,
    "globalThis.__startTriggerLoads = (globalThis.__startTriggerLoads ?? 0) + 1;\nexport const started = new Promise((resolve) => globalThis.__startTriggerSettle(resolve));\n",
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

function fire(type: string, link: ReturnType<typeof anchor>, extra: Partial<MouseEvent> = {}): { prevented: boolean } {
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
    preventDefault: () => void (state.prevented = true),
    ...extra,
  }
  for (const listener of listeners.filter((entry) => entry.type === type && entry.capture))
    listener.fn(event as unknown as Event)
  return state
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
  ]
  fire("pointerover", anchor("/blog/post"))
  expect(left.map((state) => state.prevented)).toEqual([false, false, false, false, false, false, false])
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
