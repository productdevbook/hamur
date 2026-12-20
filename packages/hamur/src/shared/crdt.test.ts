import { describe, expect, test } from "bun:test"
import {
  CRDT_BASE,
  crdtCovers,
  CrdtDocument,
  crdtMatched,
  isCrdtOp,
  type CrdtDraft,
  type CrdtOp,
  type CrdtSpan,
  type CrdtStep,
  type CrdtVersion,
} from "./crdt.ts"

const NO_MARKS = {}
const span = (text: string, marks: Record<string, unknown> = NO_MARKS): CrdtSpan => ({ text, marks })
const P = { kind: "text", tag: "p" }

/** A document of paragraphs, each copy of it the same. */
function bodyOf(...texts: string[]): CrdtDocument {
  const base = new CrdtDocument(CRDT_BASE)
  base.edit((draft) =>
    draft.add(
      undefined,
      texts.map((text) => ({ attrs: P, in: "", text: text === "" ? [] : [span(text)] })),
    ),
  )
  return base
}
const pair = (...texts: string[]) => {
  const base = bodyOf(...texts)
  return [base.fork("a1"), base.fork("b1")] as const
}
const textOf = (text: readonly CrdtSpan[]) => text.map((one) => one.text ?? "*").join("")
const texts = (one: CrdtDocument) => one.blocks().map(({ text }) => textOf(text))
const idAt = (one: CrdtDocument, index: number) => one.blocks()[index]!.id

/** Gives each copy what the others have. */
function exchange(...copies: CrdtDocument[]): void {
  const all = copies.map((one) => one.since())
  for (const one of copies) for (const ops of all) one.apply(ops)
  for (const one of copies) expect(one.digest()).toBe(copies[0]!.digest())
}

/** Mulberry32: the same numbers for the same seed. */
function randomOf(seed: number): (below: number) => number {
  let state = seed
  return (below) => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) % below
  }
}

/** One change an editor makes, in a random place; gives whether it removes text. */
function mutate(draft: CrdtDraft, random: (below: number) => number, letters: (count: number) => string): boolean {
  const blocks = draft.blocks()
  const frames = [...draft.frames().keys()]
  if (!blocks.length) {
    draft.add(undefined, [{ attrs: P, in: "", text: [span(letters(1))] }])
    return false
  }
  const index = random(blocks.length)
  const { id, text } = blocks[index]!
  const offsets = [0]
  for (const one of textOf(text)) offsets.push(offsets.at(-1)! + one.length)
  const at = random(offsets.length)
  const [from, to] = [offsets[at]!, offsets[Math.min(at + random(4), offsets.length - 1)]!]
  switch (random(12)) {
    case 0:
    case 1:
      draft.type(id, from, [span(letters(1 + random(3)), random(3) ? NO_MARKS : { em: [0, {}] })])
      return false
    case 2:
      draft.cut(id, from, to)
      return true
    case 3:
      draft.mark(id, from, to, "strong", random(2) ? [1, {}] : undefined)
      return false
    case 4:
    case 5:
      draft.split(id, from, { attrs: P })
      return false
    case 6:
    case 7:
      if (index) draft.join(id, blocks[index - 1]!.id)
      return false
    case 8:
      draft.remove(id)
      return true
    case 9: {
      const ids = blocks.slice(index, index + 1 + random(2)).map((one) => one.id)
      const before = blocks[random(blocks.length + 1)]?.id
      if (before === undefined || !ids.includes(before)) draft.move(ids, before)
      return false
    }
    case 10:
      draft.add(random(4) ? id : undefined, [
        { attrs: P, text: [span(letters(2))] },
        { attrs: P, text: random(2) ? [span(letters(1))] : [] },
      ])
      return false
    default: {
      const frame = random(2)
        ? draft.frame({ kind: "quote" }, frames[random(frames.length)]!)
        : frames[random(frames.length)]!
      draft.put(random(3) ? id : (frames.find((one) => one !== "") ?? id), frame)
      return false
    }
  }
}

