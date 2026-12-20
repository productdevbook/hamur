import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { EntryPresence } from "../src/server/admin/holds.ts"
import { createApi } from "./api.ts"
import { editorPage } from "./editor.ts"
import { CLAIM_WAIT, entryHolds, HIDDEN, IDLE, RENEW } from "./holds.ts"

const settle = async () => {
  for (let i = 0; i < 50; i++) await Promise.resolve()
}

/** A server of presence streams: each request, open until it is aborted, and what it sent. */
function server(answer: () => Response | undefined = () => undefined) {
  const asked: Array<{
    field?: string
    isOpen: boolean
    tell(presence: EntryPresence): Promise<void>
    end(): Promise<void>
  }> = []
  const fetcher = async (_url: string, init: RequestInit = {}) => {
    const other = answer()
    if (other) return other
    let controller!: ReadableStreamDefaultController<Uint8Array>
    const body = new ReadableStream<Uint8Array>({ start: (own) => void (controller = own) })
    const one = {
      ...(JSON.parse(String(init.body)) as { field?: string }),
      isOpen: true,
      tell: async (presence: EntryPresence) => {
        controller.enqueue(new TextEncoder().encode(`: ping\n\ndata: ${JSON.stringify(presence)}\n\n`))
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
  return { doc, at, fields, host: doc.querySelector("section")! }
}

const wait = async (ms: number) => {
  jest.advanceTimersByTime(ms)
  await settle()
}
const NOBODY = { others: [], holds: null }
const ADA = (...fields: string[]) => ({ others: [{ name: "Ada", fields }], holds: null })

beforeEach(() => void jest.useFakeTimers())
afterEach(() => void jest.useRealTimers())

test("the caret in a field asks for it after a moment, and the stream before ends once the next one answers", async () => {
  const { asked, fetcher } = server()
  const { doc, at, fields, host } = form()
  const holds = entryHolds({ doc, fetcher, host, fields, url: "/presence" })
  await wait(0)
  expect(asked.map(({ field }) => field)).toEqual([undefined])
  await asked[0]!.tell(NOBODY)
  at("title").focus()
  at("body").focus()
  await wait(CLAIM_WAIT - 1)
  expect(asked).toHaveLength(1)
  await wait(1)
  expect(asked.map(({ field, isOpen }) => [field, isOpen])).toEqual([
    [undefined, true],
    ["body", true],
  ])
  await asked[1]!.tell({ others: [], holds: "body" })
  expect(asked.map(({ isOpen }) => isOpen)).toEqual([false, true])
  await wait(RENEW)
  expect(asked.at(-1)).toMatchObject({ field: "body", isOpen: true })
  await asked.at(-1)!.tell({ others: [], holds: "body" })
  await wait(IDLE)
  expect(asked.at(-1)!.field).toBeUndefined()
  holds.leave()
  await wait(RENEW)
  expect(asked.some(({ isOpen }) => isOpen)).toBe(false)
})

test("a field another member holds is named and takes no edit; as it frees, the sign goes and the focus stays where it is", async () => {
  const { asked, fetcher } = server()
  const { doc, at, fields, host } = form()
  const { element, leave } = entryHolds({ doc, fetcher, host, fields, url: "/presence" })
  await wait(0)
  at("body").focus()
  await asked[0]!.tell(ADA("title"))
  expect(element.getAttribute("role")).toBe("status")
  expect(element.textContent).toBe("Ada has this entry open too")
  expect(doc.querySelector(".cms-held")!.textContent).toBe("Title: Ada is editing this")
  expect(doc.querySelector(".cms-held")!.nextElementSibling).toBe(at("title-field"))
  expect([at("title-field").hasAttribute("inert"), at("body-field").hasAttribute("inert")]).toEqual([true, false])
  await asked[0]!.tell(ADA())
  expect(doc.querySelector(".cms-held")).toBeNull()
  expect(at("title-field").hasAttribute("inert")).toBe(false)
  expect(doc.activeElement).toBe(at("body"))
  await asked[0]!.tell(NOBODY)
  expect(element.textContent).toBe("")
  leave()
})

test("the caret keeps its field when another member was first, until it leaves; the field is asked for again once it is free", async () => {
  const { asked, fetcher } = server()
  const { doc, at, fields, host } = form()
  const { leave } = entryHolds({ doc, fetcher, host, fields, url: "/presence" })
  await wait(0)
  await asked[0]!.tell(NOBODY)
  at("title").focus()
  await wait(CLAIM_WAIT)
  await asked[1]!.tell(ADA("title"))
  expect(at("title-field").hasAttribute("inert")).toBe(false)
  expect(doc.activeElement).toBe(at("title"))
  await asked[1]!.tell(ADA())
  await wait(0)
  expect(asked[2]).toMatchObject({ field: "title" })
  await asked[2]!.tell(ADA("title"))
  at("title").blur()
  await wait(0)
  expect(at("title-field").hasAttribute("inert")).toBe(true)
  leave()
  expect(at("title-field").hasAttribute("inert")).toBe(false)
  expect(doc.querySelector(".cms-held")).toBeNull()
})

test("a save frees the field the caret has left, and keeps the one it is in", async () => {
  const { asked, fetcher } = server()
  const { doc, at, fields, host } = form()
  const { saved, leave } = entryHolds({ doc, fetcher, host, fields, url: "/presence" })
  await wait(0)
  await asked[0]!.tell(NOBODY)
  at("title").focus()
  await wait(CLAIM_WAIT)
  await asked[1]!.tell({ others: [], holds: "title" })
  saved()
  await wait(CLAIM_WAIT)
  expect(asked).toHaveLength(2)
  doc.querySelector("button")!.focus()
  saved()
  await wait(CLAIM_WAIT)
  expect(asked).toHaveLength(3)
  expect(asked[2]!.field).toBeUndefined()
  leave()
})

test("a lost stream is asked for again, each wait twice the last; nobody is shown meanwhile", async () => {
  let isDown = false
  const { asked, fetcher } = server(() => (isDown ? new Response(null, { status: 503 }) : undefined))
  const { doc, at, fields, host } = form()
  const { element, leave } = entryHolds({ doc, fetcher, host, fields, url: "/presence" })
  await wait(0)
  await asked[0]!.tell(ADA("title"))
  isDown = true
  await asked[0]!.end()
  expect([element.textContent, at("title-field").hasAttribute("inert")]).toEqual(["", false])
  await wait(1000)
  isDown = false
  await wait(1999)
  expect(asked).toHaveLength(1)
  await wait(1)
  expect(asked).toHaveLength(2)
  leave()
})

test.each([204, 200, 401, 403, 404, 409])(
  "an answer of %d without a stream is the last one asked for",
  async (status) => {
    let asks = 0
    const { doc, at, fields, host } = form()
    const fetcher = async () => (asks++, status === 200 ? Response.json({}) : new Response(null, { status }))
    entryHolds({ doc, fetcher, host, fields, url: "/presence" })
    await wait(0)
    at("title").focus()
    await wait(RENEW * 2)
    expect(asks).toBe(1)
    expect(doc.querySelector("[inert], .cms-held")).toBeNull()
  },
)

test("a tab hidden for a minute reads nothing until it is seen again", async () => {
  const { asked, fetcher } = server()
  const { doc, fields, host } = form()
  const { leave } = entryHolds({ doc, fetcher, host, fields, url: "/presence" })
  await wait(0)
  await asked[0]!.tell(NOBODY)
  let state = "hidden"
  Object.defineProperty(doc, "visibilityState", { get: () => state })
  const changed = () => doc.dispatchEvent(new doc.defaultView!.Event("visibilitychange"))
  changed()
  await wait(RENEW)
  await asked[1]!.tell(NOBODY)
  await wait(HIDDEN - RENEW)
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
  await asked[0]!.tell(ADA("title", "body", "path"))
  expect([...doc.querySelectorAll(".cms-held")].map(({ textContent }) => textContent)).toEqual([
    "Path: Ada is editing this",
    "title: Ada is editing this",
    "Body: Ada is editing this",
  ])
  expect(doc.querySelectorAll("[inert] .cms-editor, [inert] #cms-entry-path")).toHaveLength(2)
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
