import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { EntryPresence } from "../src/server/admin/holds.ts"
import { createApi } from "./api.ts"
import { editorPage } from "./editor.ts"
import { createExtensions } from "./extensions.ts"
import { CLAIM_WAIT, entryHolds, HIDDEN, IDLE, LOST, RENEW } from "./holds.ts"

const settle = async () => {
  for (let i = 0; i < 50; i++) await Promise.resolve()
}

/** A server of presence streams: each request, open until it is aborted, and what it sent. */
function server(answer: () => Response | undefined = () => undefined) {
  const asked: Array<{
    fields?: string[]
    isOpen: boolean
    tab?: string
    tell(presence: EntryPresence, name?: string): Promise<void>
    end(): Promise<void>
  }> = []
  const fetcher = async (_url: string, init: RequestInit = {}) => {
    const other = answer()
    if (other) return other
    let controller!: ReadableStreamDefaultController<Uint8Array>
    const body = new ReadableStream<Uint8Array>({ start: (own) => void (controller = own) })
    const one = {
      ...(JSON.parse(String(init.body)) as { fields?: string[]; tab?: string }),
      isOpen: true,
      tell: async (data: unknown, name?: string) => {
        const named = name === undefined ? "" : `event: ${name}\n`
        controller.enqueue(new TextEncoder().encode(`: ping\n\n${named}data: ${JSON.stringify(data)}\n\n`))
        await settle()
      },
      end: async () => {
        controller.close()
        await settle()
      },
    }
    init.signal!.addEventListener("abort", () => {
      one.isOpen = false
      controller.error(new Error("aborted"))
    })
    asked.push(one)
    return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8" } })
  }
  return { asked, fetcher }
}

function form() {
  const { window } = new JSDOM(
    `<!doctype html><body><section>
      <div id="title-field" data-cms-field="title"><label for="title">Title</label><input id="title"></div>
      <div id="body-field"><span class="cms-label">Body</span><textarea id="body"></textarea></div>
      <button>Save</button>
    </section></body>`,
    { pretendToBeVisual: true },
  )
  const doc = window.document as unknown as Document
  const at = (id: string) => doc.getElementById(id)!
  const fields = new Map([
    ["title", at("title-field")],
    ["body", at("body-field")],
  ])
  const edited = new Set<string>()
  const isEdited = (name: string) => edited.has(name)
  const typed = (id: string) =>
    at(id).dispatchEvent(new (window as unknown as typeof globalThis).Event("input", { bubbles: true }))
  return {
    doc,
    at,
    edited,
    typed,
    given: { doc, fields, host: doc.querySelector("section")!, isEdited, url: "/presence" },
  }
}

const wait = async (ms: number) => {
  jest.advanceTimersByTime(ms)
  await settle()
}
/** As `wait`, with each second's answers read before the next. */
const seconds = async (count: number) => {
  for (let i = 0; i < count; i++) await wait(1000)
}
const NOBODY = { others: [], holds: [] }
const ADA = (...fields: string[]) => ({ others: [{ name: "Ada", fields }], holds: [] })
const isReadOnly = (element: HTMLElement) => element.hasAttribute("readonly")

beforeEach(() => void jest.useFakeTimers())
afterEach(() => void jest.useRealTimers())

test("the caret in a field asks for it after a moment, and the stream before ends once the next one answers", async () => {
  const { asked, fetcher } = server()
  const { at, given } = form()
  const holds = entryHolds({ ...given, fetcher })
  await wait(0)
  expect(asked.map(({ fields }) => fields)).toEqual([undefined])
  await asked[0]!.tell(NOBODY)
  at("title").focus()
  at("body").focus()
  await wait(CLAIM_WAIT - 1)
  expect(asked).toHaveLength(1)
  await wait(1)
  expect(asked.map(({ fields, isOpen }) => [fields, isOpen])).toEqual([
    [undefined, true],
    [["body"], true],
  ])
  await asked[1]!.tell({ others: [], holds: ["body"] })
  expect(asked.map(({ isOpen }) => isOpen)).toEqual([false, true])
  await wait(RENEW)
  expect(asked.at(-1)).toMatchObject({ fields: ["body"], isOpen: true })
  await asked.at(-1)!.tell({ others: [], holds: ["body"] })
  await wait(IDLE)
  expect(asked.at(-1)!.fields).toBeUndefined()
  holds.leave()
  await wait(RENEW)
  expect(asked.some(({ isOpen }) => isOpen)).toBe(false)
})

