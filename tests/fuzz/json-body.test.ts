import { isHamurError } from "../../packages/hamur/src/app/error.ts"
import { readValidatedBody } from "../../packages/hamur/src/server/body.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { std } from "../../packages/hamur/src/server/std.ts"
import type { StandardSchemaV1 } from "../../packages/hamur/src/server/standard-schema.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"
import { assertNoPollution, JSON_KINDS, walkTree, type Json } from "../utils/fuzz-values.ts"

interface Input {
  /** A JSON tree, or brackets nested `deep` levels around a value. */
  body: { tree: Json } | { deep: number; object: boolean }
  schema: number
  type: string
  /** Characters written over the text at `at`, or the text cut there. */
  damage?: { at: number; text: string; cut: boolean }
}

const KEYS = ["name", "tags", "meta", "n", "__proto__", "constructor", "prototype", "toString", "a"]
const STRINGS = ["", "a", "__proto__", "constructor", "\u0000", "😀", "\ud800"]
const TYPES = ["application/json", "application/json; charset=utf-8", "application/problem+json", "text/plain"]

const SCHEMAS: StandardSchemaV1[] = [
  std.object({
    name: std.string(),
    tags: std.optional(std.array(std.string())),
    meta: std.optional(std.object({ n: std.number() })),
  }),
  std.array(std.object({ a: std.optional(std.nullable(std.number())) })),
  std.object({
    ["__proto__"]: std.optional(std.object({ n: std.optional(std.number()) })),
    constructor: std.optional(std.string()),
    toString: std.optional(std.boolean()),
  }),
  std.optional(std.nullable(std.enum(["a", "b"]))),
]

function node(random: Random, depth: number): Json {
  const choice = depth > 5 ? random.int(0, 3) : random.int(0, 5)
  switch (choice) {
    case 0:
      return null
    case 1:
      return random.pick([0, -1, 1.5, 1e308, 2 ** 53 + 1])
    case 2:
      return random.bool()
    case 3:
      return random.pick(STRINGS)
    case 4:
      return random.array(4, () => node(random, depth + 1))
    default: {
      const out: { [key: string]: Json } = {}
      for (const key of random.array(4, (r) => r.pick(KEYS)))
        Object.defineProperty(out, key, {
          value: node(random, depth + 1),
          enumerable: true,
          writable: true,
          configurable: true,
        })
      return out
    }
  }
}

/** A tree close to what schema `index` accepts, so validation gets past its first check. */
function shaped(random: Random, index: number): Json {
  const key = (out: { [key: string]: Json }, name: string, value: Json) =>
    Object.defineProperty(out, name, { value, enumerable: true, writable: true, configurable: true })
  const number = () => random.pick<Json>([1, -0, 1e308, "1", null])
  switch (index) {
    case 0: {
      const out = { name: random.pick(STRINGS) as Json }
      if (random.bool())
        key(
          out,
          "tags",
          random.array(3, (r) => r.pick(STRINGS)),
        )
      if (random.bool()) key(out, "meta", { n: number() })
      return out
    }
    case 1:
      return random.array(3, () => ({ a: number() }))
    case 2: {
      const out: { [key: string]: Json } = {}
      if (random.bool()) key(out, "__proto__", random.bool() ? { n: number() } : {})
      if (random.bool()) key(out, "constructor", random.pick(STRINGS))
      if (random.bool()) key(out, "toString", random.bool())
      return out
    }
    default:
      return random.pick(["a", "b", null, "c"])
  }
}

function textOf(input: Input): string {
  const { body } = input
  let text =
    "tree" in body
      ? JSON.stringify(body.tree)
      : body.object
        ? `${'{"a":'.repeat(body.deep)}0${"}".repeat(body.deep)}`
        : `${"[".repeat(body.deep)}0${"]".repeat(body.deep)}`
  const { damage } = input
  if (damage && text.length) {
    const at = damage.at % text.length
    text = damage.cut ? text.slice(0, at) : text.slice(0, at) + damage.text + text.slice(at + damage.text.length)
  }
  return text
}

fuzz("json-body", {
  generate(random): Input {
    const schema = random.int(0, SCHEMAS.length - 1)
    const kind = random.int(0, 5)
    const input: Input = {
      body:
        kind === 0
          ? { deep: random.pick([100, 10_000, 200_000]), object: random.bool() }
          : { tree: kind < 3 ? shaped(random, schema) : node(random, 0) },
      schema,
      type: random.pick(TYPES),
    }
    if (random.int(0, 4) === 0)
      input.damage = {
        at: random.int(0, 10_000),
        text: random.pick(["{", "]", '"', ",", "\\", "\u0000"]),
        cut: random.bool(),
      }
    return input
  },
  async check(input) {
    const text = textOf(input)
    const event = createEvent(
      new Request("http://localhost/api", { method: "POST", body: text, headers: { "content-type": input.type } }),
    )
    let value: unknown
    try {
      value = await readValidatedBody(event, SCHEMAS[input.schema]!)
    } catch (error) {
      if (!isHamurError(error) || (error.status !== 400 && error.status !== 413)) throw error
      assertNoPollution()
      return
    }
    assertNoPollution()
    walkTree(value, new Set([...JSON_KINDS, "undefined"]), 64, text.length + 1)
  },
})