describe("random sessions", () => {
  test("of three copies end in one document that has each letter once, in whatever order, however often and however late the changes come", () => {
    for (let seed = 1; seed <= 10_000; seed++) {
      const random = randomOf(seed)
      const fail = (why: string) => new Error(`seed ${seed}: ${why}`)
      let count = 0
      const typed = new Set<string>()
      const letters = (size: number) => {
        const made = Array.from({ length: size }, () => {
          const one = String.fromCodePoint((++count % 3 ? 0x4e00 : 0x20000) + count)
          typed.add(one)
          return one
        })
        return made.join("")
      }
      const base = bodyOf(letters(4), letters(2), "", letters(3))
      const copies = ["a1", "b1", "c1"].map((site) => {
        const own = base.fork(site)
        return { own, then: own.version, steps: [] as CrdtStep[] }
      })
      const removed = new Set<string>()
      let isUndone = false
      const lettersOf = (one: CrdtDocument) => new Set(texts(one).join(""))
      for (let left = 4 + random(8); left > 0; left--) {
        const copy = copies[random(3)]!
        const { own, steps } = copy
        const before = lettersOf(own)
        let ops: CrdtOp[]
        if (steps.length && !random(5)) {
          const made = own.undo(steps.splice(random(steps.length), 1)[0]!)
          steps.push(made.step)
          ops = made.ops
          isUndone = true
          for (const one of before) if (!lettersOf(own).has(one)) removed.add(one)
        } else {
          let isRemoving = false
          const version: CrdtVersion = random(3) ? own.version : copy.then
          const made = own.edit((draft) => {
            isRemoving = mutate(draft, random, letters)
          }, version)
          steps.push(made.step)
          ops = made.ops
          const after = lettersOf(own)
          for (const one of before)
            if (!after.has(one)) {
              if (!isRemoving) throw fail(`${JSON.stringify(ops)} took a letter away`)
              removed.add(one)
            }
        }
        copy.then = own.version
        // Some changes reach one of the others at once, with what they follow or without it.
        if (random(2)) copies[random(3)]!.own.apply(random(2) ? ops : own.since())
      }
      const all = copies.flatMap(({ own }) => own.since())
      for (const { own } of copies) {
        const left = [...all, ...all.slice(0, random(5))]
        while (left.length) own.apply(JSON.parse(JSON.stringify(left.splice(random(left.length), 1 + random(3)))))
      }
      const [first, ...others] = copies.map(({ own }) => own)
      if (copies.some(({ own }) => own.waiting)) throw fail("a change still waits")
      if (others.some((one) => one.digest() !== first!.digest())) throw fail("the copies differ")
      if (first!.fork("z9").digest() !== first!.digest()) throw fail("the log gives another document")
      const shown = [...texts(first!).join("")]
      if (new Set(shown).size !== shown.length) throw fail(`a letter is there twice in ${shown.join("")}`)
      for (const one of typed) {
        if (!removed.has(one) && !shown.includes(one)) throw fail(`${one} is lost`)
        if (removed.has(one) && !isUndone && shown.includes(one)) throw fail(`${one} is back`)
      }
    }
  }, 180_000)

  test("take back each change of a random session and do it again", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const random = randomOf(seed)
      let count = 0
      const letters = (size: number) =>
        Array.from({ length: size }, () => String.fromCodePoint(0x4e00 + count++)).join("")
      const own = bodyOf(letters(4), letters(2), letters(3)).fork("a1")
      const states = [own.blocks()]
      const steps = Array.from({ length: 6 }, () => {
        const { step } = own.edit((draft) => void mutate(draft, random, letters))
        states.push(own.blocks())
        return step
      })
      const redone = steps.toReversed().map((step, index) => {
        const { step: again } = own.undo(step)
        expect(own.blocks(), `seed ${seed}, undo ${index}`).toEqual(states[5 - index]!)
        return again
      })
      for (const [index, step] of redone.toReversed().entries()) {
        own.undo(step)
        expect(own.blocks(), `seed ${seed}, redo ${index}`).toEqual(states[index + 1]!)
      }
    }
  }, 60_000)
})

