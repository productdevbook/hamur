import { describe, expect, test } from "bun:test"
import { CedarSyntaxError, EXTENSION_FUNCTIONS, METHODS, parsePolicies, type Expr, type Policy } from "./parse.ts"

const FILE = "server/policies/docs.cedar"
const ANY = "permit(principal, action, resource)"

const parse = (source: string) => parsePolicies(source, FILE)
const one = (source: string): Policy => {
  const policies = parse(source)
  expect(policies).toHaveLength(1)
  return policies[0]!
}
const condition = (body: string): Expr => one(`${ANY} when { ${body} };`).conditions[0]!.body

function failure(source: string): CedarSyntaxError {
  try {
    parse(source)
  } catch (error) {
    if (error instanceof CedarSyntaxError) return error
    throw error
  }
  throw new Error(`${JSON.stringify(source)} parsed without an error`)
}

function expectError(source: string, at: string, message: string, occurrence = 0) {
  let offset = -1
  for (let i = 0; i <= occurrence; i++) offset = source.indexOf(at, offset + 1)
  if (offset === -1) throw new Error(`${JSON.stringify(at)} is not in the source`)
  const before = source.slice(0, offset).split("\n")
  const line = before.length
  const column = before.at(-1)!.length + 1
  expect(failure(source).message).toBe(`${FILE}:${line}:${column}: ${message}`)
}

const inCondition = (body: string) => `${ANY} when { ${body} };`

