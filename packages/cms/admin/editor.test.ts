import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import type { ContentEntry } from "@hamur/content"
import type { MdNode } from "hamur/markdown"
import { createEvent } from "../../hamur/src/server/event.ts"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import { MIGRATIONS_DIR } from "../src/build/migrations.ts"
import { answerAdminApi } from "../src/server/admin/api.ts"
import type { AdminBlock, AdminDeps } from "../src/server/admin/types.ts"
import { jsonSchema } from "../src/server/json-schema.ts"
import { setAuthz } from "../../hamur/src/server/authz/define.ts"
import { useCmsPolicies } from "../../../tests/utils/cms-policies.ts"
import { createApi } from "./api.ts"
import { blockEditor } from "./blocks.ts"
import { editorPage } from "./editor.ts"
import { drawInline, selectIn, selectionIn, type Drawn } from "./text.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/c/posts/hello" })
const doc = window.document as unknown as Document
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const byText = (text: string) =>
  [...doc.body.querySelectorAll("button")].find((button) => button.textContent === text) as HTMLButtonElement

async function mount(type: "page" | "data", share: [number, unknown], own: string | null = "/hello", separate = false) {
  const calls: Array<[string, string, unknown]> = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (init.body !== undefined) calls.push([init.method!, url, JSON.parse(String(init.body))])
    const entry = { id: "hello", collection: "posts", locale: "", path: own, data: {}, body: null }
    const [status, body] = init.method
      ? share
      : [200, { entry, status: "draft", version: 1, trashed: false, page: own }]
    return Response.json(body, { status })
  })
  const page = editorPage({
    doc,
    api,
    base: "/admin",
    collection: { name: "posts", type, schema: { type: "object", properties: {} } },
    id: "hello",
    separate,
    open: () => {},
  })
  doc.body.replaceChildren(page.element)
  await page.loaded
  return calls
}

test("Share preview shows the link as a URL of the site; a refusal shows its message", async () => {
  const calls = await mount("page", [200, { url: "/hello?expires=1&signature=x" }])
  byText("Share preview").click()
  await settle()
  expect(calls).toEqual([["POST", "/admin/api/c/posts/hello/preview", {}]])
  const link = doc.body.querySelector(".cms-notice a") as HTMLAnchorElement
  expect([link.getAttribute("href"), link.textContent]).toEqual([
    "https://a.test/hello?expires=1&signature=x",
    "https://a.test/hello?expires=1&signature=x",
  ])
  await mount("page", [404, { message: "gone" }])
  byText("Share preview").click()
  await settle()
  expect(doc.body.querySelector(".cms-notice")!.textContent).toBe("gone")
})

test("a data entry's page starts empty; the address pasted there is sent as its path and query, another site's as it is", async () => {
  const calls = await mount("data", [200, { url: "/team?signature=x" }], null)
  const page = doc.body.querySelector("#cms-entry-page") as HTMLInputElement
  expect(doc.body.querySelector('[for="cms-entry-page"]')!.textContent).toBe("Page that shows this entry")
  const sent = async (value: string) => {
    page.value = value
    byText("Share preview").click()
    await settle()
    return calls.at(-1)![2]
  }
  expect(await sent("")).toEqual({})
  expect(await sent(" https://a.test/team?page=2#ada ")).toEqual({ path: "/team?page=2" })
  expect(await sent("/team?page=2")).toEqual({ path: "/team?page=2" })
  expect(await sent("https://b.test/team")).toEqual({ path: "https://b.test/team" })
})

test("the field holds the page of a page entry, which is sent as no path, on another domain too", async () => {
  for (const own of ["/fr/hello", "https://example.fr/hello"]) {
    const calls = await mount("page", [200, { url: "/x" }], own)
    expect((doc.body.querySelector("#cms-entry-page") as HTMLInputElement).value).toBe(own)
    byText("Share preview").click()
    await settle()
    expect(calls).toEqual([["POST", "/admin/api/c/posts/hello/preview", {}]])
  }
})

test("a save that changes the path reads the entry's page again, and leaves an address pasted over it", async () => {
  let stored = "/hello"
  const api = createApi("/admin", async (_url, init = {}) => {
    if (init.method) {
      stored = (JSON.parse(String(init.body)) as { path: string }).path
      return Response.json({ version: 2 })
    }
    const entry = { id: "hello", collection: "posts", locale: "", path: stored, data: {}, body: null }
    return Response.json({ entry, status: "draft", version: 1, trashed: false, page: `/fr${stored}` })
  })
  const collection = { name: "posts", type: "page" as const, schema: { type: "object", properties: {} } }
  const editor = editorPage({ doc, api, base: "/admin", collection, id: "hello", open: () => {} })
  doc.body.replaceChildren(editor.element)
  await editor.loaded
  const field = (name: string) => doc.body.querySelector(`#cms-entry-${name}`) as HTMLInputElement
  const save = async (path: string) => {
    field("path").value = path
    byText("Save").click()
    for (let i = 0; i < 5; i++) await settle()
    return field("page").value
  }
  expect(await save("/moved")).toBe("/fr/moved")
  field("page").value = "/list"
  expect(await save("/again")).toBe("/list")
})

test("the translations of an entry: a link to each, its state, and a missing one started from the saved source", async () => {
  const calls: Array<[string, unknown]> = []
  const opened: string[] = []
  const translations = [
    { locale: "en", state: "published", id: "hello", source: true },
    { locale: "fr", state: "draft", id: "bonjour", outdated: true },
    { locale: "tr", state: "missing" },
    { locale: "es", state: "missing", trashed: { id: "hola", version: 4 } },
    { locale: "de", state: "published", id: "hallo", removed: true },
  ]
  const schema = { type: "object", properties: { title: { type: "string" } }, additionalProperties: false }
  const body = ["root", {}, ["p", {}, "Text"]]
  const entry = { id: "hello", collection: "posts", locale: "en", path: "/hello", data: { title: "Hello" }, body }
  const api = createApi("/admin", async (url, init = {}) => {
    if (!init.method)
      return Response.json({ entry, status: "published", version: 2, trashed: false, page: null, translations })
    calls.push([url, JSON.parse(String(init.body))])
    return Response.json({ id: "merhaba", version: 1 }, { status: 201 })
  })
  const editor = editorPage({
    doc,
    api,
    base: "/admin",
    collection: { name: "posts", type: "page", schema },
    id: "hello",
    open: (path) => void opened.push(path),
  })
  doc.body.replaceChildren(editor.element)
  await editor.loaded
  const lines = [...doc.body.querySelectorAll(".cms-translations li")]
  expect(lines.map(({ textContent }) => textContent)).toEqual([
    "en published · source",
    "fr draft · out of date",
    "tr missing Translate to tr",
    "es in the trash Restore es",
    "de published · no longer a locale",
  ])
  expect(lines.map((line) => line.querySelector("a")?.getAttribute("href"))).toEqual([
    undefined,
    "/admin/c/posts/bonjour",
    undefined,
    undefined,
    "/admin/c/posts/hallo",
  ])
  const path = doc.body.querySelector("#cms-entry-path") as HTMLInputElement
  path.value = "/changed"
  byText("Translate to tr").click()
  await settle()
  expect(calls).toEqual([])
  expect(doc.body.querySelector(".cms-notice")!.textContent).toStartWith("Save the entry first")
  path.value = "/hello"
  byText("Translate to tr").click()
  for (let i = 0; i < 5; i++) await settle()
  expect(calls).toEqual([
    ["/admin/api/c/posts", { locale: "tr", translationOf: "hello", data: { title: "Hello" }, body, path: "/hello" }],
  ])
  expect(opened).toEqual(["/c/posts/merhaba"])
  byText("Restore es").click()
  for (let i = 0; i < 5; i++) await settle()
  expect(calls.at(-1)).toEqual(["/admin/api/c/posts/hola/restore", { version: 4 }])
  expect(opened.at(-1)).toBe("/c/posts/hola")
})

