import { expect, test } from "bun:test"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "../server/standard-schema.ts"
import { defineTool, type ToolDefinition } from "./tool.ts"

export type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
export const same = <T extends true>(): T | void => {}

export type Both<Input, Output> = StandardJSONSchemaV1<Input, Output> & StandardSchemaV1<Input, Output>
export type Summary = { length: "short" | "long" }

declare const validating: Both<unknown, Summary>
declare const jsonOnly: StandardJSONSchemaV1<{ q: string }, { q: string; extra: number }>

test("execute is typed from the schema with no type argument: its output with ~standard.validate, its input without", () => {
  // Only typed: the declared schemas have no value, so this body is checked by tsc and never run.
  const typed = () => {
    const withValidate = defineTool({
      name: "a",
      description: "d",
      inputSchema: validating,
      execute: (input) => {
        same<Equal<typeof input, Summary>>()
        return input.length.length
      },
    })
    same<Equal<typeof withValidate, ToolDefinition<Summary, number>>>()

    defineTool({
      description: "d",
      inputSchema: jsonOnly,
      execute: (input) => {
        same<Equal<typeof input, { q: string }>>()
      },
    })
  }
  expect(typeof typed).toBe("function")
})

test("a plain JSON Schema keeps the type argument", () => {
  const plain = defineTool<{ query: string }>({
    description: "d",
    inputSchema: { type: "object", properties: { query: { type: "string" } } },
    execute: ({ query }) => query.length,
  })
  same<Equal<typeof plain, ToolDefinition<{ query: string }, unknown>>>()
  expect(plain.inputSchema).toEqual({ type: "object", properties: { query: { type: "string" } } })
})
