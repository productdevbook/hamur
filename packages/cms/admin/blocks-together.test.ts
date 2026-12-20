import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import { parseMarkdown, type MdNode, type MdRoot } from "hamur/markdown"
import { CrdtDocument } from "hamur/markdown/internal"
import type { AdminBlock } from "../src/server/admin/types.ts"
import { bodyOf, documentFrom } from "../src/shared-body.ts"
import { createApi } from "./api.ts"
import type { EditedBody } from "./edited.ts"
import { editorPage } from "./editor.ts"
import { documentEditor } from "./source.ts"
import type { Caret, Peer } from "./together.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/c/posts/a" })
const doc = window.document as unknown as Document

const CALLOUT: AdminBlock = {
  name: "callout",
  schema: { type: "object", properties: { type: { type: "string" }, title: { type: "string" } } },
  props: ["title", "type"],
}
const NOTE: AdminBlock = {
  name: "note",
  schema: { type: "object", properties: { text: { type: "array", "x-hamur-cms": "markdown" } } },
  props: ["text"],
}
const p = (...children: MdNode[]): MdNode => ["p", {}, ...children]
const until = async (done: () => boolean, what: string) => {
  for (let count = 0; count < 500; count++) {
    if (done()) return
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  throw new Error(`no ${what}`)
}

/** Types `text` at `at` of a host, as a browser does. */
function typeIn(host: HTMLElement, at: number, text: string): void {
  host.focus()
  // An empty text holds a line break alone, whose place the first letter takes.
  if (host.firstChild?.nodeType !== 3) host.replaceChildren(doc.createTextNode(""))
  const node = host.firstChild as Text
  node.insertData(at, text)
  window.getSelection()!.collapse(node as never, at + text.length)
  host.dispatchEvent(new window.InputEvent("input", { inputType: "insertText", data: text, bubbles: true }) as never)
}
const caretIn = (host: HTMLElement, at: number) => {
  host.focus()
  window.getSelection()!.collapse(host.firstChild as never, at)
}

/** The editors of two members who type in one body; what one does the other has once `sync` passes it on. */
function two(...nodes: MdNode[]) {
  const start = documentFrom(["root", {}, ...nodes] as MdRoot)
  doc.body.replaceChildren()
  const member = (name: string, number: string) => {
    const tab = `${number.repeat(16)}.tab-of-${name.toLowerCase()}`
    const document = new CrdtDocument(`${tab}.0`)
    document.apply(start)
    const peers: Peer[] = []
    const told: { caret: Caret | undefined } = { caret: undefined }
    const body: EditedBody = {
      document,
      tab,
      peers,
      edit: (run, version) => document.edit(run, version).step,
      undo: (step) => document.undo(step).step,
      caret: (place) => void (told.caret = place),
    }
    const editor = documentEditor(
      {
        doc,
        references: async () => [],
        blocks: [CALLOUT, NOTE],
        readMarkdown: async (markdown) => ({
          ok: true,
          status: 200,
          data: { body: (await parseMarkdown(markdown)).ast },
        }),
      },
      name,
      ["root", {}, ...nodes],
      body,
    )
    doc.body.append(editor.element)
    const all = <T extends HTMLElement>(selector: string) => [...editor.element.querySelectorAll<T>(selector)]
    return {
      name,
      tab,
      peers,
      told,
      document,
      editor,
      all,
      host: (text: string) => all("[data-text]").find((one) => one.textContent === text)!,
      press: (text: string) =>
        all("button")
          .find((one) => one.textContent === text)!
          .click(),
      nodes: () => ((editor.value() ?? ["root", {}]) as MdRoot).slice(2),
    }
  }
  const [ada, bob] = [member("Ada", "a"), member("Bob", "b")]
  const sync = () => {
    const [own, others] = [ada.document.since(bob.document.version), bob.document.since(ada.document.version)]
    if (ada.document.apply(others)) ada.editor.texts!.changed(false)
    if (bob.document.apply(own)) bob.editor.texts!.changed(false)
  }
  return { ada, bob, sync }
}
type Member = ReturnType<typeof two>["ada"]
/** `other` is shown to `one` with the caret where they told it is. */
const meet = (one: Member, other: Member) => {
  one.peers.splice(0, 1, { from: other.tab, name: other.name, caret: other.told.caret })
  one.editor.texts!.moved()
}
const selection = () => [window.getSelection()!.anchorNode!.textContent, window.getSelection()!.anchorOffset]

test("what another member types in the same text shows there, and the caret stays at its letter", () => {
  const { ada, bob, sync } = two(p("one two"), p("last"))
  typeIn(bob.host("one two"), 0, "X")
  const [host, last] = [ada.host("one two"), ada.host("last")]
  caretIn(host, 3)
  host.dispatchEvent(new window.KeyboardEvent("keyup", { key: "ArrowLeft", bubbles: true }) as never)
  typeIn(host, 3, "!")
  sync()
  expect(ada.nodes()).toEqual([p("Xone! two"), p("last")])
  expect(bob.nodes()).toEqual(ada.nodes())
  expect([ada.host("Xone! two"), ada.host("last")]).toEqual([host, last])
  expect([doc.activeElement === host, ...selection()]).toEqual([true, "Xone! two", 5])
})

test("a text split by one while the other types in it goes on in both halves", () => {
  const { ada, bob, sync } = two(p("onetwo"))
  typeIn(bob.host("onetwo"), 6, "!")
  const host = ada.host("onetwo")
  caretIn(host, 3)
  host.dispatchEvent(
    new window.InputEvent("beforeinput", { inputType: "insertParagraph", bubbles: true, cancelable: true }) as never,
  )
  sync()
  expect(ada.nodes()).toEqual([p("one"), p("two!")])
  expect(bob.nodes()).toEqual(ada.nodes())
})

test("a text an input method writes in is not drawn anew, and what others typed shows once it is done", () => {
  const { ada, bob, sync } = two(p("abc"))
  const host = ada.host("abc")
  caretIn(host, 3)
  host.dispatchEvent(new window.CompositionEvent("compositionstart", { bubbles: true }) as never)
  const node = host.firstChild as Text
  typeIn(host, 3, "k")
  typeIn(bob.host("abc"), 0, "X")
  sync()
  expect([host.textContent, host.firstChild === node]).toEqual(["abck", true])
  node.data = "abc\u304B"
  window.getSelection()!.collapse(node as never, 4)
  host.dispatchEvent(new window.CompositionEvent("compositionend", { bubbles: true }) as never)
  expect(host.textContent).toBe("Xabc\u304B")
  sync()
  expect(bob.nodes()).toEqual([p("Xabc\u304B")])
  expect(ada.nodes()).toEqual(bob.nodes())
})

test("Undo asked for while an input method writes waits for its end", () => {
  const { ada } = two(p("a"))
  const host = ada.host("a")
  typeIn(host, 1, "b")
  host.dispatchEvent(new window.CompositionEvent("compositionstart", { bubbles: true }) as never)
  typeIn(host, 2, "k")
  ada.press("Undo")
  expect([host.textContent, ada.nodes()]).toEqual(["abk", [p("ab")]])
  host.dispatchEvent(new window.CompositionEvent("compositionend", { bubbles: true }) as never)
  expect(ada.nodes()).toEqual([p("a")])
  ada.press("Redo")
  expect(ada.nodes()).toEqual([p("abk")])
})

/** `host` is written in by an input method, which puts `text` there as its last word once the text loses the focus, as a browser does. */
function composeIn(host: HTMLElement, text: string): void {
  host.dispatchEvent(new window.CompositionEvent("compositionstart", { bubbles: true }) as never)
  const end = () => {
    const node = host.firstChild as Text
    node.data = text
    window.getSelection()!.collapse(node as never, text.length)
    host.dispatchEvent(new window.CompositionEvent("compositionend", { bubbles: true }) as never)
  }
  host.addEventListener("blur", end, { once: true })
}

test("a button ends what an input method writes, and acts once on the text with its last word", () => {
  const { ada, bob, sync } = two(p("a"))
  typeIn(bob.host("a"), 0, "X")
  const host = ada.host("a")
  caretIn(host, 1)
  composeIn(host, "a\u304B")
  typeIn(host, 1, "k")
  sync()
  expect(host.textContent).toBe("ak")
  ada.press("Bold")
  expect([ada.nodes(), host.textContent]).toEqual([[p("Xa\u304B")], "Xa\u304B"])
  expect([doc.activeElement === host, ...selection()]).toEqual([true, "Xa\u304B", 3])
  const bold = ada.all("button").find((one) => one.textContent === "Bold")!
  expect(bold.getAttribute("aria-pressed")).toBe("true")
  host.dispatchEvent(
    new window.InputEvent("beforeinput", {
      inputType: "insertText",
      data: "!",
      bubbles: true,
      cancelable: true,
    }) as never,
  )
  expect(ada.nodes()).toEqual([p("Xa\u304B", ["strong", {}, "!"])])
})

test("Undo and Link pressed while an input method writes act at the caret, with what another typed before it", () => {
  const composed = () => {
    const { ada, bob, sync } = two(p("a"))
    typeIn(bob.host("a"), 0, "X")
    const host = ada.host("a")
    caretIn(host, 1)
    host.dispatchEvent(new window.KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }) as never)
    composeIn(host, "a\u304B")
    typeIn(host, 1, "k")
    sync()
    return { ada, host }
  }
  const undone = composed()
  undone.ada.press("Undo")
  expect(undone.ada.nodes()).toEqual([p("Xa")])
  expect([doc.activeElement === undone.host, ...selection()]).toEqual([true, "Xa", 2])
  const { ada } = composed()
  ada.press("Link")
  ada.all<HTMLInputElement>(".cms-panel input")[0]!.value = "/"
  ada.press("Apply")
  expect(ada.nodes()).toEqual([p("Xa\u304B", ["a", { href: "/" }, "/"])])
})