test("a translation copies the fields patternProperties names, waits for a review note, and keeps what is typed while it is made", async () => {
  const data = { title: "Hello", x_label: "Kept", seo: {} }
  const entry = { id: "hello", collection: "posts", locale: "en", path: "/hello", data, body: null }
  const review = { state: "requested", by: null, at: null }
  const page = { entry, status: "draft", version: 2, trashed: false, page: null, review }
  const translations = [{ locale: "tr", state: "missing" }]
  const sent: Array<Record<string, unknown>> = []
  const made = Promise.withResolvers<void>()
  const api = createApi("/admin", async (_url, init = {}) => {
    if (!init.method) return Response.json({ ...page, may: { publish: true, schedule: true }, translations })
    sent.push(JSON.parse(String(init.body)))
    await made.promise
    return Response.json({ id: "merhaba", version: 1 }, { status: 201 })
  })
  const left: Array<[string, boolean]> = []
  const schema = {
    type: "object",
    properties: { title: { type: "string" } },
    patternProperties: { "^x_": { type: "string" } },
    additionalProperties: false,
  }
  const editor = editorPage({
    doc,
    api,
    base: "/admin",
    collection: { name: "posts", type: "page", schema },
    id: "hello",
    open: (path) => void left.push([path, editor.isDirty()]),
  })
  doc.body.replaceChildren(editor.element)
  await editor.loaded
  const note = doc.body.querySelector("#cms-entry-note") as HTMLTextAreaElement
  note.value = "A shorter title"
  byText("Translate to tr").click()
  await settle()
  expect(sent).toEqual([])
  expect(doc.body.querySelector(".cms-notice")!.textContent).toBe("Send back or clear what to change first")
  note.value = ""
  byText("Translate to tr").click()
  for (let i = 0; i < 5; i++) await settle()
  expect(sent.map((one) => one.data)).toEqual([{ title: "Hello", x_label: "Kept" }])
  ;(doc.body.querySelector("#cms-entry-path") as HTMLInputElement).value = "/typed"
  made.resolve()
  for (let i = 0; i < 5; i++) await settle()
  expect(left).toEqual([["/c/posts/merhaba", true]])
})

test("an app without locales shows no translations", async () => {
  await mount("page", [200, {}])
  expect((doc.body.querySelector("[aria-label=Translations]") as HTMLElement).hidden).toBe(true)
})

test("the admin deployment of a static site, which renders no page, has no Share preview", async () => {
  await mount("page", [200, {}], "/hello", true)
  expect(byText("Share preview")).toBeUndefined()
  expect(doc.body.querySelector("#cms-entry-page")).toBeNull()
  expect(byText("Publish")).toBeDefined()
})

test("a refusal of the policies names what the member may not do", async () => {
  const said = async (name: string, message: string) => {
    await mount("page", [403, { message }])
    byText(name).click()
    for (let i = 0; i < 5; i++) await settle()
    return doc.body.querySelector(".cms-notice")!.textContent
  }
  const acts: Array<[string, string]> = [
    ["Save", "save"],
    ["Publish", "publish"],
    ["Unpublish", "unpublish"],
    ["Share preview", "share"],
    ["Move to trash", "trash"],
  ]
  for (const [name, act] of acts) expect(await said(name, "Forbidden")).toBe(`You are not allowed to ${act} this entry`)
  expect(await said("Save", "You are not a member of this site.")).toBe("You are not a member of this site.")
})

const CALLOUT: AdminBlock = {
  name: "callout",
  schema: {
    type: "object",
    properties: { type: { enum: ["tip", "warning"] }, title: { type: "string" }, open: { type: "boolean" } },
    required: ["type"],
  },
  props: ["open", "title", "type"],
}
type Event = InstanceType<typeof window.Event>

/** A block editor of `nodes`, and what a person does in it; jsdom edits no text, so `type` changes it as a browser does. */
function editing(...nodes: MdNode[]) {
  return editingWith([CALLOUT, { name: "wild", schema: {}, props: null }], ...nodes)
}
function editingWith(blocks: AdminBlock[], ...nodes: MdNode[]) {
  const editor = blockEditor(
    { doc, references: async () => [], blocks },
    "Body",
    nodes.length ? ["root", {}, ...nodes] : undefined,
  )
  doc.body.replaceChildren(editor.element)
  const all = <T extends Element>(selector: string) => [...editor.element.querySelectorAll(selector)] as T[]
  const host = (text: string) => all<HTMLElement>("[data-text]").find((one) => one.textContent === text)!
  const select = (element: HTMLElement, start: number, end = start) => {
    element.focus()
    const texts: Node[] = []
    const walk = (node: Node) => (node.nodeType === 3 ? texts.push(node) : node.childNodes.forEach(walk))
    walk(element)
    const point = (at: number): [Node, number] => {
      let left = at
      for (const text of texts) {
        if (left <= text.textContent!.length) return [text, left]
        left -= text.textContent!.length
      }
      return [element, 0]
    }
    const selection = window.getSelection()!
    const [from, to] = [point(start), point(end)]
    selection.setBaseAndExtent(from[0] as never, from[1], to[0] as never, to[1])
  }
  const fire = (event: Event, target: Element = doc.activeElement!) => target.dispatchEvent(event as never)
  const before = (inputType: string, data: string | null = null) =>
    fire(new window.InputEvent("beforeinput", { inputType, data, bubbles: true, cancelable: true }))
  const type = (text: string) => {
    for (const character of text) {
      if (!before("insertText", character)) continue
      const selection = window.getSelection()!
      selection.deleteFromDocument()
      const { startContainer, startOffset } = selection.getRangeAt(0)
      if (startContainer.nodeType === 3) {
        const node = startContainer as unknown as Text
        node.insertData(startOffset, character)
        selection.collapse(startContainer, startOffset + 1)
      } else {
        const node = window.document.createTextNode(character)
        startContainer.insertBefore(node, startContainer.childNodes[startOffset] ?? null)
        selection.collapse(node, 1)
      }
      fire(new window.InputEvent("input", { inputType: "insertText", data: character, bubbles: true }))
    }
  }
  const key = (name: string, init: KeyboardEventInit = {}) =>
    fire(new window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init } as never))
  const press = (name: string) =>
    all<HTMLButtonElement>("button")
      .find((one) => one.textContent === name)!
      .click()
  const choose = (name: string, value: string) => {
    const field = all<HTMLSelectElement>("select").find((one) => one.getAttribute("aria-label") === name)!
    field.value = value
    fire(new window.Event("input", { bubbles: true }), field)
    fire(new window.Event("change", { bubbles: true }), field)
  }
  const fill = (input: HTMLInputElement, value: string) => {
    input.value = value
    fire(new window.Event("input", { bubbles: true }), input)
  }
  const paste = (data: Record<string, string>) => {
    const event = new window.Event("paste", { bubbles: true, cancelable: true })
    Object.assign(event, { clipboardData: { getData: (kind: string) => data[kind] ?? "" } })
    fire(event)
  }
  /** What a copy or a cut puts on the clipboard; nothing when it is left to the browser. */
  const take = (name: "copy" | "cut") => {
    const data: Record<string, string> = {}
    const event = new window.Event(name, { bubbles: true, cancelable: true })
    Object.assign(event, { clipboardData: { setData: (kind: string, text: string) => void (data[kind] = text) } })
    fire(event)
    return data
  }
  const value = () => editor.value() as MdNode[] | undefined
  return {
    editor,
    all,
    host,
    select,
    before,
    type,
    key,
    press,
    choose,
    fill,
    paste,
    take,
    nodes: () => value()?.slice(2) ?? [],
  }
}
const p = (...children: MdNode[]): MdNode => ["p", {}, ...children]

