import { parse as reference } from "graphql"
import { GraphQLSyntaxError } from "../../packages/hamur/src/server/graphql/lexer.ts"
import { parse } from "../../packages/hamur/src/server/graphql/parser.ts"
import { print } from "../../packages/hamur/src/server/graphql/printer.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

const NAMES = [
  "a",
  "b",
  "_x9",
  "Query",
  "__typename",
  "on",
  "true",
  "false",
  "null",
  "query",
  "mutation",
  "subscription",
  "fragment",
  "type",
  "extend",
  "schema",
  "scalar",
  "interface",
  "union",
  "enum",
  "input",
  "directive",
  "repeatable",
  "implements",
]
const NUMBERS = ["0", "-1", "12", "-0", "01", "1.5", "1e5", "1.5E-3", "0x1", "1.", ".5", "1e", "123abc", "9".repeat(30)]
const STRINGS = [
  '""',
  '"a b"',
  '"\\n\\t\\"\\\\\\/"',
  '"\\u0041"',
  '"\\u{1F600}"',
  '"\\uD83D\\uDE00"',
  '"\\uD800"',
  '"\\x"',
  '"\\u{110000}"',
  '"é漢😀"',
  '"\ud800"',
  '"a\nb"',
  '"""block"""',
  '"""\n  a\n    b\n  """',
  '"""a \\""" b"""',
  '"""\r\n x\r\n"""',
  '"unterminated',
]
const IGNORED = [" ", " ", "\t", ",", "\n", "\r\n", "\r", "﻿", "# note\n", "#\n"]
const PUNCTUATORS = [..."!$&():=@[]{}|", "...", ".", "..", '"', '"""', "#", "\\", "\0", " ", "é", "\udc00"]
const LOCATIONS = ["FIELD", "QUERY", "MUTATION", "OBJECT", "ARGUMENT_DEFINITION", "SCALAR", "BOGUS"]

function gap(random: Random): string {
  return random.string(IGNORED, 2)
}

function name(random: Random): string {
  return random.pick(NAMES)
}

function value(random: Random, depth: number, constant: boolean): string {
  switch (random.int(0, depth > 3 ? 4 : 7)) {
    case 0:
      return random.pick(NUMBERS)
    case 1:
      return random.pick(STRINGS)
    case 2:
      return random.pick(["true", "false", "null", "RED", "on"])
    case 3:
      return constant ? random.pick(NUMBERS) : `$${name(random)}`
    case 4:
      return `$${name(random)}`
    case 5:
      return `[${random.array(3, () => value(random, depth + 1, constant)).join(gap(random) || " ")}]`
    default:
      return `{${random.array(3, () => `${name(random)}:${gap(random)}${value(random, depth + 1, constant)}`).join(" ")}}`
  }
}

function type(random: Random, depth: number): string {
  const base = depth < 3 && random.int(0, 3) === 0 ? `[${type(random, depth + 1)}]` : name(random)
  return random.bool() ? `${base}!` : base
}

function directives(random: Random, constant: boolean): string {
  return random
    .array(2, () => {
      const args = random.bool() ? arguments_(random, 2, constant) : ""
      return ` @${name(random)}${args}`
    })
    .join("")
}

function arguments_(random: Random, depth: number, constant: boolean): string {
  return `(${random.array(3, () => `${name(random)}:${gap(random)}${value(random, depth, constant)}`).join(", ")})`
}

function selections(random: Random, depth: number): string {
  if (depth > 4) return `{ ${name(random)} }`
  const one = (): string => {
    switch (random.int(0, 5)) {
      case 0:
        return `...${gap(random)}${name(random)}${directives(random, false)}`
      case 1:
        return `... ${random.bool() ? `on ${name(random)}` : ""}${directives(random, false)} ${selections(random, depth + 1)}`
      default: {
        const alias = random.int(0, 3) === 0 ? `${name(random)}: ` : ""
        const args = random.bool() ? arguments_(random, 0, false) : ""
        const sub = random.int(0, 2) === 0 ? ` ${selections(random, depth + 1)}` : ""
        return `${alias}${name(random)}${args}${directives(random, false)}${sub}`
      }
    }
  }
  return `{${gap(random)}${random.array(4, one).join(gap(random) || " ")}${gap(random)}}`
}

function description(random: Random): string {
  return random.int(0, 3) === 0 ? `${random.pick(STRINGS)}${gap(random) || " "}` : ""
}

function fields(random: Random): string {
  return `{ ${random
    .array(3, () => {
      const args = random.bool()
        ? `(${random.array(2, () => `${description(random)}${name(random)}: ${type(random, 0)}${random.bool() ? ` = ${value(random, 0, true)}` : ""}`).join(" ")})`
        : ""
      return `${description(random)}${name(random)}${args}: ${type(random, 0)}${directives(random, true)}`
    })
    .join(" ")} }`
}