describe("what two do at once", () => {
  test("at one place stands side by side, each word whole", () => {
    const [a, b] = pair("Hello world")
    a.edit((draft) => draft.type(idAt(a, 0), 6, [span("big ")]))
    b.edit((draft) => draft.type(idAt(b, 0), 6, [span("old ")]))
    exchange(a, b)
    expect(texts(a)).toEqual(["Hello big old world"])
  })

  test("two splits of one paragraph are both there and double no letter", () => {
    const [a, b] = pair("one two three", "last")
    a.edit((draft) => draft.split(idAt(a, 0), 4, { attrs: P }))
    b.edit((draft) => draft.split(idAt(b, 0), 8, { attrs: P }))
    exchange(a, b)
    expect(texts(a)).toEqual(["one ", "two ", "three", "last"])
    const [c, d] = pair("one two three")
    for (const one of [c, d]) one.edit((draft) => draft.split(idAt(one, 0), 4, { attrs: P }))
    exchange(c, d)
    expect(texts(c)).toEqual(["one ", "", "two three"])
  })

  test("two joins of one paragraph are one, and a split beside a join keeps its block", () => {
    const [a, b] = pair("one", "two", "three")
    for (const one of [a, b]) one.edit((draft) => draft.join(idAt(one, 1), idAt(one, 0)))
    exchange(a, b)
    expect(texts(a)).toEqual(["onetwo", "three"])
    const [c, d] = pair("one", "two", "three")
    c.edit((draft) => draft.split(idAt(c, 1), 1, { attrs: P }))
    d.edit((draft) => draft.join(idAt(d, 1), idAt(d, 0)))
    exchange(c, d)
    expect(texts(c)).toEqual(["onet", "wo", "three"])
  })

  test("joins in a circle lose nothing", () => {
    const [a, b] = pair("one", "two")
    const [first, second] = [idAt(a, 0), idAt(a, 1)]
    a.edit((draft) => draft.join(second, first))
    b.edit((draft) => draft.move([second], first))
    b.edit((draft) => draft.join(first, second))
    exchange(a, b)
    expect([...texts(a).join("")].sort().join("")).toBe([..."onetwo"].sort().join(""))
  })

  test("a moved paragraph has what the other typed in it, and the half split from it goes along", () => {
    const [a, b] = pair("one", "two", "three")
    const first = idAt(a, 0)
    a.edit((draft) => draft.move([first], undefined))
    b.edit((draft) => {
      draft.type(first, 3, [span("!")])
      draft.split(first, 2, { attrs: P })
    })
    exchange(a, b)
    expect(texts(a)).toEqual(["two", "three", "on", "e!"])
  })

  test("a paragraph moved alone leaves the half split from it", () => {
    const [a] = pair("one two", "three")
    const first = idAt(a, 0)
    a.edit((draft) => draft.split(first, 4, { attrs: P }))
    a.edit((draft) => draft.move([first], undefined))
    expect(texts(a)).toEqual(["two", "three", "one "])
  })

  test("two who change the same two paragraphs about do it once", () => {
    const [a, b] = pair("one", "two", "three")
    for (const one of [a, b]) one.edit((draft) => draft.move([idAt(one, 1)], idAt(one, 0)))
    exchange(a, b)
    expect(texts(a)).toEqual(["two", "one", "three"])
  })

  test("two pastes at one place stand one after the other, each whole", () => {
    const [a, b] = pair("one", "last")
    for (const [one, name] of [
      [a, "A"],
      [b, "B"],
    ] as const)
      one.edit((draft) =>
        draft.add(
          idAt(one, 0),
          [1, 2, 3].map((n) => ({ attrs: P, text: [span(`${name}${n}`)] })),
        ),
      )
    exchange(a, b)
    expect(texts(a)).toEqual(["one", "A1", "A2", "A3", "B1", "B2", "B3", "last"])
  })

  test("what is typed at the end of a paragraph stays in it when the other adds one behind it", () => {
    const [a, b] = pair("one", "last")
    a.edit((draft) => draft.add(idAt(a, 0), [{ attrs: P, text: [span("new")] }]))
    b.edit((draft) => draft.type(idAt(b, 0), 3, [span(" more")]))
    exchange(a, b)
    expect(texts(a)).toEqual(["one more", "new", "last"])
  })

  test("a removed block is shown again, in its frame, with what the other typed in it; an untouched one goes", () => {
    const base = new CrdtDocument(CRDT_BASE)
    base.edit((draft) => {
      const list = draft.frame({ kind: "list" }, "")
      const items = [draft.frame({ kind: "item" }, list), draft.frame({ kind: "item" }, list)]
      draft.add(
        undefined,
        items.map((item) => ({ attrs: P, in: item, text: [span("item")] })),
      )
    })
    const [a, b] = [base.fork("a1"), base.fork("b1")]
    const [first, second] = a.blocks()
    a.edit((draft) => {
      draft.remove(first!.id)
      draft.remove(second!.id)
    })
    expect(a.blocks()).toEqual([])
    b.edit((draft) => draft.type(second!.id, 4, [span(", more")]))
    exchange(a, b)
    expect(a.blocks()).toEqual([{ ...second!, text: [span(", more")] }])
  })

  test("a removed empty paragraph goes from the copy that emptied it too", () => {
    const [a, b] = pair("one", "x")
    a.edit((draft) => draft.cut(idAt(a, 1), 0, 1))
    a.edit((draft) => draft.type(idAt(a, 1), 0, [span("")]))
    b.apply(a.since())
    a.apply(b.edit((draft) => draft.remove(idAt(b, 1))).ops)
    expect(texts(a)).toEqual(["one"])
    exchange(a, b)
  })

  test("two frames put into each other lose nothing: the one written last stands in itself", () => {
    const base = new CrdtDocument(CRDT_BASE)
    const frames: string[] = []
    base.edit((draft) => {
      frames.push(draft.frame({ kind: "quote" }, ""), draft.frame({ kind: "quote" }, ""))
      draft.add(
        undefined,
        frames.map((frame, index) => ({ attrs: P, in: frame, text: [span(`${index}`)] })),
      )
    })
    const [a, b] = [base.fork("a1"), base.fork("b1")]
    const [one, two] = frames as [string, string]
    a.edit((draft) => draft.put(one, two))
    b.edit((draft) => draft.put(two, one))
    exchange(a, b)
    expect(texts(a)).toEqual(["0", "1"])
    expect(a.frames().get(one)).toEqual({ id: one, in: two, attrs: { kind: "quote" } })
    expect(a.frames().get(two)).toEqual({ id: two, in: "", attrs: { kind: "quote" }, isOver: true })
  })

  test("marks of two kinds both stay on a range; of one attribute the later, of one image the later", () => {
    const [a, b] = pair("word")
    const id = idAt(a, 0)
    a.edit((draft) => draft.mark(id, 0, 4, "strong", [0, {}]))
    b.edit((draft) => draft.mark(id, 0, 2, "em", [0, {}]))
    a.edit((draft) => draft.set(id, { start: 1, a: true }))
    b.edit((draft) => draft.set(id, { start: 2, b: true }))
    exchange(a, b)
    expect(a.blocks()[0]).toMatchObject({
      attrs: { tag: "p", start: 2, a: true, b: true },
      text: [span("wo", { strong: [0, {}], em: [0, {}] }), span("rd", { strong: [0, {}] })],
    })
    a.edit((draft) => draft.type(id, 4, [{ atom: "image", marks: NO_MARKS }]))
    b.apply(a.since())
    a.edit((draft) => draft.hold(id, 4, "A"))
    b.edit((draft) => draft.hold(id, 4, "B"))
    exchange(a, b)
    expect(a.blocks()[0]!.text.at(-1)).toEqual({ atom: "B", marks: NO_MARKS })
  })
})

