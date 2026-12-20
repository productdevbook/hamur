import { describe, expect, test } from "bun:test"
import { crdtContent, crdtCovers, CrdtReplica, isCrdtOp, type CrdtNode, type CrdtOp, type CrdtSpan } from "./crdt.ts"

const NO_MARKS = {}
const span = (text: string, marks: Record<string, unknown> = NO_MARKS): CrdtSpan => ({ text, marks })
const node = (tag: string, text: string | CrdtSpan[] = "", nodes: CrdtNode[] = []): CrdtNode => ({
  attrs: { tag },
  text: typeof text === "string" ? (text === "" ? [] : [span(text)]) : text,
  nodes,
})
const root = (...nodes: CrdtNode[]): CrdtNode => ({ attrs: {}, text: [], nodes })

/** A node without its ids, and with neighbours of the same marks as one span. */
interface Plain {
  attrs: unknown
  text: unknown[]
  nodes: Plain[]
}
function plain({ attrs, text, nodes }: CrdtNode): Plain {
  const spans: CrdtSpan[] = []
  for (const { text: own, atom, marks } of text) {
    const last = spans.at(-1)
    if (own !== undefined && last?.text !== undefined && Bun.deepEquals(last.marks, marks)) last.text += own
    else if (own === undefined) spans.push({ atom, marks })
    else spans.push({ text: own, marks })
  }
  return { attrs, text: spans, nodes: nodes.map(plain) }
}
const shown = (replica: CrdtReplica) => plain(replica.tree())
const textOf = ({ text }: CrdtNode) => text.map((one) => one.text ?? "*").join("")
const texts = (replica: CrdtReplica) => {
  const read = (one: CrdtNode): string[] => [...(one.text.length ? [textOf(one)] : []), ...one.nodes.flatMap(read)]
  return read(replica.tree())
}

const copied = (one: CrdtNode): CrdtNode => ({ ...one, nodes: one.nodes.map(copied) })
/** The document of `replica` after `run` changed a copy of it. */
function edit(replica: CrdtReplica, run: (tree: CrdtNode) => void) {
  const tree = copied(replica.tree())
  run(tree)
  return replica.change(tree)
}
const nodesOf = (tree: CrdtNode) => tree.nodes as CrdtNode[]
const type = (replica: CrdtReplica, index: number, text: string | CrdtSpan[]) =>
  edit(replica, (tree) => {
    nodesOf(tree)[index] = { ...tree.nodes[index]!, text: typeof text === "string" ? [span(text)] : text }
  })

