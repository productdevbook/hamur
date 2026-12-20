import { afterEach, beforeEach, expect, jest, setSystemTime, test } from "bun:test"
import type { MdNode, MdRoot } from "hamur/markdown"
import { CrdtDocument, crdtHash, type CrdtOp, type CrdtStep } from "hamur/markdown/internal"
import type { TypingDocument, TypingRow } from "../src/server/typing.ts"
import { bodyOf, documentFrom, mergeBody } from "../src/shared-body.ts"
import type { Answer } from "./api.ts"
import { ASK_WAIT, SEND_WAIT, Together, type TypingChanges, type TypingMessage } from "./together.ts"

const body = (...texts: string[]): MdRoot => ["root", {}, ...texts.map((text): MdNode => ["p", {}, text])]
const textsOf = (document: CrdtDocument) => document.blocks().map(({ text }) => text.map((span) => span.text).join(""))

const settle = async () => {
  for (let i = 0; i < 80; i++) await Promise.resolve()
}
const wait = async (ms: number) => {
  for (let left = ms; left > 0; left -= 50) {
    jest.advanceTimersByTime(Math.min(left, 50))
    await settle()
  }
}
/** Long enough for whatever is asked for to be answered. */
const calm = () => wait(ASK_WAIT * 4)

/** The server of one entry: it keeps the document, and carries each message to the other tabs. */
function entry(...texts: string[]) {
  const stored = {
    doc: "first",
    version: 1,
    title: "Title",
    rows: [{ version: 1, changes: body(...texts) }] as TypingRow[],
  }
  const tabs: Tab[] = []
  const sent: Array<{ from: string; message: TypingMessage }> = []
  const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

  const documentOf = (site = "reader0") => {
    const document = new CrdtDocument(site)
    for (const [index, { changes }] of stored.rows.entries())
      document.apply(index ? (changes as CrdtOp[]) : documentFrom(changes as MdRoot))
    return document
  }
  const add = (changes: CrdtOp[]) => {
    stored.version++
    if (changes.length) stored.rows.push({ version: stored.version, changes: copy(changes) })
  }
  const write = (version: number, { doc, changes }: TypingChanges): Answer<{ version: number }> => {
    if (version !== stored.version) return { ok: false, status: 409, message: "changed" }
    if (doc !== stored.doc) return { ok: false, status: 409, message: "started anew" }
    const document = documentOf()
    const before = document.version
    document.apply(copy(changes))
    if (document.waiting) return { ok: false, status: 400, message: "typing.changes follow changes" }
    add(document.since(before))
    return { ok: true, status: 200, data: { version: stored.version } }
  }

  class Tab {
    isDown = false
    isEnded = false
    isNew = 0
    /** The messages that were sent while it is slow, until each is let through. */
    slow: Array<() => void> | undefined
    version = stored.version
    title = stored.title
    /** The title as the form was read. */
    read = stored.title
    readonly from: string
    readonly together: Together
    constructor(readonly name: string) {
      this.from = `${name.toLowerCase().charCodeAt(0).toString(16).repeat(8)}.tab-of-${name}`
      const load = (known?: { doc: string; after: number }): TypingDocument => {
        const isSame = known?.doc === stored.doc
        const sites = stored.rows.slice(1).flatMap(({ changes }) => (changes as CrdtOp[]).map(({ s }) => s))
        const own = sites
          .filter((site) => site.startsWith(`${this.from}.`))
          .map((site) => Number(site.split(".").at(-1)))
        return copy({
          form: 1,
          doc: stored.doc,
          site: `${this.from}.${Math.max(-1, ...own) + 1}`,
          version: stored.version,
          changes: isSame ? stored.rows.filter(({ version }) => version > known!.after) : stored.rows,
        })
      }
      this.together = new Together(
        {
          load: async (known) => (this.isDown ? undefined : load(known)),
          send: async (message, isLast) => {
            if (this.isDown) return false
            if (this.slow && !isLast) await new Promise<void>((resolve) => this.slow!.push(resolve))
            sent.push({ from: this.from, message })
            deliver(this, message)
            return true
          },
          changed: (isNew) => void (this.isNew += Number(isNew)),
          moved: () => {},
          ended: () => void (this.isEnded = true),
        },
        load(),
      )
      tabs.push(this)
      this.opens()
    }
    opens(isGap = true, shares = true) {
      this.together.open({ version: stored.version, shares }, isGap)
    }
    get texts() {
      return textsOf(this.together.document)
    }
    /** Types `text` at `offset` of the paragraph `index`, or at its end. */
    type(index: number, text: string, offset?: number): CrdtStep {
      return this.together.edit((draft) => {
        const { id } = draft.blocks()[index]!
        draft.type(id, offset ?? this.texts[index]!.length, [{ text, marks: {} }])
      })
    }
    /** "Save", of the body and the title; `isEdited` when the title is typed in here. */
    async save({ isEdited = false } = {}) {
      const opened = this.read
      const answer = await this.together.save(
        this.version,
        async (version, typing) => {
          const answer = write(version, copy(typing))
          if (answer.ok) stored.title = this.title
          return answer
        },
        async () => {
          if (isEdited && stored.title !== opened) return undefined
          if (stored.title !== opened) this.title = this.read = stored.title
          return stored.version
        },
      )
      if (answer.ok) {
        this.version = answer.data.version
        this.read = this.title
      }
      return answer.ok
    }
  }
  const sealOf = (from: string, changes: unknown) => crdtHash(JSON.stringify([from, changes]))
  /** The server seals the changes of a message, and passes on those of another tab with the seal it gave them alone. */
  const deliver = (from: Tab, sentMessage: unknown) => {
    const { relayed, ...message } = (sentMessage ?? {}) as Partial<TypingMessage>
    const passed = relayed?.filter((one) => one.seal === sealOf(one.from, one.changes))
    const event = {
      from: from.from,
      name: from.name,
      message:
        sentMessage && typeof sentMessage === "object"
          ? { ...message, ...(passed ? { relayed: passed } : {}) }
          : sentMessage,
      ...(message.changes ? { seal: sealOf(from.from, message.changes) } : {}),
    }
    for (const tab of tabs) if (tab !== from && !tab.isDown) tab.together.receive(copy(event))
  }
  /** A save made with the write API. */
  const saveElsewhere = (...texts: string[]) => add(mergeBody(documentOf(`v${stored.version + 1}`), body(...texts)))
  return {
    stored,
    sent,
    deliver,
    write,
    saveElsewhere,
    texts: () =>
      bodyOf(documentOf())
        .slice(2)
        .map((node) => (node as unknown as MdNode[])[2]),
    open: (name: string) => new Tab(name),
  }
}