describe("an edit of the document as it was", () => {
  test("leaves what came since, and is refused when the site itself changed it since", () => {
    const [a, b] = pair("one", "two")
    const { version } = a
    const id = idAt(a, 0)
    a.apply(b.edit((draft) => draft.type(id, 0, [span("X")])).ops)
    a.apply(b.edit((draft) => draft.add(id, [{ attrs: P, text: [span("new")] }])).ops)
    a.edit((draft) => draft.cut(id, 0, 3), version)
    expect(texts(a)).toEqual(["X", "new", "two"])
    exchange(a, b)
    expect(() => a.edit(() => {}, version)).toThrow(RangeError)
  })
})

describe("undo", () => {
  test("takes back one's own changes and leaves those of the other, in the same text too", () => {
    const [a, b] = pair("word", "other")
    const id = idAt(a, 0)
    const typed = a.edit((draft) => draft.type(id, 0, [span("my ")]))
    b.apply(typed.ops)
    b.edit((draft) => draft.type(id, 3, [span("own ")]))
    a.apply(b.since())
    const { step } = a.undo(typed.step)
    expect(texts(a)).toEqual(["own word", "other"])
    a.undo(step)
    expect(texts(a)).toEqual(["my own word", "other"])
    exchange(a, b)
  })

  test("does not bring back what the other removed at the same moment, whichever site is the higher", () => {
    for (const isFirst of [true, false]) {
      const [a, b] = pair("one two three")
      const id = idAt(a, 0)
      const steps = [a, b].map((one) =>
        one.edit((draft) => {
          draft.cut(id, 4, 8)
          draft.set(id, { tag: one.site })
        }),
      )
      exchange(a, b)
      const [mine, theirs] = isFirst ? [a, b] : [b, a]
      const [own, other] = isFirst ? steps : steps.toReversed()
      mine.undo(own!.step)
      expect([texts(mine), mine.blocks()[0]!.attrs.tag]).toEqual([["one three"], theirs.site])
      exchange(a, b)
      theirs.undo(other!.step)
      expect([texts(theirs), theirs.blocks()[0]!.attrs.tag]).toEqual([["one two three"], "p"])
      exchange(a, b)
    }
  })

  test("of a split joins, that of a join splits again", () => {
    const [a] = pair("one two", "three")
    const split = a.edit((draft) => draft.split(idAt(a, 0), 4, { attrs: P }))
    a.undo(split.step)
    expect(texts(a)).toEqual(["one two", "three"])
    const joined = a.edit((draft) => draft.join(idAt(a, 1), idAt(a, 0)))
    expect(texts(a)).toEqual(["one twothree"])
    a.undo(joined.step)
    expect(texts(a)).toEqual(["one two", "three"])
  })

  test("leaves nothing of a split or a new block to the text of the other blocks", () => {
    const [a] = pair("one two", "three")
    const [first, second] = [idAt(a, 0), idAt(a, 1)]
    const before = a.blocks()
    const steps = [
      (draft: CrdtDraft) => draft.cut(first, 4, 7),
      (draft: CrdtDraft) => void draft.split(first, 4, { attrs: P }),
      (draft: CrdtDraft) => void draft.add(first, [{ attrs: P, text: [span("new")] }]),
    ].map((run) => a.edit(run).step)
    for (const step of steps.toReversed()) a.undo(step)
    expect(a.blocks()).toEqual(before)
    const joined = a.edit((draft) => draft.join(second, first)).step
    const split = a.edit((draft) => void draft.split(first, 9, { attrs: P })).step
    a.undo(split)
    a.undo(joined)
    expect(a.blocks()).toEqual(before)
  })

  test("one that names the writes of another site takes nothing back", () => {
    const [a, b] = pair("one two")
    const { ops } = a.edit((draft) => draft.cut(idAt(a, 0), 3, 7))
    b.apply(ops)
    b.apply([{ s: "x1", l: ops[0]!.l + 1, p: 0, d: a.version, k: "undo", of: [ops[0]!.l] }])
    expect(b.version.x1).toBe(ops[0]!.l + 2)
    expect(texts(b)).toEqual(["one"])
  })
})