const pair = (tree: CrdtNode) => [CrdtReplica.from(tree, "a"), CrdtReplica.from(tree, "b")] as const
/** Gives each replica what the others have. */
function exchange(...replicas: CrdtReplica[]): void {
  const all = replicas.map((one) => one.since())
  for (const one of replicas) for (const ops of all) one.apply(ops)
  for (const one of replicas) expect(one.digest()).toBe(replicas[0]!.digest())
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

const cut = (spans: readonly CrdtSpan[], from: number, to = Infinity): CrdtSpan[] => {
  const units = spans.flatMap(({ text, atom, marks }): CrdtSpan[] =>
    text === undefined ? [{ atom, marks }] : [...text].map((one) => ({ text: one, marks })),
  )
  return units.slice(from, to)
}
const LETTERS = ["a", "b", "c", " ", "é", "😀"]

/** One change an editor makes, in a random place of `tree`. */
function mutate(tree: CrdtNode, random: (below: number) => number): void {
  const places: Array<{ up: CrdtNode; index: number }> = []
  const read = (up: CrdtNode) =>
    up.nodes.forEach((child, index) => {
      places.push({ up, index })
      read(child)
    })
  read(tree)
  const within = (one: CrdtNode, other: CrdtNode): boolean =>
    one === other || one.nodes.some((child) => within(child, other))
  const place = places[random(places.length || 1)]
  if (!place) {
    nodesOf(tree).push(node("p", "new"))
    return
  }
  const siblings = nodesOf(place.up)
  const own = siblings[place.index]!
  const length = cut(own.text, 0).length
  const [from, size] = [random(length + 1), random(4)]
  const put = (text: CrdtSpan[]) => void (siblings[place.index] = { ...own, text })
  switch (random(10)) {
    case 0:
    case 1: {
      const word = Array.from({ length: 1 + random(3) }, () => LETTERS[random(LETTERS.length)]).join("")
      return put([...cut(own.text, 0, from), span(word), ...cut(own.text, from + random(2))])
    }
    case 2:
      return put([...cut(own.text, 0, from), ...cut(own.text, from + size)])
    case 3: {
      const marks = [{ strong: [1, {}] }, { a: [0, { href: "/" }] }, NO_MARKS][random(3)]!
      const inside = cut(own.text, from, from + size).map((one) => ({ ...one, marks }))
      return put([...cut(own.text, 0, from), ...inside, ...cut(own.text, from + size)])
    }
    case 4:
      siblings[place.index] = { ...own, text: cut(own.text, 0, from) }
      siblings.splice(place.index + 1, 0, { ...node("p"), text: cut(own.text, from) })
      return
    case 5: {
      const before = siblings[place.index - 1]
      if (!before) return
      siblings[place.index - 1] = {
        ...before,
        text: [...before.text, ...own.text],
        nodes: [...before.nodes, ...own.nodes],
      }
      siblings.splice(place.index, 1)
      return
    }
    case 6:
      siblings.splice(place.index, 1)
      return
    case 7: {
      const target = places[random(places.length)]!
      const into = random(2) ? target.up : target.up.nodes[target.index]!
      if (within(own, into)) return
      siblings.splice(place.index, 1)
      nodesOf(into).splice(random(into.nodes.length + 1), 0, own)
      return
    }
    case 8:
      siblings[place.index] = { ...own, attrs: { ...own.attrs, [["tag", "start"][random(2)]!]: random(3) } }
      return
    default:
      return put([
        ...cut(own.text, 0, from),
        { atom: ["img", { src: random(3) }], marks: NO_MARKS },
        ...cut(own.text, from),
      ])
  }
}

const START = () =>
  root(
    node("h1", "Title"),
    node("ul", "", [node("li", "", [node("p", "one")]), node("li", "", [node("p", "two")])]),
    node("p", [span("some "), span("bold", { strong: [0, {}] }), { atom: ["br", {}], marks: NO_MARKS }, span(" text")]),
  )

describe("replicas of one document", () => {
  test("hold the same document after 10 000 random sessions, whatever the order and however often a change comes", () => {
    for (let seed = 1; seed <= 10_000; seed++) {
      const random = randomOf(seed)
      const replicas = ["a", "b", "c"].map((site) => CrdtReplica.from(START(), site))
      for (let count = 2 + random(6); count > 0; count--) {
        const one = replicas[random(3)]!
        const tree = copied(one.tree())
        mutate(tree, random)
        const wanted = plain(tree)
        const { ops } = one.change(tree)
        if (!Bun.deepEquals(shown(one.fork("z")), wanted))
          throw new Error(`seed ${seed}: ${JSON.stringify([shown(one.fork("z")), wanted, ops])}`)
        // Some changes reach one of the others at once, with what they follow or without it.
        if (random(2)) replicas[random(3)]!.apply(random(2) ? ops : one.since())
      }
      const all: CrdtOp[] = replicas.flatMap((one) => one.since())
      for (const one of replicas) {
        const left = [...all, ...all.slice(0, random(5))]
        while (left.length) one.apply(JSON.parse(JSON.stringify(left.splice(random(left.length), 1 + random(3)))))
      }
      const [first, ...others] = replicas.map((one) => one.digest())
      if (others.some((one) => one !== first)) throw new Error(`seed ${seed}: the replicas differ`)
    }
  }, 120_000)

  test("take back each change of a random session and do it again", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const random = randomOf(seed)
      const replica = CrdtReplica.from(START(), "a")
      const states = [shown(replica)]
      const steps = Array.from({ length: 5 }, () => {
        const { step } = edit(replica, (tree) => mutate(tree, random))
        states.push(shown(replica))
        return step
      })
      const redone = steps.toReversed().map((step, index) => {
        const { step: again } = replica.undo(step)
        expect(shown(replica), `seed ${seed}, undo ${index}`).toEqual(states[4 - index]!)
        return again
      })
      for (const [index, step] of redone.toReversed().entries()) {
        replica.undo(step)
        expect(shown(replica), `seed ${seed}, redo ${index}`).toEqual(states[index + 1]!)
      }
    }
  }, 60_000)
})