describe("the block editor", () => {
  test("typing makes paragraphs; Enter starts one and Backspace joins them", () => {
    const { all, select, type, before, key, nodes } = editing()
    expect(nodes()).toEqual([])
    select(all<HTMLElement>("[data-text]")[0]!, 0)
    type("One")
    before("insertParagraph")
    type("Two")
    expect(nodes()).toEqual([p("One"), p("Two")])
    expect(doc.activeElement!.textContent).toBe("Two")
    select(doc.activeElement as HTMLElement, 0)
    key("Backspace")
    expect(nodes()).toEqual([p("OneTwo")])
    type("-")
    expect(nodes()).toEqual([p("One-Two")])
    before("insertLineBreak")
    expect(nodes()).toEqual([p("One-", ["br", {}], "Two")])
  })

  test("marks of a selection by button and key, and of what is typed next at a caret", () => {
    const { host, select, press, key, type, all, nodes } = editing(p("one two"))
    select(host("one two"), 4, 7)
    press("Bold")
    expect(nodes()).toEqual([p("one ", ["strong", {}, "two"])])
    const bold = all("button").find((one) => one.textContent === "Bold")!
    expect(bold.getAttribute("aria-pressed")).toBe("true")
    key("i", { ctrlKey: true })
    expect(nodes()).toEqual([p("one ", ["strong", {}, ["em", {}, "two"]])])
    key("b", { metaKey: true })
    expect(nodes()).toEqual([p("one ", ["em", {}, "two"])])
    select(host("one two"), 3)
    key("e", { ctrlKey: true })
    type("xy")
    expect(nodes()).toEqual([p("one", ["code", {}, "xy"], " ", ["em", {}, "two"])])
    select(host("onexy two"), 0, 3)
    key("x", { ctrlKey: true, shiftKey: true })
    expect(nodes()[0]).toEqual(p(["del", {}, "one"], ["code", {}, "xy"], " ", ["em", {}, "two"]))
  })

  test("a link from its form, which refuses another scheme, and away again", () => {
    const { host, select, key, all, fill, press, nodes } = editing(p("see docs"))
    select(host("see docs"), 4, 8)
    key("k", { ctrlKey: true })
    const url = all<HTMLInputElement>(".cms-panel input")[0]!
    expect(doc.activeElement as unknown).toBe(url)
    fill(url, "javascript:alert(1)")
    press("Apply")
    expect(all(".cms-panel [role=alert]")[0]!.textContent).toBe(
      "Enter a path, or a URL of http, https, mailto, tel or sms",
    )
    expect(nodes()).toEqual([p("see docs")])
    fill(url, "/docs")
    press("Apply")
    expect(nodes()).toEqual([p("see ", ["a", { href: "/docs" }, "docs"])])
    select(host("see docs"), 5)
    press("Link")
    press("Remove")
    expect(nodes()).toEqual([p("see docs")])
  })

  test("a link or an image whose text changed while its form was open goes where its place is then, and is refused once that is gone", () => {
    const link: MdNode = ["a", { href: "/docs" }, "b"]
    const image: MdNode = ["img", { src: "/a.png", alt: "" }]
    for (const [name, value, put] of [
      ["Link", "/docs", link],
      ["Insert in text", "/a.png", image],
    ] as const) {
      const { editor, host, select, choose, type, press, all, fill, nodes } = editing(p("abc"))
      const open = () => {
        select(host("abc"), 1, 2)
        if (name !== "Link") choose("Block to insert", "img")
        press(name)
        fill(all<HTMLInputElement>(".cms-panel input")[0]!, value)
      }
      open()
      select(host("abc"), 0)
      type("x")
      press("Apply")
      expect(nodes()).toEqual([p("xa", put, "c")])

      editor.texts!.replace(["root", {}, p("abc")])
      open()
      editor.texts!.replace(["root", {}, p("ac")])
      press("Apply")
      expect(all(".cms-panel [role=alert]")[0]!.textContent).toBe(
        "The text changed since this was opened; select the place again",
      )
      expect(nodes()).toEqual([p("ac")])
    }
  })

  test("an edit keeps the soft breaks of the text around it, which are shown as spaces", () => {
    const { host, select, type, nodes } = editing(p("one\ntwo ", ["strong", {}, "three\nfour"]))
    select(host("one two three four"), 18)
    type("!")
    expect(nodes()).toEqual([p("one\ntwo ", ["strong", {}, "three\nfour!"])])
    select(host("one two three four!"), 5)
    type("x")
    expect(nodes()).toEqual([p("one\ntxwo ", ["strong", {}, "three\nfour!"])])
  })

  test("a selection across two texts leaves the tools nothing to act on", () => {
    const { host, select, press, all, nodes } = editing(p("abc"), p("def"))
    select(host("abc"), 1, 2)
    const [from, to] = [host("abc").firstChild!, host("def").firstChild!]
    window.getSelection()!.setBaseAndExtent(from as never, 1, to as never, 2)
    press("Bold")
    press("Link")
    expect(nodes()).toEqual([p("abc"), p("def")])
    expect(all(".cms-panel input")).toEqual([])
  })

  test("an image or a component whose document was replaced while its form was open is refused, and nothing changes", () => {
    const image: MdNode = ["img", { src: "/a.png", alt: "" }]
    const callout: MdNode = ["callout", { type: "tip" }, "in"]
    for (const atom of [image, callout])
      for (const name of ["Apply", "Remove"]) {
        const { editor, all, press, nodes } = editing(p("a ", atom))
        all<HTMLElement>(".cms-atom")[0]!.click()
        editor.texts!.replace(["root", {}, p("b ", atom)])
        press(name)
        expect(all(".cms-panel [role=alert]")[0]!.textContent).toBe(
          "The text changed since this was opened; select the place again",
        )
        expect(nodes()).toEqual([p("b ", atom)])
      }
  })

  test("a paste that makes the document larger than a save takes is refused, and nothing changes", () => {
    const { host, select, paste, all, nodes } = editing(p("ab"))
    select(host("ab"), 1)
    paste({ "text/plain": "x\n\n".repeat(26_000) })
    expect(nodes()).toEqual([p("ab")])
    expect(all("[role=status]")[0]!.textContent).toBe("Not pasted. Must not hold more than 50000 nodes and prop values")
    paste({ "text/plain": "x" })
    expect(nodes()).toEqual([p("axb")])
    expect(all("[role=status]")[0]!.textContent).toBe("")
  })

  test("Remove of a component in a text leaves the text of its slots and blocks", () => {
    const callout: MdNode = [
      "callout",
      { type: "tip" },
      ["template", { slot: "footer" }, ["strong", {}, "Title"]],
      "in",
      ["ul", {}, ["li", {}, "one"], ["li", {}, "two"]],
    ]
    const { all, press, nodes } = editing(p("a ", callout, " b"))
    all<HTMLElement>(".cms-atom")[0]!.click()
    press("Remove")
    expect(nodes()).toEqual([p("a ", ["strong", {}, "Title"], " in one two b")])
  })

  test("the caret after an image that ends a mark is right after the mark", () => {
    const host = doc.createElement("div")
    doc.body.replaceChildren(host)
    const drawn: Drawn = new WeakMap()
    drawInline(doc, host, ["a", ["strong", {}, ["img", { src: "/a.png", alt: "" }]], "b"], drawn, () => false)
    selectIn(host, 2, 2, drawn)
    expect(selectionIn(host, drawn)).toEqual({ start: 2, end: 2 })
    const { startContainer, startOffset } = window.getSelection()!.getRangeAt(0)
    expect([(startContainer as unknown) === host, startOffset]).toEqual([true, 2])
  })

  test("a block from the components directory is inserted with the form of its props, and text inside it", () => {
    const { host, select, choose, press, all, fill, type, nodes } = editing(p("a"))
    select(host("a"), 1)
    expect(all<HTMLSelectElement>("[aria-label='Block to insert'] option").map((one) => one.textContent)).toContain(
      "Callout",
    )
    choose("Block to insert", "component:callout")
    press("Insert block")
    const block = all<HTMLElement>(".cms-component")[0]!
    expect(block.querySelector("legend")!.textContent).toBe("Callout")
    expect([...block.querySelectorAll("label")].map((one) => one.textContent)).toEqual(["type", "title", "open"])
    const kind = block.querySelector("select")!
    kind.value = "0"
    kind.dispatchEvent(new window.Event("change", { bubbles: true }) as never)
    fill(block.querySelector("input")!, "Note")
    select(block.querySelector<HTMLElement>("[data-text]")!, 0)
    type("Hi")
    expect(nodes()).toEqual([p("a"), ["callout", { type: "tip", title: "Note", open: false }, p("Hi")]])
  })

  test("a switch of a component's form reaches the document, though its change does not bubble", async () => {
    const { all, nodes, press } = editing(["callout", { type: "tip", open: false }, p("x")])
    all("hamur-switch")[0]!.dispatchEvent(
      new window.CustomEvent("checkedchange", { detail: { value: true }, composed: true }) as never,
    )
    await settle()
    expect(nodes()).toEqual([["callout", { type: "tip", open: true }, p("x")]])
    press("Undo")
    expect(nodes()).toEqual([["callout", { type: "tip", open: false }, p("x")]])
  })

  test("a component in a text takes the selection as its content, and opens its form", () => {
    const { host, select, choose, press, all, nodes } = editing(p("a new b"))
    select(host("a new b"), 2, 5)
    choose("Block to insert", "component:callout")
    press("Insert in text")
    const kind = all<HTMLSelectElement>(".cms-panel select")[0]!
    kind.value = "1"
    press("Apply")
    expect(nodes()).toEqual([p("a ", ["callout", { type: "warning", open: false }, "new"], " b")])
    expect(all(".cms-atom")[0]!.getAttribute("aria-label")).toBe("Edit Callout: new")
  })

  test("undo and redo go back over typing, marks and blocks, with the caret where it was", () => {
    const { host, select, type, press, key, choose, nodes, before } = editing(p("a"))
    select(host("a"), 1)
    type("bc")
    select(host("abc"), 0, 3)
    press("Bold")
    choose("Block to insert", "hr")
    press("Insert block")
    const all = [p(["strong", {}, "abc"]), ["hr", {}]]
    expect(nodes()).toEqual(all as MdNode[])
    press("Undo")
    expect(nodes()).toEqual([p(["strong", {}, "abc"])])
    press("Undo")
    expect(nodes()).toEqual([p("abc")])
    expect(window.getSelection()!.toString()).toBe("abc")
    key("z", { ctrlKey: true })
    expect(nodes()).toEqual([p("a")])
    key("z", { ctrlKey: true, shiftKey: true })
    before("historyRedo")
    press("Redo")
    expect(nodes()).toEqual(all as MdNode[])
    press("Undo")
    select(host("abc"), 3)
    type("d")
    press("Redo")
    expect(nodes()).toEqual([p(["strong", {}, "abcd"])])
  })

  test("undo into a component gives its form and text back together", () => {
    const { host, select, before, press, all, type, fill, nodes } = editing([
      "callout",
      { type: "tip", title: "T", open: false },
      p("ab"),
    ])
    const start = nodes()
    select(host("ab"), 1)
    before("insertParagraph")
    press("Undo")
    expect(nodes()).toEqual(start)
    expect(all("[data-text]").map((one) => one.textContent)).toEqual(["ab"])
    fill(all<HTMLInputElement>(".cms-component input")[0]!, "New")
    select(host("ab"), 2)
    type("c")
    expect(nodes()).toEqual([["callout", { type: "tip", title: "New", open: false }, p("abc")]])
  })

  test("a heading, lists, a quote, a moved block and a table by keys and buttons", () => {
    const { host, select, choose, press, key, nodes, type } = editing(p("a"), p("b"))
    select(host("b"), 1)
    choose("Style", "h2")
    expect(nodes()).toEqual([p("a"), ["h2", {}, "b"]])
    expect(host("b").getAttribute("aria-label")).toBe("Heading 2")
    key("ArrowUp", { altKey: true, shiftKey: true })
    expect(nodes()).toEqual([["h2", {}, "b"], p("a")])
    select(host("a"), 1)
    press("Numbered list")
    expect(host("a").getAttribute("aria-label")).toBe("List item")
    press("Numbered list")
    press("Quote")
    expect(nodes()[1]).toEqual(["blockquote", {}, p("a")])
    choose("Block to insert", "table")
    press("Insert block")
    expect(doc.activeElement!.getAttribute("aria-label")).toBe("Row 1, column 1")
    type("H")
    press("Add row")
    press("Remove column")
    expect(nodes()[2]).toEqual([
      "table",
      {},
      ["thead", {}, ["tr", {}, ["th", {}]]],
      ["tbody", {}, ["tr", {}, ["td", {}]], ["tr", {}, ["td", {}]]],
    ])
  })

  test("pasted HTML goes through the allow-list, plain text is text", () => {
    const { host, select, paste, all, nodes } = editing(p("ab"))
    select(host("ab"), 1)
    paste({
      "text/html": '<b onclick="x()">B</b><img src="x" onerror="alert(1)"><script>alert(1)</script>',
      "text/plain": "no",
    })
    expect(nodes()).toEqual([p("a", ["strong", {}, "B"], ["img", { src: "x", alt: "" }], "b")])
    paste({ "text/html": "<h2>H</h2><p>P</p>" })
    expect(nodes().map((node) => (node as MdNode[])[0])).toEqual(["p", "h2", "p", "p"])
    paste({ "text/plain": "<i>x</i>" })
    expect(JSON.stringify(nodes())).toContain("P<i>x</i>")
    expect(all(".cms-blocks script, .cms-blocks img, .cms-blocks i")).toEqual([])
  })

  test("an image and a component of a text that is cut or copied are pasted whole, from this page alone", () => {
    const img: MdNode = ["img", { src: "/a.png", alt: "A" }]
    const callout: MdNode = ["callout", { type: "tip", title: "T" }, "in"]
    const { all, host, select, take, paste, nodes } = editing(p("ab ", img, callout, " c"), p("x"), ["h2", {}, "h"])
    const text = all<HTMLElement>("[data-text]")[0]!
    select(text, 1, text.textContent!.length)
    const cut = take("cut")
    expect(nodes()[0]).toEqual(p("a"))
    select(host("x"), 1)
    paste(cut)
    expect(nodes()[1]).toEqual(p("xb ", img, callout, " c"))
    select(host("h"), 1)
    paste({ "application/x-hamur-cms": "another page's", "text/plain": "!" })
    expect(nodes()[2]).toEqual(["h2", {}, "h!"])
    select(host("a"), 0, 1)
    expect(take("copy")).toEqual({})
  })

  test("a line break copied with an image is a space in a heading", () => {
    const img: MdNode = ["img", { src: "/a.png", alt: "A" }]
    const { all, host, select, take, paste, nodes } = editing(p("a", ["br", {}], img, " c"), ["h2", {}, "h"])
    const text = all<HTMLElement>("[data-text]")[0]!
    select(text, 0, text.textContent!.length)
    const copy = take("copy")
    select(host("h"), 1)
    paste(copy)
    expect(nodes()).toEqual([p("a", ["br", {}], img, " c"), ["h2", {}, "ha ", img, " c"]])
  })

  test("a component that requires a prop its form cannot render is not offered, and a stored one is still edited", () => {
    const tags = { type: "array", items: { type: "string" } }
    const named = (name: string, schema: Record<string, unknown>): AdminBlock => ({ name, schema, props: ["tags"] })
    const of = (schema: Record<string, unknown>, required: string[] = []) => ({
      type: "object",
      properties: { tags: schema },
      required,
    })
    const { all } = editingWith(
      [
        CALLOUT,
        named("needed", of(tags, ["tags"])),
        named("grouped", of(of(tags, ["tags"]), ["tags"])),
        named("either", { anyOf: [of(tags), of({ type: "string" })] }),
        named("loose", of(tags)),
        named("filled", of({ ...tags, default: [] }, ["tags"])),
      ],
      ["needed", { tags: ["a"] }],
    )
    const offered = all("option").map((one) => one.textContent)
    expect(
      ["Callout", "Needed", "Grouped", "Either", "Loose", "Filled"].filter((name) => offered.includes(name)),
    ).toEqual(["Callout", "Loose", "Filled"])
    expect(all(".cms-component")).toHaveLength(1)
  })

  test("a component is inserted without the optional group nobody filled in", () => {
    const link = { type: "object", properties: { href: { type: "string" } }, required: ["href"] }
    const card: AdminBlock = { name: "card", schema: { type: "object", properties: { link } }, props: ["link"] }
    const { all, select, choose, press, fill, nodes } = editingWith([card], p("a"))
    select(all<HTMLElement>("[data-text]")[0]!, 1)
    choose("Block to insert", "component:card")
    press("Insert block")
    expect(nodes()[1]).toEqual(["card", {}])
    fill(all<HTMLInputElement>(".cms-component input")[0]!, "/b")
    expect(nodes()[1]).toEqual(["card", { link: { href: "/b" } }])
  })

  test("two paragraphs pasted into a later paragraph of an item stand in it", () => {
    const { host, select, paste, nodes } = editing(["ul", {}, ["li", {}, p("one"), p("two")]])
    select(host("two"), 3)
    paste({ "text/html": "<p>X</p><p>Y</p>" })
    expect(nodes()).toEqual([["ul", {}, ["li", {}, p("one"), p("two"), p("X"), p("Y")]]])
  })

  test("a paste keeps its formatting where the parser takes no plain string, through the policy the header names", () => {
    const { DOMParser } = window
    const names: string[] = []
    class Trusted {
      constructor(readonly html: string) {}
    }
    Object.assign(window, {
      trustedTypes: {
        createPolicy: (name: string, rules: { createHTML(html: string): string }) => {
          names.push(name)
          return { createHTML: (html: string) => new Trusted(rules.createHTML(html)) }
        },
      },
      DOMParser: class {
        parseFromString(html: unknown, type: DOMParserSupportedType) {
          if (!(html instanceof Trusted)) throw new TypeError("This document requires 'TrustedHTML' assignment.")
          return new DOMParser().parseFromString(html.html, type)
        }
      },
    })
    try {
      const { host, select, paste, nodes } = editing(p("ab"))
      select(host("ab"), 2)
      for (const _ of "12") paste({ "text/html": "<b>B</b>", "text/plain": "B" })
      expect(nodes()).toEqual([p("ab", ["strong", {}, "BB"])])
      expect(names).toEqual(["hamur"])
    } finally {
      Object.assign(window, { trustedTypes: undefined, DOMParser })
    }
  })

  test("Delete on a block with the focus removes it, though the browser still has a text selected", () => {
    const { all, host, select, key, nodes } = editing(p("keep"), ["hr", {}])
    select(host("keep"), 1)
    all<HTMLElement>(".cms-break")[0]!.focus()
    const text = host("keep").firstChild!
    window.getSelection()!.setBaseAndExtent(text as never, 1, text as never, 1)
    key("Delete")
    expect(nodes()).toEqual([p("keep")])
  })

  test("opens any stored body, as JSON when it cannot hold it, and gives it back as it was", () => {
    for (const body of [
      [["table", {}, ["tr", {}, ["td", {}, "a"]]]],
      [["table", {}, ["caption", {}, "c"]]],
      [p("a", ["img", { src: "/a.png", alt: { toString: 1, valueOf: 1 } }])],
      [p(["img", { src: { toString: 1 } }])],
    ] as unknown as MdNode[][]) {
      const { editor, nodes } = editing(...body)
      expect(editor.element.textContent).toContain("Not edited here: children[0]")
      expect([editor.element.getAttribute("role"), editor.element.getAttribute("aria-label")]).toEqual([
        "group",
        "Body",
      ])
      expect(nodes()).toEqual(body)
    }
  })

  test("a component opens with what its propsSchema declares, and one whose props have no names is kept as JSON", () => {
    const slot = (name: string): MdNode => ["template", { slot: name }, p(name)]
    const { all, host, select, type, nodes } = editing(
      p("a"),
      ["callout", { type: "tip", children: "<b>" }, slot("type"), slot("side")],
      p("b ", ["callout", { type: "tip", x: 1 }, "c"]),
      ["wild", { x: 1 }],
    )
    select(host("a"), 1)
    type("!")
    expect(nodes()).toEqual([
      p("a!"),
      ["callout", { type: "tip" }, slot("side")],
      p("b ", ["callout", { type: "tip" }, "c"]),
      ["wild", { x: 1 }],
    ])
    expect(all(".cms-code strong").map((one) => one.textContent)).toEqual(["Wild"])
    expect(all("option").map((one) => one.textContent)).not.toContain("Wild")
  })

  test("what nobody edited stays as it was when one prop is", () => {
    const { all, fill, nodes } = editing(["callout", { type: "other", open: "yes", title: "a" }])
    fill(all<HTMLInputElement>(".cms-component input")[0]!, "b")
    expect(nodes()).toEqual([["callout", { type: "other", open: "yes", title: "b" }]])
  })

  test("Alt+F10 goes to the toolbar and Escape back, with the caret and the block the tools act on as they were", () => {
    const { all, host, select, key, press, choose, nodes } = editing(p("one"), p("two"), ["hr", {}])
    select(host("two"), 1)
    key("F10", { altKey: true })
    const tools = all<HTMLElement>("[role=toolbar] > *")
    expect(doc.activeElement as unknown).toBe(tools[0])
    key("Escape")
    expect([doc.activeElement!.textContent, window.getSelection()!.anchorOffset]).toEqual(["two", 1])
    const rule = all<HTMLElement>(".cms-break")[0]!
    rule.focus()
    key("F10", { altKey: true })
    key("Escape")
    expect(doc.activeElement as unknown).toBe(rule)
    select(host("one"), 1)
    key("F10", { altKey: true })
    choose("Block to insert", "pre")
    press("Insert block")
    expect(nodes()).toEqual([p("one"), ["pre", {}, ["code", {}]], p("two"), ["hr", {}]])
  })

  test("every control has a name, and the toolbar is one stop of Tab that the arrows move in", () => {
    const { all, key } = editing(
      p("a"),
      ["pre", {}, ["code", {}, "x\n"]],
      p(["img", { src: "/a.png", alt: "" }]),
      ["hr", {}],
      ["note", {}],
    )
    const unnamed = all<HTMLInputElement>("button, input, select, textarea, [role=textbox], [tabindex]").filter(
      (one) => !one.textContent?.trim() && !one.getAttribute("aria-label") && !one.labels?.length,
    )
    expect(unnamed).toEqual([])
    const tools = all<HTMLElement>("[role=toolbar] > *")
    expect(tools.filter((one) => one.tabIndex === 0)).toEqual([tools[0]!])
    tools[0]!.focus()
    key("ArrowRight")
    expect(doc.activeElement as unknown).toBe(tools[1])
    key("ArrowLeft")
    key("ArrowLeft")
    expect(doc.activeElement as unknown).toBe(tools.at(-1))
    expect(tools.filter((one) => one.tabIndex === 0)).toEqual([tools.at(-1)!])
  })
})

