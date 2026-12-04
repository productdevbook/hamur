import { expect } from "bun:test"
import type { GraphQLSchema } from "../../../../packages/hamur/src/server/graphql/schema.ts"

export interface ValidCase {
  section: string
  name: string
  files: Record<string, string>
  check?: (schema: GraphQLSchema) => void
}

export interface ExpectedError {
  rule: string
  file?: string
  line: number
  column: number
  message: string
}

export interface InvalidCase {
  section: string
  name: string
  files: Record<string, string>
  errors: ExpectedError[]
}

const lines = (...parts: string[]) => parts.join("\n")
const QUERY = "type Query { ok: Boolean }"

export const validSchemas: ValidCase[] = [
  {
    section: "3.3",
    name: "a schema definition names the root operation types",
    files: {
      "a.graphql": lines(
        "schema { query: MyQueryRootType mutation: MyMutationRootType }",
        "type MyQueryRootType { someField: String }",
        "type MyMutationRootType { setSomeField(to: String): String }",
      ),
    },
    check(schema) {
      expect(schema.roots.query.name).toBe("MyQueryRootType")
      expect(schema.roots.mutation?.name).toBe("MyMutationRootType")
    },
  },
  {
    section: "3.3.1",
    name: "without a schema definition the roots are Query and Mutation",
    files: { "a.graphql": lines("type Query { a: Int }", "type Mutation { b: Int }") },
    check(schema) {
      expect(schema.roots.query.name).toBe("Query")
      expect(schema.roots.mutation?.name).toBe("Mutation")
    },
  },
  {
    section: "3.3.1",
    name: "without a schema definition a Subscription type is the subscription root",
    files: { "a.graphql": lines("type Query { a: Int }", "type Subscription { s: Int }") },
    check(schema) {
      expect(schema.roots.subscription?.name).toBe("Subscription")
    },
  },
  {
    section: "3.3",
    name: "a schema definition names the subscription root operation type",
    files: { "a.graphql": lines("schema { query: Q subscription: S }", "type Q { a: Int }", "type S { s: Int }") },
    check(schema) {
      expect(schema.roots.subscription?.name).toBe("S")
    },
  },
  {
    section: "3.3.1",
    name: "a schema definition removes the default root names",
    files: { "a.graphql": lines("schema { query: Root }", "type Root { a: Int }", "type Mutation { b: Int }") },
    check(schema) {
      expect(schema.roots.mutation).toBeUndefined()
      expect(schema.getType("Mutation")?.kind).toBe("object")
    },
  },
  {
    section: "3.3.2",
    name: "a schema extension adds an operation type",
    files: {
      "a.graphql": lines("schema { query: Query }", "type Query { a: Int }"),
      "b.graphql": lines("extend schema { mutation: Mutation }", "type Mutation { b: Int }"),
    },
    check(schema) {
      expect(schema.roots.mutation?.name).toBe("Mutation")
    },
  },
  {
    section: "3.2",
    name: "descriptions on every kind of definition",
    files: {
      "a.graphql": lines(
        '"""The root."""',
        "type Query {",
        '  "A field." a("An argument." x: Int = 1): Int',
        "}",
        '"A scalar." scalar S',
        '"An enum." enum E { "A value." A }',
        '"An input." input I { "A field." a: Int }',
        '"A union." union U = Query',
        '"An interface." interface N { a: Int }',
        '"A directive." directive @d("An argument." a: Int) on FIELD_DEFINITION',
      ),
    },
    check(schema) {
      const query = schema.getType("Query")
      expect(query?.description).toBe("The root.")
      expect(query?.kind === "object" && query.fields.get("a")?.description).toBe("A field.")
      expect(schema.directives.get("d")?.description).toBe("A directive.")
    },
  },
  {
    section: "3.4.3",
    name: "type extensions merge across files in path order, whatever file defines the type",
    files: {
      "a.graphql": lines("extend type Story { isHiddenLocally: Boolean }", 'extend type Story @tag(name: "x")'),
      "b.graphql": lines("type Story { title: String }", "directive @tag(name: String) on OBJECT", QUERY),
      "c.graphql": "extend type Story { author: String }",
    },
    check(schema) {
      const story = schema.getType("Story")
      expect(story?.kind === "object" && [...story.fields.keys()]).toEqual(["title", "isHiddenLocally", "author"])
    },
  },
  {
    section: "3.5",
    name: "custom scalars with @specifiedBy",
    files: {
      "a.graphql": lines('scalar UUID @specifiedBy(url: "https://tools.ietf.org/html/rfc4122")', "scalar Plain", QUERY),
    },
    check(schema) {
      const uuid = schema.getType("UUID")
      expect(uuid?.kind === "scalar" && uuid.specifiedByURL).toBe("https://tools.ietf.org/html/rfc4122")
    },
  },
  {
    section: "3.5.6",
    name: "a scalar extension applies directives",
    files: { "a.graphql": lines("directive @tag on SCALAR", "scalar UUID", "extend scalar UUID @tag", QUERY) },
  },
  {
    section: "3.6",
    name: "an object with scalar, list, non-null and object fields",
    files: {
      "a.graphql": lines(
        "type Person {",
        "  name: String",
        "  age: Int",
        "  picture: Url",
        "  relatives: [Person!]!",
        "  parent: Person",
        "}",
        "scalar Url",
        "type Query { me: Person }",
      ),
    },
    check(schema) {
      const person = schema.getType("Person")
      expect(person?.kind === "object" && person.fields.get("relatives")?.type).toEqual({
        kind: "nonNull",
        of: { kind: "list", of: { kind: "nonNull", of: { kind: "named", name: "Person" } } },
      })
    },
  },
  {
    section: "3.6.1",
    name: "field arguments with default values",
    files: {
      "a.graphql": lines(
        "type Query {",
        '  picture(size: Int = 50, tags: [String!] = ["a"], filter: Filter = {kind: ONE}): String',
        "}",
        "input Filter { kind: Kind! = ONE count: Int = 3 }",
        "enum Kind { ONE TWO }",
      ),
    },
    check(schema) {
      const query = schema.roots.query
      const args = query.fields.get("picture")!.args
      expect(args.get("size")?.defaultValue).toBe(50)
      expect(args.get("tags")?.defaultValue).toEqual(["a"])
      expect(args.get("filter")?.defaultValue).toEqual({ kind: "ONE", count: 3 })
    },
  },
  {
    section: "3.6.2",
    name: "field and argument deprecation",
    files: {
      "a.graphql": lines(
        "type Query {",
        '  oldField: String @deprecated(reason: "Use newField.")',
        "  other: String @deprecated",
        "  withArgs(old: Int @deprecated, kept: Int): String",
        "}",
      ),
    },
    check(schema) {
      const fields = schema.roots.query.fields
      expect(fields.get("oldField")?.deprecationReason).toBe("Use newField.")
      expect(fields.get("other")?.deprecationReason).toBe("No longer supported")
      expect(fields.get("withArgs")?.args.get("old")?.deprecationReason).toBe("No longer supported")
      expect(fields.get("withArgs")?.args.get("kept")?.deprecationReason).toBeUndefined()
    },
  },
  {
    section: "3.7",
    name: "an interface and the types that implement it",
    files: {
      "a.graphql": lines(
        "interface NamedEntity { name: String }",
        "type Person implements NamedEntity { name: String age: Int }",
        "type Business implements NamedEntity { name: String employeeCount: Int }",
        "type Query { entities: [NamedEntity!]! }",
      ),
    },
    check(schema) {
      const named = schema.getType("NamedEntity")
      expect(named?.kind === "interface" && schema.possibleTypes(named).map((type) => type.name)).toEqual([
        "Person",
        "Business",
      ])
    },
  },
  {
    section: "3.7",
    name: "interfaces implementing interfaces, with the transitive ones declared",
    files: {
      "a.graphql": lines(
        "interface Node { id: ID! }",
        "interface Resource implements Node { id: ID! url: String }",
        "interface Image implements Resource & Node { id: ID! url: String thumbnail: String }",
        "type Picture implements Image & Resource & Node { id: ID! url: String thumbnail: String width: Int }",
        "type Query { node: Node }",
      ),
    },
  },
  {
    section: "3.7",
    name: "an implementing field may narrow its type and add optional arguments",
    files: {
      "a.graphql": lines(
        "interface Pet { friends: [Pet] owner(id: ID): Person }",
        "type Person { name: String }",
        "union Animal = Dog | Cat",
        "interface Source { animal: Animal best: Pet! }",
        "type Dog implements Pet { friends: [Dog!]! owner(id: ID, extra: Int): Person! }",
        "type Cat implements Pet { friends: [Pet] owner(id: ID): Person }",
        "type Zoo implements Source { animal: Dog best: Dog! }",
        "type Query { ok: Boolean }",
      ),
    },
  },
  {
    section: "3.7.1",
    name: "an interface extension",
    files: { "a.graphql": lines("interface Node { id: ID }", "extend interface Node { name: String }", QUERY) },
  },
  {
    section: "3.8",
    name: "unions and union extensions",
    files: {
      "a.graphql": lines(
        "union SearchResult = Photo | Person",
        "type Person { name: String age: Int }",
        "type Photo { height: Int width: Int }",
        "extend union SearchResult = Query",
        "type Query { firstSearchResult: SearchResult }",
      ),
    },
    check(schema) {
      const result = schema.getType("SearchResult")
      expect(result?.kind === "union" && result.types).toEqual(["Photo", "Person", "Query"])
    },
  },
  {
    section: "3.9",
    name: "enums, deprecated values and enum extensions",
    files: {
      "a.graphql": lines(
        "enum Direction { NORTH EAST SOUTH WEST }",
        'extend enum Direction { UP DOWN @deprecated(reason: "No.") }',
        "type Query { direction: Direction }",
      ),
    },
    check(schema) {
      const direction = schema.getType("Direction")
      expect(direction?.kind === "enum" && [...direction.values.keys()]).toEqual([
        "NORTH",
        "EAST",
        "SOUTH",
        "WEST",
        "UP",
        "DOWN",
      ])
      expect(direction?.kind === "enum" && direction.values.get("DOWN")?.deprecationReason).toBe("No.")
    },
  },
  {
    section: "3.10",
    name: "input objects, including a circular reference through a nullable field",
    files: {
      "a.graphql": lines(
        "input Point2D { x: Float y: Float }",
        "input Tree { value: Int children: [Tree!]! parent: Tree }",
        "type Query { distance(a: Point2D, t: Tree): Float }",
      ),
    },
  },
  {
    section: "3.10.1",
    name: "a OneOf input object",
    files: {
      "a.graphql": lines(
        "input UserUniqueCondition @oneOf { id: ID email: String username: String registrationNumber: Int }",
        "type Query { user(by: UserUniqueCondition!): String }",
      ),
    },
    check(schema) {
      const condition = schema.getType("UserUniqueCondition")
      expect(condition?.kind === "input" && condition.isOneOf).toBe(true)
    },
  },
  {
    section: "3.10.2",
    name: "an input object extension",
    files: { "a.graphql": lines("input P { x: Int }", "extend input P { y: Int }", "type Query { p(p: P): Int }") },
  },
  {
    section: "3.12.1",
    name: "every combination of list and non-null",
    files: {
      "a.graphql": lines(
        "type Query {",
        "  a: [Int]",
        "  b: [Int!]",
        "  c: [Int]!",
        "  d: [Int!]!",
        "  e: [[Int!]!]!",
        "}",
      ),
    },
  },
  {
    section: "3.13",
    name: "directive definitions with arguments, locations and repeatable",
    files: {
      "a.graphql": lines(
        "directive @example on FIELD_DEFINITION | ARGUMENT_DEFINITION",
        'directive @tag(name: String! = "x", weight: Int) repeatable on OBJECT | FIELD_DEFINITION | ENUM_VALUE | UNION | INTERFACE | SCALAR | INPUT_OBJECT | INPUT_FIELD_DEFINITION | ENUM | SCHEMA',
        "directive @query on QUERY | MUTATION | SUBSCRIPTION | FIELD | FRAGMENT_DEFINITION | FRAGMENT_SPREAD | INLINE_FRAGMENT | VARIABLE_DEFINITION",
        'type Query @tag(name: "a") @tag(weight: 2) {',
        "  field(arg: Int @example): Int @example @tag",
        "}",
      ),
    },
    check(schema) {
      const field = schema.roots.query.fields.get("field")!
      expect(field.directives).toEqual([
        { name: "example", args: {} },
        { name: "tag", args: { name: "x" } },
      ])
    },
  },
  {
    section: "3.13.5",
    name: "applied directive arguments are coerced to their types",
    files: {
      "a.graphql": lines(
        "enum Level { LOW HIGH }",
        "input Opts { n: Int = 2 }",
        "directive @cfg(level: Level!, opts: Opts, list: [Int!]) on FIELD_DEFINITION",
        "type Query { f: Int @cfg(level: HIGH, opts: {}, list: 7) }",
      ),
    },
    check(schema) {
      expect(schema.roots.query.fields.get("f")?.directives).toEqual([
        { name: "cfg", args: { level: "HIGH", opts: { n: 2 }, list: [7] } },
      ])
    },
  },
  {
    section: "3.13",
    name: "Hamur: a directive definition carries directives and DIRECTIVE_DEFINITION is a location",
    files: {
      "a.graphql": lines(
        QUERY,
        'directive @tag(x: Int) @deprecated(reason: "no") on DIRECTIVE_DEFINITION',
        "directive @marked @tag(x: 1) on FIELD_DEFINITION | DIRECTIVE_DEFINITION",
      ),
    },
    check(schema) {
      expect(schema.directives.get("tag")?.deprecationReason).toBe("no")
      expect(schema.directives.get("tag")?.locations).toEqual(["DIRECTIVE_DEFINITION"])
      expect(schema.directives.get("marked")?.deprecationReason).toBeUndefined()
      expect(schema.directives.get("deprecated")?.locations).toContain("DIRECTIVE_DEFINITION")
    },
  },
  {
    section: "3.13.6",
    name: "Hamur: extend directive adds directives across files in path order",
    files: {
      "a.graphql": lines(
        QUERY,
        "directive @tag on FIELD_DEFINITION",
        "directive @note repeatable on DIRECTIVE_DEFINITION",
      ),
      "b.graphql": lines("extend directive @tag @note @note", 'extend directive @tag @deprecated(reason: "later")'),
    },
    check(schema) {
      expect(schema.directives.get("tag")?.deprecationReason).toBe("later")
    },
  },
  {
    section: "3.13.6",
    name: "Hamur: extend directive @tag @deprecated without a reason uses the default reason",
    files: { "a.graphql": lines(QUERY, "directive @tag on FIELD_DEFINITION", "extend directive @tag @deprecated") },
    check(schema) {
      expect(schema.directives.get("tag")?.deprecationReason).toBe("No longer supported")
    },
  },
  {
    section: "3.10",
    name: "Hamur: a OneOf input object with a field that can be given a finite value",
    files: {
      "a.graphql": lines(
        "input Scalar @oneOf { second: Second other: Int }",
        "input List @oneOf { second: Second list: [Second!] }",
        "input Nullable @oneOf { second: Second nullable: Fine }",
        "input Second { first: Scalar! }",
        "input Fine { fine: Fine }",
        QUERY,
      ),
    },
  },
]