describe("parsePolicies: policies", () => {
  test("an empty file, whitespace and comments hold no policy", () => {
    expect(parse("")).toEqual([])
    expect(parse("  // only a comment\n\t\r\n")).toEqual([])
  })

  test("permit and forbid, any number per file", () => {
    const policies = parse(`permit(principal, action, resource);\n// between\nforbid(principal, action, resource);`)
    expect(policies.map((policy) => policy.effect)).toEqual(["permit", "forbid"])
    expect(policies[1]!.loc).toEqual({ file: FILE, line: 3, column: 1 })
  })

  test("annotations with and without a value", () => {
    const policy = one(`@id("doc-owner")\n@advice\n@if("reserved words are annotation names")\n${ANY};`)
    expect(policy.annotations).toMatchObject([
      { key: "id", value: "doc-owner" },
      { key: "advice", value: "" },
      { key: "if", value: "reserved words are annotation names" },
    ])
    expect(policy.loc).toEqual({ file: FILE, line: 1, column: 1 })
  })

  test("an unconstrained scope", () => {
    const policy = one(`${ANY};`)
    expect(policy.principal).toMatchObject({ kind: "any" })
    expect(policy.action).toMatchObject({ kind: "any" })
    expect(policy.resource).toMatchObject({ kind: "any" })
    expect(policy.conditions).toEqual([])
    expect(policy.template).toBe(false)
  })

  test("principal and resource with ==, in, is and is … in", () => {
    const policy = one(`permit(principal == User::"alice", action, resource in Folder::"f1");`)
    expect(policy.principal).toMatchObject({ kind: "eq", entity: { kind: "entity", type: "User", id: "alice" } })
    expect(policy.resource).toMatchObject({ kind: "in", entity: { type: "Folder", id: "f1" } })
    const typed = one(`permit(principal is App::User, action, resource is Document in Folder::"f1");`)
    expect(typed.principal).toMatchObject({ kind: "is", type: "App::User", in: null })
    expect(typed.resource).toMatchObject({ kind: "is", type: "Document", in: { type: "Folder", id: "f1" } })
  })

  test("action with ==, in an entity, in a list and in an empty list", () => {
    expect(one(`permit(principal, action == Action::"view", resource);`).action).toMatchObject({
      kind: "eq",
      entity: { type: "Action", id: "view" },
    })
    expect(one(`permit(principal, action in App::Action::"read", resource);`).action).toMatchObject({
      kind: "in",
      entities: [{ type: "App::Action", id: "read" }],
    })
    expect(one(`permit(principal, action in [Action::"view", Action::"update",], resource);`).action).toMatchObject({
      kind: "in",
      entities: [{ id: "view" }, { id: "update" }],
    })
    expect(one(`permit(principal, action in [], resource);`).action).toMatchObject({ kind: "in", entities: [] })
  })

  test("templates with ?principal and ?resource", () => {
    const policy = one(`permit(principal == ?principal, action, resource in ?resource);`)
    expect(policy.template).toBe(true)
    expect(policy.principal).toMatchObject({ kind: "eq", entity: { kind: "slot", name: "?principal" } })
    expect(policy.resource).toMatchObject({ kind: "in", entity: { kind: "slot", name: "?resource" } })
    expect(one(`permit(principal is User in ?principal, action, resource);`).template).toBe(true)
  })

  test("when and unless, any number, in order", () => {
    const policy = one(`${ANY} when { true } unless { false } when { 1 == 1 };`)
    expect(policy.conditions.map((entry) => entry.kind)).toEqual(["when", "unless", "when"])
    expect(policy.conditions[1]!.body).toMatchObject({ kind: "bool", value: false })
  })

  test("parses the example policy file", () => {
    const policies = parse(`@id("doc-owner")
permit (principal is User, action in [Action::"view", Action::"update"], resource is Document)
when { resource.owner == principal };

@id("doc-locked")
forbid (principal, action == Action::"update", resource is Document)
when { resource.locked } unless { principal in Role::"admin" };`)
    expect(policies).toHaveLength(2)
    expect(policies[0]!.conditions[0]!.body).toMatchObject({
      kind: "binary",
      op: "==",
      left: { kind: "get", target: { kind: "var", name: "resource" }, attr: "owner" },
      right: { kind: "var", name: "principal" },
    })
    expect(policies[1]!.conditions[1]!.body).toMatchObject({
      kind: "binary",
      op: "in",
      right: { kind: "entity", type: "Role", id: "admin" },
    })
  })

  test("every node carries file:line:column and the tree is frozen", () => {
    const policy = one(`permit(principal, action, resource)\nwhen {\n  resource.owner == principal\n};`)
    const body = policy.conditions[0]!.body
    expect(body.loc).toEqual({ file: FILE, line: 3, column: 3 })
    expect(body.kind === "binary" && body.right.loc).toEqual({ file: FILE, line: 3, column: 21 })
    expect(Object.isFrozen(policy)).toBe(true)
    expect(Object.isFrozen(policy.conditions)).toBe(true)
    expect(Object.isFrozen(body)).toBe(true)
  })
})