test("a field another member holds is named and read-only, with the sign as its description; as it frees, the sign goes and the focus stays where it is", async () => {
  const { asked, fetcher } = server()
  const { doc, at, given } = form()
  const { element, leave } = entryHolds({ ...given, fetcher })
  await wait(0)
  at("title").focus()
  await asked[0]!.tell(ADA("title"))
  expect(element.getAttribute("role")).toBe("status")
  expect(element.textContent).toBe("Ada has this entry open too")
  const sign = doc.querySelector(".cms-held")!
  expect([sign.textContent, sign.nextElementSibling]).toEqual(["Title: Ada is editing this", at("title-field")])
  expect([isReadOnly(at("title")), isReadOnly(at("body"))]).toEqual([true, false])
  expect(at("title").getAttribute("aria-describedby")).toBe(sign.id)
  expect(doc.querySelector("[inert]")).toBeNull()
  await asked[0]!.tell(ADA())
  expect(doc.querySelector(".cms-held")).toBeNull()
  expect([isReadOnly(at("title")), at("title").hasAttribute("aria-describedby")]).toEqual([false, false])
  expect(doc.activeElement).toBe(at("title"))
  await asked[0]!.tell(NOBODY)
  expect(element.textContent).toBe("")
  leave()
})

test("a field with something that is not saved is held wherever the caret is, until the save or until it is as it was", async () => {
  const { asked, fetcher } = server()
  const { at, edited, typed, given } = form()
  const { saved, leave } = entryHolds({ ...given, fetcher })
  await wait(0)
  await asked[0]!.tell(NOBODY)
  at("title").focus()
  edited.add("title")
  typed("title")
  at("body").focus()
  await wait(CLAIM_WAIT)
  expect(asked.at(-1)!.fields).toEqual(["title", "body"])
  await asked.at(-1)!.tell({ others: [], holds: ["title", "body"] })
  for (let i = 0; i <= IDLE / RENEW; i++) {
    await wait(RENEW)
    await asked.at(-1)!.tell({ others: [], holds: ["title"] })
  }
  await wait(CLAIM_WAIT)
  expect(asked.at(-1)!.fields).toEqual(["title"])
  await asked.at(-1)!.tell({ others: [], holds: ["title"] })
  edited.clear()
  saved()
  await wait(CLAIM_WAIT)
  expect(asked.at(-1)!.fields).toBeUndefined()
  leave()
})

test("a field edited before it was refused stays open, so its text can be taken back; it is asked for again once it is free", async () => {
  const { asked, fetcher } = server()
  const { doc, at, edited, typed, given } = form()
  const { leave } = entryHolds({ ...given, fetcher })
  await wait(0)
  await asked[0]!.tell(NOBODY)
  at("title").focus()
  edited.add("title")
  typed("title")
  await wait(CLAIM_WAIT)
  await asked[1]!.tell(ADA("title"))
  expect([doc.querySelectorAll(".cms-held").length, isReadOnly(at("title"))]).toEqual([1, false])
  await asked[1]!.tell(ADA())
  await wait(0)
  expect(asked[2]).toMatchObject({ fields: ["title"] })
  await asked[2]!.tell(ADA("title"))
  edited.clear()
  typed("title")
  await wait(0)
  expect([isReadOnly(at("title")), doc.activeElement]).toEqual([true, at("title")])
  leave()
  expect([isReadOnly(at("title")), doc.querySelector(".cms-held")]).toEqual([false, null])
})

test("a save frees the field the caret has left, and keeps the one it is in, in the frame of the live preview too", async () => {
  const { asked, fetcher } = server()
  const { doc, at, given } = form()
  const { edit, saved, leave } = entryHolds({ ...given, fetcher })
  await wait(0)
  await asked[0]!.tell(NOBODY)
  at("title").focus()
  await wait(CLAIM_WAIT)
  await asked[1]!.tell({ others: [], holds: ["title"] })
  saved()
  await wait(CLAIM_WAIT)
  expect(asked).toHaveLength(2)
  const frame = given.host.appendChild(doc.createElement("iframe"))
  frame.focus()
  edit("body")
  await wait(CLAIM_WAIT)
  expect(asked[2]!.fields).toEqual(["body"])
  await asked[2]!.tell({ others: [], holds: ["body"] })
  saved()
  await wait(CLAIM_WAIT)
  expect(asked).toHaveLength(3)
  doc.querySelector("button")!.focus()
  saved()
  await wait(CLAIM_WAIT)
  expect(asked).toHaveLength(4)
  expect(asked[3]!.fields).toBeUndefined()
  leave()
})