describe("what two write at once", () => {
  test("at one place stands side by side, each word whole", () => {
    const [a, b] = pair(root(node("p", "Hello world")))
    type(a, 0, "Hello big world")
    type(b, 0, "Hello old world")
    exchange(a, b)
    expect(["Hello big old world", "Hello old big world"]).toContain(texts(a)[0]!)
  })

  test("in a range the other removes stays, in its place", () => {
    const [a, b] = pair(root(node("p", "one and three")))
    type(a, 0, "one three")
    type(b, 0, "one aNEWnd three")
    exchange(a, b)
    expect(texts(a)).toEqual(["one NEWthree"])
  })

  test("in a block the other removes keeps the block with what was typed; an untouched one goes", () => {
    const [a, b] = pair(root(node("p", "first"), node("ul", "", [node("li", "item")]), node("p", "last")))
    edit(a, (tree) => nodesOf(tree).splice(0, 2))
    edit(b, (tree) => {
      const list = tree.nodes[1]!
      nodesOf(tree)[1] = { ...list, nodes: [{ ...list.nodes[0]!, text: [span("item, more")] }] }
    })
    exchange(a, b)
    expect(shown(a).nodes).toEqual([
      { attrs: { tag: "ul" }, text: [], nodes: [{ attrs: { tag: "li" }, text: [span(", more")], nodes: [] }] },
      { attrs: { tag: "p" }, text: [span("last")], nodes: [] },
    ])
  })

  test("a move keeps what the other types in the block, and two moves leave it once", () => {
    const [a, b] = pair(root(node("p", "one"), node("p", "two"), node("p", "three")))
    edit(a, (tree) => nodesOf(tree).push(nodesOf(tree).shift()!))
    type(b, 0, "one!")
    edit(b, (tree) => nodesOf(tree).splice(1, 0, nodesOf(tree).shift()!))
    exchange(a, b)
    expect(texts(a).filter((text) => text === "one!")).toHaveLength(1)
    expect(texts(a).sort()).toEqual(["one!", "three", "two"])
  })

  test("two lists moved into each other lose nothing", () => {
    const [a, b] = pair(root(node("ul", "x", [node("li", "1")]), node("ul", "y", [node("li", "2")])))
    const into = (from: number, to: number) => (tree: CrdtNode) => {
      const [moved, target] = [tree.nodes[from]!, tree.nodes[to]!]
      ;(tree as { nodes: CrdtNode[] }).nodes = [{ ...target, nodes: [...target.nodes, moved] }]
    }
    edit(a, into(0, 1))
    edit(b, into(1, 0))
    exchange(a, b)
    expect(texts(a).sort()).toEqual(["1", "2", "x", "y"])
  })

  test("a split and typing in its first half, a merge and typing in what it joined: no letter is lost or doubled", () => {
    const [a, b] = pair(root(node("p", "left right"), node("p", "second"), node("p", "third")))
    edit(a, (tree) => {
      const [own] = nodesOf(tree)
      nodesOf(tree).splice(0, 1, { ...own!, text: [span("left ")] }, node("p", "right"))
    })
    type(b, 0, "left! right")
    edit(b, (tree) => {
      const [, second] = nodesOf(tree)
      nodesOf(tree).splice(1, 2, { ...second!, text: [span("secondthird")] })
    })
    type(a, 3, "third?")
    exchange(a, b)
    expect(texts(a)).toEqual(["left! ", "right", "secondthird", "?"])
  })

  test("marks of two kinds both stay on a range; of one kind, and of one attribute, the last one", () => {
    const [a, b] = pair(root(node("p", "word")))
    type(a, 0, [span("word", { strong: [0, {}] })])
    type(b, 0, [span("wo", { em: [0, {}] }), span("rd")])
    exchange(a, b)
    expect(shown(a).nodes[0]!.text).toEqual([
      span("wo", { strong: [0, {}], em: [0, {}] }),
      span("rd", { strong: [0, {}] }),
    ])
    for (const [one, start] of [
      [a, 1],
      [b, 2],
    ] as const)
      edit(one, (tree) => {
        nodesOf(tree)[0] = { ...tree.nodes[0]!, attrs: { tag: "p", start, [one.site]: true } }
      })
    exchange(a, b)
    expect(shown(a).nodes[0]!.attrs).toEqual({ tag: "p", start: 2, a: true, b: true })
  })

  test("another content of one image is one image", () => {
    const image = (alt: string): CrdtSpan => ({ atom: ["img", { src: "/a.png", alt }], marks: NO_MARKS })
    const [a, b] = pair(root(node("p", [span("see "), image("")])))
    type(a, 0, [span("see "), image("A")])
    type(b, 0, [span("see "), image("B")])
    exchange(a, b)
    expect(shown(a).nodes[0]!.text).toEqual([span("see "), image("B")])
  })
})

