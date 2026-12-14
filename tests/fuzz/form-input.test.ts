import { isHamurError } from "../../packages/hamur/src/app/error.ts"
import { readFormInput } from "../../packages/hamur/src/runtime/function.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"
import { assertNoPollution, FORM_KINDS, walkTree } from "../utils/fuzz-values.ts"

interface Field {
  name: string
  value: string | { file: string }
}

interface Input {
  fields: Field[]
  encoding: "multipart" | "urlencoded"
}

const SEGMENTS = ["a", "b", "__proto__", "constructor", "prototype", "length", "toString", "0", "1", "999", "1000", "x"]
const VALUES = ["", "1", "on", "true", "x", "1e400", "NaN", "__proto__", "-0"]

function name(random: Random): string {
  let out = random.pick(["", "n:", "b:", "_"])
  const count = random.int(1, 4)
  for (let i = 0; i < count; i++) {
    const segment = random.pick(SEGMENTS)
    out +=
      i === 0
        ? random.pick([segment, `[${segment}]`, `.${segment}`])
        : random.pick([`.${segment}`, `[${segment}]`, "[]", `..${segment}`, `[${segment}`])
  }
  return out
}

function field(random: Random): Field {
  return {
    name: name(random),
    value: random.int(0, 5) === 0 ? { file: random.pick(["a.txt", "", "b"]) } : random.pick(VALUES),
  }
}

function request(input: Input): Request {
  const url = "http://localhost/form?_fn=x"
  if (input.encoding === "urlencoded") {
    const params = new URLSearchParams()
    for (const { name, value } of input.fields) params.append(name, typeof value === "string" ? value : value.file)
    return new Request(url, { method: "POST", body: params })
  }
  const form = new FormData()
  for (const { name, value } of input.fields)
    form.append(name, typeof value === "string" ? value : new File(["a"], value.file, { type: "text/plain" }))
  return new Request(url, { method: "POST", body: form })
}

fuzz("form-input", {
  generate: (random): Input => ({
    fields: random.array(8, field),
    encoding: random.pick(["multipart", "urlencoded"] as const),
  }),
  async check(input) {
    let read: { input: unknown; values: Record<string, unknown> }
    try {
      read = await readFormInput(createEvent(request(input)), 1024 * 1024, undefined)
    } catch (error) {
      if (!isHamurError(error) || (error.status !== 400 && error.status !== 413)) throw error
      assertNoPollution()
      return
    }
    assertNoPollution()
    const size = input.fields.length * 8 + 1
    walkTree(read.input, FORM_KINDS, 16, size)
    walkTree(read.values, FORM_KINDS, 16, size)
    if (Object.getPrototypeOf(read.input) !== Object.prototype) throw new Error("the input is not a plain object")
  },
})
