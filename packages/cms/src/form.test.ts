import { expect, test } from "bun:test"
import { formFields, formHtml, formNode } from "./form.ts"

const inputOf = (field: object, value?: string) => {
  const fields = formFields({ type: "object", properties: { seats: field } })
  const html = formHtml(
    formNode({ form: "a", action: "/a", fields }, value === undefined ? {} : { values: { seats: [value] } })!,
  )
  return /<input name="seats"[^>]*>/.exec(html)![0]
}

test("the steps of a number start where the schema's do, so a browser takes each value the server takes", () => {
  for (const [field, attributes] of [
    [{ type: "integer" }, 'step="1"'],
    [{ type: "integer", minimum: 1 }, 'min="1" step="1"'],
    [{ type: "integer", minimum: 1, multipleOf: 5 }, 'min="5" step="5"'],
    [{ type: "integer", minimum: 10, maximum: 20, multipleOf: 5 }, 'min="10" max="20" step="5"'],
    [{ type: "integer", minimum: 0.5 }, 'min="1" step="1"'],
    [{ type: "number", minimum: 0.3, multipleOf: 0.1 }, 'min="0.3" step="0.1"'],
    [{ type: "number", minimum: 0.25, multipleOf: 0.1 }, 'min="0.25" step="any"'],
    [{ type: "number", minimum: 0.5 }, 'min="0.5" step="any"'],
  ] as const)
    expect(inputOf(field), JSON.stringify(field)).toBe(`<input name="seats" ${attributes} type="number">`)
})

test("a refused number shown again does not move the steps a browser counts from it", () => {
  const field = { type: "integer", multipleOf: 5 }
  expect(inputOf(field, "7")).toBe('<input name="seats" step="any" type="number" value="7">')
  expect(inputOf(field, "10")).toBe('<input name="seats" step="5" type="number" value="10">')
  expect(inputOf({ ...field, minimum: 5 }, "7")).toBe('<input name="seats" min="5" step="5" type="number" value="7">')
})
