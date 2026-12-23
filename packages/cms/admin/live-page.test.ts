import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { MdNode, MdRoot } from "hamur/markdown"
import type { DraftPage } from "hamur/adapter"
import { createAppContext } from "../../hamur/src/app/app.ts"
import { createHead } from "../../hamur/src/app/head.ts"
import { createState } from "../../hamur/src/app/state.ts"
import { livePage } from "./live-page.ts"

const ORIGIN = "https://a.test"
const ENTRY = "posts/a"
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

/** A page in a frame whose admin is `admin`, with what it sends there. */
function framed(html: string, page?: DraftPage) {
  const { window } = new JSDOM(`<!doctype html><body>${html}</body>`, { url: `${ORIGIN}/a` })
  const sent: Array<[message: unknown, origin: string]> = []
  const admin = { postMessage: (message: unknown, origin: string) => void sent.push([message, origin]) }
  let reloads = 0
  let shown = page
  const join = livePage({
    view: window as never,
    admin: admin as never,
    page: () => shown,
    reload: () => void reloads++,
  })
  const run = (late: DraftPage) => {
    shown = late
    join()
  }
  const tell = (data: unknown, { origin = ORIGIN, source = admin as unknown } = {}) =>
    window.dispatchEvent(Object.assign(new window.Event("message"), { data, origin, source }))
  const edit = (field: string, value: unknown) => tell({ type: "hamur-cms:edit", entry: ENTRY, field, value })
  const start = (...blocks: MdNode[]) => tell({ type: "hamur-cms:start", entry: ENTRY, body: ["root", {}, ...blocks] })
  const one = (selector: string) => window.document.querySelector(selector) as unknown as HTMLElement
  const fire = (target: Element, name: string, more: object = {}) =>
    target.dispatchEvent(
      Object.assign(new window.Event(name, { bubbles: true, cancelable: true }), more) as unknown as Event,
    )
  return { window, admin, sent, tell, edit, start, one, fire, run, reloads: () => reloads }
}

const TITLE = `<h1 data-hamur-edit="posts/a#title">Old</h1>`

test("the page says it is ready to its own origin, and follows the form only for the entry the admin opened", () => {
  const { sent, start, edit, tell, one } = framed(`${TITLE}<h2 data-hamur-edit="posts/b#title">Other</h2>`)
  expect(sent).toEqual([[{ type: "hamur-cms:ready" }, ORIGIN]])
  edit("title", "Early")
  expect(one("h1").textContent).toBe("Old")
  start()
  edit("title", "New")
  tell({ type: "hamur-cms:edit", entry: "posts/b", field: "title", value: "No" })
  expect([one("h1").textContent, one("h2").textContent]).toEqual(["New", "Other"])
})

test("a message of another origin, of another window or of none is dropped", () => {
  const { start, tell, one, window, admin, reloads } = framed(TITLE)
  start()
  const message = { type: "hamur-cms:edit", entry: ENTRY, field: "title", value: "Forged" }
  tell(message, { origin: "https://evil.example" })
  tell(message, { source: window })
  tell(message, { source: null })
  tell({ ...message, type: "edit" })
  tell("hamur-cms:edit")
  tell({ type: "hamur-cms:saved", entry: ENTRY }, { origin: "https://evil.example" })
  expect([one("h1").textContent, reloads()]).toEqual(["Old", 0])
  tell(message, { source: admin })
  expect(one("h1").textContent).toBe("Forged")
})

