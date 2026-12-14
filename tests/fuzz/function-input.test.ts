import { isHamurError } from "../../packages/hamur/src/app/error.ts"
import { readClientContext, readFunctionInput } from "../../packages/hamur/src/runtime/function.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { MAX_INPUT_DEPTH, MAX_INPUT_REPEATS, stringify } from "../../packages/hamur/src/shared/serialize.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"
import { assertNoPollution, countJson, INPUT_KINDS, nestedJson, walkTree, type Json } from "../utils/fuzz-values.ts"

/** A tree written as it is, or one of the shapes the bounds are about, built from its size. */
type Shape =
  | { tree: Json }
  | { deep: number; object: boolean }
  | { doubled: number }
  | { deepReference: number; under: number }
  | { cycle: "object" | "array" | "map" | "type" }

interface Input {
  shape: Shape
  via: "json" | "get" | "multipart"
}

interface ContextInput {
  shape: Shape
  /** A character written over the header at `at`, or the header cut there. */
  damage?: { at: number; char: string; cut: boolean }
}

const KEYS = ["a", "b", "__proto__", "constructor", "prototype", "toString", "$R", "0", "length", "valueOf"]
const STRINGS = ["", "a", "$", "$R", "$A", "$P", "__proto__", "constructor", "\u2028", "</script>", "😀", "\ud800"]
const TAGS = [
  "$A",
  "$u",
  "$N",
  "$I",
  "$i",
  "$z",
  "$B",
  "$R",
  "$D",
  "$X",
  "$U",
  "$M",
  "$S",
  "$E",
  "$Y",
  "$T",
  "$P",
  "$Q",
  "$F",
  "$Z",
]

function leaf(random: Random): Json {
  switch (random.int(0, 5)) {
    case 0:
      return null
    case 1:
      return random.bool()
    case 2:
      return random.pick([0, 1, -1, 1.5, 2 ** 53, -0, 1e308])
    default:
      return random.pick(STRINGS)
  }
}

function tagged(random: Random, depth: number): Json {
  const tag = random.pick(TAGS)
  const child = () => node(random, depth + 1)
  switch (tag) {
    case "$R":
      return [tag, random.int(0, 3) === 0 ? random.pick<Json>([-1, "0", 1.5, "__proto__", null]) : random.int(0, 12)]
    case "$B":
      return [tag, random.pick(["1", "-12", "x", "99999999999999999999", ""])]
    case "$D":
      return [tag, random.pick<Json>([0, null, 1e20, "x"])]
    case "$X":
      return [tag, random.pick(["a", "(", "^$"]), random.pick(["", "g", "zz"])]
    case "$U":
      return [tag, random.pick(["http://x/", "nope", "javascript:1", "data:,a"])]
    case "$M":
    case "$S":
    case "$A":
      return [tag, ...random.array(4, () => child())]
    case "$E":
      return [
        tag,
        { name: random.pick(["Error", "HamurError", "__proto__"]), message: "m", status: child(), data: child() },
      ]
    case "$Y":
      return [tag, random.pick(["", "AAAA", "!!"])]
    case "$T":
      return [
        tag,
        random.pick(["Uint8Array", "Float64Array", "DataView", "Object", "constructor"]),
        random.pick(["", "AAAAAAAAAAA=", "AA"]),
      ]
    case "$P":
      return [tag, random.pick(["Point", "__proto__", "1a", "toString"]), child()]
    case "$Q":
      return random.bool() ? [tag, random.int(0, 3)] : [tag, random.int(0, 3), random.pick([0, 1, 2]), child()]
    case "$F":
      return [tag, random.pick<Json>([0, 1, 2, "0", -1])]
    default:
      return [tag]
  }
}