test("Undo takes back the first word an input method writes, and nothing typed after it", () => {
  const { ada } = two(p("a"))
  const host = ada.host("a")
  caretIn(host, 1)
  composeIn(host, "a\u304B")
  typeIn(host, 1, "k")
  ada.press("Undo")
  expect([ada.nodes(), host.textContent]).toEqual([[p("a")], "a"])
  typeIn(host, 1, "b")
  host.dispatchEvent(new window.CompositionEvent("compositionend", { bubbles: true }) as never)
  expect(ada.nodes()).toEqual([p("ab")])
  ada.press("Undo")
  expect(ada.nodes()).toEqual([p("a")])
})

test.each([
  ["before", ["input", "compositionend"]],
  ["after", ["compositionend", "input"]],
])("the last word of an input method stays in a code another typed in, its input %s the end", (_, events) => {
  const { ada, bob, sync } = two(["pre", { language: "ts" }, ["code", {}, "x\n"]])
  const code = (one: Member) => one.all<HTMLTextAreaElement>("textarea[aria-label=Code]")[0]!
  const put = (one: Member, value: string) => {
    code(one).value = value
    code(one).dispatchEvent(new window.Event("input", { bubbles: true }) as never)
  }
  code(ada).focus()
  code(ada).dispatchEvent(new window.CompositionEvent("compositionstart", { bubbles: true }) as never)
  put(ada, "xk")
  put(bob, "let x")
  sync()
  code(ada).value = "x\u304B"
  for (const name of events) code(ada).dispatchEvent(new window.Event(name, { bubbles: true }) as never)
  expect(code(ada).value).toBe("let x\u304B")
  sync()
  expect(ada.nodes()).toEqual([["pre", { language: "ts" }, ["code", {}, "let x\u304B\n"]]])
  expect(bob.nodes()).toEqual(ada.nodes())
})