test("an entry a mounted component reads is changed in the app's data, and its elements are left to the library", async () => {
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  const entry = { collection: "posts", id: "a", title: "Old", body: ["root", {}] as MdRoot }
  const other = { collection: "posts", id: "b", title: "Other" }
  app.asyncData.fetch("list", () => ({ items: [other, entry] }))
  app.asyncData.onRefresh("list", async () => {})
  await settle()
  const painted: unknown[] = []
  const later = Promise.resolve({ collection: "posts", id: "a", title: "Old" })
  const reads = { "blog-slug": { post: { collection: "posts", id: "a", title: "Old" }, later } }
  const { start, edit, one } = framed(TITLE, { app, data: () => reads, show: async (data) => void painted.push(data) })
  start()
  edit("title", "New")
  expect(app.asyncData.get("list")?.data).toEqual({ items: [other, { ...entry, title: "New" }] })
  expect(painted).toEqual([{ "blog-slug": { post: { collection: "posts", id: "a", title: "New" }, later } }])
  expect((painted[0] as typeof reads)["blog-slug"].later).toBe(later)
  expect([entry.title, one("h1").textContent]).toEqual(["Old", "Old"])
  edit("body", ["root", {}, ["p", {}, "Typed"]])
  expect(app.asyncData.get("list")?.data).toMatchObject({ items: [other, { body: ["root", {}, ["p", {}, "Typed"]] }] })
  expect(painted).toHaveLength(1)
})

test("an entry only a lazy read gives is changed in its marked elements", () => {
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  const painted: unknown[] = []
  const reads = { page: { post: Promise.resolve({ collection: "posts", id: "a", title: "Old" }) } }
  const { start, edit, one } = framed(TITLE, { app, data: () => reads, show: async (data) => void painted.push(data) })
  start()
  edit("title", "New")
  expect([painted, one("h1").textContent]).toEqual([[], "New"])
})

test("without an app the marked elements are changed: a nested field, and each block of the body that is another", () => {
  const { start, edit, one, window } = framed(
    `<p id="seo" data-hamur-edit="posts/a#seo.title">Old</p><h1 data-hamur-edit="posts/a#title"> <em>Old</em></h1><h3 data-hamur-edit="posts/a#title">Old <em>kept</em></h3>
     <div data-hamur-edit="posts/a#body"><p data-hamur-edit="posts/a#body.children[0]">One</p><aside data-hamur-edit="posts/a#body.children[1]">Callout</aside></div>`,
  )
  const callout: MdNode = ["callout", {}, "x"]
  start(["p", {}, "One"], callout)
  const aside = one("aside")
  edit("seo", { title: "Found" })
  edit("title", "New")
  expect([one("#seo").textContent, one("h1").innerHTML, one("h3").innerHTML]).toEqual([
    "Found",
    " <em>New</em>",
    "Old <em>kept</em>",
  ])
  edit("body", [
    "root",
    {},
    ["h2", {}, "Head"],
    callout,
    ["p", {}, ["a", { href: "javascript:alert(1)", onclick: "x()", style: "color:red", title: "T" }, "link"]],
    ["html", {}, "<img src=x onerror=x()>"],
  ])
  const blocks = [...one('[data-hamur-edit="posts/a#body"]').children]
  expect(blocks.map((block) => [block.tagName, block.getAttribute("data-hamur-edit")])).toEqual([
    ["H2", "posts/a#body.children[0]"],
    ["ASIDE", "posts/a#body.children[1]"],
    ["P", "posts/a#body.children[2]"],
  ])
  expect(blocks[1]).toBe(aside)
  const link = one("a")
  expect([link.getAttributeNames().sort(), link.getAttribute("title")]).toEqual([["href", "title"], "T"])
  expect(link.getAttribute("href")).not.toContain("javascript")
  expect(window.document.querySelector("img")).toBeNull()
})

test("a component that writes no mark keeps its element at its place, unless a block has none or more than one", () => {
  const callout: MdNode = ["callout", {}, "x"]
  const shown = (more: string) => {
    const page = framed(
      `<div data-hamur-edit="posts/a#body"><p data-hamur-edit="posts/a#body.children[0]">One</p><aside>Note x</aside>${more}</div>`,
    )
    page.start(["p", {}, "One"], callout)
    page.edit("body", ["root", {}, ["p", {}, "One"], ["p", {}, "Two"], callout])
    const { children } = page.one('[data-hamur-edit="posts/a#body"]')
    return [...children].map((one) => [one.textContent, one.getAttribute("data-hamur-edit")])
  }
  const blocks = (last: string) => [
    ["One", "posts/a#body.children[0]"],
    ["Two", "posts/a#body.children[1]"],
    [last, "posts/a#body.children[2]"],
  ]
  expect(shown("")).toEqual(blocks("Note x"))
  expect(shown("<footer>More</footer>")).toEqual(blocks("x"))
})

