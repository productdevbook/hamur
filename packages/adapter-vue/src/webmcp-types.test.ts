import { expect, test } from "bun:test"
import type { FormHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "vue"

export type WebMcpForm = FormHTMLAttributes

test("the WebMCP attributes type-check on form and its fields", () => {
  const form: WebMcpForm = { toolname: "search", tooldescription: "Search posts", toolautosubmit: true }
  const input: InputHTMLAttributes = { toolparamdescription: "The query" }
  const select: SelectHTMLAttributes = { toolparamdescription: "The sort" }
  const textarea: TextareaHTMLAttributes = { toolparamdescription: "The body" }
  // @ts-expect-error a typo is not an attribute
  const typo: WebMcpForm = { toolnmae: "search" }
  expect([form, input, select, textarea, typo]).toHaveLength(5)
})