test("a code an input method writes in keeps its text until that is done", () => {
  const { ada, bob, sync } = two(["pre", { language: "ts" }, ["code", {}, "x\n"]])
  const code = (one: Member) => one.all<HTMLTextAreaElement>("textarea[aria-label=Code]")[0]!
  code(ada).focus()
  code(ada).dispatchEvent(new window.CompositionEvent("compositionstart", { bubbles: true }) as never)
  code(bob).value = "let x\n"
  code(bob).dispatchEvent(new window.Event("input", { bubbles: true }) as never)
  sync()
  // The line break that ends a stored code is not shown.
  expect(code(ada).value).toBe("x")
  code(ada).dispatchEvent(new window.CompositionEvent("compositionend", { bubbles: true }) as never)
  expect(code(ada).value).toBe("let x\n")
})

test("a letter draws the block it is in and no other, here and for the other member", () => {
  const { ada, bob, sync } = two(...Array.from({ length: 40 }, (_, index) => p(`text ${index}`)))
  const drawnIn = (one: Member, act: () => void) => {
    const seen = new window.MutationObserver(() => {})
    seen.observe(one.all(".cms-blocks")[0] as never, { subtree: true, childList: true, attributes: true })
    act()
    const blocks = new Set(
      seen.takeRecords().map(({ target }) => (target as unknown as Element).closest("[data-block]")?.textContent),
    )
    seen.disconnect()
    return [...blocks]
  }
  const own = drawnIn(ada, () => typeIn(ada.host("text 7"), 6, "!"))
  expect(own.filter((text) => text !== "text 7!")).toEqual([])
  expect(drawnIn(bob, sync)).toEqual(["text 7!"])
})

