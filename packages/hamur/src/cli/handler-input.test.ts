import { expect, test } from "bun:test"
import { inputFields, type InputField } from "./handler-input.ts"

const field = (name: string, text: boolean, optional = false): InputField => ({ name, optional, text })

test.each<[string, InputField[] | undefined]>([
  ["handler: ({ slug }: { slug: string }) => 1", [field("slug", true)]],
  [
    "async handler({ id, q }: { id: string; q?: string }, { event }) { return 1 }",
    [field("id", true), field("q", true, true)],
  ],
  [
    "handler: (input: { path: string[], n: number, tag: string | undefined }) => 1",
    [field("path", false), field("n", false), field("tag", true, true)],
  ],
  [
    "input: std.object({ id: std.integer({ coerce: true }), q: std.optional(std.string({ max: 9 })), all: std.array(std.string()), n: std.number() }), handler: ({ id }) => id",
    [field("id", true), field("q", true, true), field("all", false), field("n", false)],
  ],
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