const err = (rule: string, line: number, column: number, message: string, file = "a.graphql"): ExpectedError => ({
  rule,
  file,
  line,
  column,
  message,
})

export const invalidSchemas: InvalidCase[] = [
  {
    section: "3.1",
    name: "a schema document must not contain executable definitions",
    files: { "a.graphql": lines("type Query { a: Int }", "query Q { a }", "fragment F on Query { a }") },
    errors: [err("3.1", 2, 1, "Unexpected operation definition"), err("3.1", 3, 1, "Unexpected fragment definition")],
  },
  {
    section: "3.3.1",
    name: "a query root type must be provided",
    files: { "a.graphql": "type Mutation { a: Int }" },
    errors: [err("3.3.1", 1, 1, "Query root type must be provided.")],
  },
  {
    section: "3.3",
    name: "only one schema definition",
    files: { "a.graphql": lines("schema { query: Q }", "schema { query: Q }", "type Q { a: Int }") },
    errors: [err("3.3", 2, 1, "Must provide only one schema definition.")],
  },
  {
    section: "3.3.1",
    name: "the query root type must be an Object type",
    files: { "a.graphql": lines("schema { query: Q }", "interface Q { a: Int }") },
    errors: [err("3.3.1", 1, 10, "The query root type must be an Object type")],
  },
  {
    section: "3.3.1",
    name: "the root type must exist",
    files: { "a.graphql": "schema { query: Nope }" },
    errors: [err("3.3.1", 1, 10, 'Unknown type "Nope".')],
  },
  {
    section: "3.3.1",
    name: "the root operation types must all be different types",
    files: { "a.graphql": lines("schema { query: Q mutation: Q }", "type Q { a: Int }") },
    errors: [err("3.3.1", 1, 19, "must be different types")],
  },
  {
    section: "3.3.1",
    name: "an operation type is defined once",
    files: { "a.graphql": lines("schema { query: Q query: Q }", "type Q { a: Int }") },
    errors: [err("3.3.1", 1, 19, "Must provide only one query type in schema.")],
  },
  {
    section: "3.3.2",
    name: "a schema extension cannot define an operation type again",
    files: {
      "a.graphql": lines("schema { query: Q }", "type Q { a: Int }"),
      "b.graphql": "extend schema { query: Q }",
    },
    errors: [err("3.3.1", 1, 17, "Must provide only one query type in schema.", "b.graphql")],
  },
  {
    section: "3.4",
    name: "type names are unique across files",
    files: {
      "a.graphql": lines("type Query { a: Int }", "type A { a: Int }"),
      "b.graphql": "type A { b: Int }",
    },
    errors: [
      err("3.4", 1, 6, 'There can be only one type named "A"; it is already defined at a.graphql:2:6.', "b.graphql"),
    ],
  },
  {
    section: "3.4",
    name: "type names must not begin with __",
    files: { "a.graphql": lines("type Query { a: Int }", "type __A { a: Int }") },
    errors: [err("3.4", 2, 6, 'must not begin with "__"')],
  },
  {
    section: "3.5",
    name: "a built-in scalar cannot be redefined",
    files: { "a.graphql": lines("type Query { a: Int }", "scalar Int") },
    errors: [err("3.5", 2, 8, 'Type "Int" is built in')],
  },
  {
    section: "3.4",
    name: "a field type must exist",
    files: { "a.graphql": "type Query { a: Foo }" },
    errors: [err("3.4", 1, 17, 'Unknown type "Foo".')],
  },
  {
    section: "3.4.2",
    name: "a field type must be an output type",
    files: { "a.graphql": lines("input I { a: Int }", "type Query { a: I }") },
    errors: [err("3.4.2", 2, 17, 'The type of "Query.a" must be an Output Type but got: I.')],
  },
  {
    section: "3.4.2",
    name: "an argument type must be an input type",
    files: { "a.graphql": lines("type O { a: Int }", "type Query { a(x: [O!]): Int }") },
    errors: [err("3.4.2", 2, 20, 'The type of "Query.a(x:)" must be an Input Type but got: [O!].')],
  },
  {
    section: "3.4.2",
    name: "an input field type must be an input type",
    files: { "a.graphql": lines("type O { a: Int }", "input I { o: O }", QUERY) },
    errors: [err("3.4.2", 2, 14, 'The type of "I.o" must be an Input Type but got: O.')],
  },
  {
    section: "3.4.3",
    name: "an extension needs a defined type",
    files: { "a.graphql": lines("type Query { a: Int }", "extend type Nope { b: Int }") },
    errors: [err("3.4.3", 2, 13, 'Cannot extend type "Nope" because it is not defined.')],
  },
  {
    section: "3.4.3",
    name: "an extension must match the kind of the type",
    files: {
      "a.graphql": lines("type Query { a: Int }", "interface I { a: Int }"),
      "b.graphql": "extend type I { b: Int }",
    },
    errors: [err("3.4.3", 1, 13, 'Cannot extend type "I" because it is not an object type.', "b.graphql")],
  },
  {
    section: "3.4.3",
    name: "a built-in scalar cannot be extended",
    files: { "a.graphql": lines(QUERY, "extend scalar Int @deprecated") },
    errors: [err("3.4.3", 2, 15, 'Cannot extend type "Int" because it is built in.')],
  },
  {
    section: "3.6",
    name: "an object defines at least one field",
    files: { "a.graphql": lines("type Query { a: Int }", "type Empty") },
    errors: [err("3.6", 2, 6, 'Object type "Empty" must define one or more fields.')],
  },
  {
    section: "3.6",
    name: "field names are unique, also across extensions",
    files: {
      "a.graphql": "type Query { a: Int a: Int }",
      "b.graphql": "extend type Query { a: String }",
    },
    errors: [
      err("3.6", 1, 21, 'Field "Query.a" can only be defined once.'),
      err("3.6", 1, 21, 'Field "Query.a" can only be defined once.', "b.graphql"),
    ],
  },
  {
    section: "3.6",
    name: "field names must not begin with __",
    files: { "a.graphql": "type Query { __a: Int }" },
    errors: [err("3.6", 1, 14, 'Name "Query.__a" must not begin with "__"')],
  },
  {
    section: "3.6.1",
    name: "argument names are unique and do not begin with __",
    files: { "a.graphql": "type Query { a(x: Int, x: Int, __y: Int): Int }" },
    errors: [
      err("3.6.1", 1, 24, 'Argument "Query.a(x:)" can only be defined once.'),
      err("3.6.1", 1, 32, 'Name "Query.a(__y:)" must not begin with "__"'),
    ],
  },
  {
    section: "3.6.1",
    name: "a default value must be valid for the argument type",
    files: {
      "a.graphql": lines(
        "enum E { A }",
        "input I { n: Int! }",
        'type Query { a(x: Int = "s", y: E = B, z: I = {}, w: Int! = null, v: [Int] = [1, 2.5]): Int }',
      ),
    },
    errors: [
      err("3.6.1", 3, 25, "Int cannot represent non-integer value"),
      err("3.6.1", 3, 37, 'does not exist in "E" enum'),
      err("3.6.1", 3, 47, 'Field "I.n" of required type "Int!" was not provided.'),
      err("3.6.1", 3, 61, "not to be null"),
      err("3.6.1", 3, 78, "Int cannot represent non-integer value"),
    ],
  },
  {
    section: "3.6.2",
    name: "a required argument cannot be deprecated",
    files: { "a.graphql": "type Query { a(x: Int! @deprecated, y: Int! = 1 @deprecated, z: Int @deprecated): Int }" },
    errors: [err("3.6.1", 1, 16, 'Required argument "Query.a(x:)" cannot be deprecated.')],
  },
  {
    section: "3.7",
    name: "an interface defines at least one field",
    files: { "a.graphql": lines(QUERY, "interface Empty") },
    errors: [err("3.7", 2, 11, 'Interface type "Empty" must define one or more fields.')],
  },
  {
    section: "3.6",
    name: "an object must implement the fields of its interfaces",
    files: {
      "a.graphql": lines("interface I { a: Int b: Int }", "type O implements I { a: Int }", QUERY),
    },
    errors: [err("3.6", 2, 19, 'Interface field "I.b" expected but "O" does not provide it.')],
  },
  {
    section: "3.6",
    name: "an interface argument must exist with the same type on the implementing field",
    files: {
      "a.graphql": lines(
        "interface I { a(x: Int, y: String): Int b(z: Int): Int }",
        "type O implements I { a(x: String): Int b: Int }",
        QUERY,
      ),
    },
    errors: [
      err("3.6", 2, 23, 'Interface field argument "I.a(y:)" expected but "O.a" does not provide it.'),
      err("3.6", 2, 28, 'Interface field argument "I.a(x:)" expects type Int but "O.a(x:)" is type String.'),
      err("3.6", 2, 41, 'Interface field argument "I.b(z:)" expected but "O.b" does not provide it.'),
    ],
  },
  {
    section: "3.6",
    name: "extra arguments on an implementing field must not be required",
    files: {
      "a.graphql": lines("interface I { a: Int }", "type O implements I { a(extra: Int!): Int }", QUERY),
    },
    errors: [
      err(
        "3.6",
        2,
        25,
        'Object field "O.a" includes required argument "extra" that is missing from the Interface field "I.a".',
      ),
    ],
  },
  {
    section: "3.6",
    name: "the implementing field type must be a subtype of the interface field type",
    files: {
      "a.graphql": lines(
        "interface I { a: Int! b: [Int!] c: Pet d: [Pet] }",
        "interface Pet { n: Int }",
        "type Dog implements Pet { n: Int }",
        "type Rock { n: Int }",
        "type O implements I { a: Int b: [Int] c: Rock d: Pet }",
        QUERY,
      ),
    },
    errors: [
      err("3.6", 5, 26, 'Interface field "I.a" expects type Int! but "O.a" is type Int.'),
      err("3.6", 5, 33, 'Interface field "I.b" expects type [Int!] but "O.b" is type [Int].'),
      err("3.6", 5, 42, 'Interface field "I.c" expects type Pet but "O.c" is type Rock.'),
      err("3.6", 5, 50, 'Interface field "I.d" expects type [Pet] but "O.d" is type Pet.'),
    ],
  },
  {
    section: "3.6",
    name: "a deprecated field requires the interface field to be deprecated",
    files: {
      "a.graphql": lines(
        "interface I { a: Int b: Int @deprecated }",
        "type O implements I { a: Int @deprecated b: Int @deprecated }",
        QUERY,
      ),
    },
    errors: [err("3.6", 2, 23, 'Field "O.a" is deprecated but interface field "I.a" is not.')],
  },
  {
    section: "3.7",
    name: "transitively implemented interfaces must be declared",
    files: {
      "a.graphql": lines(
        "interface Node { id: ID }",
        "interface Resource implements Node { id: ID }",
        "type Picture implements Resource { id: ID }",
        QUERY,
      ),
    },
    errors: [err("3.6", 3, 25, 'Type "Picture" must implement "Node" because it is implemented by "Resource".')],
  },
  {
    section: "3.7",
    name: "an interface cannot implement itself or form a cycle",
    files: {
      "a.graphql": lines(
        "interface A implements A { a: Int }",
        "interface B implements C { a: Int }",
        "interface C implements B { a: Int }",
        QUERY,
      ),
    },
    errors: [
      err("3.7", 1, 24, 'Type "A" cannot implement itself because it would create a circular reference.'),
      err("3.7", 2, 24, 'Type "B" cannot implement "C" because it would create a circular reference.'),
      err("3.7", 3, 24, 'Type "C" cannot implement "B" because it would create a circular reference.'),
    ],
  },
  {
    section: "3.6",
    name: "implements takes interfaces, once each",
    files: {
      "a.graphql": lines(
        "interface I { a: Int }",
        "type P { a: Int }",
        "type O implements P & I & I & Nope { a: Int }",
        QUERY,
      ),
    },
    errors: [
      err("3.6", 3, 19, 'Type "O" must only implement Interface types, it cannot implement P.'),
      err("3.6", 3, 27, 'Type "O" can only implement "I" once.'),
      err("3.4", 3, 31, 'Unknown type "Nope".'),
    ],
  },
  {
    section: "3.8",
    name: "a union defines at least one member",
    files: { "a.graphql": lines(QUERY, "union Empty") },
    errors: [err("3.8", 2, 7, 'Union type "Empty" must define one or more member types.')],
  },
  {
    section: "3.8",
    name: "union members are unique object types",
    files: {
      "a.graphql": lines("interface I { a: Int }", "union U = Query | I | Query | Nope | Int", QUERY),
    },
    errors: [
      err("3.8", 2, 19, 'Union type "U" can only include Object types, it cannot include I.'),
      err("3.8", 2, 23, 'Union type "U" can only include type "Query" once.'),
      err("3.4", 2, 31, 'Unknown type "Nope".'),
      err("3.8", 2, 38, 'Union type "U" can only include Object types, it cannot include Int.'),
    ],
  },
  {
    section: "3.9",
    name: "an enum defines at least one unique value",
    files: {
      "a.graphql": lines(QUERY, "enum Empty", "enum E { A B A }"),
    },
    errors: [
      err("3.9", 2, 6, 'Enum type "Empty" must define one or more values.'),
      err("3.9", 3, 14, 'Enum value "E.A" can only be defined once.'),
    ],
  },
  {
    section: "3.10",
    name: "an input object defines at least one unique field",
    files: { "a.graphql": lines(QUERY, "input Empty", "input I { a: Int a: Int }") },
    errors: [
      err("3.10", 2, 7, 'Input Object type "Empty" must define one or more fields.'),
      err("3.10", 3, 18, 'Field "I.a" can only be defined once.'),
    ],
  },
  {
    section: "3.10",
    name: "an input object cannot reference itself through non-null fields only",
    files: {
      "a.graphql": lines(
        "input A { b: B! }",
        "input B { a: A! }",
        "input C { c: C! }",
        "input Fine { f: [Fine!]! g: Fine }",
        QUERY,
      ),
    },
    errors: [
      err(
        "3.10",
        2,
        11,
        'Cannot reference Input Object "A" within itself through a series of non-null fields: "A.b, B.a".',
      ),
      err("3.10", 3, 11, 'Cannot reference Input Object "C" within itself through a series of non-null fields: "C.c".'),
    ],
  },
  {
    section: "3.10",
    name: "default values must not form cycles",
    files: { "a.graphql": lines("input A { a: A = {} }", QUERY) },
    errors: [err("3.10", 1, 18, 'Invalid default value for "A.a": Default value of "A.a" refers to itself')],
  },
  {
    section: "3.10",
    name: "a required input field cannot be deprecated",
    files: { "a.graphql": lines("input A { a: Int! @deprecated b: Int! = 1 @deprecated }", QUERY) },
    errors: [err("3.10", 1, 11, 'Required input field "A.a" cannot be deprecated.')],
  },
  {
    section: "3.10.1",
    name: "the fields of a OneOf input object are nullable and have no default",
    files: { "a.graphql": lines("input A @oneOf { a: Int! b: Int = 1 c: Int }", QUERY) },
    errors: [
      err("3.10.1", 1, 21, 'OneOf input field "A.a" must be nullable.'),
      err("3.10.1", 1, 35, 'OneOf input field "A.b" must not have a default value.'),
    ],
  },
  {
    section: "3.10.2",
    name: "an input object extension cannot add @oneOf",
    files: { "a.graphql": lines("input A { a: Int }", "extend input A @oneOf", QUERY) },
    errors: [err("3.10.2", 2, 16, 'Directive "@oneOf" cannot be added to input object "A" by an extension.')],
  },
  {
    section: "3.10.1",
    name: "fields added to a OneOf input object by an extension are nullable too",
    files: { "a.graphql": lines("input A @oneOf { a: Int }", "extend input A { b: Int! }", QUERY) },
    errors: [err("3.10.1", 2, 21, 'OneOf input field "A.b" must be nullable.')],
  },
  {
    section: "3.13",
    name: "applied directives are defined",
    files: { "a.graphql": "type Query { a: Int @nope }" },
    errors: [err("3.13", 1, 21, 'Unknown directive "@nope".')],
  },
  {
    section: "3.13",
    name: "applied directives are used at a valid location",
    files: { "a.graphql": lines("directive @d on OBJECT", "type Query @d { a: Int @d }") },
    errors: [err("3.13", 2, 24, 'Directive "@d" may not be used on FIELD_DEFINITION.')],
  },
  {
    section: "3.13",
    name: "a built-in directive is used at its declared locations",
    files: { "a.graphql": lines("type Query @deprecated { a: Int @skip(if: true) @oneOf }") },
    errors: [
      err("3.13", 1, 12, 'Directive "@deprecated" may not be used on OBJECT.'),
      err("3.13", 1, 33, 'Directive "@skip" may not be used on FIELD_DEFINITION.'),
      err("3.13", 1, 49, 'Directive "@oneOf" may not be used on FIELD_DEFINITION.'),
    ],
  },
  {
    section: "3.13",
    name: "a directive that is not repeatable is used once per location",
    files: {
      "a.graphql": lines(
        "directive @d on FIELD_DEFINITION",
        "directive @r repeatable on FIELD_DEFINITION",
        "type Query { a: Int @d @d @r @r }",
      ),
    },
    errors: [err("3.13", 3, 24, 'The directive "@d" can only be used once at this location.')],
  },
  {
    section: "3.13",
    name: "directive arguments are known, unique, valid and provided",
    files: {
      "a.graphql": lines(
        "directive @d(n: Int!, s: String) on FIELD_DEFINITION",
        'type Query { a: Int @d(n: 1, x: 2) b: Int @d(n: 1, n: 2) c: Int @d(n: "x") d: Int @d }',
      ),
    },
    errors: [
      err("3.13", 2, 30, 'Unknown argument "x" on directive "@d".'),
      err("3.13", 2, 52, 'There can be only one argument named "n" on directive "@d".'),
      err("3.13", 2, 71, 'Argument "@d(n:)" has an invalid value: Int cannot represent non-integer value'),
      err("3.13", 2, 83, 'Argument "@d(n:)" of required type "Int!" was not provided.'),
    ],
  },
  {
    section: "3.13.4",
    name: "@specifiedBy takes a url",
    files: { "a.graphql": lines("scalar A @specifiedBy", "scalar B @specifiedBy(url: 1)", QUERY) },
    errors: [
      err("3.13", 1, 10, 'Argument "@specifiedBy(url:)" of required type "String!" was not provided.'),
      err("3.13", 2, 28, 'Argument "@specifiedBy(url:)" has an invalid value'),
    ],
  },
  {
    section: "3.13",
    name: "built-in directives cannot be redefined and directive names do not begin with __",
    files: {
      "a.graphql": lines(QUERY, "directive @deprecated on FIELD_DEFINITION", "directive @__x on OBJECT"),
    },
    errors: [err("3.13", 2, 12, 'Directive "@deprecated" is built in'), err("3.13", 3, 12, 'must not begin with "__"')],
  },
  {
    section: "3.13",
    name: "directive names are unique across files",
    files: {
      "a.graphql": lines(QUERY, "directive @d on OBJECT"),
      "b.graphql": "directive @d on FIELD_DEFINITION",
    },
    errors: [
      err(
        "3.13",
        1,
        12,
        'There can be only one directive named "@d"; it is already defined at a.graphql:2:12.',
        "b.graphql",
      ),
    ],
  },
  {
    section: "3.13",
    name: "a directive argument has a unique name that does not begin with __ and an input type",
    files: {
      "a.graphql": lines(QUERY, "type O { a: Int }", "directive @d(x: Int, x: Int, __y: Int, o: O) on OBJECT"),
    },
    errors: [
      err("3.13", 3, 22, 'Argument "@d(x:)" can only be defined once.'),
      err("3.13", 3, 30, 'Name "@d(__y:)" must not begin with "__"'),
      err("3.4.2", 3, 43, 'The type of "@d(o:)" must be an Input Type but got: O.'),
    ],
  },
  {
    section: "3.13",
    name: "a directive must not reference itself directly or indirectly",
    files: {
      "a.graphql": lines(
        QUERY,
        "directive @a(x: Int @a) on ARGUMENT_DEFINITION",
        "directive @b(x: Int @c) on ARGUMENT_DEFINITION",
        "directive @c(x: Int @b) on ARGUMENT_DEFINITION",
        "input I { f: Int @d } directive @d(i: I) on INPUT_FIELD_DEFINITION",
      ),
    },
    errors: [
      err("3.13", 2, 12, 'Directive "@a" must not reference itself directly.'),
      err("3.13", 3, 12, 'Directive "@b" must not reference itself indirectly.'),
      err("3.13", 4, 12, 'Directive "@c" must not reference itself indirectly.'),
      err("3.13", 5, 34, 'Directive "@d" must not reference itself indirectly.'),
    ],
  },
  {
    section: "3.3.1",
    name: "the subscription root type must be an Object type",
    files: { "x.graphql": lines("schema {", "  query: Q", "  subscription: S", "}", "type Q { a: Int } union S = Q") },
    errors: [
      err("3.3.1", 3, 3, 'The subscription root type must be an Object type but "S" is a union type.', "x.graphql"),
    ],
  },
  {
    section: "3.3.1",
    name: "errors are reported with the file of each definition, in file order",
    files: {
      "a.graphql": "type Query { a: Foo }",
      "b.graphql": lines("type B {", "  b: Bar", "}"),
    },
    errors: [err("3.4", 1, 17, 'Unknown type "Foo".'), err("3.4", 2, 6, 'Unknown type "Bar".', "b.graphql")],
  },
  {
    section: "3.10",
    name: "Counter Example № 84: a non-null field that references its own input object",
    files: { "a.graphql": lines("input Example { self: Example! value: String }", QUERY) },
    errors: [
      err(
        "3.10",
        1,
        17,
        'Cannot reference Input Object "Example" within itself through a series of non-null fields: "Example.self".',
      ),
    ],
  },
  {
    section: "3.10",
    name: "Counter Example № 86: a OneOf input object with no field that can be given a finite value",
    files: { "a.graphql": lines("input First @oneOf { second: Second }", "input Second { first: First! }", QUERY) },
    errors: [err("3.10", 1, 7, 'OneOf Input Object "First" has no field that can be given a finite value.')],
  },
  {
    section: "3.10",
    name: "Hamur: two OneOf input objects that need each other are both reported",
    files: { "a.graphql": lines("input A @oneOf { b: B }", "input B @oneOf { a: A }", QUERY) },
    errors: [
      err("3.10", 1, 7, 'OneOf Input Object "A" has no field that can be given a finite value.'),
      err("3.10", 2, 7, 'OneOf Input Object "B" has no field that can be given a finite value.'),
    ],
  },
  {
    section: "3.13",
    name: "Hamur: a directive applied to itself on its own definition",
    files: { "a.graphql": lines(QUERY, "directive @a @a on DIRECTIVE_DEFINITION") },
    errors: [err("3.13", 2, 14, 'Directive "@a" must not reference itself directly.')],
  },
  {
    section: "3.13",
    name: "Hamur: two directives applied to each other's definitions",
    files: {
      "a.graphql": lines(QUERY, "directive @a @b on DIRECTIVE_DEFINITION", "directive @b @a on DIRECTIVE_DEFINITION"),
    },
    errors: [
      err("3.13", 2, 14, 'Directive "@a" must not reference itself indirectly.'),
      err("3.13", 3, 14, 'Directive "@b" must not reference itself indirectly.'),
    ],
  },
  {
    section: "3.13",
    name: "Hamur: directives on a directive definition are defined, at a valid location and used once",
    files: {
      "a.graphql": lines(
        QUERY,
        "directive @d on OBJECT",
        "directive @once on DIRECTIVE_DEFINITION",
        "directive @x @nope @d on DIRECTIVE_DEFINITION",
        "directive @y @once @once on DIRECTIVE_DEFINITION",
      ),
    },
    errors: [
      err("3.13", 4, 14, 'Unknown directive "@nope".'),
      err("3.13", 4, 20, 'Directive "@d" may not be used on DIRECTIVE_DEFINITION.'),
      err("3.13", 5, 20, 'The directive "@once" can only be used once at this location.'),
    ],
  },
  {
    section: "3.13.6",
    name: "Hamur: extend directive needs a defined directive that is not built in",
    files: {
      "a.graphql": lines(QUERY, "extend directive @nope @deprecated", "extend directive @skip @deprecated"),
    },
    errors: [
      err("3.13.6", 2, 19, 'Cannot extend directive "@nope" because it is not defined.'),
      err("3.13.6", 3, 19, 'Cannot extend directive "@skip" because it is built in.'),
    ],
  },
  {
    section: "3.13.6",
    name: "Hamur: extend directive counts the definition when it checks that a directive is not repeatable",
    files: {
      "a.graphql": lines(QUERY, "directive @d @deprecated on DIRECTIVE_DEFINITION", "extend directive @d @deprecated"),
    },
    errors: [err("3.13", 3, 21, 'The directive "@deprecated" can only be used once at this location.')],
  },
  {
    section: "3.13.6",
    name: "Hamur: extend directive cannot apply a directive that references the extended one",
    files: {
      "a.graphql": lines(
        QUERY,
        "directive @a on DIRECTIVE_DEFINITION",
        "directive @b @a on DIRECTIVE_DEFINITION",
        "extend directive @a @b",
        "directive @c on DIRECTIVE_DEFINITION",
        "extend directive @c @c",
      ),
    },
    errors: [
      err("3.13", 3, 14, 'Directive "@b" must not reference itself indirectly.'),
      err("3.13", 4, 21, 'Directive "@a" must not reference itself indirectly.'),
      err("3.13", 6, 21, 'Directive "@c" must not reference itself directly.'),
    ],
  },
]