test("a refused save shows each issue at its block, a prop's beside its field, until a save passes", async () => {
  const body: MdNode[] = [
    ["p", {}, "a"],
    ["callout", { type: "tip", title: "Long" }, ["p", {}, "in ", ["callout", { type: "tip" }, "text"]]],
  ]
  let answer: [number, unknown] = [200, { version: 2 }]
  const api = createApi("/admin", async (_url, init = {}) => {
    if (init.method) return Response.json(answer[1], { status: answer[0] })
    const entry = {
      id: "hello",
      collection: "posts",
      locale: "",
      path: "/hello",
      data: {},
      body: ["root", {}, ...body],
    }
    return Response.json({ entry, status: "draft", version: 1, trashed: false, page: "/hello" })
  })
  const collection = {
    name: "posts",
    type: "page" as const,
    schema: { type: "object", properties: { summary: { type: "string" } } },
  }
  const page = editorPage({ doc, api, base: "/admin", collection, id: "hello", blocks: [CALLOUT], open: () => {} })
  doc.body.replaceChildren(page.element)
  await page.loaded
  const errors = () => [...doc.body.querySelectorAll(".cms-error")].map((line) => line.textContent)
  const save = async (status: number, data: unknown) => {
    answer = [status, data]
    byText("Save").click()
    for (let i = 0; i < 5; i++) await settle()
  }
  const at = ["body", "children", 1]
  await save(422, {
    message: "first",
    issues: [
      { message: "Too long", path: [...at, "props", "title"] },
      { message: "Not here", path: [...at, "children", 0, "children", 1, "props", "type"] },
      { message: "Required", path: ["summary"] },
    ],
  })
  expect(doc.body.querySelector(".cms-notice")!.textContent).toBe("first")
  const callout = doc.body.querySelector(".cms-component")!
  const title = [...callout.querySelectorAll("input")].find((input) => input.value === "Long")!
  expect([title.getAttribute("aria-invalid"), title.closest(".cms-field")!.lastElementChild!.textContent]).toEqual([
    "true",
    "Too long",
  ])
  expect(callout.querySelector(".cms-slot [data-block] > .cms-error")!.textContent).toBe("type: Not here")
  expect(errors().toSorted()).toEqual(["Required", "Too long", "type: Not here"])
  for (const [status, data, notice] of [
    [409, { message: "Not now" }, "Not now"],
    [200, { version: 2, status: "published" }, "Published"],
  ] as const) {
    answer = [status, data]
    byText("Publish").click()
    for (let i = 0; i < 5; i++) await settle()
    expect(doc.body.querySelector(".cms-notice")!.textContent).toStartWith(notice)
    expect(errors().toSorted()).toEqual(["Required", "Too long", "type: Not here"])
  }
  await save(200, { version: 3 })
  expect([doc.body.querySelector(".cms-notice")!.textContent, errors()]).toEqual(["Saved", []])
})

