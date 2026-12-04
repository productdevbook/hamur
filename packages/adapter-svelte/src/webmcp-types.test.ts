import { expect, test } from "bun:test"
import type {
  HTMLFormAttributes,
  HTMLInputAttributes,
  HTMLSelectAttributes,
  HTMLTextareaAttributes,
} from "svelte/elements"

export type WebMcpForm = HTMLFormAttributes

test("the WebMCP attributes type-check on form and its fields", () => {
  const form: WebMcpForm = { toolname: "search", tooldescription: "Search posts", toolautosubmit: true }
  const input: HTMLInputAttributes = { toolparamdescription: "The query" }
  const select: HTMLSelectAttributes = { toolparamdescription: "The sort" }
  const textarea: HTMLTextareaAttributes = { toolparamdescription: "The body" }
  // @ts-expect-error a typo is not an attribute
  const typo: WebMcpForm = { toolnmae: "search" }
  expect([form, input, select, textarea, typo]).toHaveLength(5)
})