beforeEach(() => void jest.useFakeTimers())
afterEach(() => {
  setSystemTime()
  jest.useRealTimers()
})

test("two who type in one paragraph at once both have what each typed, and the caret of the other at its place", async () => {
  const { open } = entry("Hello world", "Bye")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.type(0, "Oh, ", 0)
  bob.type(0, "!")
  const { id } = bob.together.document.blocks()[0]!
  bob.together.caret({ id, offset: 12 })
  await calm()
  for (const { texts } of [ada, bob]) expect(texts).toEqual(["Oh, Hello world!", "Bye"])
  expect(ada.together.peers).toEqual([{ from: bob.from, name: "Bob", caret: { id, offset: 16 } }])
  bob.together.caret({ form: id })
  await calm()
  expect(ada.together.peers).toEqual([{ from: bob.from, name: "Bob", caret: { form: id } }])
})

test("an undo takes back what was typed here and leaves what the other typed since", async () => {
  const { open } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  const step = ada.type(0, "Oh, ", 0)
  await calm()
  bob.type(0, "!")
  await calm()
  const back = ada.together.undo(step)
  await calm()
  expect(bob.texts).toEqual(["Hello!"])
  ada.together.undo(back)
  await calm()
  expect(bob.texts).toEqual(["Oh, Hello!"])
})

