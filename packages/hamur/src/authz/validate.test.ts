import { describe, expect, test } from "bun:test"
import { parsePolicies } from "./parse.ts"
import { parseSchema } from "./schema.ts"
import { CedarValidationError, resolveSchema, validate } from "./validate.ts"

const FILE = "server/policies/docs.cedar"
const SCHEMA_FILE = "server/policies/schema.cedarschema"

const SCHEMA = `entity Role;
entity User in [Role] { name: String, email: String, nickname?: String, age: Long, tags: Set<String>, address?: Address };
type Address = { city: String, zip?: String };
entity Robot;
entity Folder { owner: User, color: Color };
entity Color enum ["red", "green"];
entity Document in [Folder] { owner: User, title: String, public: Bool, locked: Bool, editors: Set<User> };
entity Asset tags String;
action view, update appliesTo { principal: [User], resource: [Document], context: { ip: ipaddr, at?: datetime } };
action list appliesTo { principal: [User], resource: [Folder] };
action manage;
action archive in [manage] appliesTo { principal: [User], resource: [Document, Folder] };
action ping appliesTo { principal: [User, Robot], resource: [Document] };
action tag appliesTo { principal: [User], resource: [Asset] };`

const messages = (policies: string, schema = SCHEMA) =>
  validate([parseSchema(schema, SCHEMA_FILE)], parsePolicies(policies, FILE)).map((error) => error.message)

const position = (source: string, at: string, occurrence = 0) => {
  let offset = -1
  for (let i = 0; i <= occurrence; i++) offset = source.indexOf(at, offset + 1)
  if (offset === -1) throw new Error(`${JSON.stringify(at)} is not in the source`)
  const before = source.slice(0, offset).split("\n")
  return `${before.length}:${before.at(-1)!.length + 1}`
}

const policy = (body: string) => `@id("p")\n${body}`
const when = (scope: string, condition: string) => policy(`permit (${scope}) when { ${condition} };`)
const VIEW = `principal, action == Action::"view", resource`

const expectValid = (source: string) => expect(messages(source)).toEqual([])

function expectError(source: string, at: string, message: string, occurrence = 0) {
  expect(messages(source)).toEqual([`${FILE}:${position(source, at, occurrence)}: policy "p": ${message}`])
}

