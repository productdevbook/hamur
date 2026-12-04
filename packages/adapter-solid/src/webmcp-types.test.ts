import { expect, test } from "bun:test"
import type { JSX } from "@solidjs/web"

export type WebMcpForm = JSX.FormHTMLAttributes<HTMLFormElement>

test("the WebMCP attributes type-check on form and its fields", () => {
  const form: WebMcpForm = { toolname: "search", tooldescription: "Search posts", toolautosubmit: true }
  const input: JSX.InputHTMLAttributes<HTMLInputElement> = { toolparamdescription: "The query" }
  const select: JSX.SelectHTMLAttributes<HTMLSelectElement> = { toolparamdescription: "The sort" }
  const textarea: JSX.TextareaHTMLAttributes<HTMLTextAreaElement> = { toolparamdescription: "The body" }
  // @ts-expect-error a typo is not an attribute
  const typo: WebMcpForm = { toolnmae: "search" }
  expect([form, input, select, textarea, typo]).toHaveLength(5)
})