describe("changes that come", () => {
  test("a copy that was away takes in what it missed, and gives what it made meanwhile", () => {
    const [a, b] = pair("start")
    const id = idAt(a, 0)
    for (let count = 0; count < 50; count++)
      a.edit((draft) => draft.type(id, textOf(draft.blocks()[0]!.text).length, [span(".")]))
    b.edit((draft) => draft.type(id, 0, [span("away ")]))
    const missed = a.since(b.version)
    expect(missed.length).toBe(1)
    b.apply(missed)
    a.apply(b.since(a.version))
    expect([a.digest(), texts(a)]).toEqual([b.digest(), [`away start${".".repeat(50)}`]])
    expect([crdtCovers(a.version, b.version), a.since(b.version)]).toEqual([true, []])
  })

  test("one whose forerunner is missing waits for it", () => {
    const [a, b] = pair("x")
    const first = a.edit((draft) => draft.add(idAt(a, 0), [{ attrs: P, text: [span("new")] }]))
    const second = a.edit((draft) => draft.type(idAt(a, 1), 3, [span("er")]))
    expect(b.apply(second.ops)).toBe(false)
    expect([texts(b), b.waiting]).toEqual([["x"], 1])
    expect(b.apply(first.ops)).toBe(true)
    expect([b.digest(), b.waiting]).toEqual([a.digest(), 0])
    expect(b.apply([...first.ops, ...second.ops])).toBe(false)
  })

  test("a broken or forged one changes nothing, and those of the others still come in", () => {
    const [a, b] = pair("x")
    const before = a.digest()
    const id = idAt(a, 0)
    const head = { s: "evil1", l: 1, p: 0 }
    const broken: unknown[] = [
      null,
      "text",
      [],
      {},
      { ...head, k: "later", id },
      { ...head, s: "constructor", k: "undo", of: [] },
      { ...head, k: "add", at: ["", 0], u: ["a"] },
      { ...head, k: "add", at: [id, 1], u: [] },
      { ...head, k: "add", at: [id, 1], u: [""] },
      { ...head, k: "add", at: [id, 1], u: ["\ud800"] },
      { ...head, k: "add", at: [id, 1], u: [{ start: { gone: true } }] },
      { ...head, k: "add", at: [id, 1], u: ["a"], m: { "": 1 } },
      { ...head, l: 0, k: "undo", of: [] },
      { ...head, l: 2 ** 60, k: "undo", of: [] },
      { ...head, k: "set", id, a: { tag: "h1" } },
      { ...head, k: "set", id, a: { kind: ["cell"] } },
      { ...head, k: "set", id, a: { to: [[id, ""]] } },
      { ...head, k: "set", id, a: { in: [7] } },
      { ...head, k: "cut", r: [["a1"]] },
      { ...head, k: "mark", r: [["0", 1, 1]], g: "", v: [] },
      { ...head, k: "add", at: [id, 1], u: ["a\0b"] },
      { ...head, k: "add", at: [id, 1], u: [{ atom: ["x", { title: "\udc00" }] }] },
      { ...head, k: "mark", r: [["0", 1, 1]], g: "em", v: [{ "\0": 1 }] },
      { ...head, k: "cut", r: [], more: "\0" },
    ]
    expect(broken.filter(isCrdtOp)).toEqual([])
    expect(a.apply(broken)).toBe(false)
    a.apply([{ ...head, l: 2 ** 50, k: "cut", r: [["0", 1, 9]] }])
    expect(a.digest()).toBe(before)
    const d = { "0": a.version["0"]! }
    const odd = [
      { ...head, d, k: "add", at: ["77@nobody1", 1], u: ["lost"] },
      { ...head, l: 5, p: 5, k: "cut", r: [["nobody1", 1, Number.MAX_SAFE_INTEGER]] },
      { ...head, l: 6, p: 6, k: "set", id, a: { gone: [id], to: [["77@nobody1", "V"]], in: ["77@nobody1"] } },
      { ...head, l: 7, p: 7, k: "add", at: [id, 1], u: [{ start: {}, of: "77@nobody1", in: "77@nobody1" }] },
    ]
    expect(odd.every(isCrdtOp)).toBe(true)
    for (const one of [a, b]) one.apply(odd)
    b.edit((draft) => draft.type(idAt(b, b.blocks().length - 1), 1, [span(" and more")]))
    exchange(a, b)
    expect(texts(a)).toEqual(["x", " and more"])
  })

  test("what no database stores is left out of one's own", () => {
    const [a, b] = pair("x")
    const { ops } = a.edit((draft) => {
      draft.type(idAt(a, 0), 1, [span("\0"), span("y\0\ud800")])
      draft.set(idAt(a, 0), { title: "a\0b" })
    })
    expect(ops.every(isCrdtOp)).toBe(true)
    b.apply(ops)
    exchange(a, b)
    expect([texts(a), a.blocks()[0]!.attrs.title]).toEqual([["xy\ufffd"], "ab"])
  })

  test("a start behind one its site did not say it knew is alike in every copy, whichever came first", () => {
    const [a, b] = pair("one", "two")
    const made = a.edit((draft) => draft.add(idAt(a, 0), [{ attrs: P, text: [span("new")] }]))
    const start = `${made.ops[0]!.l}@a1`
    const forged = {
      s: "evil1",
      l: 1,
      p: 0,
      d: { "0": a.version["0"]! },
      k: "add",
      at: [idAt(b, 1), 1],
      u: [{ start: P, of: start }, "x"],
    }
    expect(isCrdtOp(forged)).toBe(true)
    a.apply([forged])
    b.apply([forged])
    b.apply(made.ops)
    for (const one of [a, b]) one.edit((draft) => draft.move([start], undefined))
    exchange(a, b)
  })

  test("a copy whose changes came back from a database with their keys in another order is the same document", () => {
    const turned = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(turned)
      if (typeof value !== "object" || value === null) return value
      return Object.fromEntries(
        Object.entries(value)
          .reverse()
          .map(([key, one]) => [key, turned(one)]),
      )
    }
    const [a, b] = pair("one")
    const attrs = { kind: "kept", node: { b: { d: 1, c: 2 }, a: 1 } }
    const { ops } = a.edit((draft) => {
      draft.add(idAt(a, 0), [{ attrs, in: "", text: [span("x", { em: { b: 1, a: 2 }, bold: true })] }])
    })
    b.apply(turned(ops) as CrdtOp[])
    expect(b.digest()).toBe(a.digest())
  })

  test("one past the bounds is none, and one within them does not hold up the others", () => {
    const head = { s: "evil1", l: 1, p: 0 }
    const ranges = (count: number) => Array.from({ length: count }, () => ["0", 1, 9_999_999])
    const marks = (count: number) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`m${index}`, 1]))
    const deep = (depth: number): unknown => (depth ? [deep(depth - 1)] : 1)
    const op = (rest: object) => isCrdtOp({ ...head, ...rest })
    expect([op({ k: "cut", r: ranges(10_000) }), op({ k: "cut", r: ranges(10_001) })]).toEqual([true, false])
    const add = (u: unknown[], m = {}) => op({ k: "add", at: ["", 1], u, m })
    expect([add(["a".repeat(100_000)]), add(["a".repeat(100_000), "b"])]).toEqual([true, false])
    expect([add(["a"], marks(32)), add(["a"], marks(33))]).toEqual([true, false])
    expect([add([{ atom: deep(100) }]), add([{ atom: deep(101) }])]).toEqual([true, false])
    const [a] = pair("a".repeat(60_000))
    a.apply([{ ...head, d: a.version, l: 60_002, k: "cut", r: ranges(10_000) }])
    expect(texts(a)).toEqual([""])
  })

  test("one's own stay within the bounds however much is typed at once or after another, with marks too", () => {
    const marks = Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`m${index}`, 1]))
    const [a, b] = pair("")
    const id = idAt(a, 0)
    a.edit((draft) => draft.type(id, 0, [span("x")]))
    a.edit((draft) => draft.type(id, 1, [span("y".repeat(100_000))]))
    a.edit((draft) => draft.type(id, 100_001, [span("z".repeat(100_000), marks)]))
    const ops = a.since(b.version)
    expect(ops.filter((op) => !isCrdtOp(op) || b.loadOf([op]).steps > 101_000)).toEqual([])
    b.apply(ops)
    expect([b.waiting, b.digest()]).toEqual([0, a.digest()])
    const forged = { s: "c1", l: a.version.a1!, p: 0, d: a.version, k: "add", at: [id, 1], u: [{ atom: 1 }, "x"] }
    const wide = { ...forged, u: [...Array.from({ length: 99_999 }, () => ({ atom: 1 })), "x"] }
    const end = wide.l + 100_000
    const next = { s: "c1", l: end, p: end, k: "add", at: [`${end - 1}@c1`, 1], u: ["y"] }
    a.apply([wide, next])
    expect(a.waiting).toBe(0)
    expect(a.since(b.version).filter((op) => !isCrdtOp(op))).toEqual([])
  })

  test("what changes cost is told before they are made, and counted once they are", () => {
    const [a] = pair("word", "other")
    const id = idAt(a, 0)
    const cost = (run: (draft: CrdtDraft) => void) => {
      const before = a.load
      const { ops } = a.edit(run)
      const { load } = a
      const added = { steps: load.steps - before.steps, blocks: load.blocks - before.blocks }
      const [told] = pair("word", "other")
      told.apply(a.since().filter((op) => !ops.includes(op)))
      expect(told.loadOf(ops)).toEqual(added)
      expect(a.loadOf(ops)).toEqual({ steps: 0, blocks: 0 })
      return added
    }
    expect(a.load).toEqual({ steps: 0, blocks: 0 })
    expect(cost((draft) => draft.cut(id, 0, 2))).toEqual({ steps: 42, blocks: 0 })
    expect(cost((draft) => draft.add(id, [{ attrs: P, text: [span("abc")] }]))).toEqual({ steps: 86, blocks: 1 })
    expect(cost((draft) => draft.join(idAt(a, 1), id)).steps).toBeGreaterThan(1000)
    const head = { s: "evil1", l: 100, p: 0, d: a.version }
    expect(a.loadOf([{ ...head, k: "cut", r: [["0", 1, 9_999_999]] }]).steps).toBeGreaterThan(9_999_999)
  })

  test("an undo costs what it reads again, and those of an undo again and again more each", () => {
    const [a] = pair("a".repeat(50))
    const id = idAt(a, 0)
    const { version } = a
    const { step } = a.edit((draft) => {
      for (let at = 0; at < 50; at++) draft.mark(id, at, at + 1, `m${at}`, 1)
    })
    let last = step
    for (let count = 0; count < 4; count++) last = a.undo(last).step
    const undos = a.since(version).filter((op) => op.k === "undo")
    const [told] = pair("a".repeat(50))
    told.apply(a.since().filter((op) => op.k !== "undo"))
    for (const ops of [undos, undos.toReversed()])
      expect(told.loadOf(ops)).toEqual({ steps: 4 * 40 + 50 + 51 + 52 + 53, blocks: 0 })
    expect(a.blocks()[0]!.text).toHaveLength(50)
  })
})