test("a lost stream is asked for again, each wait twice the last, and what it said stands meanwhile", async () => {
  let isDown = false
  const { asked, fetcher } = server(() => (isDown ? new Response(null, { status: 503 }) : undefined))
  const { at, given } = form()
  const { element, leave } = entryHolds({ ...given, fetcher })
  await wait(0)
  await asked[0]!.tell(ADA("title"))
  isDown = true
  await asked[0]!.end()
  await wait(1000)
  isDown = false
  await wait(1999)
  expect(asked).toHaveLength(1)
  await wait(1)
  expect(asked).toHaveLength(2)
  expect([element.textContent, isReadOnly(at("title"))]).toEqual(["Ada has this entry open too", true])
  await asked[1]!.tell(ADA("title"))
  isDown = true
  await asked[1]!.end()
  await seconds(LOST / 1000 - 1)
  expect(isReadOnly(at("title"))).toBe(true)
  await seconds(1)
  expect([element.textContent, isReadOnly(at("title"))]).toEqual(["", false])
  isDown = false
  await seconds(RENEW / 1000)
  expect(asked).toHaveLength(3)
  leave()
})

test.each([204, 403, 409, 503])("one answer of %d to a renewal changes nothing", async (status) => {
  let isRefused = false
  const { asked, fetcher } = server(() => (isRefused ? new Response(null, { status }) : undefined))
  const { at, given } = form()
  const { leave } = entryHolds({ ...given, fetcher })
  await wait(0)
  await asked[0]!.tell(ADA("title"))
  isRefused = true
  await wait(RENEW)
  isRefused = false
  expect([asked[0]!.isOpen, isReadOnly(at("title"))]).toEqual([true, true])
  await wait(1000)
  expect(asked).toHaveLength(2)
  leave()
})

test("where the server keeps no list it is asked once", async () => {
  let asks = 0
  const { doc, at, given } = form()
  entryHolds({ ...given, fetcher: async () => (asks++, new Response(null, { status: 204 })) })
  await wait(0)
  at("title").focus()
  await seconds(LOST / 1000)
  expect(asks).toBe(1)
  expect(doc.querySelector("[readonly], .cms-held")).toBeNull()
})

test.each([200, 401, 403, 404, 409])(
  "answers of %d alone are asked for until a hold would have ended",
  async (status) => {
    let asks = 0
    const { doc, given } = form()
    const fetcher = async () => (asks++, status === 200 ? Response.json({}) : new Response(null, { status }))
    entryHolds({ ...given, fetcher })
    await wait(0)
    await seconds(LOST / 1000)
    const before = asks
    expect(before).toBeGreaterThan(1)
    await seconds(LOST / 1000)
    expect(asks).toBe(before)
    expect(doc.querySelector("[readonly], .cms-held")).toBeNull()
  },
)

test("a tab hidden for a minute reads nothing until it is seen again, unless something in it is not saved", async () => {
  const { asked, fetcher } = server()
  const { doc, edited, given } = form()
  const { leave } = entryHolds({ ...given, fetcher })
  await wait(0)
  await asked[0]!.tell(NOBODY)
  let state = "hidden"
  Object.defineProperty(doc, "visibilityState", { get: () => state })
  const changed = () => doc.dispatchEvent(new doc.defaultView!.Event("visibilitychange"))
  edited.add("title")
  changed()
  await wait(RENEW)
  await asked[1]!.tell(NOBODY)
  expect(asked[1]!.fields).toEqual(["title"])
  await wait(HIDDEN - RENEW)
  expect(asked.some(({ isOpen }) => isOpen)).toBe(true)
  edited.clear()
  await wait(HIDDEN)
  expect(asked.some(({ isOpen }) => isOpen)).toBe(false)
  const before = asked.length
  await wait(RENEW * 2)
  expect(asked).toHaveLength(before)
  state = "visible"
  changed()
  await wait(0)
  expect(asked).toHaveLength(before + 1)
  leave()
})