test("a block nobody changed is the very node it was opened with", () => {
  const first: MdNode = ["callout", { type: "tip", title: "Note" }, p("In", "side")]
  const { ada } = two(first, p("a"))
  typeIn(ada.host("a"), 1, "b")
  expect(ada.nodes()).toEqual([first, p("ab")])
  expect(ada.nodes()[0]).toBe(first)
})

test("the first block another member writes takes the caret of the empty body", () => {
  const { ada, bob, sync } = two()
  typeIn(bob.host(""), 0, "Hi")
  ada.host("").focus()
  sync()
  expect(doc.activeElement === (ada.host("Hi") as Element)).toBe(true)
})

test("Undo takes back one's own steps alone, and passes over one that has nothing left", () => {
  const { ada, bob, sync } = two(p("one"), p("two"))
  typeIn(ada.host("one"), 3, "A")
  typeIn(ada.host("two"), 3, "B")
  sync()
  const host = bob.host("twoB")
  typeIn(bob.host("oneA"), 0, "X")
  ;(host.firstChild as Text).data = "two"
  window.getSelection()!.collapse(host.firstChild as never, 3)
  host.focus()
  host.dispatchEvent(new window.InputEvent("input", { inputType: "deleteContentBackward", bubbles: true }) as never)
  sync()
  expect(ada.nodes()).toEqual([p("XoneA"), p("two")])
  ada.press("Undo")
  expect(ada.nodes()).toEqual([p("Xone"), p("two")])
  ada.press("Redo")
  expect(ada.nodes()).toEqual([p("XoneA"), p("two")])
})

test("the form another member has the caret in is read-only, and of two in it the lower name of a tab has it", () => {
  const { ada, bob } = two(["callout", { type: "tip" }, p("in")])
  const input = (one: Member) => one.all<HTMLInputElement>(".cms-component input")[0]!
  input(bob).focus()
  input(bob).dispatchEvent(new window.Event("focusin", { bubbles: true }) as never)
  expect(bob.told.caret).toEqual({ form: expect.any(String) })
  meet(ada, bob)
  expect(ada.all(".cms-held").map((one) => one.textContent)).toEqual(["Callout: Bob is editing this"])
  expect([input(ada).readOnly, ada.host("in").getAttribute("contenteditable") === "true"]).toEqual([true, true])
  ada.told.caret = bob.told.caret
  meet(bob, ada)
  expect(bob.all(".cms-held").map((one) => one.textContent)).toEqual(["Callout: Ada is editing this"])
  bob.peers.splice(0)
  bob.editor.texts!.moved()
  expect([bob.all(".cms-held"), input(bob).readOnly]).toEqual([[], false])
})