test("a Save pressed while a write runs stores what was edited meanwhile, once that write has ended", async () => {
  const sent: Array<[string, unknown]> = []
  const waiting: Array<() => void> = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (init.method) {
      sent.push([url.slice("/admin/api/c/posts/".length), JSON.parse(String(init.body))])
      const version = sent.length + 1
      await new Promise<void>((resolve) => waiting.push(resolve))
      return Response.json({ version })
    }
    const entry = { id: "hello", collection: "posts", locale: "", path: null, data: { title: "A" }, body: null }
    return Response.json({ entry, status: "draft", version: 1, trashed: false, page: null })
  })
  const collection = {
    name: "posts",
    type: "data" as const,
    schema: { type: "object", properties: { title: { type: "string" } } },
  }
  const page = editorPage({ doc, api, base: "/admin", collection, id: "hello", open: () => {} })
  doc.body.replaceChildren(page.element)
  await page.loaded
  const title = [...doc.body.querySelectorAll("input")].find((input) => input.value === "A")!
  const answered = async () => {
    waiting.shift()!()
    for (let i = 0; i < 10; i++) await settle()
  }
  title.value = "B"
  byText("Save").click()
  title.value = "C"
  byText("Save").click()
  await settle()
  expect(sent).toEqual([["hello", { version: 1, data: { title: "B" } }]])
  await answered()
  expect(sent.slice(1)).toEqual([["hello", { version: 2, data: { title: "C" } }]])
  byText("Save").click()
  await answered()
  expect(sent).toHaveLength(2)
  expect(doc.body.querySelector(".cms-notice")!.textContent).toBe("Saved")

  byText("Publish").click()
  title.value = "D"
  byText("Save").click()
  await settle()
  await answered()
  expect(sent.slice(2)).toEqual([
    ["hello/publish", { version: 3 }],
    ["hello", { version: 4, data: { title: "D" } }],
  ])
  await answered()
})