test("a click on an element of the open entry tells its field and follows no link; another entry's is left alone", () => {
  const { start, one, fire, sent } = framed(
    `<h1 data-hamur-edit="posts/a#title"><a href="#x">Old</a></h1><h2 data-hamur-edit="posts/b#title">Other</h2>`,
  )
  expect(fire(one("a"), "click")).toBe(true)
  start()
  expect(fire(one("a"), "click")).toBe(false)
  expect(fire(one("h2"), "click")).toBe(true)
  expect(fire(one("a"), "click", { metaKey: true })).toBe(true)
  expect(sent.slice(1)).toEqual([[{ type: "hamur-cms:select", entry: ENTRY, field: "title" }, ORIGIN]])
})

test("a text edited in place sends its nodes, pasted HTML as the marks it has, and gets its own elements back", () => {
  const mark = `${ENTRY}#body.children[0]`
  const { start, tell, edit, one, fire, sent, window } = framed(
    `<div data-hamur-edit="posts/a#body"><p data-hamur-edit="${mark}">Hello <span>there</span></p></div>`,
  )
  start(["p", {}, "Hello there"])
  const host = one("p")
  const span = one("span")
  tell({ type: "hamur-cms:place", entry: ENTRY, field: "body.children[0]", value: ["Hello there"] })
  expect([host.getAttribute("contenteditable"), host.innerHTML]).toEqual(["true", "Hello there"])
  window.getSelection()!.collapse(host.firstChild as never, 6)
  const data: Record<string, string> = {
    "text/html": '<b style="color: red" onclick="x()">bold</b><script>x()</script>',
    "text/plain": "bold",
  }
  expect(fire(host, "paste", { clipboardData: { getData: (type: string) => data[type] ?? "" } })).toBe(false)
  expect(host.innerHTML).toBe("Hello <strong>bold</strong>there")
  expect(sent.at(-1)).toEqual([
    {
      type: "hamur-cms:edited",
      entry: ENTRY,
      field: "body.children[0]",
      value: ["Hello ", ["strong", {}, "bold"], "there"],
    },
    ORIGIN,
  ])
  expect(fire(host, "beforeinput", { inputType: "insertParagraph" })).toBe(false)
  expect(fire(host, "drop")).toBe(false)
  edit("body", ["root", {}, ["p", {}, "Hello there"]])
  expect(host.innerHTML).toBe("Hello <strong>bold</strong>there")
  expect(fire(host, "keydown", { key: "Enter" })).toBe(false)
  expect([host.hasAttribute("contenteditable"), one("p"), one("span")]).toEqual([false, host, span])
})

test("a click on the next text right after typing finds it in its place: what was typed is put in once the mouse is up", async () => {
  const mark = (index: number) => `data-hamur-edit="${ENTRY}#body.children[${index}]"`
  const { start, tell, edit, one, fire, sent } = framed(
    `<div data-hamur-edit="posts/a#body"><p ${mark(0)}>One</p><h2 ${mark(1)}>Two</h2></div>`,
  )
  start(["p", {}, "One"], ["h2", {}, "Two"])
  tell({ type: "hamur-cms:place", entry: ENTRY, field: "body.children[0]", value: ["One"] })
  edit("body", ["root", {}, ["p", {}, "One typed"], ["h2", {}, "Two"]])
  const [first, next] = [one("p"), one("h2")]
  fire(next, "mousedown")
  fire(first, "focusout")
  await settle()
  expect([one("p"), one("h2"), one("p").textContent]).toEqual([first, next, "One"])
  fire(next, "mouseup")
  fire(next, "click")
  expect(sent.at(-1)![0]).toEqual({ type: "hamur-cms:select", entry: ENTRY, field: "body.children[1]" })
  await settle()
  expect([one("p").textContent, one("h2").textContent]).toEqual(["One typed", "Two"])
})