test("rich text in the form of a block is for one member at a time, as the form is", () => {
  const { ada, bob } = two(["note", { text: ["root", {}, p("Rich")] }, p("in")] as MdNode)
  bob.host("Rich").focus()
  bob.host("Rich").dispatchEvent(new window.Event("focusin", { bubbles: true }) as never)
  expect(bob.told.caret).toEqual({ form: expect.any(String) })
  meet(ada, bob)
  expect(ada.all(".cms-held").map((one) => one.textContent)).toEqual(["Note: Bob is editing this"])
  expect(["Rich", "in"].map((text) => ada.host(text).getAttribute("contenteditable"))).toEqual(["false", "true"])
  bob.host("in").focus()
  bob.host("in").dispatchEvent(new window.Event("focusin", { bubbles: true }) as never)
  meet(ada, bob)
  expect([ada.all(".cms-held"), ada.host("Rich").getAttribute("contenteditable")]).toEqual([[], "true"])
})

test("different props of one component both stay; of one prop the last stands, and the other member is told and can put theirs back", () => {
  const { ada, bob, sync } = two(["callout", { type: "tip", title: "Old" }, p("in")])
  const fill = (one: Member, at: string, value: string) => {
    const input = one.all<HTMLInputElement>(".cms-component input").find((each) => each.value === at)!
    input.value = value
    input.dispatchEvent(new window.Event("input", { bubbles: true }) as never)
  }
  fill(ada, "tip", "warning")
  fill(bob, "Old", "Bobs")
  sync()
  const of = (title: string) => [["callout", { type: "warning", title }, p("in")]] as MdNode[]
  expect([ada.nodes(), bob.nodes()]).toEqual([of("Bobs"), of("Bobs")])

  fill(ada, "Bobs", "From Ada")
  fill(bob, "Bobs", "From Bob")
  for (const one of [ada, bob]) meet(one, one === ada ? bob : ada)
  sync()
  const [loser, winner] = ada.all(".cms-replaced").length ? [ada, bob] : [bob, ada]
  expect(winner.all(".cms-replaced")).toEqual([])
  expect(loser.all(".cms-replaced")[0]!.textContent).toBe(
    `${winner.name} changed this at the same moment. You wrote: From ${loser.name} Use mine`,
  )
  expect(loser.nodes()).toEqual(of(`From ${winner.name}`))
  loser.press("Use mine")
  sync()
  expect([ada.nodes(), bob.nodes()]).toEqual([of(`From ${loser.name}`), of(`From ${loser.name}`)])
  expect(loser.all(".cms-replaced")).toEqual([])
})

test("a Markdown source that is open keeps its text while others type, and only what was edited in it is written", async () => {
  const { ada, bob, sync } = two(p("one"), p("two"))
  ada.press("Markdown")
  await until(() => ada.all(".cms-source").length > 0, "source")
  const area = ada.all<HTMLTextAreaElement>(".cms-source")[0]!
  area.value = area.value.replace("two", "two and three")
  typeIn(bob.host("one"), 3, "!")
  sync()
  expect(area.value).toContain("one\n")
  expect(ada.all("[role=status]").map((one) => one.textContent)).toContain(
    "Others changed this meanwhile. Their text is kept and shows when you close Markdown.",
  )
  ada.press("Markdown")
  await until(() => ada.all(".cms-source").length === 0, "blocks")
  sync()
  expect(ada.nodes()).toEqual([p("one!"), p("two and three")])
  expect(bob.nodes()).toEqual(ada.nodes())
  ada.press("Undo")
  expect(ada.nodes()).toEqual([p("one!"), p("two")])
})

test("a text says who types in it, and the caret of the other is a line no screen reader reads", () => {
  const { ada, bob } = two(p("one"), p("two"))
  const host = bob.host("one")
  caretIn(host, 1)
  typeIn(host, 1, "x")
  expect(bob.told.caret).toEqual({ id: expect.any(String), offset: 2 })
  ada.told.caret = undefined
  meet(ada, bob)
  const own = ada.all("[data-text]")[0]!
  const description = () => {
    const id = own.getAttribute("aria-describedby")
    return id === null ? undefined : doc.getElementById(id)!.textContent
  }
  expect(description()).toBe("Bob is typing here")
  expect(ada.all(".cms-peer").map((one) => [one.textContent, one.closest("[aria-hidden=true]") !== null])).toEqual([
    ["Bob", true],
  ])
  bob.told.caret = undefined
  meet(ada, bob)
  expect([description(), ada.all(".cms-peer")]).toEqual([undefined, []])
})