export const coercionSchema = `
type Query { ok: Boolean }
input ExampleInputObject { a: String b: Int! }
input ExampleOneOf @oneOf { a: String b: Int }
input WithDefaults { a: String = "x" b: Int }
input Nested { inner: ExampleInputObject list: [ExampleInputObject!] }
enum Direction { NORTH SOUTH }
scalar Custom
`

export const ERROR = Symbol("error")

export interface CoercionCase {
  section: string
  type: string
  literal?: string
  variables?: Record<string, unknown>
  value?: unknown
  result: unknown
}

export const scalarLiteralCases: CoercionCase[] = [
  { section: "3.5.1", type: "Int", literal: "123", result: 123 },
  { section: "3.5.1", type: "Int", literal: "-5", result: -5 },
  { section: "3.5.1", type: "Int", literal: "0", result: 0 },
  { section: "3.5.1", type: "Int", literal: "2147483647", result: 2147483647 },
  { section: "3.5.1", type: "Int", literal: "-2147483648", result: -2147483648 },
  { section: "3.5.1", type: "Int", literal: "2147483648", result: ERROR },
  { section: "3.5.1", type: "Int", literal: "-2147483649", result: ERROR },
  { section: "3.5.1", type: "Int", literal: "1.5", result: ERROR },
  { section: "3.5.1", type: "Int", literal: "1.0", result: ERROR },
  { section: "3.5.1", type: "Int", literal: '"1"', result: ERROR },
  { section: "3.5.1", type: "Int", literal: "true", result: ERROR },
  { section: "3.5.1", type: "Int", literal: "NORTH", result: ERROR },
  { section: "3.5.1", type: "Int", literal: "null", result: null },
  { section: "3.5.1", type: "Int!", literal: "null", result: ERROR },
  { section: "3.5.2", type: "Float", literal: "1", result: 1 },
  { section: "3.5.2", type: "Float", literal: "1.5", result: 1.5 },
  { section: "3.5.2", type: "Float", literal: "-0.25", result: -0.25 },
  { section: "3.5.2", type: "Float", literal: "1e3", result: 1000 },
  { section: "3.5.2", type: "Float", literal: "1.5E-2", result: 0.015 },
  { section: "3.5.2", type: "Float", literal: '"1.5"', result: ERROR },
  { section: "3.5.2", type: "Float", literal: "true", result: ERROR },
  { section: "3.5.2", type: "Float", literal: "1e999", result: ERROR },
  { section: "3.5.3", type: "String", literal: '"abc"', result: "abc" },
  { section: "3.5.3", type: "String", literal: '""', result: "" },
  { section: "3.5.3", type: "String", literal: '"""block"""', result: "block" },
  { section: "3.5.3", type: "String", literal: "1", result: ERROR },
  { section: "3.5.3", type: "String", literal: "true", result: ERROR },
  { section: "3.5.3", type: "String", literal: "NORTH", result: ERROR },
  { section: "3.5.4", type: "Boolean", literal: "true", result: true },
  { section: "3.5.4", type: "Boolean", literal: "false", result: false },
  { section: "3.5.4", type: "Boolean", literal: "1", result: ERROR },
  { section: "3.5.4", type: "Boolean", literal: '"true"', result: ERROR },
  { section: "3.5.5", type: "ID", literal: '"4"', result: "4" },
  { section: "3.5.5", type: "ID", literal: '"abc"', result: "abc" },
  { section: "3.5.5", type: "ID", literal: "4", result: "4" },
  { section: "3.5.5", type: "ID", literal: "-4", result: "-4" },
  { section: "3.5.5", type: "ID", literal: "4.0", result: ERROR },
  { section: "3.5.5", type: "ID", literal: "true", result: ERROR },
  { section: "3.5.5", type: "ID", literal: "NORTH", result: ERROR },
  { section: "3.5", type: "[Int]", literal: "[1, null, 3]", result: [1, null, 3] },
  { section: "3.5", type: "[Int]", literal: "1", result: [1] },
  { section: "3.5", type: "[Int!]", literal: "[1, null]", result: ERROR },
  { section: "3.5", type: "[Int]!", literal: "null", result: ERROR },
  { section: "3.5", type: "[[Int]]", literal: "[1, [2]]", result: [[1], [2]] },
  {
    section: "3.5",
    type: "Custom",
    literal: '{a: [1, "x", true, null, ENUM], b: 1.5}',
    result: { a: [1, "x", true, null, "ENUM"], b: 1.5 },
  },
  { section: "3.5", type: "Custom", literal: "$v", variables: { v: { any: "thing" } }, result: { any: "thing" } },
  { section: "3.9", type: "Direction", literal: "NORTH", result: "NORTH" },
  { section: "3.9", type: "Direction", literal: '"NORTH"', result: ERROR },
  { section: "3.9", type: "Direction", literal: "WEST", result: ERROR },
  { section: "3.9", type: "Direction", literal: "1", result: ERROR },
  { section: "3.9", type: "[Direction!]", literal: "[NORTH, SOUTH]", result: ["NORTH", "SOUTH"] },
]