describe("validate: accepted policies", () => {
  test("accepts the example policy file", () => {
    expectValid(`@id("doc-owner")
permit (principal is User, action in [Action::"view", Action::"update"], resource is Document)
when { resource.owner == principal };

@id("doc-public")
permit (principal, action == Action::"view", resource is Document)
when { resource.public };

@id("doc-locked")
forbid (principal, action == Action::"update", resource is Document)
when { resource.locked } unless { principal in Role::"admin" };`)
  })

  test("an optional attribute read under a has guard", () => {
    expectValid(when(VIEW, `principal has nickname && principal.nickname == "x"`))
    expectValid(when(VIEW, `if principal has nickname then principal.nickname like "a*" else false`))
    expectValid(when(VIEW, `context has at && context.at < datetime("2026-01-01")`))
    expectValid(when(VIEW, `principal has address.zip && principal.address.zip == "1"`))
    expectValid(policy(`permit (${VIEW}) when { principal has nickname } when { principal.age > 1 };`))
  })

  test("operators, sets, records and methods on their types", () => {
    expectValid(when(VIEW, `[1, 2].contains(principal.age) && principal.tags.containsAny(["a"])`))
    expectValid(when(VIEW, `principal.age * 2 - 1 >= -3 && !resource.locked && resource.editors.contains(principal)`))
    expectValid(when(VIEW, `{ a: 1, b: "x" } == { a: 2, b: "y" } && principal.name like "*@*"`))
    expectValid(when(VIEW, `resource == principal || resource.owner != principal`))
    expectValid(when(VIEW, `resource is Document && principal is User in Role::"admin"`))
  })

  test("extension functions and their methods", () => {
    expectValid(when(VIEW, `context.ip.isInRange(ip("10.0.0.0/8"), ip("::1"), ip("::ffff:102:304"))`))
    expectValid(when(VIEW, `decimal("1.5").lessThan(decimal("-2.2500"))`))
    expectValid(when(VIEW, `duration("1h30m") < duration("2h") && duration("-1d2ms").toMilliseconds() < 0`))
    expectValid(
      when(VIEW, `datetime("2026-12-03T10:00:00.000+0300").offset(duration("-1d")).toDate() == datetime("2024-02-29")`),
    )
  })

  test("an action group in the scope reaches its members", () => {
    expectValid(when(`principal, action in Action::"manage", resource`, `principal has nickname`))
  })

  test("a test on the action decides which context a branch reads", () => {
    expectValid(when(`principal, action, resource`, `action == Action::"view" && context.ip.isLoopback()`))
    expectValid(when(`principal, action, resource`, `action in [Action::"view", Action::"update"] && context has at`))
  })

  test("in between types the parents relate in some request is accepted", () => {
    expectValid(when(`principal, action == Action::"ping", resource`, `principal in Role::"admin"`))
    expectValid(when(`principal, action == Action::"view", resource`, `resource in [Folder::"a", Folder::"b"]`))
  })

  test("an equality between entity types that differ is accepted", () => {
    expectValid(when(VIEW, `resource == principal`))
  })

  test("tags read under hasTag", () => {
    expectValid(
      when(`principal, action == Action::"tag", resource`, `resource.hasTag("x") && resource.getTag("x") == "y"`),
    )
  })

  test("enumerated entities", () => {
    expectValid(when(`principal, action == Action::"list", resource`, `resource.color == Color::"red"`))
  })

  test("templates", () => {
    expectValid(
      policy(
        `permit (principal == ?principal, action == Action::"view", resource in ?resource) when { resource.public };`,
      ),
    )
    expectValid(policy(`permit (principal is User in ?principal, action, resource == ?resource);`))
  })

  test("namespaces, common types and a schema over several files", () => {
    const schemas = [
      parseSchema(
        `namespace App {
  type Info = { title: String };
  entity User;
  entity Doc { owner: User, info: Info };
  action view appliesTo { principal: User, resource: Doc };
}`,
        "server/policies/app.cedarschema",
      ),
      parseSchema(
        `namespace App { action edit in [view] appliesTo { principal: User, resource: Doc }; }`,
        "b.cedarschema",
      ),
      parseSchema(`namespace App { external entity User; }`, "c.cedarschema"),
    ]
    const policies = parsePolicies(
      `permit (principal is App::User, action in App::Action::"view", resource)
when { resource.owner == principal && resource.info.title like "a*" };`,
      FILE,
    )
    expect(validate(schemas, policies)).toEqual([])
    expect([...resolveSchema(schemas).schema.actions.get('App::Action::"edit"')!.ancestors]).toEqual([
      'App::Action::"view"',
    ])
  })
})