const collection = {
  name: "posts",
  type: "page" as const,
  schema: { type: "object", properties: { title: { type: "string" } } },
}

/** The editor page of an entry whose body has a document on the server. */
async function opened(
  patch: (sent: Record<string, unknown>) => { status: number; body: object },
  { separate = false } = {},
) {
  /** `failures` is how many of the next reads of the whole document get no answer. */
  const stored = { doc: "d1", version: 1, body: ["root", {}, p("Text")] as MdRoot, data: {}, failures: 0 }
  const sent: Array<Record<string, unknown>> = []
  const api = createApi("/admin", async (url, init = {}) => {
    const body = init.body === undefined ? {} : JSON.parse(String(init.body))
    if (url.endsWith("/document")) {
      if (body.doc === undefined && stored.failures > 0) {
        stored.failures--
        return new Response(null, { status: 503 })
      }
      const { doc, version } = stored
      const changes = body.doc === doc && body.after >= version ? [] : [{ version, changes: stored.body }]
      return Response.json({ form: 1, doc, site: `${"a".repeat(16)}.${body.tab}.0`, version, changes })
    }
    if (init.method === "PATCH") {
      sent.push(body)
      const answer = patch(body)
      return Response.json(answer.body, { status: answer.status })
    }
    const entry = { id: "a", collection: "posts", locale: "", path: "/a", data: stored.data, body: stored.body }
    return Response.json({ entry, status: "draft", version: stored.version, trashed: false, page: "/a" })
  })
  const page = editorPage({
    doc,
    api,
    fetcher: async () => new Response(null, { status: 204 }),
    base: "/admin",
    collection,
    id: "a",
    open: () => {},
    ...(separate ? { separate } : {}),
  })
  doc.body.replaceChildren(page.element)
  await page.loaded
  const host = (text: string) =>
    [...doc.querySelectorAll<HTMLElement>("[data-text]")].find((one) => one.textContent === text)
  const save = () => [...doc.querySelectorAll("button")].find((one) => one.textContent === "Save")!.click()
  return { page, stored, sent, host, save }
}

test("a save sends what was typed and not the body", async () => {
  let version = 1
  const { page, sent, host, save } = await opened(() => ({ status: 200, body: { version: ++version } }))
  expect(page.isDirty()).toBe(false)
  save()
  await until(() => sent.length === 1, "first save")
  expect(Object.keys(sent[0]!).toSorted()).toEqual(["data", "path", "version"])
  await until(() => doc.querySelector(".cms-notice")!.textContent === "Saved", "notice")
  typeIn(host("Text")!, 4, "!")
  expect(page.isDirty()).toBe(true)
  save()
  await until(() => sent.length === 2, "second save")
  expect(sent[1]).toMatchObject({ version: 2, typing: { form: 1, doc: "d1", changes: [{ k: "add", u: ["!"] }] } })
  expect(sent[1]!.body).toBeUndefined()
  await until(() => !page.isDirty(), "saved page")
  page.leave()
})

test("a body that was started anew shows as it is now, and what was typed in the one before can be copied", async () => {
  const { page, stored, host, save } = await opened(() => {
    Object.assign(stored, { doc: "d2", version: 2, body: ["root", {}, p("From the file")] })
    return { status: 409, body: { message: "The body of posts/a was started anew since you opened it" } }
  })
  typeIn(host("Text")!, 4, " of mine")
  save()
  await until(() => doc.querySelector('[aria-label="What you typed"]') !== null, "what was typed")
  const typed = doc.querySelector<HTMLTextAreaElement>('[aria-label="What you typed"]')!
  expect([typed.readOnly, typed.value.trim()]).toEqual([true, "Text of mine"])
  expect(typed.parentElement!.textContent).toContain("What you typed is not in this body. Copy what you still need.")
  expect([host("From the file") !== undefined, host("Text of mine")]).toEqual([true, undefined])
  page.leave()
})