describe("undo", () => {
  test("takes back one's own changes and leaves those of the other, in the same text too", () => {
    const [a, b] = pair(root(node("p", "word"), node("p", "other")))
    const typed = type(a, 0, "my word")
    b.apply(typed.ops)
    const { ops } = type(b, 0, "my own word")
    edit(b, (tree) => nodesOf(tree).push(node("p", "theirs")))
    a.apply(b.since())
    expect(ops.length).toBeGreaterThan(0)
    const { step } = a.undo(typed.step)
    expect(texts(a)).toEqual(["own word", "other", "theirs"])
    a.undo(step)
    expect(texts(a)).toEqual(["my own word", "other", "theirs"])
    exchange(a, b)
  })

  test("does not bring back what the other removed too, nor an attribute the other set since", () => {
    const [a, b] = pair(root(node("p", "one two")))
    const removed = type(a, 0, "one ")
    const tagged = edit(a, (tree) => {
      nodesOf(tree)[0] = { ...tree.nodes[0]!, attrs: { tag: "h1" } }
    })
    type(b, 0, "one ")
    type(b, 0, "one, ")
    b.apply(a.since())
    edit(b, (tree) => {
      nodesOf(tree)[0] = { ...tree.nodes[0]!, attrs: { tag: "h2" } }
    })
    a.apply(b.since())
    a.undo(tagged.step)
    expect(shown(a).nodes[0]!.attrs).toEqual({ tag: "h2" })
    a.undo(removed.step)
    exchange(a, b)
    expect(texts(a)).toEqual(["one, "])
  })
})

describe("changes that come", () => {
  test("a replica that was away takes in what it missed, and gives what it made meanwhile", () => {
    const [a, b] = pair(root(node("p", "start")))
    for (let count = 0; count < 50; count++) type(a, 0, `${texts(a)[0]}${count} `)
    type(b, 0, "away start")
    const missed = a.since(b.version)
    expect(missed.length).toBeLessThan(5)
    b.apply(missed)
    a.apply(b.since(a.version))
    expect([a.digest(), texts(a)[0]!.startsWith("away start0 1 ")]).toEqual([b.digest(), true])
    expect([crdtCovers(a.version, b.version), a.since(b.version)]).toEqual([true, []])
  })

  test("one whose forerunner is missing waits for it", () => {
    const [a, b] = pair(root(node("p", "x")))
    const { ops: first } = edit(a, (tree) => nodesOf(tree).push(node("p", "new")))
    const { ops: second } = type(a, 1, "newer")
    expect(b.apply(second)).toBe(false)
    expect(texts(b)).toEqual(["x"])
    expect(b.apply(first)).toBe(true)
    expect(b.digest()).toBe(a.digest())
    expect(b.apply([...first, ...second])).toBe(false)
  })

  test("a broken or forged one changes nothing, and those of the others still come in", () => {
    const [a, b] = pair(root(node("p", "x")))
    const before = a.digest()
    const id = a.tree().nodes[0]!.id!
    const head = { s: "evil", l: 1, p: 0 }
    const broken: unknown[] = [
      null,
      "text",
      [],
      {},
      { ...head, k: "later", id },
      { ...head, k: "type", id, after: "", t: "" },
      { ...head, k: "type", id, after: "", t: "\ud800" },
      { ...head, k: "type", id, after: "nowhere", t: "a" },
      { ...head, l: 0, k: "gone", id, v: true },
      { ...head, l: 2 ** 60, k: "gone", id, v: true },
      { ...head, k: "gone", id: "root", v: true },
      { ...head, k: "place", id, up: id, pos: "" },
      { ...head, k: "set", id, a: { tag: "h1" } },
      { ...head, k: "cut", id, r: [["a"]], v: true },
      { ...head, k: "mark", id, r: [["0", 1, 1]], g: "", v: [] },
    ]
    expect(broken.filter(isCrdtOp)).toEqual([])
    expect(a.apply(broken)).toBe(false)
    // Whole ones that name a stamp from the future, a node nobody has, and a range without an end.
    a.apply([{ ...head, l: 2 ** 50, k: "gone", id, v: true }])
    expect(a.digest()).toBe(before)
    const odd = [
      { ...head, k: "place", id: "77@nobody", up: "root", pos: "V" },
      { ...head, l: 2, p: 2, k: "cut", id, r: [["nobody", 1, Number.MAX_SAFE_INTEGER]], v: true },
      { ...head, l: 3, p: 3, k: "place", id, up: id, pos: "V" },
    ]
    for (const one of [a, b]) one.apply(odd)
    type(b, 0, "x and more")
    exchange(a, b)
    expect(texts(a)).toEqual(["x and more"])
  })
})