describe("parsePolicies: expressions", () => {
  test("literals and variables", () => {
    expect(condition("true")).toMatchObject({ kind: "bool", value: true })
    expect(condition("42")).toMatchObject({ kind: "long", value: 42n })
    expect(condition(`"text"`)).toMatchObject({ kind: "string", value: "text" })
    for (const name of ["principal", "action", "resource", "context"])
      expect(condition(name)).toMatchObject({ kind: "var", name })
  })

  test("entities, namespaced", () => {
    expect(condition(`App::Docs::Folder::"root"`)).toMatchObject({
      kind: "entity",
      type: "App::Docs::Folder",
      id: "root",
    })
  })

  test("string escapes", () => {
    expect(condition(String.raw`"a\n\r\t\0\\\"\'\x41\u{1F600}\u{4_1}"`)).toMatchObject({
      value: "a\n\r\t\0\\\"'A\u{1F600}A",
    })
  })

  test("if then else", () => {
    expect(condition("if context.a then 1 else 2")).toMatchObject({
      kind: "if",
      test: { kind: "get", attr: "a" },
      then: { value: 1n },
      else: { value: 2n },
    })
  })

  test("|| binds looser than &&", () => {
    expect(condition("true || false && true")).toMatchObject({
      kind: "or",
      left: { kind: "bool", value: true },
      right: { kind: "and" },
    })
  })

  test("each relational operator", () => {
    for (const op of ["==", "!=", "<", "<=", ">", ">=", "in"])
      expect(condition(`1 ${op} 2`)).toMatchObject({ kind: "binary", op, left: { value: 1n }, right: { value: 2n } })
  })

  test("has with a name, a string and a path", () => {
    expect(condition("resource has owner")).toMatchObject({ kind: "has", attr: "owner" })
    expect(condition(`resource has "two words"`)).toMatchObject({ kind: "has", attr: "two words" })
    expect(condition("context has a.b.c")).toMatchObject({
      kind: "and",
      left: {
        kind: "and",
        left: { kind: "has", target: { kind: "var" }, attr: "a" },
        right: { kind: "has", target: { kind: "get", attr: "a" }, attr: "b" },
      },
      right: { kind: "has", target: { kind: "get", target: { kind: "get", attr: "a" }, attr: "b" }, attr: "c" },
    })
  })

  test("like with wildcards and an escaped star", () => {
    expect(condition(String.raw`resource.name like "*.pdf\*x*"`)).toMatchObject({
      kind: "like",
      pattern: [{ kind: "wildcard" }, { kind: "text", text: ".pdf*x" }, { kind: "wildcard" }],
    })
  })

  test("is and is … in", () => {
    expect(condition("resource is App::Document")).toMatchObject({ kind: "is", type: "App::Document", in: null })
    expect(condition(`resource is Document in Folder::"f"`)).toMatchObject({
      kind: "is",
      type: "Document",
      in: { kind: "entity", id: "f" },
    })
  })

  test("+ and - associate left, * binds tighter", () => {
    expect(condition("1 - 2 + 3 * 4")).toMatchObject({
      kind: "binary",
      op: "+",
      left: { op: "-", left: { value: 1n }, right: { value: 2n } },
      right: { op: "*", left: { value: 3n }, right: { value: 4n } },
    })
  })

  test("! and - up to four times, a negative literal folded", () => {
    expect(condition("!!context.a")).toMatchObject({ kind: "not", operand: { kind: "not", operand: { kind: "get" } } })
    expect(condition("-7")).toMatchObject({ kind: "long", value: -7n })
    expect(condition("--7")).toMatchObject({ kind: "neg", operand: { kind: "long", value: -7n } })
    expect(condition("-context.n")).toMatchObject({ kind: "neg", operand: { kind: "get", attr: "n" } })
    expect(condition("----1")).toMatchObject({ kind: "neg", operand: { kind: "neg", operand: { kind: "neg" } } })
  })

  test("Long literals at the bounds of 64 bits", () => {
    expect(condition("9223372036854775807")).toMatchObject({ value: 9223372036854775807n })
    expect(condition("-9223372036854775808")).toMatchObject({ value: -9223372036854775808n })
  })

  test("attribute access with . and [ ]", () => {
    expect(condition(`principal.address["zip code"].first`)).toMatchObject({
      kind: "get",
      attr: "first",
      target: { kind: "get", attr: "zip code", target: { kind: "get", attr: "address" } },
    })
  })

  test("every method of 4.15.0 with its arity", () => {
    for (const [name, arity] of METHODS) {
      const args = arity === 0 ? [] : ["0"]
      expect(condition(`context.x.${name}(${args.join(", ")})`)).toMatchObject({
        kind: "method",
        name,
        target: { kind: "get", attr: "x" },
        args: args.map((arg) => ({ kind: "long", value: BigInt(arg) })),
      })
    }
    expect(condition(`context.ip.isInRange(ip("10.0.0.0/8"))`)).toMatchObject({
      kind: "method",
      name: "isInRange",
      args: [{ kind: "call" }],
    })
  })

  test("every extension function of 4.15.0", () => {
    expect([...EXTENSION_FUNCTIONS.keys()]).toEqual(["decimal", "ip", "datetime", "duration"])
    for (const name of EXTENSION_FUNCTIONS.keys())
      expect(condition(`${name}("x")`)).toMatchObject({ kind: "call", name, args: [{ kind: "string", value: "x" }] })
  })

  test("sets and records, with a trailing comma", () => {
    expect(condition(`[1, "a", [],]`)).toMatchObject({
      kind: "set",
      elements: [{ kind: "long" }, { kind: "string" }, { kind: "set", elements: [] }],
    })
    expect(condition(`{ a: 1, "b c": { if: true }, }`)).toMatchObject({
      kind: "record",
      entries: [
        { key: "a", value: { value: 1n } },
        { key: "b c", value: { kind: "record", entries: [{ key: "if" }] } },
      ],
    })
  })

  test("parentheses group", () => {
    expect(condition("(1 + 2) * 3")).toMatchObject({ op: "*", left: { op: "+" } })
  })
})