describe("validate: policy errors", () => {
  test("the error message lists the errors found", () => {
    const source = `@id("doc-owner")
permit (principal is User, action in [Action::"view", Action::"update"], resource is Document)
when { resource.ownr == principal };`
    const [error] = validate([parseSchema(SCHEMA, SCHEMA_FILE)], parsePolicies(source, FILE))
    expect(error).toBeInstanceOf(CedarValidationError)
    expect(error).toMatchObject({ file: FILE, line: 3, column: 8, policy: "doc-owner" })
    expect(error!.message).toBe(
      `${FILE}:3:8: policy "doc-owner": Document has no attribute "ownr" (it has: owner, title, public, locked, editors)`,
    )
  })

  test("an unknown attribute of a record and of an action", () => {
    const source = when(VIEW, `context.port == 1`)
    expectError(source, "context.port", `context has no attribute "port" (it has: ip, at)`)
    expectError(when(VIEW, `action.name == "x"`), "action.name", `Action has no attribute "name" (it has none)`)
  })

  test("an unknown entity type", () => {
    const scope = policy(`permit (principal is Usr, action, resource);`)
    expectError(scope, "principal", `unknown entity type "Usr"`)
    const literal = when(VIEW, `principal in Group::"x"`)
    expectError(literal, "Group", `unknown entity type "Group"`)
    const is = when(VIEW, `resource is Doc`)
    expectError(is, "resource is", `unknown entity type "Doc"`)
  })

  test("an unknown action", () => {
    const source = policy(`permit (principal, action == Action::"veiw", resource);`)
    expectError(source, `Action::"veiw"`, `unknown action Action::"veiw"`)
    const condition = when(VIEW, `action in Action::"edit"`)
    expectError(condition, `Action::"edit"`, `unknown action Action::"edit"`)
  })

  test("an enumerated entity outside its choices", () => {
    const source = when(`principal, action == Action::"list", resource`, `resource.color == Color::"blue"`)
    expectError(source, `Color::"blue"`, `Color::"blue" is not a Color; its choices are "red", "green"`)
  })

  test("an optional attribute read without has", () => {
    const source = when(VIEW, `principal.nickname == "x"`)
    expectError(
      source,
      "principal.nickname",
      `User's attribute "nickname" is optional; test principal has nickname first`,
    )
    const record = when(VIEW, `principal has address && principal.address.zip == "1"`)
    expectError(
      record,
      "principal.address.zip",
      `principal.address's attribute "zip" is optional; test principal.address has zip first`,
    )
  })

  test("a has guard that does not reach the read", () => {
    const or = when(VIEW, `principal has nickname || principal.nickname == "a"`)
    expectError(or, "principal.nickname", `User's attribute "nickname" is optional; test principal has nickname first`)
    const branch = when(VIEW, `if principal has nickname then true else principal.nickname == "a"`)
    expectError(
      branch,
      "principal.nickname",
      `User's attribute "nickname" is optional; test principal has nickname first`,
    )
  })

  test("operators on the wrong types", () => {
    expectError(when(VIEW, `principal.age + "1" > 0`), `"1"`, `"+" takes Long operands, found String`)
    expectError(
      when(VIEW, `"a" < 1`),
      `"a"`,
      `"<" takes two Long, two datetime or two duration operands, found String and Long`,
    )
    expectError(when(VIEW, `!principal.age`), "principal.age", `"!" takes a Bool, found Long`)
    expectError(when(VIEW, `1 && true`), "1 &&", `"&&" takes Bool operands, found Long`)
    expectError(when(VIEW, `principal.age == "x"`), "principal.age", `"==" cannot compare Long with String`)
    expectError(when(VIEW, `principal.age like "1*"`), "principal.age", `"like" applies to a String, found Long`)
    expectError(
      when(VIEW, `principal.age has x`),
      "principal.age",
      `"has" applies to an entity or a record, found Long`,
    )
    expectError(when(VIEW, `principal.name.isEmpty()`), "principal.name", `isEmpty applies to a Set, found String`)
    expectError(when(VIEW, `principal.tags.contains(1)`), "1)", `contains looks for a String in this set, found Long`)
    expectError(
      when(VIEW, `decimal("1.0") < decimal("2.0")`),
      `decimal("1.0")`,
      `"<" takes two Long, two datetime or two duration operands, found decimal and decimal`,
    )
    expectError(
      when(VIEW, `principal.age.isLoopback()`),
      "principal.age",
      `isLoopback is a method of ipaddr, found Long`,
    )
    expectError(when(VIEW, `1 in Role::"a"`), "1 in", `"in" takes an entity on the left, found Long`)
  })

  test("a condition that is not Bool and an if whose branches differ", () => {
    expectError(when(VIEW, `principal.age`), "principal.age", `the "when" clause must be Bool, found Long`)
    expectError(
      when(VIEW, `if resource.public then 1 else "a"`),
      "if",
      `the branches of "if" have different types: Long and String`,
    )
  })

  test("extension constructors take a valid string literal", () => {
    expectError(
      when(VIEW, `decimal(principal.name).lessThan(decimal("1.0"))`),
      "principal.name",
      `decimal takes a string literal in strict validation`,
    )
    expectError(
      when(VIEW, `context.ip == ip("300.1.1.1")`),
      `"300.1.1.1"`,
      `"300.1.1.1" is not a valid IP address or range`,
    )
    expectError(
      when(VIEW, `context.ip == ip("::ffff:1.2.3.4")`),
      `"::ffff:1.2.3.4"`,
      `"::ffff:1.2.3.4" is not a valid IP address or range`,
    )
    expectError(
      when(VIEW, `context has at && context.at < datetime("2026-02-30")`),
      `"2026-02-30"`,
      `"2026-02-30" is not a valid datetime`,
    )
    expectError(when(VIEW, `duration("1x") < duration("1h")`), `"1x"`, `"1x" is not a valid duration`)
    expectError(
      when(VIEW, `decimal("1.23456").lessThan(decimal("1.0"))`),
      `"1.23456"`,
      `"1.23456" is not a valid decimal`,
    )
  })

  test("a wrong number of arguments to an extension function or method", () => {
    expectError(when(VIEW, `ip("10.0.0.1", "10.0.0.2").isIpv4()`), `ip("10`, "ip takes 1 argument, found 2")
    expectError(
      when(VIEW, `context.ip.isInRange()`),
      "context.ip.isInRange",
      "isInRange takes at least 1 argument, found 0",
    )
    expectError(
      when(VIEW, `context.ip.isInRange(ip("10.0.0.0/8"), "::1")`),
      `"::1"`,
      "isInRange takes ipaddr arguments, found String",
    )
    expectError(when(VIEW, `context.ip.isIpv4(1)`), "context.ip.isIpv4", "isIpv4 takes 0 arguments, found 1")
  })

  test("in between types the schema's parents cannot relate is false, not an error, as in Cedar", () => {
    expectValid(when(VIEW, `resource in Role::"admin"`))
    expectValid(when(VIEW, `resource is Document in Role::"admin"`))
    expectValid(when(VIEW, `!(action in principal)`))
  })

  test("a scope that matches no appliesTo is not an error, as in Cedar (it only warns)", () => {
    expectValid(policy(`permit (principal, action == Action::"list", resource is Document);`))
    expectValid(policy(`permit (principal is Robot, action in Action::"manage", resource) when { principal.x };`))
  })

  test("an empty action list is an error when the principal matches a request, as in Cedar", () => {
    const empty = "the empty set [] has no element type, which strict validation refuses"
    expectError(policy(`permit (principal, action in [], resource);`), "action in []", empty)
    expectError(policy(`permit (principal is User, action in [], resource is Role);`), "action in []", empty)
    expectValid(policy(`permit (principal is Role, action in [], resource);`))
  })

  test("an action list over two namespaces mixes types, as in Cedar", () => {
    const schema = `entity U;
namespace A { action x appliesTo { principal: U, resource: U }; }
namespace B { action y appliesTo { principal: U, resource: U }; }`
    const source = policy(`permit (principal, action in [A::Action::"x", B::Action::"y"], resource);`)
    expect(messages(source, schema)).toEqual([
      `${FILE}:${position(source, "action in")}: policy "p": the set mixes element types: A::Action and B::Action`,
    ])
  })

  test("a clause that is always false hides the clauses after it, as in Cedar", () => {
    expectValid(policy(`permit (${VIEW}) when { false } when { principal.age };`))
    expectValid(policy(`permit (${VIEW}) unless { true } when { principal.age };`))
    const before = policy(`permit (${VIEW}) when { principal.age } when { false };`)
    expectError(before, "principal.age", `the "when" clause must be Bool, found Long`)
  })

  test("has in a when clause guards the clauses after it, has in an unless clause does not", () => {
    expectValid(policy(`permit (${VIEW}) when { principal has nickname } when { principal.nickname == "x" };`))
    const unless = policy(`permit (${VIEW}) unless { principal has nickname } when { principal.nickname == "x" };`)
    expectError(
      unless,
      "principal.nickname",
      `User's attribute "nickname" is optional; test principal has nickname first`,
    )
  })

  test("the equality of two literals is decided, as in Cedar", () => {
    expectValid(when(VIEW, `if "a" == "b" then principal.age else true`))
    expectValid(when(VIEW, `if User::"a" == User::"a" then true else principal.age`))
    expectValid(when(VIEW, `1 != "a" || principal.age`))
  })

  test("an action is never in an entity that is not an action, as in Cedar", () => {
    expectValid(when(VIEW, `if action in resource then context.port else true`))
    expectValid(when(VIEW, `if action in User::"a" then context.port else true`))
  })

  test("has on an entity's required attribute may be false, on a record's it is true, as in Cedar", () => {
    const entity = when(VIEW, `principal has name || principal.age`)
    expectError(entity, "principal.age", `"||" takes Bool operands, found Long`)
    expectValid(when(VIEW, `context has ip || principal.age`))
  })

  test("entity literals are checked in branches the typechecker skips, as in Cedar", () => {
    const source = when(VIEW, `true || principal in Ghost::"x"`)
    expectError(source, `Ghost::"x"`, `unknown entity type "Ghost"`)
    const unreachable = policy(
      `permit (principal, action == Action::"list", resource is Document) when { resource in Color::"blue" };`,
    )
    expectError(unreachable, `Color::"blue"`, `Color::"blue" is not a Color; its choices are "red", "green"`)
  })

  test("mixed-type and empty sets", () => {
    expectError(when(VIEW, `[1, "a"].contains(1)`), "[1", `the set mixes element types: Long and String`)
    expectError(
      when(VIEW, `principal.tags.containsAny([])`),
      "[]",
      `the empty set [] has no element type, which strict validation refuses`,
    )
  })

  test("tags", () => {
    expectError(
      when(`principal, action == Action::"tag", resource`, `resource.getTag("x") == "y"`),
      `resource.getTag`,
      `getTag reads a tag that may be missing; test resource.hasTag(…) with the same key first`,
    )
    expectError(when(VIEW, `principal.getTag("x") == "y"`), "principal.getTag", `User has no tags`)
  })

  test("a template's conditions are checked for each type its slots can take", () => {
    const source = policy(
      `permit (principal in ?principal, action == Action::"list", resource in ?resource) when { resource.locked };`,
    )
    expectError(source, "resource.locked", `Folder has no attribute "locked" (it has: owner, color)`)
  })

  test("a policy without @id is named by its file and line, and one error is reported once", () => {
    const source = `permit (principal, action in [Action::"view", Action::"update"], resource)\nwhen { resource.ownr };`
    expect(messages(source)).toEqual([
      `${FILE}:2:8: policy "${FILE}:1": Document has no attribute "ownr" (it has: owner, title, public, locked, editors)`,
    ])
  })
})

