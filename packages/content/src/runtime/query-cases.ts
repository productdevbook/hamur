import type { ContentEntry } from "../types.ts"
import type { CollectionQueryBuilder } from "./query.ts"

export const entry = (id: string, fields: Record<string, unknown>): ContentEntry => ({
  collection: "things",
  id,
  stem: id,
  extension: "yml",
  ...fields,
})

export const THINGS: ContentEntry[] = [
  entry("a", { n: 1, s: "apple", tags: ["x", "y"], b: true, author: { name: "Ada" }, date: "2026-01-05" }),
  entry("b", { n: 2, s: "Bananas", tags: ["y"], b: false, author: { name: "Bob" }, date: "2026-02-01" }),
  entry("c", { n: 10, s: "cherry", tags: [], b: true, nil: null, date: "2026-03-01" }),
  entry("d", { n: "10", s: "date", b: false }),
  entry("e", { n: 2.5, s: "éclair", tags: ["x"] }),
  entry("f", { n: null, s: "fig_a", date: "2025-12-31" }),
]

/** A query, and the ids it answers over `THINGS`. */
export type QueryCase = [name: string, build: (q: CollectionQueryBuilder) => CollectionQueryBuilder, ids: string[]]

export const WHERE_CASES: QueryCase[] = [
  ["n = 2", (q) => q.where("n", "=", 2), ["b"]],
  ['n = "10": a string never equals a number', (q) => q.where("n", "=", "10"), ["d"]],
  ["n <> 2: true between types, never with null", (q) => q.where("n", "<>", 2), ["a", "c", "d", "e"]],
  ["n > 2: a string orders after every number", (q) => q.where("n", ">", 2), ["c", "d", "e"]],
  ["n <= 2", (q) => q.where("n", "<=", 2), ["a", "b"]],
  ["n BETWEEN [2, 10]", (q) => q.where("n", "BETWEEN", [2, 10]), ["b", "c", "e"]],
  ["n NOT BETWEEN [2, 10]: null stays out", (q) => q.where("n", "NOT BETWEEN", [2, 10]), ["a", "d"]],
  ["date IS NULL: missing is null", (q) => q.where("date", "IS NULL"), ["d", "e"]],
  ["date IS NOT NULL", (q) => q.where("date", "IS NOT NULL"), ["a", "b", "c", "f"]],
  ["nil IS NULL: null and missing", (q) => q.where("nil", "IS NULL"), ["a", "b", "c", "d", "e", "f"]],
  ['tags IN ["x"]: any element of an array field', (q) => q.where("tags", "IN", ["x"]), ["a", "e"]],
  ['tags NOT IN ["x"]: an empty array has none', (q) => q.where("tags", "NOT IN", ["x"]), ["b", "c"]],
  ['s IN ["apple", "date"]', (q) => q.where("s", "IN", ["apple", "date"]), ["a", "d"]],
  [
    "date NOT IN []: true on a null field too, as SQLite",
    (q) => q.where("date", "NOT IN", []),
    ["a", "b", "c", "d", "e", "f"],
  ],
  ['s NOT IN ["apple", null]: a null in the list is never false', (q) => q.where("s", "NOT IN", ["apple", null]), []],
  ['s LIKE "%a_"', (q) => q.where("s", "LIKE", "%a_"), ["b"]],
  ['s LIKE "A%": ASCII letters fold', (q) => q.where("s", "LIKE", "A%"), ["a"]],
  ['s LIKE "É%": other letters do not', (q) => q.where("s", "LIKE", "É%"), []],
  ['s NOT LIKE "%e%"', (q) => q.where("s", "NOT LIKE", "%e%"), ["b", "e", "f"]],
  ["b = true", (q) => q.where("b", "=", true), ["a", "c"]],
  ["b = 1: a boolean never equals a number", (q) => q.where("b", "=", 1), []],
  ['author.name = "Bob"', (q) => q.where("author.name", "=", "Bob"), ["b"]],
  ['tags = ["y"]: an array equals an equal array', (q) => q.where("tags", "=", ["y"]), ["b"]],
  ['tags.0 = "x": a path never indexes an array', (q) => q.where("tags.0", "=", "x"), []],
  ["tags.0 IS NOT NULL", (q) => q.where("tags.0", "IS NOT NULL"), []],
  ["b = true OR n = 2", (q) => q.where("b", "=", true).orWhere("n", "=", 2), ["a", "b", "c"]],
  [
    'n > 1 AND (s LIKE "c%" OR s LIKE "d%")',
    (q) => q.where("n", ">", 1).andWhere((g) => g.where("s", "LIKE", "c%").orWhere("s", "LIKE", "d%")),
    ["c", "d"],
  ],
  [
    'b = true OR n = 2 AND s LIKE "%a%": left to right',
    (q) => q.where("b", "=", true).orWhere("n", "=", 2).andWhere("s", "LIKE", "%a%"),
    ["a", "b"],
  ],
]

export const ORDER_CASES: QueryCase[] = [
  ["n ASC: nulls first, then numbers before strings", (q) => q.order("n", "ASC"), ["f", "a", "b", "e", "c", "d"]],
  ["n DESC: nulls last", (q) => q.order("n", "DESC"), ["d", "c", "e", "b", "a", "f"]],
  ["s ASC: code points", (q) => q.order("s", "ASC"), ["b", "a", "c", "d", "f", "e"]],
  [
    "b DESC, then n ASC: order calls stack",
    (q) => q.order("b", "DESC").order("n", "ASC"),
    ["a", "c", "b", "d", "f", "e"],
  ],
  ["skip 1, limit 2", (q) => q.order("n", "ASC").skip(1).limit(2), ["a", "b"]],
]