export const scalarValueCases: CoercionCase[] = [
  { section: "3.5.1", type: "Int", value: 1, result: 1 },
  { section: "3.5.1", type: "Int", value: 1.0, result: 1 },
  { section: "3.5.1", type: "Int", value: -2147483648, result: -2147483648 },
  { section: "3.5.1", type: "Int", value: 2147483648, result: ERROR },
  { section: "3.5.1", type: "Int", value: 1.5, result: ERROR },
  { section: "3.5.1", type: "Int", value: "1", result: ERROR },
  { section: "3.5.1", type: "Int", value: true, result: ERROR },
  { section: "3.5.1", type: "Int", value: null, result: null },
  { section: "3.5.1", type: "Int!", value: null, result: ERROR },
  { section: "3.5.2", type: "Float", value: 1, result: 1 },
  { section: "3.5.2", type: "Float", value: 1.5, result: 1.5 },
  { section: "3.5.2", type: "Float", value: Number.NaN, result: ERROR },
  { section: "3.5.2", type: "Float", value: Number.POSITIVE_INFINITY, result: ERROR },
  { section: "3.5.2", type: "Float", value: "1.5", result: ERROR },
  { section: "3.5.3", type: "String", value: "abc", result: "abc" },
  { section: "3.5.3", type: "String", value: 1, result: ERROR },
  { section: "3.5.3", type: "String", value: true, result: ERROR },
  { section: "3.5.4", type: "Boolean", value: false, result: false },
  { section: "3.5.4", type: "Boolean", value: 0, result: ERROR },
  { section: "3.5.4", type: "Boolean", value: "true", result: ERROR },
  { section: "3.5.5", type: "ID", value: "4", result: "4" },
  { section: "3.5.5", type: "ID", value: 4, result: "4" },
  { section: "3.5.5", type: "ID", value: -4, result: "-4" },
  { section: "3.5.5", type: "ID", value: 4.5, result: ERROR },
  { section: "3.5.5", type: "ID", value: true, result: ERROR },
  { section: "3.5", type: "[Int]", value: [1, null], result: [1, null] },
  { section: "3.5", type: "[Int]", value: 1, result: [1] },
  { section: "3.5", type: "[Int]", value: ["1"], result: ERROR },
  { section: "3.5", type: "Custom", value: { anything: [1, 2] }, result: { anything: [1, 2] } },
  { section: "3.9", type: "Direction", value: "SOUTH", result: "SOUTH" },
  { section: "3.9", type: "Direction", value: "WEST", result: ERROR },
  { section: "3.9", type: "Direction", value: 1, result: ERROR },
]

