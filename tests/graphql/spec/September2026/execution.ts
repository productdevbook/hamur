import { expect } from "bun:test"
import { defineScalar } from "../../../../packages/hamur/src/server/graphql/resolvers.ts"
import type { ExecutionCase } from "./execution-types.ts"

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let log: string[] = []

const people = `
type Query { user: User  users: [User] }
type User { id: ID!  firstName: String  lastName: String  friends: [User] }
`

const user = { id: 1, firstName: "Mark", lastName: "Zuck", friends: [{ id: 2, firstName: "Ada", lastName: "L" }] }

const search = `
type Query { search: [SearchResult]  pet: Pet  pets: [Pet!]! }
union SearchResult = Photo | Person
type Photo { height: Int  width: Int }
type Person { name: String }
interface Pet { name: String! }
type Dog implements Pet { name: String!  barks: Boolean }
type Cat implements Pet { name: String!  meows: Boolean }
`

const searchResolvers = () => ({
  Query: {
    search: () => [
      { __typename: "Person", name: "Ada" },
      { __typename: "Photo", height: 3, width: 4 },
    ],
    pet: () => ({ kind: "dog", name: "Rex", barks: true }),
    pets: () => [
      { kind: "cat", name: "Tom", meows: true },
      { kind: "dog", name: "Rex", barks: false },
    ],
  },
  Pet: { __resolveType: (value: { kind: string }) => (value.kind === "dog" ? "Dog" : "Cat") },
})