describe("a save of a version another member's save has replaced", () => {
  const STALE = "This entry changed since you opened it (version 1, now 2). Reload to see the changes."
  const ROOT = (text: string) => ["root", {}, ["p", {}, text]]
  /** The editor of an entry on a server that stores versions; `store` is the save of another member. */
  async function shared(more: object = {}) {
    let version = 1
    let entry = {
      id: "hello",
      collection: "posts",
      locale: "",
      path: "/hello" as string | null,
      data: { title: "Title", summary: "Summary" } as Record<string, unknown>,
      body: ROOT("Text") as unknown,
    }
    const store = (change: Partial<typeof entry>) => {
      entry = { ...entry, ...change }
      version++
    }
    const asked: string[] = []
    const server = { read: () => {}, isLost: false }
    const api = createApi("/admin", async (_url, init = {}) => {
      asked.push(init.method ?? "GET")
      if (init.method) {
        const { version: from, ...change } = JSON.parse(String(init.body))
        if (from !== version) return Response.json({ message: STALE }, { status: 409 })
        store(change)
        if (server.isLost) throw new Error("The connection is lost")
        return Response.json({ version })
      }
      const answer = Response.json({ entry, status: "draft", version, trashed: false, page: entry.path, ...more })
      server.read()
      return answer
    })
    const properties = { title: { type: "string" }, summary: { type: "string" }, featured: { type: "boolean" } }
    const collection = { name: "posts", type: "page" as const, schema: { type: "object", properties } }
    const page = editorPage({ doc, api, base: "/admin", collection, id: "hello", open: () => {} })
    doc.body.replaceChildren(page.element)
    await page.loaded
    asked.length = 0
    const input = (name: string) => doc.querySelector(`[data-cms-field=${name}] input`) as HTMLInputElement
    const type = (name: string, value: string) => {
      input(name).value = value
      input(name).dispatchEvent(new window.Event("input", { bubbles: true }) as never)
    }
    const save = async () => {
      byText("Save").click()
      for (let i = 0; i < 10; i++) await settle()
      return doc.querySelector(".cms-notice")!.textContent
    }
    return { page, asked, store, server, input, type, save, stored: () => ({ ...entry, version }) }
  }

  test("takes the fields stored meanwhile into the form and stores those edited here beside them", async () => {
    const { page, asked, store, input, type, save, stored } = await shared()
    type("summary", "Mine")
    store({ data: { title: "Theirs", summary: "Summary" }, body: ROOT("Their text"), path: "/theirs" })
    expect(await save()).toBe("Saved")
    expect(asked).toEqual(["PATCH", "GET", "PATCH"])
    expect(stored()).toMatchObject({
      version: 3,
      path: "/theirs",
      data: { title: "Theirs", summary: "Mine" },
      body: ROOT("Their text"),
    })
    expect([input("title").value, input("summary").value]).toEqual(["Theirs", "Mine"])
    expect(doc.querySelector(".cms-blocks")!.textContent).toContain("Their text")
    expect(page.isDirty()).toBe(false)
    type("title", "Again")
    expect(await save()).toBe("Saved")
    expect(stored()).toMatchObject({ version: 4, data: { title: "Again", summary: "Mine" } })
  })

  test("is refused when a field edited here changed too, however often it is sent, and keeps what is typed", async () => {
    const { store, input, type, save, stored } = await shared()
    type("summary", "Mine")
    store({ data: { title: "Theirs", summary: "Theirs" }, path: "/theirs" })
    for (let i = 0; i < 2; i++) {
      expect(await save()).toBe(`${STALE} Reload`)
      expect([input("title").value, input("summary").value]).toEqual(["Title", "Mine"])
    }
    expect(stored()).toMatchObject({ version: 2, data: { summary: "Theirs" } })
  })

  test("is refused when it may be its own, which got no answer, so a field set back is not taken for another member's", async () => {
    const { asked, server, input, type, save, stored } = await shared()
    type("title", "Wrong")
    server.isLost = true
    expect(await save()).toBe("The server did not answer; check the connection and try again")
    server.isLost = false
    type("title", "Title")
    expect(await save()).toBe(`${STALE} Reload`)
    expect(asked.filter((method) => method === "PATCH")).toHaveLength(2)
    expect([input("title").value, stored().data.title]).toEqual(["Title", "Wrong"])
  })

  test("is refused while a review note is typed, which stays", async () => {
    const { page, store, type, save } = await shared({
      review: { state: "requested", by: null, at: null },
      may: { publish: true, schedule: true },
    })
    const note = doc.querySelector("#cms-entry-note") as HTMLTextAreaElement
    note.value = "A shorter title"
    type("summary", "Mine")
    store({ data: { title: "Theirs", summary: "Summary" } })
    expect(await save()).toBe(`${STALE} Reload`)
    expect([note.value, note.closest<HTMLElement>(".cms-field")!.hidden, page.isDirty()]).toEqual([
      "A shorter title",
      false,
      true,
    ])
  })

  test("is tried once more, not again and again", async () => {
    const { asked, store, server, type, save } = await shared()
    type("summary", "Mine")
    const others = () => store({ data: { title: String(Math.random()), summary: "Summary" } })
    others()
    server.read = others
    expect(await save()).toBe(`${STALE} Reload`)
    expect(asked).toEqual(["PATCH", "GET", "PATCH"])
  })
})