export interface ResultCase {
  section: string
  scalar: string
  internal: unknown
  result: unknown
}

export const scalarResultCases: ResultCase[] = [
  { section: "3.5.1", scalar: "Int", internal: 1, result: 1 },
  { section: "3.5.1", scalar: "Int", internal: 1.0, result: 1 },
  { section: "3.5.1", scalar: "Int", internal: "123", result: 123 },
  { section: "3.5.1", scalar: "Int", internal: true, result: 1 },
  { section: "3.5.1", scalar: "Int", internal: false, result: 0 },
  { section: "3.5.1", scalar: "Int", internal: -0, result: 0 },
  { section: "3.5.1", scalar: "Int", internal: 1.5, result: ERROR },
  { section: "3.5.1", scalar: "Int", internal: "1.5", result: ERROR },
  { section: "3.5.1", scalar: "Int", internal: "abc", result: ERROR },
  { section: "3.5.1", scalar: "Int", internal: "", result: ERROR },
  { section: "3.5.1", scalar: "Int", internal: 2147483648, result: ERROR },
  { section: "3.5.1", scalar: "Int", internal: Number.NaN, result: ERROR },
  { section: "3.5.1", scalar: "Int", internal: {}, result: ERROR },
  { section: "3.5.2", scalar: "Float", internal: 1, result: 1 },
  { section: "3.5.2", scalar: "Float", internal: 1.5, result: 1.5 },
  { section: "3.5.2", scalar: "Float", internal: "1.5", result: 1.5 },
  { section: "3.5.2", scalar: "Float", internal: true, result: 1 },
  { section: "3.5.2", scalar: "Float", internal: Number.NaN, result: ERROR },
  { section: "3.5.2", scalar: "Float", internal: Number.POSITIVE_INFINITY, result: ERROR },
  { section: "3.5.2", scalar: "Float", internal: "abc", result: ERROR },
  { section: "3.5.2", scalar: "Float", internal: [], result: ERROR },
  { section: "3.5.3", scalar: "String", internal: "abc", result: "abc" },
  { section: "3.5.3", scalar: "String", internal: true, result: "true" },
  { section: "3.5.3", scalar: "String", internal: 12, result: "12" },
  { section: "3.5.3", scalar: "String", internal: 1.5, result: "1.5" },
  { section: "3.5.3", scalar: "String", internal: Number.NaN, result: ERROR },
  { section: "3.5.3", scalar: "String", internal: {}, result: ERROR },
  { section: "3.5.4", scalar: "Boolean", internal: true, result: true },
  { section: "3.5.4", scalar: "Boolean", internal: 0, result: false },
  { section: "3.5.4", scalar: "Boolean", internal: 5, result: true },
  { section: "3.5.4", scalar: "Boolean", internal: "true", result: ERROR },
  { section: "3.5.4", scalar: "Boolean", internal: {}, result: ERROR },
  { section: "3.5.5", scalar: "ID", internal: "abc", result: "abc" },
  { section: "3.5.5", scalar: "ID", internal: 4, result: "4" },
  { section: "3.5.5", scalar: "ID", internal: 4.5, result: ERROR },
  { section: "3.5.5", scalar: "ID", internal: true, result: ERROR },
  { section: "3.5.5", scalar: "ID", internal: {}, result: ERROR },
]