function definition(random: Random): string {
  switch (random.int(0, 9)) {
    case 0:
      return `fragment ${name(random)} on ${name(random)}${directives(random, false)} ${selections(random, 0)}`
    case 1:
      return `${description(random)}${random.pick(["type", "interface", "extend type", "extend interface"])} ${name(random)}${random.bool() ? ` implements ${random.bool() ? "& " : ""}${random.array(2, () => name(random)).join(" & ")}` : ""}${directives(random, true)}${random.bool() ? ` ${fields(random)}` : ""}`
    case 2:
      return `${description(random)}${random.pick(["input", "extend input"])} ${name(random)}${directives(random, true)} { ${random.array(2, () => `${name(random)}: ${type(random, 0)}`).join(" ")} }`
    case 3:
      return `${description(random)}${random.pick(["union", "extend union"])} ${name(random)}${directives(random, true)} = ${random.bool() ? "| " : ""}${random.array(3, () => name(random)).join(" | ")}`
    case 4:
      return `${description(random)}${random.pick(["enum", "extend enum"])} ${name(random)} { ${random.array(3, () => `${description(random)}${name(random)}${directives(random, true)}`).join(" ")} }`
    case 5:
      return `${description(random)}directive @${name(random)}${random.bool() ? arguments_(random, 0, true).replace(/:\s*/g, ": Int = ") : ""}${random.bool() ? " repeatable" : ""} on ${random.bool() ? "| " : ""}${random.array(3, () => random.pick(LOCATIONS)).join(" | ")}`
    case 6:
      return `${description(random)}${random.pick(["schema", "extend schema", "scalar S", "extend scalar S"])}${directives(random, true)}${random.bool() ? ` { ${random.array(2, () => `${random.pick(["query", "mutation", "subscription", "other"])}: ${name(random)}`).join(" ")} }` : ""}`
    default: {
      if (random.int(0, 3) === 0) return selections(random, 0)
      const variables = random.bool()
        ? `(${random.array(3, () => `$${name(random)}: ${type(random, 0)}${random.bool() ? ` = ${value(random, 0, true)}` : ""}${directives(random, true)}`).join(" ")})`
        : ""
      return `${description(random)}${random.pick(["query", "mutation", "subscription"])}${random.bool() ? ` ${name(random)}` : ""}${variables}${directives(random, false)} ${selections(random, 0)}`
    }
  }
}

function mutate(random: Random, source: string): string {
  const at = random.int(0, source.length)
  switch (random.int(0, 4)) {
    case 0:
      return source.slice(0, at) + random.pick(PUNCTUATORS) + source.slice(at)
    case 1:
      return source.slice(0, at) + source.slice(random.int(at, source.length))
    case 2:
      return source.slice(0, at) + random.pick([...NAMES, ...NUMBERS, ...STRINGS]) + source.slice(at)
    case 3: {
      const end = random.int(at, Math.min(source.length, at + 40))
      return source.slice(0, end) + source.slice(at, end) + source.slice(end)
    }
    default:
      return source.slice(0, at) + random.pick(IGNORED) + source.slice(at)
  }
}

function deep(random: Random): string {
  const depth = random.int(1, 600)
  const [open, inner, close] = random.pick([
    ["{a", "", "}"],
    ["{a(b:[", "1", "])}"],
    ["[", "1", "]"],
    ["{a:", "1", "}"],
  ] as const)
  if (open === "[" || open === "{a:") return `{f(a: ${open.repeat(depth)}${inner}${close.repeat(depth)})}`
  return `${open.repeat(depth)}${inner}${close.repeat(depth)}`
}

function strip(node: unknown, ...keys: string[]): unknown {
  return JSON.parse(
    JSON.stringify(node, (key, value) =>
      key === "loc" || keys.includes(key) || (Array.isArray(value) && value.length === 0) ? undefined : value,
    ),
  )
}

const executable = (document: ReturnType<typeof parse>) =>
  document.definitions.every(
    (definition) => definition.kind === "OperationDefinition" || definition.kind === "FragmentDefinition",
  )

function outcome(run: () => unknown): { value: unknown } | { error: unknown } {
  try {
    return { value: run() }
  } catch (error) {
    return { error }
  }
}

fuzz("graphql", {
  generate(random) {
    if (random.int(0, 19) === 0) return deep(random)
    let source = random.array(3, definition).join(random.pick(["\n", " ", "\n\n", ","]))
    for (let edits = random.int(0, 3); edits > 0; edits--) source = mutate(random, source)
    if (random.int(0, 19) === 0) source = source.repeat(random.int(2, 200))
    return source
  },
  check(source: string) {
    const ours = outcome(() => parse(source))
    if ("error" in ours) {
      const { error } = ours
      if (!(error instanceof GraphQLSyntaxError)) throw error
      if (!(error.line >= 1 && error.column >= 1))
        throw new Error(`syntax error at line ${error.line}, column ${error.column}`)
      if (error.message === "Syntax Error: Document is nested too deeply. Parsing aborted.") return
    }
    const theirs = outcome(() => reference(source, { noLocation: true }))
    if ("error" in theirs && theirs.error instanceof RangeError) return
    if ("error" in ours !== "error" in theirs) {
      const message = (result: typeof ours) =>
        "error" in result ? `refuses it (${(result.error as Error).message})` : "parses it"
      throw new Error(`Hamur's parser ${message(ours)}, graphql-js ${message(theirs)}`)
    }
    if ("error" in ours) return
    const document = ours.value as ReturnType<typeof parse>
    const tree = JSON.stringify(strip(document))
    if (tree !== JSON.stringify(strip((theirs as { value: unknown }).value)))
      throw new Error(`the documents differ:\n${tree}\n${JSON.stringify(strip((theirs as { value: unknown }).value))}`)
    if (!executable(document)) return
    const printed = print(document)
    const again = outcome(() => parse(printed))
    if ("error" in again)
      throw new Error(`print gives a document that does not parse:\n${printed}`, { cause: again.error })
    // print writes every string quoted, a block string too.
    if (JSON.stringify(strip(again.value, "block")) !== JSON.stringify(strip(document, "block")))
      throw new Error(`print changes the document:\n${printed}`)
  },
})