test("an image with an address it refuses stops Save, which names it, until the address is one it takes", async () => {
  const sent: unknown[] = []
  const api = createApi("/admin", async (_url, init = {}) => {
    if (init.method) {
      sent.push(JSON.parse(String(init.body)).body)
      return Response.json({ version: 2 })
    }
    const body = ["root", {}, ["p", {}, ["img", { src: "/a.png", alt: "" }]]]
    const entry = { id: "hello", collection: "posts", locale: "", path: "/hello", data: {}, body }
    return Response.json({ entry, status: "draft", version: 1, trashed: false, page: "/hello" })
  })
  const collection = { name: "posts", type: "page" as const, schema: { type: "object", properties: {} } }
  const page = editorPage({ doc, api, base: "/admin", collection, id: "hello", blocks: [], open: () => {} })
  doc.body.replaceChildren(page.element)
  await page.loaded
  const url = [...doc.body.querySelectorAll("input")].find((input) => input.value === "/a.png")!
  const save = async (address: string) => {
    url.value = address
    url.dispatchEvent(new window.Event("input", { bubbles: true }) as never)
    byText("Save").click()
    for (let i = 0; i < 5; i++) await settle()
    return doc.body.querySelector(".cms-notice")!.textContent
  }
  expect(await save("javascript:alert(1)")).toBe("Not saved. Image URL: Enter a path, or a URL of http or https")
  expect([doc.activeElement === url, sent]).toEqual([true, []])
  expect(await save("/b.png")).toBe("Saved")
  expect(sent).toEqual([["root", {}, ["p", {}, ["img", { src: "/b.png", alt: "" }]]]])
})

