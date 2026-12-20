import { expect, spyOn, test } from "bun:test"
import { readFormInput } from "./form-input.ts"

const schema = {
  type: "object",
  properties: {
    message: { type: "string" },
    topics: { type: "array", items: { enum: ["sales", "help", "other"] } },
  },
}

test("the texts under one name are read in one pass over the post, in their order", async () => {
  const body = new FormData()
  for (const [name, value] of [
    ["topics", "other"],
    ["message", "Hi"],
    ["topics", "sales"],
    ["topics", "help"],
  ] as const)
    body.append(name, value)
  body.append("file", new File([], ""))
  const searches = spyOn(body, "getAll")
  expect(await readFormInput(schema, body)).toMatchObject({
    data: { message: "Hi", topics: ["other", "sales", "help"] },
    issues: [],
  })
  expect(searches).not.toHaveBeenCalled()
})