test("an edit of many blocks reads the document once, however many it changes", () => {
  const [a] = pair(...Array.from({ length: 200 }, (_, index) => `paragraph ${index}`))
  const ids = a.blocks().map(({ id }) => id)
  const before = a.walks
  a.edit((draft) => {
    for (const [index, id] of ids.entries()) {
      draft.cut(id, 0, 9)
      draft.type(id, 0, [span("new")])
      draft.mark(id, 0, 3, "em", 1)
      if (index % 2) draft.remove(id)
      else draft.add(id, [{ attrs: P, text: [span("behind")] }])
    }
  })
  expect(a.walks - before).toBeLessThan(3)
  expect(a.fork("b1").digest()).toBe(a.digest())
  expect(texts(a).slice(0, 4)).toEqual(["new 0", "behind", "new 2", "behind"])
})

test("a place in a text is the one beside its unit after changes of others", () => {
  const [a, b] = pair("héllo 😀 world")
  const id = idAt(a, 0)
  const unit = a.anchor(id, 8)
  a.apply(b.edit((draft) => draft.type(id, 0, [span("well, ")])).ops)
  expect(a.place(unit)).toEqual({ id, offset: 14 })
  a.apply(b.edit((draft) => draft.cut(id, 6, 15)).ops)
  expect([texts(a), a.place(unit)]).toEqual([["well, world"], { id, offset: 6 }])
  const split = b.edit((draft) => draft.split(id, 3, { attrs: P }))
  a.apply(split.ops)
  expect(a.place(unit)).toEqual({ id: idAt(a, 1), offset: 3 })
  expect(a.place("77@nobody1")).toBeUndefined()
})

