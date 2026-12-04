import { createError } from "../../../../packages/hamur/src/server/index.ts"
import { GraphQLError } from "../../../../packages/hamur/src/server/graphql/errors.ts"
import type { ExecutionCase } from "./execution-types.ts"

const hero = `
type Query { hero: Character  grid: [[Item]]  a: Int  b: Int  c: Int }
type Character { id: ID!  name: String  heroFriends: [Character] }
type Item { v: Int! }
`

const cases: ExecutionCase[] = [
  {
    section: "7.1.1",
    name: "data follows the order of the request, not the order of the resolver's object (7.1.5)",
    schema: hero,
    resolvers: () => ({
      Query: {
        hero: () => ({ heroFriends: [], name: "R2-D2", id: "2001" }),
        grid: () => [],
        a: () => 1,
        b: () => 2,
        c: () => 3,
      },
    }),
    query: `{ c a hero { name id } b }`,
    data: { c: 3, a: 1, hero: { name: "R2-D2", id: "2001" }, b: 2 },
  },
  {
    section: "7.1.2",
    name: "an error with locations and a path with a list index (Example of the errors section)",
    schema: hero,
    resolvers: () => ({
      Query: {
        hero: () => ({
          id: "2001",
          name: "R2-D2",
          heroFriends: [
            { id: "1000", name: "Luke Skywalker" },
            {
              id: "1002",
              get name(): string {
                throw new GraphQLError("Name for character with ID 1002 could not be fetched.")
              },
            },
            { id: "1003", name: "Leia Organa" },
          ],
        }),
        grid: () => [],
        a: () => 1,
        b: () => 2,
        c: () => 3,
      },
    }),
    query: `{
  hero {
    name
    heroFriends {
      id
      name
    }
  }
}`,
    data: {
      hero: {
        name: "R2-D2",
        heroFriends: [
          { id: "1000", name: "Luke Skywalker" },
          { id: "1002", name: null },
          { id: "1003", name: "Leia Organa" },
        ],
      },
    },
    errors: [
      {
        message: "Name for character with ID 1002 could not be fetched.",
        at: [["name", 2]],
        path: ["hero", "heroFriends", 1, "name"],
      },
    ],
  },
  {
    section: "7.1.2",
    name: "the path uses the response key of an alias, and nested list indexes",
    schema: hero,
    resolvers: () => ({
      Query: {
        hero: () => null,
        grid: () => [[{ v: 1 }], [{ v: 2 }, { v: null }]],
        a: () => 1,
        b: () => 2,
        c: () => 3,
      },
    }),
    query: `{ cells: grid { v } }`,
    data: { cells: [[{ v: 1 }], [{ v: 2 }, null]] },
    errors: [{ message: "Cannot return null for non-nullable field Item.v.", at: ["v"], path: ["cells", 1, 1, "v"] }],
  },
  {
    section: "7.1.2",
    name: "a GraphQLError keeps its extensions",
    schema: hero,
    resolvers: () => ({
      Query: {
        hero: () => {
          throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN", reason: "no session" } })
        },
        grid: () => [],
        a: () => 1,
        b: () => 2,
        c: () => 3,
      },
    }),
    query: `{ hero { id } a }`,
    data: { hero: null, a: 1 },
    errors: [
      { message: "Forbidden", at: ["hero"], path: ["hero"], extensions: { code: "FORBIDDEN", reason: "no session" } },
    ],
  },
  {
    section: "7.1.2",
    name: "a HamurError keeps its message and gets its status and data as extensions",
    schema: hero,
    resolvers: () => ({
      Query: {
        hero: () => {
          throw createError({ status: 401, message: "Sign in first", data: { next: "/login" } })
        },
        grid: () => [],
        a: () => {
          throw createError({ status: 404 })
        },
        b: () => 2,
        c: () => 3,
      },
    }),
    query: `{ hero { id } a b }`,
    data: { hero: null, a: null, b: 2 },
    errors: [
      { message: "Sign in first", at: ["hero"], path: ["hero"], extensions: { status: 401, data: { next: "/login" } } },
      { message: "Not Found", at: ["a"], path: ["a"], extensions: { status: 404 } },
    ],
  },
  {
    section: "7.1.2",
    name: "errors are listed in the order they happened, one per failed field",
    schema: hero,
    resolvers: () => ({
      Query: {
        hero: () => null,
        grid: () => [],
        a: () => {
          throw new Error("a failed")
        },
        b: () => {
          throw new Error("b failed")
        },
        c: () => {
          throw new Error("c failed")
        },
      },
    }),
    query: `{ c a b }`,
    data: { c: null, a: null, b: null },
    errors: [
      { message: "c failed", at: ["c"], path: ["c"] },
      { message: "a failed", at: ["a"], path: ["a"] },
      { message: "b failed", at: ["b"], path: ["b"] },
    ],
  },
  {
    section: "7.1.3",
    name: "data is null when an error propagates to the root",
    schema: `type Query { a: Int! }`,
    resolvers: () => ({ Query: { a: () => null } }),
    query: `{ a }`,
    data: null,
    errors: [{ message: "Cannot return null for non-nullable field Query.a.", at: ["a"], path: ["a"] }],
  },
  {
    section: "7.1.1",
    name: "a response without errors has no errors entry",
    schema: `type Query { a: Int }`,
    resolvers: () => ({ Query: { a: () => 1 } }),
    query: `{ a }`,
    data: { a: 1 },
  },
  {
    section: "6.4.4",
    name: "each error has a unique response path: two failing nullable siblings give two errors",
    schema: hero,
    resolvers: () => ({
      Query: {
        hero: () => ({
          id: "1",
          get name(): string {
            throw new Error("name failed")
          },
          get heroFriends(): never {
            throw new Error("friends failed")
          },
        }),
        grid: () => [],
        a: () => 1,
        b: () => 2,
        c: () => 3,
      },
    }),
    query: `{ hero { id name heroFriends { id } } }`,
    data: { hero: { id: "1", name: null, heroFriends: null } },
    errors: [
      { message: "name failed", at: ["name"], path: ["hero", "name"] },
      { message: "friends failed", at: ["heroFriends"], path: ["hero", "heroFriends"] },
    ],
  },
  {
    section: "6.4.4",
    name: "a failing item of [Int!] nulls the list with one error at the item's path",
    schema: `type Query { xs: [Int!]  ys: [Int!]! }`,
    resolvers: () => ({ Query: { xs: () => [1, null, 3, null], ys: () => [1] } }),
    query: `{ xs ys }`,
    data: { xs: null, ys: [1] },
    errors: [{ message: "Cannot return null for non-nullable field Query.xs.", at: ["xs"], path: ["xs", 1] }],
  },
  {
    section: "7.1.3",
    name: "a null in [Int!]! with nothing nullable above it makes data null with one error",
    schema: `type Query { ys: [Int!]!  a: Int }`,
    resolvers: () => ({ Query: { ys: () => [null, null], a: () => 1 } }),
    query: `{ ys a }`,
    data: null,
    errors: [{ message: "Cannot return null for non-nullable field Query.ys.", at: ["ys"], path: ["ys", 0] }],
  },
]

export default cases