describe("validate: schema errors", () => {
  const schemaErrors = (...files: [string, string][]) =>
    resolveSchema(files.map(([file, source]) => parseSchema(source, file))).errors.map((error) => error.message)

  test("a declaration made twice", () => {
    expect(
      schemaErrors(
        [
          SCHEMA_FILE,
          `entity Role;\nentity User in [Role];\nentity Folder;\nentity Document in [Folder] { owner: User };`,
        ],
        ["server/policies/b.cedarschema", `// more\nentity Document;`],
      ),
    ).toEqual([
      `server/policies/b.cedarschema:2:1: entity type "Document" is declared twice (also server/policies/schema.cedarschema:4:1)`,
    ])
    expect(
      schemaErrors([SCHEMA_FILE, `entity U;\naction view;\naction view appliesTo { principal: U, resource: U };`]),
    ).toEqual([`${SCHEMA_FILE}:3:1: action Action::"view" is declared twice (also ${SCHEMA_FILE}:2:1)`])
    expect(schemaErrors([SCHEMA_FILE, `namespace A { type T = Long; }\nnamespace A { type T = String; }`])).toEqual([
      `${SCHEMA_FILE}:2:15: common type "A::T" is declared twice (also ${SCHEMA_FILE}:1:15)`,
    ])
  })

  test("an external declaration beside its full one is not a duplicate", () => {
    expect(schemaErrors([SCHEMA_FILE, `entity User;`], ["b.cedarschema", `external entity User;`])).toEqual([])
  })

  test("an unknown type in in, appliesTo or an attribute", () => {
    expect(schemaErrors([SCHEMA_FILE, `entity User in [Grup];`])).toEqual([
      `${SCHEMA_FILE}:1:17: unknown entity type "Grup" in the parents of "User"`,
    ])
    expect(
      schemaErrors([SCHEMA_FILE, `entity User;\naction view appliesTo { principal: [User], resource: [Doc] };`]),
    ).toEqual([`${SCHEMA_FILE}:2:55: unknown entity type "Doc" in the appliesTo of Action::"view"`])
    expect(schemaErrors([SCHEMA_FILE, `entity User { age: Lng };`])).toEqual([
      `${SCHEMA_FILE}:1:20: unknown type "Lng"`,
    ])
    expect(schemaErrors([SCHEMA_FILE, `action view in [read];`])).toEqual([
      `${SCHEMA_FILE}:1:17: unknown action Action::"read" in the parents of Action::"view"`,
    ])
  })

  test("a cycle in action groups", () => {
    expect(schemaErrors([SCHEMA_FILE, `action a in [b];\naction b in [a];`])).toEqual([
      `${SCHEMA_FILE}:1:1: the action groups form a cycle: Action::"a" in Action::"b" in Action::"a"`,
    ])
    expect(schemaErrors([SCHEMA_FILE, `action a in a;`])).toEqual([
      `${SCHEMA_FILE}:1:1: the action groups form a cycle: Action::"a" in Action::"a"`,
    ])
  })

  test("a common type that refers to itself and a context that is not a record", () => {
    expect(schemaErrors([SCHEMA_FILE, `type A = Set<A>;`])).toEqual([
      `${SCHEMA_FILE}:1:1: common type "A" refers to itself`,
    ])
    expect(
      schemaErrors([SCHEMA_FILE, `entity U;\naction v appliesTo { principal: U, resource: U, context: Long };`]),
    ).toEqual([`${SCHEMA_FILE}:2:58: the context of Action::"v" must be a record type, found Long`])
  })

  test("validate stops at schema errors", () => {
    const errors = validate(
      [parseSchema(`entity User in [Grup];`, SCHEMA_FILE)],
      parsePolicies(`permit (principal is Nope, action, resource);`, FILE),
    )
    expect(errors.map((error) => error.reason)).toEqual([`unknown entity type "Grup" in the parents of "User"`])
  })
})