test("a long session keeps its changes near what was typed, and blocks moved to the end again and again short positions", () => {
  const [a] = pair("", "two")
  const id = idAt(a, 0)
  for (let count = 0; count < 2000; count++) a.edit((draft) => draft.type(id, count, [span("abcdefghi "[count % 10]!)]))
  const typed = a.since({ "0": a.version["0"]! })
  expect(typed.length).toBeLessThan(10)
  expect(JSON.stringify(typed).length).toBeLessThan(3000)
  for (let count = 0; count < 100; count++) a.edit((draft) => draft.move([idAt(a, 0)], undefined))
  const positions = a
    .since()
    .flatMap((op) => (op.k === "set" && op.a.to?.length ? [(op.a.to[0] as string[])[1]!.length] : []))
  expect(positions.length).toBe(100)
  expect(Math.max(...positions)).toBeLessThan(60)
})

test("a value its reader refuses is left out, and the text stays", () => {
  const [a] = pair("word")
  const id = idAt(a, 0)
  a.edit((draft) => {
    draft.mark(id, 0, 2, "bad", 1)
    draft.set(id, { onclick: "x" })
  })
  const [block] = a.blocks(({ key, site }) => site === CRDT_BASE || !["bad", "onclick"].includes(key))
  expect(block).toEqual({ id, in: "", attrs: P, text: [span("word")] })
})

test("the words two texts share are matched in their order", () => {
  const isText = (key: string) => key
  expect(crdtMatched([..."one two"], [..."one new two"], isText)).toEqual([
    0,
    1,
    2,
    3,
    undefined,
    undefined,
    undefined,
    undefined,
    4,
    5,
    6,
  ])
})