test("the fields that come with a body started anew are stored ones, so Publish sends what is saved", async () => {
  const { page, stored, save } = await opened(() => {
    Object.assign(stored, { doc: "d2", version: 2, body: ["root", {}, p("From the file")], data: { title: "File" } })
    return { status: 409, body: { message: "The body of posts/a was started anew since you opened it" } }
  })
  const title = () => doc.querySelector<HTMLInputElement>('[data-cms-field="title"] input')!.value
  const notice = () => doc.querySelector(".cms-notice")!.textContent!
  save()
  await until(() => title() === "File" && notice().includes("started anew"), "the fields of the file")
  ;[...doc.querySelectorAll("button")].find((one) => one.textContent === "Publish")!.click()
  await until(() => notice() === "Published", "published entry")
  page.leave()
})

test("a body started anew that gets no answer is read again, which is said, and what is typed meanwhile can be copied too", async () => {
  const { page, stored, host, save } = await opened(() => {
    Object.assign(stored, { doc: "d2", version: 2, body: ["root", {}, p("From the file")], failures: 1 })
    return { status: 409, body: { message: "The body of posts/a was started anew since you opened it" } }
  })
  typeIn(host("Text")!, 4, " of mine")
  save()
  const said = "The body was started anew and could not be read."
  await until(() => doc.body.textContent!.includes(said), "reason")
  typeIn(host("Text of mine")!, 12, " too")
  await Bun.sleep(1000)
  await until(() => doc.querySelector('[aria-label="What you typed"]') !== null, "what was typed")
  expect(doc.querySelector<HTMLTextAreaElement>('[aria-label="What you typed"]')!.value.trim()).toBe("Text of mine too")
  expect([host("From the file") !== undefined, doc.body.textContent!.includes(said)]).toEqual([true, false])
  page.leave()
})

test("a refusal is shown at the block it names, as the body was sent, in a window without a live preview too", async () => {
  const { page, sent, host, save } = await opened(
    () => ({
      status: 400,
      body: { message: "Refused", issues: [{ message: "Not this", path: ["body", "children", 1] }] },
    }),
    { separate: true },
  )
  caretIn(host("Text")!, 2)
  const enter = { inputType: "insertParagraph", bubbles: true, cancelable: true }
  host("Text")!.dispatchEvent(new window.InputEvent("beforeinput", enter) as never)
  save()
  await until(() => sent.length === 1, "save")
  await until(() => doc.querySelector(".cms-blocks .cms-error") !== null, "refusal")
  expect(doc.querySelector(".cms-error")!.closest("[data-block]")!.querySelector("[data-text]")!.textContent).toBe("xt")
  page.leave()
})

test("an entry that comes after its page was left is not opened", async () => {
  let answer!: () => void
  const asked = new Promise<void>((resolve) => (answer = resolve))
  const urls: string[] = []
  const entry = { id: "a", collection: "posts", locale: "", path: "/a", data: {}, body: null }
  const page = editorPage({
    doc,
    api: createApi("/admin", async (url) => {
      if (url.endsWith("/document")) return new Response(null, { status: 404 })
      await asked
      return Response.json({ entry, status: "draft", version: 1, trashed: false, page: "/a" })
    }),
    fetcher: async (url) => {
      urls.push(url)
      return new Response(null, { status: 204 })
    },
    base: "/admin",
    collection,
    id: "a",
    open: () => {},
  })
  page.leave()
  answer()
  await page.loaded
  await Bun.sleep(0)
  expect([page.element.querySelector(".cms-editor"), urls]).toEqual([null, []])
})

test("bodies with a document of their own say the same as the value they were opened with", () => {
  const { ada, bob, sync } = two(p("a"), ["hr", {}], ["pre", { language: "ts" }, ["code", {}, "x\n"]])
  const area = ada.all<HTMLTextAreaElement>("textarea[aria-label=Code]")[0]!
  area.value = "let x\n"
  area.dispatchEvent(new window.Event("input", { bubbles: true }) as never)
  typeIn(bob.host("a"), 1, "b")
  sync()
  const value = bodyOf(ada.document)
  expect([ada.editor.value(), bob.editor.value()]).toEqual([value, value])
  expect(bob.all<HTMLTextAreaElement>("textarea[aria-label=Code]")[0]!.value).toBe("let x\n")
})