test("the next text is edited with what was typed into the one before on the page, though the form answers after the click", async () => {
  const mark = (index: number) => `data-hamur-edit="${ENTRY}#body.children[${index}]"`
  const { start, tell, edit, one, fire } = framed(
    `<div data-hamur-edit="posts/a#body"><p ${mark(0)}>One</p><h2 ${mark(1)}>Two</h2></div>`,
  )
  start(["p", {}, "One"], ["h2", {}, "Two"])
  const place = (index: number, text: string) =>
    tell({ type: "hamur-cms:place", entry: ENTRY, field: `body.children[${index}]`, value: [text] })
  place(0, "One")
  fire(one("p"), "focusout")
  edit("body", ["root", {}, ["p", {}, "One typed"], ["h2", {}, "Two"]])
  place(1, "Two")
  // The wait for the paint before comes first, and the timer that makes the text editable is set after it.
  await settle()
  await settle()
  expect([one("p").textContent, one("p").hasAttribute("contenteditable")]).toEqual(["One typed", false])
  expect(one("h2").getAttribute("contenteditable")).toBe("true")
})

test("a text is edited in place in the element the app paints last, though it paints the edit before it later", async () => {
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  let data: Record<string, unknown> = { page: { collection: "posts", id: "a", title: "Old" } }
  let paint = () => {}
  const show = (next: Record<string, unknown>) => {
    data = next
    return new Promise<void>((resolve) => {
      paint = () => {
        one("body").innerHTML = TITLE
        resolve()
      }
    })
  }
  const { start, edit, tell, one } = framed(TITLE, { app, data: () => data, show })
  start()
  edit("summary", "Typed")
  tell({ type: "hamur-cms:place", entry: ENTRY, field: "title", value: "Old" })
  await settle()
  expect(one("h1").hasAttribute("contenteditable")).toBe(false)
  paint()
  await settle()
  await settle()
  expect(one("h1").getAttribute("contenteditable")).toBe("plaintext-only")
})

test("an app that runs later than the page is loaded gets what the form holds, and says when it painted another page", async () => {
  const { sent, run } = framed(TITLE)
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  const ready = [{ type: "hamur-cms:ready" }, ORIGIN]
  expect(sent).toEqual([ready])
  run({ app, data: () => ({}), show: async () => {} })
  expect(sent).toEqual([ready, ready])
  await app.hooks.callHook("page:finish", { name: "a" } as never)
  expect(sent).toHaveLength(3)
})

test("an element that holds no text says so when it is clicked", () => {
  const { start, one, fire, sent } = framed(`<img data-hamur-edit="posts/a#cover">`)
  start()
  fire(one("img"), "click")
  expect(sent.at(-1)![0]).toEqual({ type: "hamur-cms:select", entry: ENTRY, field: "cover", isFixed: true })
})

test("a plain field edited in place is its text alone; a save loads the page again", () => {
  const { start, tell, one, fire, sent, reloads } = framed(TITLE)
  start()
  tell({ type: "hamur-cms:place", entry: ENTRY, field: "title", value: "Old" })
  const host = one("h1")
  expect(host.getAttribute("contenteditable")).toBe("plaintext-only")
  host.textContent = "Typed"
  fire(host, "input")
  expect(sent.at(-1)![0]).toEqual({ type: "hamur-cms:edited", entry: ENTRY, field: "title", value: "Typed" })
  fire(host, "focusout")
  expect(host.hasAttribute("contenteditable")).toBe(false)
  tell({ type: "hamur-cms:saved", entry: ENTRY })
  expect(reloads()).toBe(1)
})
