import { expect, test } from "bun:test"
import { inputFields, type InputField } from "./handler-input.ts"

const field = (name: string, value?: InputField["value"], optional = false): InputField => ({
  name,
  optional,
  ...(value ? { value } : {}),
})

test.each<[string, InputField[] | undefined]>([
  ["handler: ({ slug }: { slug: string }) => 1", [field("slug", "text")]],
  [
    "async handler({ id, q }: { id: string; q?: string }, { event }) { return 1 }",
    [field("id", "text"), field("q", "text", true)],
  ],
  [
    "handler: (input: { path: string[], n: number, tag: string | undefined }) => 1",
    [field("path", "list"), field("n", "other"), field("tag", "text", true)],
  ],
  [
    "input: std.object({ id: std.integer({ coerce: true }), q: std.optional(std.string({ max: 9 })), all: std.array(std.string()), n: std.number() }), handler: ({ id }) => id",
    [field("id", "text"), field("q", "text", true), field("all", "list"), field("n", "other")],
  ],
  [
    "handler: ({ a, b, c }: { a: PostId; b: string | number; c: number | null }) => 1",
    [field("a"), field("b", "text"), field("c", "other")],
  ],
  [
    "input: z.object({ a: z.string().min(1), b: z.string().optional(), c: z.string().default('x'), d: z.number().int().default(1), e: z.string().array() }), handler: ({ a }) => a",
    [
      field("a", "text"),
      field("b", "text", true),
      field("c", "text", true),
      field("d", "other", true),
      field("e", "list"),
    ],
  ],
  ["input: std.object({ a: std.nullable(std.string()) }), handler: ({ a }) => a", [field("a", "text")]],
  ["handler: ({ filter }: { filter: { id: string; tag: string } }) => 1", [field("filter", "other")]],
  [
    "handler: ({ a, b }: { a: {\n  tag: x | string | y\n}; b: Map<string, string> }) => 1",
    [field("a", "other"), field("b")],
  ],
  [
    "input: z.object({ a: z.array(z.string().min(1)), b: z.nullable(z.string()).optional(), c: z.array(z.number()) }), handler: ({ a }) => a",
    [field("a", "list"), field("b", "text", true), field("c", "other")],
  ],
  ["input: std.object({ a: std.array(std.string(), { coerce: true }) }), handler: ({ a }) => a", [field("a", "list")]],
  ["input: std.object({ a: std.array(slug) }), handler: ({ a }) => a", undefined],
  ["input: v.object({ a: v.pipe(v.string(), v.minLength(1)) }), handler: ({ a }) => a", undefined],
  ["input: std.object({ a: slug }), handler: ({ a }) => a", undefined],
  ["handler: () => 1", []],
  ["handler: (_, { event }) => event.url", []],
  ["handler: (input: Foo) => 1", undefined],
  ["handler: ({ a }) => 1", undefined],
  ["handler: ({ a }: { a: string } & More) => 1", undefined],
  ["input: shape, handler: (input) => 1", undefined],
  ["input: std.object({ ...shape }), handler: (input) => 1", undefined],
  ["input, handler: (input) => 1", undefined],
  ["handler: run", undefined],
])("{ %s }", (body, fields) => {
  expect(inputFields(`export const other = 1\nexport const run = defineHandler({ ${body} })\n`, "run")).toEqual(fields)
})

test("a handler the file does not write as a const with defineHandler is not read", () => {
  expect(inputFields("export const run = make({ handler: () => 1 })", "run")).toBeUndefined()
  expect(
    inputFields('// const run = defineHandler({ handler: () => 1 })\nexport { run } from "./x.ts"', "run"),
  ).toBeUndefined()
})