export const inputObjectCases: CoercionCase[] = [
  { section: "3.10", type: "ExampleInputObject", literal: '{ a: "abc", b: 123 }', result: { a: "abc", b: 123 } },
  { section: "3.10", type: "ExampleInputObject", literal: "{ a: null, b: 123 }", result: { a: null, b: 123 } },
  { section: "3.10", type: "ExampleInputObject", literal: "{ b: 123 }", result: { b: 123 } },
  { section: "3.10", type: "ExampleInputObject", literal: '{ a: 123, b: "123" }', result: ERROR },
  { section: "3.10", type: "ExampleInputObject", literal: '{ a: "abc" }', result: ERROR },
  { section: "3.10", type: "ExampleInputObject", literal: '{ a: "abc", b: null }', result: ERROR },
  { section: "3.10", type: "ExampleInputObject", literal: '{ a: "abc", b: 123, c: "xyz" }', result: ERROR },
  { section: "3.10", type: "ExampleInputObject", literal: "{ b: 1, b: 2 }", result: ERROR },
  { section: "3.10", type: "ExampleInputObject", literal: "123", result: ERROR },
  { section: "3.10", type: "ExampleInputObject", literal: "[{ b: 1 }]", result: ERROR },
  { section: "3.10", type: "ExampleInputObject", literal: "{ b: $var }", variables: { var: 123 }, result: { b: 123 } },
  { section: "3.10", type: "ExampleInputObject", literal: "{ b: $var }", variables: {}, result: ERROR },
  { section: "3.10", type: "ExampleInputObject", literal: "{ b: $var }", variables: { var: null }, result: ERROR },
  { section: "3.10", type: "ExampleInputObject", literal: "{ a: $a, b: 123 }", variables: {}, result: { b: 123 } },
  {
    section: "3.10",
    type: "ExampleInputObject",
    literal: "{ a: $a, b: 123 }",
    variables: { a: null },
    result: { a: null, b: 123 },
  },
  {
    section: "3.10",
    type: "ExampleInputObject",
    literal: "{ a: $a, b: 123 }",
    variables: { a: "x" },
    result: { a: "x", b: 123 },
  },
  { section: "3.10", type: "ExampleInputObject", literal: "$input", variables: { input: { b: 1 } }, result: { b: 1 } },
  { section: "3.10", type: "ExampleInputObject", value: { a: "abc", b: 123 }, result: { a: "abc", b: 123 } },
  { section: "3.10", type: "ExampleInputObject", value: { b: 123 }, result: { b: 123 } },
  { section: "3.10", type: "ExampleInputObject", value: { a: null, b: 123 }, result: { a: null, b: 123 } },
  { section: "3.10", type: "ExampleInputObject", value: { a: 123, b: 123 }, result: ERROR },
  { section: "3.10", type: "ExampleInputObject", value: { b: "123" }, result: ERROR },
  { section: "3.10", type: "ExampleInputObject", value: { a: "abc" }, result: ERROR },
  { section: "3.10", type: "ExampleInputObject", value: { b: null }, result: ERROR },
  { section: "3.10", type: "ExampleInputObject", value: { b: 123, c: "xyz" }, result: ERROR },
  { section: "3.10", type: "ExampleInputObject", value: "abc", result: ERROR },
  { section: "3.10", type: "ExampleInputObject", value: [{ b: 1 }], result: ERROR },
  { section: "3.10", type: "ExampleInputObject", value: null, result: null },
  { section: "3.10", type: "ExampleInputObject!", value: null, result: ERROR },
  { section: "3.10", type: "[ExampleInputObject]", value: { b: 1 }, result: [{ b: 1 }] },
  { section: "3.10", type: "[ExampleInputObject!]", value: [{ b: 1 }, { b: 2 }], result: [{ b: 1 }, { b: 2 }] },
  { section: "3.10", type: "[ExampleInputObject!]", value: [{ b: 1 }, null], result: ERROR },
  {
    section: "3.10",
    type: "Nested",
    literal: "{ inner: { b: 1 }, list: [{ b: 2 }] }",
    result: { inner: { b: 1 }, list: [{ b: 2 }] },
  },
  { section: "3.10", type: "Nested", value: { inner: { b: "x" } }, result: ERROR },
  { section: "3.10", type: "WithDefaults", literal: "{}", result: { a: "x" } },
  { section: "3.10", type: "WithDefaults", literal: "{ a: null }", result: { a: null } },
  { section: "3.10", type: "WithDefaults", literal: "{ b: 1 }", result: { a: "x", b: 1 } },
  { section: "3.10", type: "WithDefaults", literal: "{ a: $a }", variables: {}, result: { a: "x" } },
  { section: "3.10", type: "WithDefaults", literal: "{ a: $a }", variables: { a: "y" }, result: { a: "y" } },
  { section: "3.10", type: "WithDefaults", value: {}, result: { a: "x" } },
  { section: "3.10", type: "WithDefaults", value: { a: null }, result: { a: null } },
  { section: "3.10", type: "WithDefaults", value: { b: 2 }, result: { a: "x", b: 2 } },
]