test("a sealed node is moved and removed as a whole, and what is in it is not read", () => {
  const replica = CrdtReplica.from(root(node("chart", "", [node("p", "inside")]), node("p", "after")), "a")
  const [chart, after] = replica.tree().nodes as [CrdtNode, CrdtNode]
  const sealed: CrdtNode = { id: chart.id!, attrs: {}, text: [], nodes: [], sealed: true }
  replica.change({ ...root(after, sealed) })
  expect(texts(replica.fork("z"))).toEqual(["after", "inside"])
  replica.change(root(after))
  expect(texts(replica.fork("z"))).toEqual(["after"])
})

test("the place in a text is the one beside its unit after changes of others", () => {
  const [a, b] = pair(root(node("p", "héllo 😀 world")))
  const { id } = a.tree().nodes[0]!
  const unit = a.anchor(id!, 8)
  type(b, 0, "well, héllo 😀 world")
  a.apply(b.since())
  expect(a.offset(id!, unit)).toBe(14)
  expect(a.offset(id!, "")).toBe(0)
  type(b, 0, "well, world")
  a.apply(b.since())
  expect(a.offset(id!, unit)).toBe(6)
})

test("a long session keeps its changes near what was typed: letters of one site join, and a list that grows at its end keeps short positions", () => {
  const replica = CrdtReplica.from(root(node("p", "")), "a")
  let text = ""
  for (let count = 0; count < 2000; count++) type(replica, 0, (text += "abcdefghi "[count % 10]))
  expect(replica.length).toBeLessThan(10)
  expect(JSON.stringify(replica.since()).length).toBeLessThan(3000)
  for (let count = 0; count < 300; count++) edit(replica, (tree) => nodesOf(tree).push(node("p", "line")))
  const positions = replica.since().flatMap((op) => ("pos" in op ? [op.pos.length] : []))
  expect(Math.max(...positions)).toBeLessThan(40)
  expect(texts(replica.fork("z"))).toEqual(texts(replica))
})

describe("a copy that was edited without its ids", () => {
  const body = () => root(node("p", "one two three"), node("h2", "A title here"), node("p", "last words of all"))

  test("is taken in beside what changed since, by each replica as the same changes", () => {
    const [a, b] = pair(body())
    const { version } = a
    type(a, 0, "one two three four")
    const edited = root(node("p", "new first"), node("h2", "A title here"), node("p", "zero one two three"))
    const ops = a.merge(edited, version, "v2")
    expect(b.merge(edited, version, "v2")).toEqual(ops)
    expect(texts(b)).toEqual(["new first", "A title here", "zero one two three"])
    exchange(a, b)
    expect(texts(b)).toEqual(["new first", "A title here", "zero one two three four"])
  })

  test("changes nothing when its content is the same, whatever the order of its keys and the parts of its texts", () => {
    const given = root({ ...node("p", [span("a", { link: { href: "/", title: "t" } })]), attrs: { tag: "p", z: 1 } })
    const other = root({
      ...node("p", [span("", {}), span("a", { link: { title: "t", href: "/" } })]),
      attrs: { z: 1, tag: "p" },
    })
    expect(crdtContent(other)).toBe(crdtContent(given))
    const replica = CrdtReplica.from(body(), "a")
    expect(replica.merge(body(), replica.version, "v2")).toEqual([])
  })
})