test("only what was typed in this tab, is not stored and was not undone counts as typed here", async () => {
  const { open } = entry("Hello", "Bye")
  const [ada, bob] = [open("Ada"), open("Bob")]
  const typed = () => [ada.together.isTyped, bob.together.isTyped]
  await calm()
  bob.type(0, "!")
  await calm()
  expect([ada.texts, typed()]).toEqual([
    ["Hello!", "Bye"],
    [false, true],
  ])
  const step = ada.type(1, " now")
  await calm()
  expect(typed()).toEqual([true, true])
  bob.type(1, "?")
  await calm()
  ada.together.undo(step)
  await calm()
  expect([ada.texts, typed()]).toEqual([
    ["Hello!", "Bye?"],
    [false, true],
  ])
  ada.type(0, "x", 0)
  ada.together.edit((draft) => draft.cut(draft.blocks()[0]!.id, 0, 1))
  expect(typed()).toEqual([false, true])
  ada.type(0, " Ada")
  expect(typed()).toEqual([true, true])
  await calm()
  await bob.save()
  await calm()
  expect(typed()).toEqual([false, false])
})

test("who types alone sends nothing of it, and one who types with others one message for what was typed at once", async () => {
  const { open, sent } = entry("Hello")
  const ada = open("Ada")
  await calm()
  sent.length = 0
  for (const letter of " alone") ada.type(0, letter)
  await calm()
  expect(sent).toEqual([])
  expect(ada.together.isUnsaved).toBe(true)
  const bob = open("Bob")
  await calm()
  expect(bob.texts).toEqual(["Hello alone"])
  expect([ada.together.isUnsaved, bob.together.isUnsaved]).toEqual([false, false])
  sent.length = 0
  for (const letter of " no more") ada.type(0, letter)
  await wait(SEND_WAIT)
  expect(sent.map(({ message }) => message.changes?.length !== undefined)).toEqual([true])
  expect(bob.texts).toEqual(["Hello alone no more"])
})

test("what was typed is another tab's too only once one that listens said lately that it has it", async () => {
  const { open } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  bob.isDown = true
  ada.type(0, " unheard")
  await calm()
  expect([bob.texts, ada.together.isUnsaved]).toEqual([["Hello"], true])
  bob.isDown = false
  bob.opens()
  await calm()
  expect([bob.texts, ada.together.isUnsaved]).toEqual([["Hello unheard"], false])
  setSystemTime(new Date(Date.now() + 40_000))
  expect(ada.together.isUnsaved).toBe(true)
  bob.opens(false)
  await calm()
  expect(ada.together.isUnsaved).toBe(false)
  bob.together.leave(true)
  expect([ada.together.peers, ada.together.isUnsaved]).toEqual([[], true])
})

test("a tab that heard of nobody sends nothing when its stream is renewed", async () => {
  const { open, sent } = entry("Hello")
  const ada = open("Ada")
  await calm()
  sent.length = 0
  ada.opens(false)
  ada.type(0, "!")
  await calm()
  expect(sent).toEqual([])
  const bob = open("Bob")
  await calm()
  expect(bob.texts).toEqual(["Hello!"])
})

test("a tab that was away gets what it missed, what one typed who left since too, and the others what was typed there", async () => {
  const { open } = entry("Hello", "Bye")
  const [ada, bob, cy] = [open("Ada"), open("Bob"), open("Cy")]
  await calm()
  bob.isDown = true
  ada.type(0, " Bob")
  bob.type(1, " Ada")
  await calm()
  ada.together.leave()
  bob.isDown = false
  bob.opens()
  await calm()
  for (const { texts } of [bob, cy]) expect(texts).toEqual(["Hello Bob", "Bye Ada"])
})

test("a tab back after others saved and left has their text once", async () => {
  const { open, texts } = entry("Hello", "Bye")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.type(0, " one")
  await calm()
  bob.isDown = true
  bob.type(1, " two")
  ada.type(0, " more")
  expect(await ada.save()).toBe(true)
  ada.together.leave()
  await wait(90_000)
  bob.isDown = false
  bob.opens()
  await calm()
  expect([bob.texts, bob.isNew]).toEqual([["Hello one more", "Bye two"], 0])
  expect(await bob.save()).toBe(true)
  expect(texts()).toEqual(["Hello one more", "Bye two"])
})

test("a save has what everybody typed, and one whose version others made meanwhile is sent again without writing over their title", async () => {
  const { open, stored, texts } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.type(0, " one")
  bob.type(0, "Oh, ", 0)
  await calm()
  ada.title = "Hers"
  expect(await ada.save()).toBe(true)
  expect([stored.version, texts()]).toEqual([2, ["Oh, Hello one"]])
  await calm()
  bob.type(0, " two")
  expect(await bob.save()).toBe(true)
  expect([stored.version, stored.title, texts()]).toEqual([3, "Hers", ["Oh, Hello one two"]])
  await calm()
  ada.title = "Hers again"
  stored.title = "Somebody's"
  stored.version++
  expect(await ada.save({ isEdited: true })).toBe(false)
  expect(stored.title).toBe("Somebody's")
})