test("what the tabs tell each other comes with the stream: its first event opens it, a gap is told, and so is a stream that is lost", async () => {
  const { asked, fetcher } = server()
  const { given } = form()
  const told: unknown[] = []
  const share = {
    tab: "tab-of-ada",
    open: (first: object, isGap: boolean) => void told.push(["open", first, isGap]),
    receive: (data: unknown) => void told.push(["receive", data]),
    away: () => void told.push(["away"]),
    lost: (isOver: boolean) => void told.push(["lost", isOver]),
    isNeeded: () => false,
  }
  const { leave } = entryHolds({ ...given, fetcher, share })
  await wait(0)
  expect(asked[0]!.tab).toBe("tab-of-ada")
  await asked[0]!.tell({ ...NOBODY, version: 3, shares: true })
  await asked[0]!.tell({ from: "bob" } as never, "typing")
  await asked[0]!.tell(NOBODY)
  expect(told.splice(0)).toEqual([
    ["open", { version: 3, shares: true }, true],
    ["receive", { from: "bob" }],
  ])
  await wait(RENEW)
  await asked[1]!.tell({ ...NOBODY, version: 4, shares: false })
  expect(told.splice(0)).toEqual([["open", { version: 4, shares: false }, false]])
  await asked[1]!.end()
  await wait(LOST)
  expect(told.splice(0)).toEqual([["lost", false]])
  await asked.at(-1)!.tell({ ...NOBODY, version: 4, shares: true })
  expect(told).toEqual([["open", { version: 4, shares: true }, true]])
  leave()
})

test("a hidden tab says it is away before it stops to listen, and a stream that is refused after it was lost is over", async () => {
  let status: number | undefined
  const { asked, fetcher } = server(() => (status === undefined ? undefined : new Response(null, { status })))
  const { doc, given } = form()
  const told: unknown[] = []
  const share = {
    tab: "tab-of-ada",
    open: () => {},
    receive: () => {},
    away: () => void told.push("away"),
    lost: (isOver: boolean) => void told.push(["lost", isOver]),
    isNeeded: () => false,
  }
  entryHolds({ ...given, fetcher, share })
  await wait(0)
  await asked[0]!.tell(NOBODY)
  let state = "hidden"
  Object.defineProperty(doc, "visibilityState", { get: () => state })
  const changed = () => doc.dispatchEvent(new doc.defaultView!.Event("visibilitychange"))
  changed()
  await wait(HIDDEN)
  expect([told.splice(0), asked.some(({ isOpen }) => isOpen)]).toEqual([["away"], false])
  state = "visible"
  changed()
  await wait(0)
  await asked.at(-1)!.tell(NOBODY)
  status = 503
  await asked.at(-1)!.end()
  await seconds(LOST / 1000)
  expect(told.splice(0)).toEqual([["lost", false]])
  status = 403
  await seconds(RENEW / 1000)
  expect(told).toEqual([["lost", true]])
})

test("the editor listens once its entry is loaded, keeps what is typed on the refusal of a held field, and stops as it is left", async () => {
  const { window } = new JSDOM("<!doctype html><body></body>", { pretendToBeVisual: true })
  const doc = window.document as unknown as Document
  const { asked, fetcher } = server()
  const urls: string[] = []
  const entry = { id: "hello", collection: "posts", locale: "", path: "/hello", data: { title: "Hello" }, body: null }
  const api = createApi("/admin", async (_url, init = {}) =>
    init.method
      ? Response.json({ message: '"title" is being edited by Ada' }, { status: 409 })
      : Response.json({ entry, status: "draft", version: 1, trashed: false, page: null }),
  )
  const page = editorPage({
    doc,
    api,
    fetcher: (url, init) => (urls.push(url), fetcher(url, init)),
    base: "/admin",
    collection: { name: "posts", type: "page", schema: { type: "object", properties: { title: { type: "string" } } } },
    id: "hello",
    open: () => {},
  })
  doc.body.replaceChildren(page.element)
  await page.loaded
  await wait(0)
  expect(urls).toEqual(["/admin/api/c/posts/hello/presence"])
  await asked[0]!.tell(ADA("title", "path"))
  expect([...doc.querySelectorAll(".cms-held")].map(({ textContent }) => textContent)).toEqual([
    "Path: Ada is editing this",
    "title: Ada is editing this",
  ])
  expect(doc.querySelectorAll("[data-cms-locked] .cms-editor, #cms-entry-path[readonly]")).toHaveLength(1)
  expect(doc.querySelector(".cms-blocks [contenteditable=true]")).not.toBeNull()
  const buttons = () => [...doc.querySelectorAll("button")]
  buttons()
    .find(({ textContent }) => textContent === "Save")!
    .click()
  await settle()
  expect(doc.querySelector(".cms-notice")!.textContent).toBe('"title" is being edited by Ada')
  expect(buttons().some(({ textContent }) => textContent === "Reload")).toBe(false)
  page.leave()
  expect(asked[0]!.isOpen).toBe(false)
})