function node(random: Random, depth: number): Json {
  if (depth > 6) return leaf(random)
  switch (random.int(0, 4)) {
    case 0:
      return leaf(random)
    case 1:
      return random.array(4, () => node(random, depth + 1))
    case 2: {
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
    default:
      return tagged(random, depth)
  }
}

function shape(random: Random): Shape {
  switch (random.int(0, 7)) {
    case 0:
      return { deep: random.pick([MAX_INPUT_DEPTH, MAX_INPUT_DEPTH + 1, 1000, 20_000, 200_000]), object: random.bool() }
    case 1:
      return { doubled: random.pick([10, 14, 16, 30, 60]) }
    case 2:
      return { deepReference: random.pick([MAX_INPUT_DEPTH - 10, MAX_INPUT_DEPTH - 1]), under: random.int(0, 20) }
    case 3:
      return { cycle: random.pick(["object", "array", "map", "type"] as const) }
    default:
      return { tree: node(random, 0) }
  }
}

/** The text a client sends; a deep shape is written as text, deeper than `JSON.stringify` can go. */
function textOf(shape: Shape): string {
  if (!("deep" in shape)) return JSON.stringify(treeOf(shape))
  return shape.object
    ? `${'{"a":'.repeat(shape.deep)}0${"}".repeat(shape.deep)}`
    : `${"[".repeat(shape.deep)}0${"]".repeat(shape.deep)}`
}

function treeOf(shape: Exclude<Shape, { deep: number }>): Json {
  if ("tree" in shape) return shape.tree
  if ("doubled" in shape) {
    let value: unknown = [1]
    for (let i = 0; i < shape.doubled; i++) value = [value, value]
    return JSON.parse(stringify(value)) as Json
  }
  if ("deepReference" in shape) return [nestedJson(shape.deepReference), nestedJson(shape.under, ["$R", 1])]
  switch (shape.cycle) {
    case "object":
      return { a: { b: ["$R", 0] } }
    case "array":
      return [1, [["$R", 1]]]
    case "map":
      return ["$M", "k", ["$R", 0]]
    case "type":
      return ["$P", "Point", { self: ["$R", 0] }]
  }
}

/** A refusal must come from the decoder's own checks: a 400 caused by a stack overflow is one the bounds missed. */
function assertRefused(error: unknown, message: string): void {
  if (!isHamurError(error) || error.status !== 400) throw error
  if (error.message !== message && !error.message.startsWith('payload type "')) throw error
  if (error.cause instanceof RangeError && /call stack/i.test(error.cause.message))
    throw new Error(`refused by a stack overflow: ${error.cause.message}`)
}

function assertWithinBounds(value: unknown, text: string): void {
  walkTree(value, INPUT_KINDS, MAX_INPUT_DEPTH, countJson(JSON.parse(text)) + MAX_INPUT_REPEATS)
}

function request(text: string, via: Input["via"]): Request {
  if (via === "get") return new Request(`http://localhost/_hamur/fn/x?input=${encodeURIComponent(text)}`)
  if (via === "json")
    return new Request("http://localhost/_hamur/fn/x", {
      method: "POST",
      body: text,
      headers: { "content-type": "application/json" },
    })
  const form = new FormData()
  form.set("input", text)
  form.set("f0", new File(["a"], "a.txt"))
  form.set("f1.name", "b")
  return new Request("http://localhost/_hamur/fn/x", { method: "POST", body: form })
}

fuzz("function-input", {
  generate: (random): Input => ({ shape: shape(random), via: random.pick(["json", "get", "multipart"] as const) }),
  async check(input) {
    const text = textOf(input.shape)
    let value: unknown
    try {
      value = await readFunctionInput(createEvent(request(text, input.via)), 16 * 1024 * 1024)
    } catch (error) {
      assertRefused(error, "Invalid function input")
      assertNoPollution()
      return
    }
    assertNoPollution()
    assertWithinBounds(value, text)
  },
})

const encoder = new TextEncoder()

function header(input: ContextInput): string {
  let binary = ""
  for (const byte of encoder.encode(textOf(input.shape).slice(0, 8192))) binary += String.fromCharCode(byte)
  let text = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
  const { damage } = input
  if (damage && text.length) {
    const at = damage.at % text.length
    text = damage.cut ? text.slice(0, at) : text.slice(0, at) + damage.char + text.slice(at + 1)
  }
  return text
}

fuzz("function-context", {
  generate(random): ContextInput {
    const input: ContextInput = { shape: shape(random) }
    if ("tree" in input.shape && random.bool()) input.shape = { tree: { a: input.shape.tree } }
    if (random.int(0, 3) === 0)
      input.damage = {
        at: random.int(0, 10_000),
        char: random.pick(["A", "=", "+", "/", "!", " ", "_"]),
        cut: random.bool(),
      }
    return input
  },
  check(input) {
    const text = header(input)
    const event = createEvent(new Request("http://localhost/_hamur/fn/x", { headers: { "x-hamur-context": text } }))
    let value: unknown
    try {
      value = readClientContext(event)
    } catch (error) {
      if (!isHamurError(error) || error.status !== 400 || error.message !== "Invalid function context") throw error
      assertNoPollution()
      return
    }
    assertNoPollution()
    if (Object.getPrototypeOf(value) !== Object.prototype) throw new Error("the context is not a plain object")
    const decoded = atob(text.replaceAll("-", "+").replaceAll("_", "/"))
    walkTree(value, INPUT_KINDS, MAX_INPUT_DEPTH, decoded.length + MAX_INPUT_REPEATS)
  },
})
