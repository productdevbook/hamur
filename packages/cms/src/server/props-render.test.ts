import { expect, test } from "bun:test"
import * as htmlProse from "../../../content/src/adapters/html-prose.ts"
import { MarkdownTree } from "../../../adapter-html/src/markdown-tree.ts"
import { markdownProse } from "../../../hamur/src/adapter/prose.ts"
import { URL_ATTRIBUTES } from "../../../hamur/src/markdown/view.ts"
import type { StandardSchemaV1 } from "hamur/server"
import { createBlockCheck, refuseDocuments, type AppBlocks } from "./props.ts"

const SEED = 20_261_219
const ROUNDS = 2500

const callout: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      ["tip", "warning"].includes(String((value as { type?: unknown }).type))
        ? { value }
        : { issues: [{ message: "Expected a type", path: ["type"] }] },
  },
}
const blocks: AppBlocks = {
  list: [{ name: "callout", schema: {}, props: ["title", "type"] }],
  schemas: { callout },
}
const prose = Object.fromEntries(Object.entries(htmlProse).filter(([name]) => name.startsWith("Prose"))) as Record<
  string,
  (props: Record<string, unknown>) => string
>
/** Writes its checked prop and its children as they come, as the component of an app may. */
const components = {
  callout: ({ type, children }: Record<string, unknown>) => `<aside class="${type}">${children ?? ""}</aside>`,
}

let seed = SEED
const random = () => {
  seed = (Math.imul(seed, 1_103_515_245) + 12_345) & 0x7fffffff
  return seed / 0x80000000
}
const pick = <T>(of: readonly T[]): T => of[Math.floor(random() * of.length)]!
const some = <T>(max: number, make: () => T): T[] => Array.from({ length: Math.floor(random() * (max + 1)) }, make)

const EVIL = ["<x-mark onclick=alert(1)>", 'x" onmouseover="alert(1)', "javascript:alert(1)", "t"]
const NAMES = ["href", "src", "type", "title", "children", "onclick", "onmouseover", "side", "default", "srcset", "id"]
const TAGS = [
  "p",
  "a",
  "img",
  "ul",
  "li",
  "blockquote",
  "h2",
  "pre",
  "code",
  "span",
  "strong",
  "table",
  "td",
  "html",
  "hr",
]

const value = (): unknown => pick([() => pick(EVIL), () => pick(EVIL), () => true, () => [pick(EVIL)], () => node(5)])()
const props = (): Record<string, unknown> => Object.fromEntries(some(3, () => [pick(NAMES), value()]))
const children = (depth: number) => (depth > 5 ? [] : some(4, () => node(depth + 1)))
const malformed = (depth: number): unknown =>
  pick([
    () => null,
    () => 7,
    () => ({ ast: ["root", {}, ...children(depth)] }),
    () => [pick(TAGS), pick([null, [], "x"]), ...children(depth)],
    () => [[], {}, ...children(depth)],
    () => [...children(depth)],
    () => ["root", pick([[], null, {}]), ...children(depth)],
  ])()

function node(depth: number): unknown {
  const kind = random()
  if (kind < 0.2) return pick(EVIL)
  if (kind < 0.5) return [pick(TAGS), props(), ...children(depth)]
  if (kind < 0.7) return ["callout", random() < 0.8 ? { type: pick(["tip", "warning"]) } : props(), ...children(depth)]
  if (kind < 0.85) return ["template", random() < 0.8 ? { slot: pick(NAMES) } : {}, ...children(depth)]
  if (kind < 0.93) return [`prose:${pick(["a", "p", "pre", "img"])}`, props(), ...children(depth)]
  return malformed(depth)
}

/** A tree a save can take: the same parts without what it always refuses. */
function clean(depth: number, inComponent = false): unknown {
  const inside = (isComponent: boolean) => (depth > 5 ? [] : some(4, () => clean(depth + 1, isComponent)))
  const kind = random()
  if (kind < 0.3) return pick(EVIL)
  if (kind < 0.7) return [pick(["p", "blockquote", "h2", "strong", "span"]), { title: pick(EVIL) }, ...inside(false)]
  if (kind < 0.8) return ["a", { href: pick(["/a", "https://a.test/"]), title: pick(EVIL) }, ...inside(false)]
  if (inComponent && kind < 0.9) return ["template", { slot: pick([...NAMES, "side", "foot"]) }, ...inside(false)]
  return ["callout", { type: pick(["tip", "warning"]), title: pick(EVIL) }, ...inside(true)]
}

const document = (make: (depth: number) => unknown) => ["root", {}, ...some(4, () => make(1))]

const isUrl = (name: string) => name === "srcset" || URL_ATTRIBUTES.has(name)

function problems(html: string): string[] {
  const found: string[] = []
  new HTMLRewriter()
    .on("*", {
      element(element) {
        if (element.tagName === "x-mark") found.push("a tag from text")
        for (const [name, text] of element.attributes)
          if (name.startsWith("on") || (isUrl(name) && /^\s*javascript:/i.test(text))) found.push(`${name}=${text}`)
      },
    })
    .transform(html)
  return found
}

function expectSafe(entry: Record<string, unknown>, round: number): void {
  for (const [field, text] of Object.entries(entry)) {
    if (typeof text !== "object") continue
    const drop = new Set(some(2, () => pick([...TAGS, "template", "callout"])))
    for (const given of [components, { ...prose, ...components }]) {
      const shown = markdownProse(text as never, given, { drop })
      for (const html of [
        MarkdownTree({ value: text as never, components: given as never }),
        MarkdownTree({ value: shown.value as never, components: shown.components as never }),
      ]) {
        const found = problems(html)
        if (found.length) expect({ round, field, text: JSON.stringify(text), html, found }).toBeUndefined()
      }
    }
  }
}

test("no stored tree, saved or written straight to the row, renders a handler, a script URL or a tag from its text", async () => {
  const lines = new Set<string>()
  const check = createBlockCheck(blocks, (line) => void lines.add(line))
  let saved = 0
  for (let round = 0; round < ROUNDS; round++) {
    const make = round % 2 ? node : clean
    const data = {
      excerpt: pick([document(make), [make(1)], { ast: document(make) }]),
      other: pick([make(1), [make(1), make(1)], { ast: document(make) }]),
    }
    const body = pick([document(make), document(make), [make(1), make(1)], make(1)])
    const row = JSON.parse(JSON.stringify({ body, ...data })) as Record<string, unknown>
    for (const [field, text] of Object.entries(row)) {
      const refusal = await refuseDocuments(blocks, {
        entry: "posts/a",
        form: {},
        data: field === "body" ? {} : { [field]: text },
        body: field === "body" ? text : undefined,
        stored: async () => undefined,
      })
      if (refusal) continue
      saved++
      expectSafe({ [field]: text }, round)
    }
    const [checked] = await check("a", "posts", [{ ...row, id: "a" }], async () => new Map([["a", round]]))
    expectSafe(checked!, round)
  }
  expect(saved).toBeGreaterThan(500)
  expect(lines.size).toBeGreaterThan(5)
}, 60_000)
