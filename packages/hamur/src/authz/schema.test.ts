import { describe, expect, test } from "bun:test"
import { CedarSyntaxError } from "./lexer.ts"
import { parseSchema } from "./schema.ts"

const FILE = "server/policies/schema.cedarschema"
const parse = (source: string) => parseSchema(source, FILE)

function expectError(source: string, at: string, message: string, occurrence = 0) {
  let offset = -1
  for (let i = 0; i <= occurrence; i++) offset = source.indexOf(at, offset + 1)
  if (offset === -1) throw new Error(`${JSON.stringify(at)} is not in the source`)
  const before = source.slice(0, offset).split("\n")
  let error: unknown
  try {
    parse(source)
  } catch (caught) {
    error = caught
  }
  expect(error).toBeInstanceOf(CedarSyntaxError)
  expect((error as Error).message).toBe(`${FILE}:${before.length}:${before.at(-1)!.length + 1}: ${message}`)
}

describe("parseSchema", () => {
  test("parses the example schema", () => {
    const schema = parse(`// server/policies/schema.cedarschema
entity Role;
entity User in [Role] { name: String, email: String };
entity Folder { owner: User };
entity Document in [Folder] { owner: User, title: String, public: Bool, locked: Bool, editors: Set<User> };

action view, update appliesTo { principal: [User], resource: [Document] };
action list appliesTo { principal: [User], resource: [Folder] };`)
    expect(schema.namespaces).toEqual([])
    expect(schema.declarations).toHaveLength(6)
    expect(schema.declarations[1]).toMatchObject({
      kind: "entity",
      names: [{ name: "User" }],
      parents: [{ name: "Role" }],
      shape: {
        kind: "record",
        attributes: [{ name: "name", required: true, type: { kind: "name", name: "String" } }, { name: "email" }],
      },
      tags: null,
      enum: null,
      external: false,
    })
    expect(schema.declarations[3]).toMatchObject({
      shape: {
        attributes: [
          {},
          {},
          {},
          {},
          { name: "editors", type: { kind: "set", element: { kind: "name", name: "User" } } },
        ],
      },
    })
    expect(schema.declarations[4]).toMatchObject({
      kind: "action",
      names: [{ name: "view" }, { name: "update" }],
      parents: [],
      appliesTo: { principal: [{ name: "User" }], resource: [{ name: "Document" }], context: null },
    })
    expect(schema.declarations[1]!.loc).toEqual({ file: FILE, line: 3, column: 1 })
    expect(Object.isFrozen(schema.declarations[1])).toBe(true)
  })

  test("namespaces with annotations, and declarations beside them", () => {
    const schema = parse(
      `@doc("the app")\nnamespace App::Docs {\n  entity User;\n  type Id = String;\n}\nentity Global;`,
    )
    expect(schema.namespaces).toMatchObject([
      {
        name: "App::Docs",
        annotations: [{ key: "doc", value: "the app" }],
        declarations: [{ kind: "entity" }, { kind: "type" }],
      },
    ])
    expect(schema.declarations).toMatchObject([{ kind: "entity", names: [{ name: "Global" }] }])
  })

  test("entities: several names, one parent, =, optional and quoted attributes, tags", () => {
    const [entity] = parse(
      `entity A, B in Group = { "full name"?: String, @doc("n") age?: Long, } tags Set<String>;`,
    ).declarations
    expect(entity).toMatchObject({
      names: [{ name: "A" }, { name: "B" }],
      parents: [{ name: "Group" }],
      shape: {
        attributes: [
          { name: "full name", required: false },
          { name: "age", required: false, annotations: [{ key: "doc", value: "n" }] },
        ],
      },
      tags: { kind: "set", element: { name: "String" } },
    })
    expect(parse("entity A in [];").declarations[0]).toMatchObject({ parents: [] })
    expect(parse("entity A tags String;").declarations[0]).toMatchObject({ shape: null, tags: { name: "String" } })
  })

  test("enumerated and external entity types", () => {
    expect(parse(`entity Color enum ["red", "green"];`).declarations[0]).toMatchObject({ enum: ["red", "green"] })
    expect(parse(`external entity Team in [Org];`).declarations[0]).toMatchObject({
      external: true,
      names: [{ name: "Team" }],
      parents: [{ name: "Org" }],
    })
  })

  test("actions: quoted names, parents of every form, context as a record or a type name", () => {
    const [read, write] = parse(`action "read", view in [readAll, "group", App::Action::"top"]
  appliesTo { principal: User, resource: [Doc, Folder], context: { ip: ipaddr }, };
action write in readAll appliesTo { context: Ctx };`).declarations
    expect(read).toMatchObject({
      names: [{ name: "read" }, { name: "view" }],
      parents: [
        { type: null, id: "readAll" },
        { type: null, id: "group" },
        { type: "App::Action", id: "top" },
      ],
      appliesTo: {
        principal: [{ name: "User" }],
        resource: [{ name: "Doc" }, { name: "Folder" }],
        context: { kind: "record", attributes: [{ name: "ip", type: { name: "ipaddr" } }] },
      },
    })
    expect(write).toMatchObject({
      parents: [{ id: "readAll" }],
      appliesTo: { principal: null, context: { kind: "name", name: "Ctx" } },
    })
    expect(parse("action group;").declarations[0]).toMatchObject({ appliesTo: null, parents: [] })
    expect(parse("external action share in [group];").declarations[0]).toMatchObject({ external: true })
  })

  test("common types", () => {
    expect(parse("type Address = { street: String, zip?: __cedar::String };").declarations[0]).toMatchObject({
      kind: "type",
      name: "Address",
      type: {
        kind: "record",
        attributes: [{ name: "street" }, { name: "zip", required: false, type: { name: "__cedar::String" } }],
      },
    })
  })

  test("an unclosed record type", () => {
    expect(() => parse("entity A { a: String")).toThrow(
      `${FILE}:1:21: expected "}" to close the record type, found the end of the file`,
    )
  })

  test("a missing semicolon", () => {
    expectError("entity A {}\nentity B;", "entity", `expected ";" after the entity declaration, found "entity"`, 1)
    expectError("action a\naction b;", "action", `expected ";" after the action declaration, found "action"`, 1)
  })

  test("an unknown declaration", () => {
    expectError("entitty A;", "entitty", `expected "entity", "action", "type" or "namespace", found "entitty"`)
    expectError(
      "namespace N { namespace M {} }",
      "namespace",
      `expected "entity", "action", "type" or "}", found "namespace"`,
      1,
    )
    expectError("external type T = Long;", "type", `expected "entity" or "action" after "external", found "type"`)
  })

  test("a reserved word as a name", () => {
    expectError("entity in;", "in", `expected a name after "entity", found "in", a reserved word`)
    expectError(
      "type Long = String;",
      "Long",
      `"Long" cannot name a common type; Bool, Boolean, Entity, Extension, Long, Record, Set, String are reserved`,
    )
  })

  test("an attribute declared twice", () => {
    expectError("entity A { a: Long, a: String };", "a: String", `attribute "a" is declared twice`)
  })

  test("appliesTo with a key twice, an unknown key or a set as the context", () => {
    expectError("action a appliesTo { principal: A, principal: B };", "principal", "appliesTo gives principal twice", 1)
    expectError(
      "action a appliesTo { subject: A };",
      "subject",
      `expected "principal", "resource" or "context", found "subject"`,
    )
    expectError("action a appliesTo { context: Set<A> };", "Set", "the context is a record type or a type name")
  })

  test("a parent action that is a path without an id", () => {
    expectError("action a in [A::B];", "]", `expected "::" and an action id after "A::B", found "]"`)
  })

  test("a trailing comma in enum choices, an unclosed Set<", () => {
    expectError(`entity C enum ["a",];`, "]", `expected a string as an enum choice, found "]"`)
    expectError("entity A { s: Set<Long };", "}", `expected ">" to close Set<, found "}"`)
  })

  test("an unterminated string and a bad escape", () => {
    expectError(`action "read;`, `"read`, "unterminated string")
    expectError(String.raw`action "re\qad";`, "\\q", String.raw`invalid escape \q in a string`)
  })
})