test("a save made elsewhere is beside what is typed, once, in every tab", async () => {
  const { open, saveElsewhere, texts } = entry("Hello world", "Bye")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.type(0, "!")
  await calm()
  saveElsewhere("Intro", "Hello wide world", "Bye")
  expect(await ada.save()).toBe(true)
  await calm()
  for (const one of [ada, bob]) expect(one.texts).toEqual(["Intro", "Hello wide world!", "Bye"])
  expect(texts()).toEqual(["Intro", "Hello wide world!", "Bye"])
})

test("what waits behind a slow message reaches the others when the page closes", async () => {
  const { open } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.slow = []
  ada.type(0, " slow")
  await wait(SEND_WAIT)
  expect(ada.slow).toHaveLength(1)
  ada.type(0, " and more")
  await calm()
  expect([bob.texts, ada.together.isUnsaved]).toEqual([["Hello"], true])
  ada.together.leave()
  await settle()
  expect([bob.texts, bob.together.peers]).toEqual([["Hello slow and more"], []])
  for (const pass of ada.slow) pass()
  await calm()
  expect(bob.texts).toEqual(["Hello slow and more"])
})

test("changes somebody stored in the name of a tab stand, and what was typed there is kept as of another site", async () => {
  const { open, write, stored, texts } = entry("Hello", "Bye")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  const forger = new CrdtDocument(ada.together.document.site)
  forger.apply(documentFrom(stored.rows[0]!.changes as MdRoot))
  const forged = forger.edit((draft) => draft.type(draft.blocks()[1]!.id, 3, [{ text: " forged", marks: {} }])).ops
  ada.type(0, " Ada")
  expect(write(1, { form: 1, doc: "first", changes: forged }).ok).toBe(true)
  bob.opens(false)
  ada.opens(false)
  await calm()
  for (const one of [ada, bob]) expect(one.texts).toEqual(["Hello Ada", "Bye forged"])
  expect([ada.isNew, ada.together.document.site]).toEqual([1, `${ada.from}.1`])
  ada.type(0, "!")
  await calm()
  expect(bob.texts).toEqual(["Hello Ada!", "Bye forged"])
  ada.version = stored.version
  expect(await ada.save()).toBe(true)
  expect(texts()).toEqual(["Hello Ada!", "Bye forged"])
})

test("what was typed stays when somebody stores it without what its site had read, where it does nothing", async () => {
  const { open, stored, write, texts } = entry("Hello")
  const ada = open("Ada")
  await calm()
  ada.type(0, " Ada")
  const changes = ada.together.unsaved().changes.map(({ d: _, ...one }) => one as CrdtOp)
  expect(write(1, { form: 1, doc: "first", changes }).ok).toBe(true)
  expect(texts()).toEqual(["Hello"])
  ada.opens(false)
  await calm()
  expect([ada.texts, ada.together.unsaved().changes.length > 0]).toEqual([["Hello Ada"], true])
  ada.version = stored.version
  expect(await ada.save()).toBe(true)
  expect(texts()).toEqual(["Hello Ada"])
})

test("a tab takes no change of another's site, of its own or of the server from a message, nor one of who left without the seal it came with", async () => {
  const { open, deliver, sent, stored } = entry("Hello")
  const [ada, bob, cy] = [open("Ada"), open("Bob"), open("Cy")]
  await calm()
  const { known } = sent.at(-1)!.message
  const typed = (site: string) => {
    const document = new CrdtDocument(site)
    document.apply(documentFrom(stored.rows[0]!.changes as MdRoot))
    return document.edit((draft) => draft.type(draft.blocks()[0]!.id, 5, [{ text: "?", marks: {} }])).ops
  }
  const says = (more: Partial<TypingMessage>) => deliver(bob, { form: 1, doc: "first", known, version: 1, ...more })
  const relays = (from: string) => ({ relayed: [{ from, changes: typed(`${from}.0`), seal: "made up" }] })
  says({ changes: typed(`${cy.from}.0`) })
  says({ changes: typed("v2") })
  says({ changes: typed(`${bob.from}.9999999999`) })
  for (const from of [ada.from, cy.from, "v2", "0123456789abcdef.tab-of-nobody"]) says(relays(from))
  expect([ada.texts, cy.texts]).toEqual([["Hello"], ["Hello"]])
  says({ changes: typed(`${bob.from}.7`) })
  expect([ada.texts, cy.texts]).toEqual([["Hello?"], ["Hello?"]])
})