describe("an entry in the editor", () => {
  const ADMIN: Omit<AdminDeps, "db"> = {
    admin: {
      path: "/admin",
      baseURL: "/",
      trailingSlash: "ignore",
      assets: { script: "/main.js", styles: [] },
      collections: [],
    },
    schemas: {},
    appCollections: ["posts"],
    user: async () => "ada",
    tenant: () => "a",
    site: () => ({ name: "Site A" }),
    login: "/login",
    announce: async () => {},
  }
  const schema = {
    type: "object",
    properties: { title: { type: "string" }, summary: { type: "string" } },
    required: ["title", "summary"],
  }
  const collection = { name: "posts", type: "page" as const, schema }
  const file = {
    collection: "posts",
    id: "intro",
    path: "/intro",
    title: "Intro",
    summary: "From the file",
    body: ["root", {}, ["p", {}, "Hello"]],
  } as unknown as ContentEntry
  const db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  const deps: AdminDeps = {
    ...ADMIN,
    admin: { ...ADMIN.admin, collections: [collection] },
    schemas: { posts: jsonSchema(schema) },
    mixed: { collections: ["posts"], files: async () => [file], maxRows: 50 },
    db: () => db,
  }
  beforeAll(async () => {
    const dir = join(MIGRATIONS_DIR, "sqlite")
    for (const name of (await readdir(dir)).sort()) await db.exec(await Bun.file(join(dir, name)).text())
    await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${new Date()})`
    await useCmsPolicies({ database: () => db, user: deps.user, tenant: deps.tenant, files: deps.mixed! })
  })
  afterAll(async () => {
    setAuthz(undefined)
    await db.close()
  })

  async function opened(id?: string) {
    const sent: Array<[string, string, Record<string, unknown>]> = []
    const api = createApi("/admin", async (url, init = {}) => {
      if (init.body !== undefined) sent.push([init.method!, url, JSON.parse(String(init.body))])
      const headers = { ...(init.headers as Record<string, string>), "sec-fetch-site": "same-origin" }
      const request = new Request(`https://a.test${url}`, {
        method: init.method,
        headers,
        body: init.body,
      } as RequestInit)
      return answerAdminApi(createEvent(request), deps)
    })
    const created: string[] = []
    const page = editorPage({
      doc,
      api,
      base: "/admin",
      collection,
      ...(id === undefined ? {} : { id }),
      open: () => {},
      created: (path) => void created.push(path),
    })
    doc.body.replaceChildren(page.element)
    await page.loaded
    const field = (name: string) =>
      [...doc.body.querySelectorAll("label")].find((one) => one.textContent === name)!.htmlFor
    const input = (name: string) => doc.getElementById(field(name)) as HTMLInputElement
    const save = async () => {
      byText("Save").click()
      for (let i = 0; i < 20; i++) await settle()
      return doc.body.querySelector(".cms-notice")!.textContent
    }
    return { sent, created, input, save }
  }

  test("a file entry opens with the file's fields and body, and its first save sends every field, so a required one it did not change passes", async () => {
    const { sent, input, save } = await opened("intro")
    expect([input("title").value, input("summary").value]).toEqual(["Intro", "From the file"])
    expect(doc.body.querySelector(".cms-editor [data-text]")!.textContent).toBe("Hello")
    input("title").value = "Changed"
    expect(await save()).toBe("Saved")
    expect(sent).toEqual([
      [
        "PATCH",
        "/admin/api/c/posts/intro",
        { version: 0, path: "/intro", data: { title: "Changed", summary: "From the file" } },
      ],
    ])
    const again = await opened("intro")
    expect([again.input("title").value, again.input("summary").value]).toEqual(["Changed", "From the file"])
    const text = doc.body.querySelector<HTMLElement>(".cms-editor [data-text]")!
    text.textContent = "Edited"
    text.dispatchEvent(new window.InputEvent("input", { bubbles: true }) as never)
    expect(await again.save()).toBe("Saved")
    expect(again.sent[0]![2].body).toEqual(["root", {}, ["p", {}, "Edited"]])
  })

  test("New entry is not there until its first save, which creates it once, though Save is pressed twice", async () => {
    const { sent, created, input, save } = await opened()
    expect(doc.body.querySelector(".cms-state")!.textContent).toBe("Not saved yet")
    expect([sent, byText("Publish").disabled]).toEqual([[], true])
    input("title").value = "New"
    input("summary").value = "Text"
    byText("Save").click()
    expect(await save()).toBe("Saved")
    expect(sent).toEqual([["POST", "/admin/api/c/posts", { data: { title: "New", summary: "Text" } }]])
    expect(created).toEqual([expect.stringMatching(/^\/c\/posts\/[0-9a-f-]{36}$/)])
    expect(byText("Publish").disabled).toBe(false)
    input("title").value = "Newer"
    expect(await save()).toBe("Saved")
    expect([sent[1]![0], sent[1]![2].version]).toEqual(["PATCH", 1])
  })
})
