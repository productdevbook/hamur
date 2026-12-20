import { afterEach, beforeEach, expect, jest, test } from "bun:test"
import type { CrdtNode } from "hamur/markdown/internal"
import { ASK_WAIT, SEND_WAIT, Together, type TypingMessage } from "./together.ts"

const p = (text: string): CrdtNode => ({ attrs: { tag: "p" }, text: text ? [{ text, marks: {} }] : [], nodes: [] })
const root = (...texts: string[]): CrdtNode => ({ attrs: {}, text: [], nodes: texts.map(p) })
const textsOf = (tree: CrdtNode) => tree.nodes.map(({ text }) => text.map((span) => span.text).join(""))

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

/** An entry on a server that carries each message to the other tabs. */
function entry(...texts: string[]) {
  const stored = { version: 1, texts }
  const tabs: Tab[] = []
  const sent: Array<{ from: string; message: TypingMessage }> = []

  class Tab {
    isDown = false
    isNew = 0
    readonly together: Together
    readonly from: string
    constructor(
      readonly name: string,
      tab = `tab-${name}`,
    ) {
      this.from = `${name}.${tab}`
      this.together = new Together({
        tab,
        version: stored.version,
        tree: root(...stored.texts),
        send: async (message) => {
          if (this.isDown) return false
          sent.push({ from: this.from, message })
          deliver(this, JSON.parse(JSON.stringify(message)))
          return true
        },
        changed: (isNew) => void (this.isNew += Number(isNew)),
        moved: () => {},
        reread: () => void this.reread(),
      })
      tabs.push(this)
      this.together.open(true)
    }
    get texts() {
      return textsOf(this.together.tree())
    }
    /** Makes the paragraph at `index` what `edit` gives for it. */
    type(index: number, edit: (text: string) => string) {
      const tree = this.together.tree()
      const nodes = tree.nodes.map((node, at) =>
        at === index ? { ...node, text: [{ text: edit(textsOf(tree)[at]!), marks: {} }] } : node,
      )
      return this.together.change({ ...tree, nodes })
    }
    reread() {
      return this.together.found(stored.version, root(...stored.texts))
    }
    /** "Save": gives whether the version was the one stored. */
    async save({ isLost = false } = {}) {
      const { texts, together } = this
      const { version } = together
      const { at, told } = together.saving()
      await told
      if (version !== stored.version) {
        await this.reread()
        return false
      }
      Object.assign(stored, { version: version + 1, texts })
      if (!isLost) together.saved(version + 1, at)
      return true
    }
  }
  const deliver = (from: Tab, message: unknown) => {
    for (const tab of tabs)
      if (tab !== from && !tab.isDown) tab.together.receive({ from: from.from, name: from.name, message })
  }
  return { stored, sent, deliver, open: (name: string, tab?: string) => new Tab(name, tab) }
}

beforeEach(() => void jest.useFakeTimers())
afterEach(() => void jest.useRealTimers())

test("two who type in one paragraph at once both have what each typed, and the caret of the other at its place", async () => {
  const { open } = entry("Hello world", "Bye")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.type(0, (text) => `Oh, ${text}`)
  bob.type(0, (text) => `${text}!`)
  const { id } = bob.together.tree().nodes[0]!
  bob.together.caret({ id: id!, offset: 12 })
  await calm()
  expect([ada.texts, bob.texts]).toEqual([
    ["Oh, Hello world!", "Bye"],
    ["Oh, Hello world!", "Bye"],
  ])
  expect(ada.together.peers).toEqual([{ from: "Bob.tab-Bob", name: "Bob", caret: { id: id!, offset: 16 } }])
  expect([ada.isNew, bob.isNew]).toEqual([0, 0])
})

test("an undo takes back what was typed here and leaves what the other typed since", async () => {
  const { open } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  const step = ada.type(0, (text) => `Oh, ${text}`)
  await calm()
  bob.type(0, (text) => `${text}!`)
  await calm()
  const back = ada.together.undo(step)
  await calm()
  expect(bob.texts).toEqual(["Hello!"])
  ada.together.undo(back)
  await calm()
  expect(bob.texts).toEqual(["Oh, Hello!"])
})

test("who types alone sends nothing of it, and one who types with others one message for what was typed at once", async () => {
  const { open, sent } = entry("")
  const ada = open("Ada")
  await calm()
  sent.length = 0
  for (const letter of "alone") ada.type(0, (text) => text + letter)
  await calm()
  expect(sent).toEqual([])
  const bob = open("Bob")
  await calm()
  expect(bob.texts).toEqual(["alone"])
  sent.length = 0
  for (const letter of " no more") ada.type(0, (text) => text + letter)
  await wait(SEND_WAIT)
  expect(sent.map(({ message }) => message.ops?.length !== undefined)).toEqual([true])
  expect(bob.texts).toEqual(["alone no more"])
})

test("a tab that was away gets what it missed, and the others what was typed there meanwhile", async () => {
  const { open } = entry("Hello", "Bye")
  const [ada, bob, cy] = [open("Ada"), open("Bob"), open("Cy")]
  await calm()
  bob.isDown = true
  ada.type(0, (text) => `${text} Bob`)
  bob.type(1, (text) => `${text} Ada`)
  await calm()
  expect([ada.texts, bob.texts]).toEqual([
    ["Hello Bob", "Bye"],
    ["Hello", "Bye Ada"],
  ])
  bob.isDown = false
  bob.together.open(true)
  await wait(ASK_WAIT * 10)
  for (const { texts } of [ada, bob, cy]) expect(texts).toEqual(["Hello Bob", "Bye Ada"])
})