export const oneOfCases: CoercionCase[] = [
  { section: "3.10.1", type: "ExampleOneOf", literal: '{ a: "abc" }', result: { a: "abc" } },
  { section: "3.10.1", type: "ExampleOneOf", literal: "{ b: 123 }", result: { b: 123 } },
  { section: "3.10.1", type: "ExampleOneOf", literal: '{ a: "abc", b: 123 }', result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", literal: "{ a: null }", result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", literal: '{ a: "abc", b: null }', result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", literal: "{}", result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", literal: "{ c: 1 }", result: ERROR },
  {
    section: "3.10.1",
    type: "ExampleOneOf",
    literal: "{ a: $a, b: $b }",
    variables: { a: "abc" },
    result: { a: "abc" },
  },
  { section: "3.10.1", type: "ExampleOneOf", literal: "{ a: $a, b: $b }", variables: { b: 7 }, result: { b: 7 } },
  {
    section: "3.10.1",
    type: "ExampleOneOf",
    literal: "{ a: $a, b: $b }",
    variables: { a: "abc", b: 123 },
    result: ERROR,
  },
  { section: "3.10.1", type: "ExampleOneOf", literal: "{ a: $a, b: $b }", variables: {}, result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", literal: "{ a: $a }", variables: { a: null }, result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", value: { a: "abc" }, result: { a: "abc" } },
  { section: "3.10.1", type: "ExampleOneOf", value: { b: 123 }, result: { b: 123 } },
  { section: "3.10.1", type: "ExampleOneOf", value: { a: "abc", b: 123 }, result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", value: { a: null }, result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", value: { a: "abc", b: null }, result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", value: {}, result: ERROR },
  { section: "3.10.1", type: "ExampleOneOf", value: { c: 1 }, result: ERROR },
]