describe("parsePolicies: errors", () => {
  test("the error message names the first error only", () => {
    const source = `// docs\n@id("doc")\npermit(principal action, resource);\nforbid(;`
    expect(failure(source).message).toBe(
      `server/policies/docs.cedar:3:18: expected "," after the principal scope, found "action"`,
    )
    expect(failure(source)).toMatchObject({ file: FILE, line: 3, column: 18 })
  })

  test("an unterminated string", () => {
    expectError(`@id("open\n${ANY};`, `"open`, "unterminated string")
  })

  test("a bad escape", () => {
    expectError(inCondition(String.raw`"a\qb"`), "\\q", String.raw`invalid escape \q in a string`)
    expectError(inCondition(String.raw`"\x80"`), "\\x", String.raw`invalid escape \x80 in a string`)
    expectError(inCondition(String.raw`"\u{D800}"`), "\\u", String.raw`invalid escape \u{D800} in a string`)
    expectError(inCondition(String.raw`"\u{1234567}"`), "\\u", String.raw`invalid escape \u{1234567} in a string`)
    expectError(inCondition(String.raw`"a\*"`), "\\*", String.raw`invalid escape \* in a string`)
  })

  test("an unknown extension function", () => {
    expectError(
      inCondition(`regex("a")`),
      "regex",
      `unknown extension function "regex"; Cedar's are decimal, ip, datetime, duration`,
    )
  })

  test("a wrong number of arguments to a built-in method", () => {
    expectError(inCondition("context.s.contains()"), "contains", "contains takes 1 argument, found 0")
    expectError(inCondition("context.s.isEmpty(1)"), "isEmpty", "isEmpty takes 0 arguments, found 1")
    expectError(inCondition(`context.s.getTag("a", "b")`), "getTag", "getTag takes 1 argument, found 2")
  })

  test("an extension function or method parses with any number of arguments, as in Cedar", () => {
    expect(condition(`ip("a", "b")`)).toMatchObject({ kind: "call", name: "ip", args: [{}, {}] })
    expect(condition("context.a.isInRange()")).toMatchObject({ kind: "method", name: "isInRange", args: [] })
    expect(condition(`context.d.lessThan(decimal("1.0"), 2, 3)`)).toMatchObject({
      kind: "method",
      name: "lessThan",
      args: [{ kind: "call" }, { kind: "long" }, { kind: "long" }],
    })
  })

  test("an unknown method", () => {
    expectError(inCondition("context.s.size()"), "size", `unknown method "size"`)
  })

  test("a Long literal outside 64 bits", () => {
    expectError(
      inCondition("9223372036854775808"),
      "9223372036854775808",
      "the Long literal 9223372036854775808 does not fit in 64 bits",
    )
    expectError(
      inCondition("-9223372036854775809"),
      "-",
      "the Long literal -9223372036854775809 does not fit in 64 bits",
    )
  })

  test("an unexpected character", () => {
    expectError(inCondition("1 # 2"), "#", `unexpected character "#"`)
    expectError(inCondition("true | false"), "|", `unexpected character "|"`)
  })

  test("not permit or forbid", () => {
    expectError("allow(principal, action, resource);", "allow", `expected "permit" or "forbid", found "allow"`)
  })

  test("the scope out of order or unclosed", () => {
    expectError("permit(resource, action, principal);", "resource", `expected "principal", found "resource"`)
    expectError("permit(principal, resource);", "resource", `expected "action", found "resource"`)
    expectError(
      "permit(principal, action, resource when { true };",
      "when",
      `expected ")" after the resource scope, found "when"`,
    )
    expectError(
      `permit(principal == User, action, resource);`,
      ",",
      `expected "::" and an entity id after "User", found ","`,
    )
  })

  test("a missing semicolon", () => {
    expectError(`${ANY}\n${ANY};`, "permit", `expected "when", "unless" or ";", found "permit"`, 1)
    expect(failure(ANY).message).toBe(`${FILE}:1:36: expected "when", "unless" or ";", found the end of the file`)
  })

  test("a reserved word as a name", () => {
    expectError(
      `permit(principal is in, action, resource);`,
      "in,",
      `expected a name after "is", found "in", a reserved word`,
    )
  })

  test("the action scope with is or a type that is not Action", () => {
    expectError(
      `permit(principal, action == User::"view", resource);`,
      "User",
      `the action scope names User::"view", which is not an action; an action's type is Action`,
    )
    expectError(
      `permit(principal, action is Action, resource);`,
      "is",
      `the action scope takes "==" or "in", found "is"`,
    )
  })

  test("a slot out of place", () => {
    expectError(
      `permit(principal == ?resource, action, resource);`,
      "?resource",
      "the slot ?resource may appear only in the resource scope",
    )
    expectError(
      inCondition("principal == ?principal"),
      "?principal",
      "the slot ?principal may appear only in the principal scope, not in a condition",
    )
    expectError(
      `permit(principal == ?owner, action, resource);`,
      "?owner",
      `unknown slot "?owner"; Cedar's slots are ?principal and ?resource`,
    )
  })

  test("an annotation given twice", () => {
    expectError(`@id("a")\n@id("b")\n${ANY};`, "@", "annotation @id is given twice", 1)
  })

  test("a record key given twice", () => {
    expectError(inCondition(`{ a: 1, "a": 2 }`), `"a"`, `key "a" is given twice in the record`)
  })

  test("a name that is not a variable", () => {
    expectError(
      inCondition("user.name"),
      "user",
      `"user" is not a variable; Cedar's are principal, action, resource and context`,
    )
  })

  test("= / and %", () => {
    expectError(inCondition("1 = 1"), "=", `"=" is not an operator in Cedar; use "=="`)
    expectError(inCondition("4 / 2"), "/", `"/" is not an operator in Cedar`)
    expectError(inCondition("4 % 2"), "%", `"%" is not an operator in Cedar`)
  })

  test("chained comparisons", () => {
    expectError(inCondition("1 < 2 < 3"), "<", `comparisons do not chain; wrap one in parentheses, found "<"`, 1)
    expectError(
      inCondition("resource has a == true"),
      "==",
      `comparisons do not chain; wrap one in parentheses, found "=="`,
    )
  })

  test("more than four ! or -", () => {
    expectError(inCondition("!!!!!true"), "!", `more than four "!" in a row`)
    expectError(inCondition("-----1"), "-", `more than four "-" in a row`)
  })

  test("like without a string pattern", () => {
    expectError(
      inCondition("context.a like context.b"),
      "context.b",
      `expected a string pattern after "like", found "context"`,
    )
  })

  test("[ ] without a string", () => {
    expectError(inCondition("context[0]"), "0", `expected a string inside "[ ]", found "0"`)
  })

  test("an empty condition", () => {
    expectError(`${ANY} when { };`, "}", `expected an expression, found "}"`)
  })

  test("an if without else", () => {
    expectError(inCondition("if true then 1"), "}", `expected "else" after the "then" branch, found "}"`)
  })
})
