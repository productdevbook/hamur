import { expect, test } from "bun:test"
import type { JSX } from "preact"
import { defineHandler } from "hamur/server"

declare const api: typeof import("./index.ts")

const save = defineHandler({ handler: (input: { title: string; agree: boolean; plan: string }) => input })

test("what as() returns spreads into Preact's input, select and textarea", () => {
  const typed = () => {
    const { fields } = api.useForm(save)
    const inputs: JSX.IntrinsicElements["input"][] = [
      { ...fields.title.as("text"), placeholder: "Title" },
      { ...fields.agree.as("checkbox") },
      { ...fields.plan.as("radio", "pro") },
      { ...fields.title.as("submit", "Save") },
    ]
    const select: JSX.IntrinsicElements["select"] = { ...fields.plan.as("select") }
    const textarea: JSX.IntrinsicElements["textarea"] = { ...fields.title.as("textarea") }
    return [inputs, select, textarea]
  }
  expect(typeof typed).toBe("function")
})