const cases: ExecutionCase[] = [
  {
    section: "6.2.2",
    name: "mutation fields run one after another (Example changeTheNumber)",
    schema: `
      type Query { theNumber: Int! }
      type Mutation { changeTheNumber(newNumber: Int!): NumberHolder! }
      type NumberHolder { theNumber: Int! }
    `,
    resolvers: () => {
      log = []
      let current = 0
      return {
        Query: { theNumber: () => current },
        Mutation: {
          async changeTheNumber(_: unknown, { newNumber }: { newNumber: number }) {
            log.push(`start ${newNumber}`)
            await sleep(newNumber === 1 ? 20 : 0)
            current = newNumber
            log.push(`end ${newNumber}`)
            return { theNumber: current }
          },
        },
      }
    },
    query: `mutation {
  first: changeTheNumber(newNumber: 1) { theNumber }
  second: changeTheNumber(newNumber: 3) { theNumber }
  third: changeTheNumber(newNumber: 2) { theNumber }
}`,
    data: { first: { theNumber: 1 }, second: { theNumber: 3 }, third: { theNumber: 2 } },
    verify: () => expect(log).toEqual(["start 1", "end 1", "start 3", "end 3", "start 2", "end 2"]),
  },
  {
    section: "6.2.1",
    name: "query fields start together and may finish in any order",
    schema: `type Query { slow: String  fast: String }`,
    resolvers: () => {
      log = []
      return {
        Query: {
          async slow() {
            log.push("start slow")
            await sleep(20)
            log.push("end slow")
            return "slow"
          },
          async fast() {
            log.push("start fast")
            await sleep(0)
            log.push("end fast")
            return "fast"
          },
        },
      }
    },
    query: `{ slow fast }`,
    data: { slow: "slow", fast: "fast" },
    verify: () => expect(log).toEqual(["start slow", "start fast", "end fast", "end slow"]),
  },
  {
    section: "6.3.2",
    name: "fields with the same response key are merged",
    schema: people,
    resolvers: () => ({ Query: { user: () => user, users: () => [] } }),
    query: `{ user { firstName } user { lastName } }`,
    data: { user: { firstName: "Mark", lastName: "Zuck" } },
  },
  {
    section: "6.3.2",
    name: "an alias gives a second entry for the same field, in query order",
    schema: people,
    resolvers: () => ({ Query: { user: () => user, users: () => [] } }),
    query: `{ user { b: firstName a: firstName firstName } }`,
    data: { user: { b: "Mark", a: "Mark", firstName: "Mark" } },
  },
  {
    section: "6.3.2",
    name: "a fragment spread twice is collected once",
    schema: people,
    resolvers: () => ({ Query: { user: () => user, users: () => [] } }),
    query: `{ user { ...Names ...Names lastName } } fragment Names on User { firstName }`,
    data: { user: { firstName: "Mark", lastName: "Zuck" } },
  },
  {
    section: "6.3.2",
    name: "nested selections of merged fields are merged",
    schema: people,
    resolvers: () => ({ Query: { user: () => user, users: () => [] } }),
    query: `{ user { friends { firstName } } user { friends { lastName } } }`,
    data: { user: { friends: [{ firstName: "Ada", lastName: "L" }] } },
  },
  {
    section: "6.3.2",
    name: "inline fragments apply by type condition on a union",
    schema: search,
    resolvers: searchResolvers,
    query: `{ search { ... on Person { name } ... on Photo { height } } }`,
    data: { search: [{ name: "Ada" }, { height: 3 }] },
  },
  {
    section: "6.3.2",
    name: "a type condition on an interface applies to its implementers; an inline fragment without a condition always applies",
    schema: search,
    resolvers: searchResolvers,
    query: `{ pets { name ... on Dog { barks } ... on Cat { meows } ... @include(if: true) { __typename } } }`,
    data: {
      pets: [
        { name: "Tom", meows: true, __typename: "Cat" },
        { name: "Rex", barks: false, __typename: "Dog" },
      ],
    },
  },
  {
    section: "6.3.2",
    name: "@skip and @include with literals",
    schema: people,
    resolvers: () => ({ Query: { user: () => user, users: () => [] } }),
    query: `{ user { id @skip(if: true) firstName @skip(if: false) lastName @include(if: false) } }`,
    data: { user: { firstName: "Mark" } },
  },
  {
    section: "6.3.2",
    name: "@skip and @include with variables, on fields, spreads and inline fragments",
    schema: people,
    resolvers: () => ({ Query: { user: () => user, users: () => [] } }),
    query: `query Q($yes: Boolean!, $no: Boolean!) {
  user {
    firstName @include(if: $yes)
    lastName @skip(if: $yes)
    id @include(if: $no)
    ...Spread @skip(if: $no)
    ... on User @include(if: $no) { friends { id } }
  }
}
fragment Spread on User { __typename }`,
    variables: { yes: true, no: false },
    data: { user: { firstName: "Mark", __typename: "User" } },
  },
  {
    section: "6.3.2",
    name: "@skip wins over @include on the same selection",
    schema: people,
    resolvers: () => ({ Query: { user: () => user, users: () => [] } }),
    query: `{ user { firstName @include(if: true) @skip(if: true) lastName @include(if: true) @skip(if: false) } }`,
    data: { user: { lastName: "Zuck" } },
  },
  {
    section: "6.1",
    name: "the operation is picked by name",
    schema: people,
    resolvers: () => ({ Query: { user: () => user, users: () => [] } }),
    query: `query A { user { id } } query B { user { firstName } }`,
    operationName: "B",
    data: { user: { firstName: "Mark" } },
  },
  {
    section: "6.1.2",
    name: "variables: provided, default and absent",
    schema: `type Query { echo(n: Int, s: String = "d"): String }`,
    resolvers: () => ({ Query: { echo: (_: unknown, args: object) => JSON.stringify(args) } }),
    query: `query Q($n: Int = 5, $s: String) { a: echo(n: $n, s: $s) b: echo(n: $n) c: echo }`,
    variables: { n: 7 },
    data: { a: '{"n":7,"s":"d"}', b: '{"n":7,"s":"d"}', c: '{"s":"d"}' },
  },
  {
    section: "6.1.2",
    name: "a default is used when the variable is absent; an explicit null stays null",
    schema: `type Query { echo(n: Int): String }`,
    resolvers: () => ({ Query: { echo: (_: unknown, args: object) => JSON.stringify(args) } }),
    query: `query Q($n: Int = 5) { echo(n: $n) }`,
    variables: { n: null },
    data: { echo: '{"n":null}' },
  },
  {
    section: "6.4.1",
    name: "argument coercion: enum, list from a single value, input object defaults",
    schema: `
      type Query { echo(color: Color, ids: [Int!], box: Box): String }
      enum Color { RED GREEN }
      input Box { w: Int = 1  h: Int! }
    `,
    resolvers: () => ({ Query: { echo: (_: unknown, args: object) => JSON.stringify(args) } }),
    query: `{ echo(color: GREEN, ids: 4, box: { h: 2 }) }`,
    data: { echo: '{"color":"GREEN","ids":[4],"box":{"w":1,"h":2}}' },
  },
  {
    section: "6.4.1",
    name: "an argument with a default is filled when absent",
    schema: `type Query { page(first: Int = 10, after: String): String }`,
    resolvers: () => ({ Query: { page: (_: unknown, args: object) => JSON.stringify(args) } }),
    query: `{ page }`,
    data: { page: '{"first":10}' },
  },
  {
    section: "6.4.2",
    name: "a field without a resolver reads the property of the parent; a function there is not called",
    schema: `type Query { thing: Thing }  type Thing { a: Int  b: Int }`,
    resolvers: () => ({ Query: { thing: () => ({ a: 1, b: () => 2 }) } }),
    query: `{ thing { a } }`,
    data: { thing: { a: 1 } },
  },
  {
    section: "6.4.3",
    name: "scalar results are coerced",
    schema: `type Query { i: Int  f: Float  s: String  b: Boolean  id: ID  e: Color }  enum Color { RED }`,
    resolvers: () => ({ Query: { i: () => "3", f: () => 2, s: () => 5, b: () => true, id: () => 7, e: () => "RED" } }),
    query: `{ i f s b id e }`,
    data: { i: 3, f: 2, s: "5", b: true, id: "7", e: "RED" },
  },
  {
    section: "6.4.3",
    name: "a custom scalar is serialized by defineScalar and parsed from literals and variables",
    schema: `scalar Stamp  type Query { at(on: Stamp): Stamp  list(on: [Stamp!]): [Stamp] }`,
    resolvers: () => ({
      Query: {
        at: (_: unknown, { on }: { on: Date | undefined }) => on ?? new Date(0),
        list: (_: unknown, { on }: { on: Date[] }) => on,
      },
      Stamp: defineScalar<Date, string>({
        serialize: (value) => value.toISOString(),
        parseValue: (value) => new Date(String(value)),
      }),
    }),
    query: `query Q($v: Stamp) { a: at(on: "2020-01-02T00:00:00.000Z") b: at(on: $v) c: at d: list(on: ["1970-01-01T00:00:01.000Z", "1970-01-01T00:00:02.000Z"]) }`,
    variables: { v: "2021-03-04T00:00:00.000Z" },
    data: {
      a: "2020-01-02T00:00:00.000Z",
      b: "2021-03-04T00:00:00.000Z",
      c: "1970-01-01T00:00:00.000Z",
      d: ["1970-01-01T00:00:01.000Z", "1970-01-01T00:00:02.000Z"],
    },
  },
  {
    section: "6.4.3",
    name: "a list value is completed item by item, nested lists included",
    schema: `type Query { grid: [[Int!]!]  set: [Int] }`,
    resolvers: () => ({ Query: { grid: () => [[1, 2], [3]], set: () => new Set([1, 2]) } }),
    query: `{ grid set }`,
    data: { grid: [[1, 2], [3]], set: [1, 2] },
  },
  {
    section: "6.4.3",
    name: "an interface value is resolved by __resolveType",
    schema: search,
    resolvers: searchResolvers,
    query: `{ pet { __typename name ... on Dog { barks } } }`,
    data: { pet: { __typename: "Dog", name: "Rex", barks: true } },
  },
  {
    section: "6.4.3",
    name: "an abstract value without __resolveType is resolved by its string __typename",
    schema: search,
    resolvers: searchResolvers,
    query: `{ search { __typename } }`,
    data: { search: [{ __typename: "Person" }, { __typename: "Photo" }] },
  },
  {
    section: "6.4.3",
    name: "__typename of the root types",
    schema: `type Query { a: Int }  type Mutation { b: Int }  schema { query: Query mutation: Mutation }`,
    resolvers: () => ({ Query: { a: () => 1 }, Mutation: { b: () => 1 } }),
    query: `{ __typename }`,
    data: { __typename: "Query" },
  },
  {
    section: "6.4.3",
    name: "__typename of the mutation root",
    schema: `type Query { a: Int }  type Mutation { b: Int }`,
    resolvers: () => ({ Query: { a: () => 1 }, Mutation: { b: () => 1 } }),
    query: `mutation { __typename b }`,
    data: { __typename: "Mutation", b: 1 },
  },
  {
    section: "6.4.4",
    name: "an error in a nullable field makes the field null",
    schema: `type Query { a: String  b: String }`,
    resolvers: () => ({
      Query: {
        a: () => {
          throw new Error("no a")
        },
        b: () => "b",
      },
    }),
    query: `{ a b }`,
    data: { a: null, b: "b" },
    errors: [{ message: "no a", at: ["a"], path: ["a"] }],
  },
  {
    section: "6.4.4",
    name: "an error in a non-null field makes the nearest nullable parent null",
    schema: `type Query { user: User  other: String }  type User { name: String!  id: ID }`,
    resolvers: () => ({
      Query: { user: () => ({ id: 1, name: null }), other: () => "o" },
    }),
    query: `{ user { id name } other }`,
    data: { user: null, other: "o" },
    errors: [{ message: "Cannot return null for non-nullable field User.name.", at: ["name"], path: ["user", "name"] }],
  },
  {
    section: "6.4.4",
    name: "null propagates through every non-null parent up to the root",
    schema: `type Query { a: A! }  type A { b: B! }  type B { c: Int! }`,
    resolvers: () => ({ Query: { a: () => ({ b: { c: undefined } }) } }),
    query: `{ a { b { c } } }`,
    data: null,
    errors: [{ message: "Cannot return null for non-nullable field B.c.", at: ["c"], path: ["a", "b", "c"] }],
  },
  {
    section: "6.4.4",
    name: "an error in a nullable list item makes the item null",
    schema: `type Query { xs: [Int] }`,
    resolvers: () => ({ Query: { xs: () => [1, "x", 3] } }),
    query: `{ xs }`,
    data: { xs: [1, null, 3] },
    errors: [{ message: 'Int cannot represent non-integer value: "x"', at: ["xs"], path: ["xs", 1] }],
  },
  {
    section: "6.4.4",
    name: "a null in a list of non-null items makes the list null",
    schema: `type Query { xs: [Int!] }`,
    resolvers: () => ({ Query: { xs: () => [1, null, 3] } }),
    query: `{ xs }`,
    data: { xs: null },
    errors: [{ message: "Cannot return null for non-nullable field Query.xs.", at: ["xs"], path: ["xs", 1] }],
  },
  {
    section: "6.4.4",
    name: "a failing item of a list of non-null items inside a non-null list nulls the parent",
    schema: `type Query { page: Page }  type Page { xs: [Int!]! }`,
    resolvers: () => ({ Query: { page: () => ({ xs: [1, null] }) } }),
    query: `{ page { xs } }`,
    data: { page: null },
    errors: [{ message: "Cannot return null for non-nullable field Page.xs.", at: ["xs"], path: ["page", "xs", 1] }],
  },
  {
    section: "6.4.4",
    name: "an async rejection is handled like a thrown error, also inside lists",
    schema: `type Query { xs: [Item]  y: Int }  type Item { v: Int }`,
    resolvers: () => ({
      Query: {
        xs: async () => [Promise.resolve({ v: 1 }), Promise.reject(new Error("bad item")), { v: 3 }],
        y: async () => 2,
      },
    }),
    query: `{ xs { v } y }`,
    data: { xs: [{ v: 1 }, null, { v: 3 }], y: 2 },
    errors: [{ message: "bad item", at: ["xs"], path: ["xs", 1] }],
  },
  {
    section: "6.4.4",
    name: "a failed non-null mutation field stops the later mutation fields",
    schema: `type Query { a: Int }  type Mutation { first: Int!  second: Int }`,
    resolvers: () => {
      log = []
      return {
        Query: { a: () => 1 },
        Mutation: {
          first: () => {
            log.push("first")
            throw new Error("first failed")
          },
          second: () => {
            log.push("second")
            return 2
          },
        },
      }
    },
    query: `mutation { first second }`,
    data: null,
    errors: [{ message: "first failed", at: ["first"], path: ["first"] }],
    verify: () => expect(log).toEqual(["first"]),
  },
  {
    section: "6.4.1",
    name: "an argument that cannot be coerced is a field error",
    schema: `scalar Stamp  type Query { at(on: Stamp): Int  g: Int }`,
    resolvers: () => ({
      Query: { at: () => 1, g: () => 2 },
      Stamp: defineScalar<unknown, unknown>({
        serialize: (value) => value,
        parseValue(value) {
          if (value === "bad") throw new Error("Invalid stamp")
          return value
        },
      }),
    }),
    query: `{ at(on: "bad") g }`,
    data: { at: null, g: 2 },
    errors: [{ message: "Invalid stamp", at: ["at"], path: ["at"], extensions: { code: "BAD_USER_INPUT" } }],
  },
  {
    section: "6.4",
    name: "Example № 140: an empty selection on an object calls the resolver and completes an empty object",
    schema: `type Query { human: Human  a: Int }  type Human { name: String }`,
    resolvers: () => {
      log = []
      return {
        Query: {
          human: () => {
            log.push("human")
            return { name: "Ada" }
          },
          a: () => 1,
        },
      }
    },
    query: `{ human {} }`,
    data: { human: {} },
    verify: () => expect(log).toEqual(["human"]),
  },
  {
    section: "6.4",
    name: "Hamur: an empty selection beside other fields, on an interface list and in a fragment",
    schema: `type Query { human: Human  pets: [Pet!]!  a: Int }  type Human { name: String }  interface Pet { name: String! }  type Dog implements Pet { name: String! }`,
    resolvers: () => ({
      Query: { human: () => ({ name: "Ada" }), pets: () => [{ __typename: "Dog", name: "Rex" }], a: () => 1 },
    }),
    query: `{ a human { ...none } pets {} }  fragment none on Human {}`,
    data: { a: 1, human: {}, pets: [{}] },
  },
  {
    section: "6.2.1",
    name: "Hamur: a query with an empty selection set is an empty object",
    schema: `type Query { a: Int }`,
    resolvers: () => {
      log = []
      return {
        Query: {
          a: () => {
            log.push("a")
            return 1
          },
        },
      }
    },
    query: `query {}`,
    data: {},
    verify: () => expect(log).toEqual([]),
  },
  {
    section: "6.2.2",
    name: "Hamur: a mutation with an empty selection set runs nothing",
    schema: `type Query { a: Int }  type Mutation { change: Int }`,
    resolvers: () => {
      log = []
      return {
        Query: { a: () => 1 },
        Mutation: {
          change: () => {
            log.push("change")
            return 1
          },
        },
      }
    },
    query: `mutation {}`,
    data: {},
    verify: () => expect(log).toEqual([]),
  },
]

export default cases