test("a message with more changes than a document has room for is left out, and the next ones go in", async () => {
  const { open, deliver, sent } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  const { known } = sent.at(-1)!.message
  const cut = { s: `${bob.from}.7`, l: 7, p: 0, d: known, k: "cut", r: [["0", 1, 9_999_999]] } as CrdtOp
  deliver(bob, { form: 1, doc: "first", known, version: 1, changes: [cut] })
  expect(ada.texts).toEqual(["Hello"])
  bob.type(0, "!")
  await calm()
  expect([ada.texts, ada.together.refusal]).toEqual([["Hello!"], undefined])
})

test("what one typed who left without a save stays in the tabs that begin again at once, and reaches one who comes later", async () => {
  const { open, deliver, texts } = entry("Hello")
  const [ada, bob, cy] = [open("Ada"), open("Bob"), open("Cy")]
  await calm()
  cy.type(0, " from Cy")
  await calm()
  cy.together.leave()
  await calm()
  const { version: known } = ada.together.document
  const differs = { form: 1, doc: "first", known, version: 1, digest: "another" }
  deliver(bob, differs)
  deliver(ada, differs)
  await calm()
  const dee = open("Dee")
  await calm()
  for (const one of [ada, bob, dee]) expect(one.texts).toEqual(["Hello from Cy"])
  ada.type(0, ", and Ada")
  await calm()
  expect(dee.texts).toEqual(["Hello from Cy, and Ada"])
  expect(await dee.save()).toBe(true)
  expect(texts()).toEqual(["Hello from Cy, and Ada"])
})

test("what is broken is left out, a version nobody stored stops no save, and the document goes on", async () => {
  const { open, deliver, sent, stored } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  const { message } = sent.at(-1)!
  const { known } = message
  for (const broken of [
    null,
    "x",
    {},
    { ...message, form: 2, changes: [{}] },
    { ...message, known: { a: -1 } },
    { ...message, version: "1" },
    { ...message, caret: [1] },
    { ...message, changes: [null, {}, { k: "gone", s: `${ada.from}.0`, l: 1, p: 0 }] },
    { ...message, known: { ...known, nobody0: 99 } },
    { ...message, version: 99 },
    { ...message, doc: "other" },
  ])
    deliver(ada, broken)
  await wait(ASK_WAIT * 10)
  for (const { texts, isNew, isEnded } of [ada, bob]) expect([texts, isNew, isEnded]).toEqual([["Hello"], 0, false])
  ada.type(0, "!")
  await calm()
  expect(bob.texts).toEqual(["Hello!"])
  expect(await bob.save()).toBe(true)
  expect(stored.version).toBe(2)
})

test("a document that was started anew is not joined: the tab is told and sends nothing more", async () => {
  const { open, sent, stored } = entry("Hello")
  const ada = open("Ada")
  await calm()
  ada.type(0, "!")
  Object.assign(stored, { doc: "second", version: 2, rows: [{ version: 2, changes: body("Another") }] })
  expect(await ada.save()).toBe(false)
  expect([ada.isEnded, ada.texts]).toEqual([true, ["Hello!"]])
  sent.length = 0
  ada.opens()
  await calm()
  expect(sent).toEqual([])
})

test("a tab that does not share types as one without a channel and is joined at its save", async () => {
  const { open, sent, texts } = entry("Hello", "Bye")
  const [ada, bob] = [open("Ada"), open("Bob")]
  bob.opens(true, false)
  await calm()
  sent.length = 0
  bob.type(1, " Bob")
  await calm()
  expect(sent.filter(({ from }) => from === bob.from)).toEqual([])
  expect(bob.together.isUnsaved).toBe(true)
  ada.type(0, " Ada")
  expect(await ada.save()).toBe(true)
  expect(await bob.save()).toBe(true)
  expect(texts()).toEqual(["Hello Ada", "Bye Bob"])
})