test("the field of an extension is held while it loads and once it is there, is free again, and its value counts as edited", async () => {
  const { window } = new JSDOM("<!doctype html><body></body>", { pretendToBeVisual: true })
  const doc = window.document as unknown as Document
  const { asked, fetcher } = server()
  let picks = 0
  class ColorField extends (window.HTMLElement as unknown as typeof HTMLElement) {
    value: string | undefined
    tree = this.attachShadow({ mode: "open" })
    connectedCallback() {
      this.tree.innerHTML = "<input><div>Pick</div>"
      this.tree.querySelector("div")!.addEventListener("click", () => picks++)
    }
  }
  let arrive!: () => void
  const script = new Promise<void>((resolve) => (arrive = resolve))
  const fields = [{ name: "acme-color", label: "Color", schema: { type: "string" } }]
  const extensions = createExtensions(
    doc,
    {
      base: "/admin",
      timeZone: "UTC",
      extensions: { script: "/x.js", list: [{ name: "acme-shop", fields, pages: [], panels: [] }] },
    },
    async () => {
      await script
      const color = { label: "Color", element: async () => ({ default: ColorField }) }
      return { extensions: [{ name: "acme-shop", fields: { "acme-color": color } }] }
    },
  )
  const entry = { id: "a", collection: "shops", locale: "", path: null, data: { tint: "#112233" }, body: null }
  const page = editorPage({
    doc,
    api: createApi("/admin", async () =>
      Response.json({ entry, status: "draft", version: 1, trashed: false, page: null }),
    ),
    fetcher,
    extensions,
    base: "/admin",
    collection: {
      name: "shops",
      type: "data",
      schema: {
        type: "object",
        properties: { tint: { type: "string", title: "Tint", "x-hamur-cms": "acme-color" }, title: { type: "string" } },
      },
    },
    id: "a",
    open: () => {},
  })
  doc.body.replaceChildren(page.element)
  await page.loaded
  await wait(0)
  await asked[0]!.tell(ADA("tint"))
  const sign = doc.querySelector(".cms-held")!
  expect(sign.textContent).toBe("Tint: Ada is editing this")
  const group = doc.querySelector('[role="group"]')!
  const marks = () => ["aria-disabled", "aria-describedby"].map((name) => group.getAttribute(name))
  expect(marks()).toEqual(["true", sign.id])
  arrive()
  await settle()
  const element = group.firstElementChild as ColorField
  const isLocked = () => element.tree.querySelector("input")!.hasAttribute("readonly")
  const pick = () => element.tree.querySelector("div")!.click()
  expect(isLocked()).toBe(true)
  element.connectedCallback()
  await settle()
  expect(isLocked()).toBe(true)
  pick()
  expect(picks).toBe(0)

  await asked[0]!.tell(ADA())
  expect([isLocked(), ...marks()]).toEqual([false, null, null])
  pick()
  expect(picks).toBe(1)

  element.value = "#445566"
  element.dispatchEvent(new window.Event("input", { bubbles: true }) as unknown as Event)
  doc.querySelector<HTMLElement>('[data-cms-field="title"] input')!.focus()
  await wait(CLAIM_WAIT)
  expect(asked.at(-1)!.fields).toEqual(["tint", "title"])
  await asked.at(-1)!.tell(ADA("tint"))
  expect(isLocked()).toBe(false)
  page.leave()
})