test("a save has what everybody typed, and the next save of another tab is of the version it made", async () => {
  const { open, stored } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.type(0, (text) => `${text} one`)
  bob.type(0, (text) => `Oh, ${text}`)
  await calm()
  const first = ada.save()
  await calm()
  expect(await first).toBe(true)
  expect([stored, bob.together.version]).toEqual([{ version: 2, texts: ["Oh, Hello one"] }, 2])
  bob.type(0, (text) => `${text} two`)
  const second = bob.save()
  await calm()
  expect(await second).toBe(true)
  expect([stored, ada.together.version]).toEqual([{ version: 3, texts: ["Oh, Hello one two"] }, 3])
})

test("a save whose tab is gone before it told of it is known by its text, not put in twice", async () => {
  const { open, stored } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.type(0, (text) => `${text} one`)
  const lost = ada.save({ isLost: true })
  await calm()
  expect(await lost).toBe(true)
  ada.isDown = true
  bob.type(0, (text) => `${text} two`)
  const refused = bob.save()
  await calm()
  expect([await refused, bob.together.version, bob.texts]).toEqual([false, 2, ["Hello one two"]])
  const again = bob.save()
  await calm()
  expect([await again, stored.version, stored.texts]).toEqual([true, 3, ["Hello one two"]])
})

test("a save made elsewhere is put beside what is typed, once, by every tab", async () => {
  const { open, stored } = entry("Hello world", "Bye")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.type(0, (text) => `${text}!`)
  await calm()
  Object.assign(stored, { version: 2, texts: ["Intro", "Hello wide world", "Bye"] })
  const refused = [ada.save(), bob.save()]
  await calm()
  expect(await Promise.all(refused)).toEqual([false, false])
  await calm()
  for (const { texts, together } of [ada, bob])
    expect([together.version, texts]).toEqual([2, ["Intro", "Hello wide world!", "Bye"]])
})

test("one who opens the entry after a save joins those who have it open, with what is typed there already", async () => {
  const { open } = entry("Hello")
  const ada = open("Ada")
  ada.type(0, (text) => `${text} one`)
  const saved = ada.save()
  await calm()
  await saved
  ada.type(0, (text) => `${text} two`)
  const bob = open("Bob")
  bob.type(0, (text) => `Oh, ${text}`)
  await calm()
  await calm()
  expect([ada.texts, bob.texts]).toEqual([["Oh, Hello one two"], ["Oh, Hello one two"]])
  expect([ada.isNew, bob.isNew]).toEqual([0, 1])
  bob.type(0, (text) => `${text} three`)
  await calm()
  expect(ada.texts).toEqual(["Oh, Hello one two three"])
})

test("one who opens an entry saved elsewhere meanwhile has the others take that save in, and joins them", async () => {
  const { open, stored } = entry("Hello world", "Bye")
  const ada = open("Ada")
  ada.type(1, (text) => `${text} now`)
  await calm()
  Object.assign(stored, { version: 2, texts: ["Hello wide world", "Bye"] })
  const bob = open("Bob")
  await wait(ASK_WAIT * 10)
  for (const { texts, together } of [ada, bob])
    expect([together.version, texts]).toEqual([2, ["Hello wide world", "Bye now"]])
})

test("what is broken or forged is left out, and the document goes on", async () => {
  const { open, deliver, sent } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  const { message } = sent.at(-1)!
  const { known } = message
  for (const broken of [
    null,
    "x",
    {},
    { ...message, form: 2, ops: [{}] },
    { ...message, known: { a: -1 } },
    { ...message, stored: "1" },
    { ...message, caret: [1] },
    { ...message, ops: [null, {}, { k: "gone", id: "root", v: true, s: "x", l: 1, p: 0 }] },
    { ...message, known: { ...known, nobody: 99 } },
  ])
    deliver(ada, broken)
  await wait(ASK_WAIT * 10)
  expect([ada.texts, bob.texts]).toEqual([["Hello"], ["Hello"]])
  ada.type(0, (text) => `${text}!`)
  await calm()
  expect(bob.texts).toEqual(["Hello!"])
})

test("a version nobody stored, told by a forged message, stops no save", async () => {
  const { open, deliver, sent, stored } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  deliver(ada, { ...sent.at(-1)!.message, stored: [99, {}] })
  expect(bob.together.version).toBe(99)
  bob.type(0, (text) => `${text}!`)
  const refused = bob.save()
  await calm()
  expect([await refused, bob.together.version, bob.texts]).toEqual([false, 1, ["Hello!"]])
  const again = bob.save()
  await calm()
  expect([await again, stored.texts]).toEqual([true, ["Hello!"]])
})

test("who leaves gives the others what was not sent yet, and is no longer named", async () => {
  const { open } = entry("Hello")
  const [ada, bob] = [open("Ada"), open("Bob")]
  await calm()
  ada.type(0, (text) => `${text}!`)
  ada.together.leave()
  await settle()
  expect([bob.texts, bob.together.peers]).toEqual([["Hello!"], []])
  await calm()
  ada.type(0, (text) => `${text}?`)
  await calm()
  expect(bob.texts).toEqual(["Hello!"])
})
