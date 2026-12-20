import { describe, expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { MdNode, MdRoot } from "hamur/markdown"
import { isHamurError } from "hamur/server"
import { readMarkdown } from "../src/server/admin/markdown.ts"
import type { AdminBlock } from "../src/server/admin/types.ts"
import { createApi } from "./api.ts"
import { editorPage } from "./editor.ts"
import type { FormContext } from "./form.ts"
import { documentEditor } from "./source.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/c/posts/a" })
const doc = window.document as unknown as Document
const button = (text: string) =>
  [...doc.querySelectorAll("button")].find((one) => one.textContent === text) as HTMLButtonElement
const area = () => doc.querySelector<HTMLTextAreaElement>(".cms-source")
const until = async (done: () => boolean, what: string) => {
  for (let count = 0; count < 500; count++) {
    if (done()) return
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  throw new Error(`no ${what}`)
}

const CALLOUT: AdminBlock = {
  name: "callout",
  schema: { type: "object", properties: { type: { type: "string" }, title: { type: "string" } } },
  props: ["title", "type"],
}
const HEADING: MdNode = ["h2", { id: "own" }, "Plan"]
const ANCHOR: MdNode = ["p", { id: "mark" }]
const SPLIT: MdNode = ["p", {}, "One ", "two"]
const CODE: MdNode = ["pre", { language: "ts" }, ["code", {}, ["span", { class: "k" }, "let"], " a\n"]]
const LIST: MdNode = ["ul", {}, ["li", {}, "Item", ["ul", {}, ["li", {}, "Deep"]]]]
const BLOCK: MdNode = ["callout", { type: "tip", title: "Note" }, ["p", {}, "Inside"], LIST]
const HTML: MdNode = ["html", {}, "<aside>kept</aside>\n"]
const LAST: MdNode = ["p", {}, "Last"]
const BODY: MdNode[] = [HEADING, ANCHOR, SPLIT, CODE, BLOCK, HTML, LAST]
/** The body once something in it was edited: a text in parts that show the same is one. */
const EDITED: MdNode[] = BODY.with(2, ["p", {}, "One two"])

const answer = async (markdown: string): Promise<{ status: number; body: { body?: MdRoot; message?: string } }> => {
  try {
    const stored = async () => ({ data: {}, body: ["root", {}, ...BODY] })
    return { status: 200, body: { body: await readMarkdown(markdown, { syntax: {}, blocks: [CALLOUT], stored }) } }
  } catch (error) {
    if (!isHamurError(error)) throw error
    return { status: error.status, body: { message: error.message } }
  }
}

describe("the source of a document", () => {
  function editing(isReadOnly = false) {
    const sent: string[] = []
    const context: FormContext = {
      doc,
      references: async () => [],
      blocks: [CALLOUT],
      readMarkdown: isReadOnly
        ? undefined
        : async (markdown) => {
            sent.push(markdown)
            const { status, body } = await answer(markdown)
            return body.body
              ? { ok: true, status, data: { body: body.body } }
              : { ok: false, status, message: body.message! }
          },
    }
    const editor = documentEditor(context, "Body", ["root", {}, ...BODY])
    doc.body.replaceChildren(editor.element)
    const pressed = () => button("Markdown").getAttribute("aria-pressed")
    const turn = async (to: "true" | "false") => {
      button("Markdown").click()
      await until(() => pressed() === to, `source at ${to}`)
    }
    /** Edits the source and goes back to the blocks. */
    const edited = async (change: (source: string) => string) => {
      await turn("true")
      area()!.value = change(area()!.value)
      await turn("false")
      return ((editor.value() ?? ["root", {}]) as MdRoot).slice(2) as MdNode[]
    }
    return { editor, sent, turn, edited, pressed }
  }

  test("opened and closed without an edit it asks nothing and gives the very same document", async () => {
    const { editor, sent, edited } = editing()
    const before = editor.value()
    expect(await edited((source) => source)).toEqual(BODY)
    expect(editor.value()).toBe(before)
    expect(sent).toEqual([])
  })

  test("another document put in its place shows in the source that is open", async () => {
    const { editor, turn, pressed } = editing()
    await turn("true")
    editor.texts!.replace(["root", {}, LAST])
    expect([area()!.value.trim(), pressed()]).toEqual(["Last", "true"])
    expect(editor.value()).toEqual(["root", {}, LAST])
  })

  test("an edit leaves every other node as it is stored, what Markdown does not write included", async () => {
    const changed = await editing().edited((source) => source.replace("Last", "Changed\n\nMore"))
    expect(changed).toEqual([...EDITED.slice(0, -1), ["p", {}, "Changed"], ["p", {}, "More"]])
    expect(changed[3]).toEqual(CODE)
    expect(await editing().edited((source) => source.replace("Plan", "Plans"))).toEqual([
      ["h2", { id: "own" }, "Plans"],
      ...EDITED.slice(1),
    ])
    expect(await editing().edited((source) => source.replace("Inside", "In").replace('"Note"', '"New"'))).toEqual([
      ...EDITED.slice(0, 4),
      ["callout", { type: "tip", title: "New" }, ["p", {}, "In"], LIST],
      HTML,
      LAST,
    ])
  })

  test("a block taken out leaves the others, one that moved is the stored one, and Undo brings the document back", async () => {
    const { editor, edited } = editing()
    expect(await edited((source) => `${source.replace(/## Plan\n\n/, "")}\n## Plan\n`)).toEqual([
      ...EDITED.slice(1),
      HEADING,
    ])
    button("Undo").click()
    expect((editor.value() as MdRoot).at(-1)).toEqual(LAST)
    expect(await editing().edited(() => "")).toEqual([])
  })

  test("a source that is refused stays with its reason, and the document is the last one that was read", async () => {
    const { editor, turn, pressed, sent } = editing()
    await turn("true")
    const bad = `${area()!.value}\n::callout\nopen`
    area()!.value = bad
    button("Markdown").click()
    await until(() => area()!.dataset.cmsRefused !== undefined, "refusal")
    expect(doc.querySelector(".cms-error")!.textContent).toMatch(/^Line \d+: ::callout is not closed/)
    expect([area()!.value, pressed(), doc.activeElement === area()]).toEqual([bad, "true", true])
    expect((editor.value() as MdRoot).slice(2)).toEqual(BODY)
    area()!.value = `${bad}\n::`
    await turn("false")
    expect((editor.value() as MdRoot).at(-1)).toEqual(["callout", {}, ["p", {}, "open"]])
    expect(sent).toHaveLength(3)
  })

  test("a source open in a component stays with a text that is refused: Apply says why, and Enter in its content leaves it", async () => {
    const card: AdminBlock = {
      name: "card",
      schema: { type: "object", properties: { text: { type: "array", "x-hamur-cms": "markdown" } } },
      props: ["text"],
    }
    const context: FormContext = {
      doc,
      references: async () => [],
      blocks: [card],
      sources: new Set(),
      readMarkdown: async (markdown) => {
        const { status, body } = await answer(markdown)
        return body.body
          ? { ok: true, status, data: { body: body.body } }
          : { ok: false, status, message: body.message! }
      },
    }
    const block: MdNode = ["card", {}, ["p", {}, "Inside"]]
    const editor = documentEditor(context, "Body", ["root", {}, ["p", {}, "See ", ["card", {}, "this"]], block])
    doc.body.replaceChildren(editor.element)
    const within = (selector: string) => {
      const one = doc.querySelector(selector)!
      const press = (text: string) =>
        [...one.querySelectorAll("button")].find((each) => each.textContent === text)!.click()
      return { one, press, source: () => one.querySelector<HTMLTextAreaElement>(".cms-source") }
    }

    const atom = doc.querySelector(".cms-atom")!
    const enter = new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
    atom.dispatchEvent(enter as unknown as Event)
    const panel = within(".cms-panel")
    panel.press("Markdown")
    await until(() => panel.source() !== null, "source in the panel")
    panel.source()!.value = "::callout\nopen"
    panel.press("Apply")
    await until(() => panel.one.querySelector("[role=alert]")!.textContent !== "", "refusal of Apply")
    expect(panel.one.querySelector("[role=alert]")!.textContent).toStartWith("text: Line 1: ::callout is not closed")
    expect(panel.source()!.value).toBe("::callout\nopen")
    panel.source()!.value = "Taken"
    panel.press("Apply")
    await until(() => (panel.one as HTMLElement).hidden, "closed panel")
    const text = ["root", {}, ["p", {}, "Taken"]]
    expect((editor.value() as MdRoot)[2]).toEqual(["p", {}, "See ", ["card", { text }, "this"]] as never)

    const component = () => within(".cms-component")
    component().press("Markdown")
    await until(() => component().source() !== null, "source in the block")
    component().source()!.value = "::callout\nopen"
    component().press("Markdown")
    await until(() => component().source()!.dataset.cmsRefused !== undefined, "refusal in the block")
    const host = [...doc.querySelectorAll<HTMLElement>("[data-text]")].find((one) => one.textContent === "Inside")!
    host.focus()
    window.getSelection()!.collapse(host.firstChild as never, 2)
    host.dispatchEvent(
      new window.InputEvent("beforeinput", { inputType: "insertParagraph", bubbles: true, cancelable: true }) as never,
    )
    expect((editor.value() as MdRoot)[3]).toEqual(["card", {}, ["p", {}, "In"], ["p", {}, "side"]])
    expect(component().source()!.value).toBe("::callout\nopen")
    expect(component().source()!.dataset.cmsRefused).toStartWith("text: Line 1:")
  })

  test("without a server on Bun it is read-only", async () => {
    const { turn } = editing(true)
    await turn("true")
    expect([area()!.readOnly, area()!.value.startsWith("## Plan\n")]).toEqual([true, true])
    expect(doc.querySelector(".cms-document .cms-hint:not([role])")!.textContent).toStartWith("Read-only:")
    await turn("false")
  })
})

test("a save reads the open source first, is kept from one that is refused, and a 409 keeps the text", async () => {
  const saves: Array<{ version: number; body?: MdRoot }> = []
  let status = 200
  const api = createApi("/admin", async (url, init = {}) => {
    if (!init.method) {
      const entry = { id: "a", collection: "posts", locale: "", path: "/a", data: {}, body: ["root", {}, ...BODY] }
      return Response.json({ entry, status: "draft", version: 1, trashed: false, page: "/a" })
    }
    const sent = JSON.parse(String(init.body))
    if (url.endsWith("/markdown")) {
      expect([init.method, sent.collection, sent.id]).toEqual(["POST", "posts", "a"])
      const read = await answer(sent.markdown)
      return Response.json(read.body, { status: read.status })
    }
    saves.push(sent)
    return Response.json(status === 200 ? { version: 2 } : { message: "This entry changed" }, { status })
  })
  const collection = { name: "posts", type: "page" as const, schema: { type: "object", properties: {} } }
  const page = editorPage({
    doc,
    api,
    base: "/admin",
    collection,
    id: "a",
    blocks: [CALLOUT],
    markdown: true,
    open: () => {},
  })
  doc.body.replaceChildren(page.element)
  await page.loaded
  const save = async (notice: string) => {
    button("Save").click()
    await until(() => doc.querySelector(".cms-notice")!.textContent!.startsWith(notice), notice)
  }
  button("Markdown").click()
  await until(() => area() !== null, "source")
  expect(page.isDirty()).toBe(false)
  const source = area()!.value
  area()!.value = `${source}\n<div>x</div>`
  expect(page.isDirty()).toBe(true)
  await save("Not saved. Body: Line ")
  expect(saves).toEqual([])
  area()!.value = source.replace("Last", "Changed")
  await save("Saved")
  expect(saves[0]!.body).toEqual(["root", {}, ...EDITED.slice(0, -1), ["p", {}, "Changed"]])
  expect(page.isDirty()).toBe(false)
  status = 409
  area()!.value = source.replace("Last", "Mine")
  await save("This entry changed")
  expect([area()!.value.includes("Mine"), page.isDirty()]).toEqual([true, true])
})
